-- ============================================================================
-- STRIZH Queue — Live PostgreSQL Integration Test Suite (Transactional Rollback)
-- Verifies:
--   1. Core Queue lifecycle (Register -> Call Next -> Start Serving -> Complete)
--   2. Offline Sync Idempotency (duplicate client_op_id never creates duplicates)
--   3. Invalid transition protection (cannot modify completed/cancelled tickets)
--   4. 5-Role Backend RBAC (Owner, Manager, Receptionist, Service Staff, Display Op)
--   5. Public QR Self-Registration + Disable Toggle + Zero PII/UUID Exposure
--   6. Public Ticket Tracker (unguessable token only, zero private data)
--   7. Radar Board revocable display token + token rotation revokes old link
--   8. Real-time Dashboard Summary KPIs
-- ============================================================================
begin;

do $$
declare
  v_owner uuid := gen_random_uuid();
  v_recep uuid := gen_random_uuid();
  v_staff uuid := gen_random_uuid();
  v_disp  uuid := gen_random_uuid();
  v_biz_id uuid;
  v_slug text;
  v_display_token text;
  v_new_token text;
  v_svc_id uuid;
  v_stn_id uuid;
  v_res jsonb;
  v_res2 jsonb;
  v_ticket_id uuid;
  v_pub_token text;
  v_summary jsonb;
  v_board jsonb;
  v_tracker jsonb;
  v_caught boolean;
begin
  -- Seed isolated test users
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    (v_owner, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q_owner@strizh.test', '$2a$10$test', now(), '{}'::jsonb, '{"full_name":"Salon Owner","business_name":"Glow Salon"}'::jsonb, now(), now()),
    (v_recep, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q_recep@strizh.test', '$2a$10$test', now(), '{}'::jsonb, '{"full_name":"Front Desk"}'::jsonb, now(), now()),
    (v_staff, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q_staff@strizh.test', '$2a$10$test', now(), '{}'::jsonb, '{"full_name":"Stylist One"}'::jsonb, now(), now()),
    (v_disp,  '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'q_disp@strizh.test', '$2a$10$test', now(), '{}'::jsonb, '{"full_name":"Screen Op"}'::jsonb, now(), now());

  select id, public_slug, display_access_token into v_biz_id, v_slug, v_display_token
  from public.businesses where owner_id = v_owner;

  assert v_biz_id is not null and v_slug is not null and v_display_token is not null, 'Bootstrap trigger must populate public_slug and display_access_token';

  select id into v_svc_id from public.service_categories where business_id = v_biz_id limit 1;
  select id into v_stn_id from public.service_stations where business_id = v_biz_id limit 1;
  assert v_svc_id is not null and v_stn_id is not null, 'Bootstrap trigger must create default service & station';

  -- Attach team roles (bypass team plan cap solely for test fixture setup)
  alter table public.team_members disable trigger trg_enforce_team_limit;
  insert into public.team_members (business_id, owner_id, member_user_id, full_name, email, role, status)
  values
    (v_biz_id, v_owner, v_recep, 'Front Desk', 'q_recep@strizh.test', 'Receptionist', 'Active'),
    (v_biz_id, v_owner, v_staff, 'Stylist One', 'q_staff@strizh.test', 'Service Staff', 'Active'),
    (v_biz_id, v_owner, v_disp,  'Screen Op', 'q_disp@strizh.test', 'Display Operator', 'Active');
  alter table public.team_members enable trigger trg_enforce_team_limit;

  -- 1. Receptionist registers a normal customer ticket -> A001
  perform set_config('request.jwt.claim.sub', v_recep::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);

  v_res := public.queue_register_ticket(v_biz_id, 'Jane Mwangi', '+256700111222', null, null, v_svc_id, null, 0, 'Hair Styling', 'staff', 'offline-op-1', 'DEV1');
  assert (v_res -> 'ticket' ->> 'ticket_number') = 'A001', 'First ticket must be A001';
  v_ticket_id := (v_res -> 'ticket' ->> 'id')::uuid;

  -- 2. Idempotent Offline Sync Replay (same client_op_id returns existing ticket without creating duplicate!)
  v_res2 := public.queue_register_ticket(v_biz_id, 'Jane Mwangi', '+256700111222', null, null, v_svc_id, null, 0, 'Hair Styling', 'offline_sync', 'offline-op-1', 'DEV1');
  assert (v_res2 ->> 'idempotent_replay')::boolean = true, 'Duplicate client_op_id must replay idempotently';
  assert (v_res2 -> 'ticket' ->> 'id')::uuid = v_ticket_id, 'Idempotent replay must return identical ticket ID';

  -- 3. Receptionist CANNOT set priority or call next customer (Backend RBAC!)
  v_caught := false;
  begin
    perform public.queue_register_ticket(v_biz_id, 'VIP Client', '+256700222333', null, null, v_svc_id, null, 1, null, 'staff', null, null);
  exception when others then
    if sqlerrm like 'FORBIDDEN%' then v_caught := true; end if;
  end;
  assert v_caught, 'Receptionist must NOT be allowed to issue priority tickets';

  v_caught := false;
  begin
    perform public.queue_call_next(v_biz_id, v_stn_id, null);
  exception when others then
    if sqlerrm like 'FORBIDDEN%' then v_caught := true; end if;
  end;
  assert v_caught, 'Receptionist must NOT be allowed to call next customer';

  -- 4. Display Operator CANNOT register or call tickets!
  perform set_config('request.jwt.claim.sub', v_disp::text, true);
  v_caught := false;
  begin
    perform public.queue_register_ticket(v_biz_id, 'Blocked', '+256700333444', null, null, v_svc_id, null, 0, null, 'staff', null, null);
  exception when others then
    if sqlerrm like 'FORBIDDEN%' then v_caught := true; end if;
  end;
  assert v_caught, 'Display Operator must NOT register tickets';

  -- 5. Owner issues priority ticket A002 -> must be called BEFORE normal A001!
  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  v_res := public.queue_register_ticket(v_biz_id, 'Elder Guest', '+256700444555', null, null, v_svc_id, null, 1, 'Priority', 'staff', null, null);
  assert (v_res -> 'ticket' ->> 'ticket_number') = 'A002', 'Second ticket must be A002';

  -- 6. Service Staff calls next -> gets A002 (priority), starts serving, completes!
  perform set_config('request.jwt.claim.sub', v_staff::text, true);
  v_res := public.queue_call_next(v_biz_id, v_stn_id, null);
  assert (v_res -> 'ticket' ->> 'ticket_number') = 'A002', 'Priority ticket A002 must be called first';
  v_ticket_id := (v_res -> 'ticket' ->> 'id')::uuid;

  v_res := public.queue_transition_ticket(v_ticket_id, 'start_serving', v_stn_id, null);
  assert (v_res -> 'ticket' ->> 'status') = 'being_served', 'Ticket should transition to being_served';

  v_res := public.queue_transition_ticket(v_ticket_id, 'complete', v_stn_id, null);
  assert (v_res -> 'ticket' ->> 'status') = 'completed', 'Ticket should transition to completed';

  -- 7. Invalid transition on completed ticket must fail!
  v_caught := false;
  begin
    perform public.queue_transition_ticket(v_ticket_id, 'call', v_stn_id, null);
  exception when others then
    if sqlerrm like 'INVALID_TRANSITION%' then v_caught := true; end if;
  end;
  assert v_caught, 'Completed ticket must NEVER be callable again';

  -- 8. Public QR Registration + Public Tracker (No PII exposed!)
  v_res := public.public_register_customer(v_slug, 'Walk-In Guest', '+256700999888', v_svc_id, 'Private note', true, 'test-ip-hash');
  assert (v_res ->> 'ticket_number') = 'A003', 'Public QR ticket must be A003';
  assert not (v_res ? 'id'), 'Public response must NOT expose internal DB UUID';
  v_pub_token := v_res ->> 'public_token';

  v_tracker := public.public_get_ticket_status(v_pub_token);
  assert (v_tracker ->> 'ticket_number') = 'A003', 'Tracker must return A003';
  assert not (v_tracker ? 'customer_phone') and not (v_tracker ? 'notes'), 'Public tracker must NEVER expose phone or private notes';

  -- 9. Radar Board revocable token check + zero PII + token rotation revokes old link!
  v_board := public.public_get_radar_board(v_slug, v_display_token);
  assert (v_board ->> 'business_name') = 'Glow Salon', 'Radar Board must return business name';
  assert not ((v_board::text) like '%+256700%'), 'Radar Board must NEVER expose customer phone numbers';

  perform set_config('request.jwt.claim.sub', v_disp::text, true);
  v_res := public.queue_regenerate_display_token(v_biz_id);
  v_new_token := v_res ->> 'display_access_token';
  assert v_new_token <> v_display_token, 'Rotated token must differ from old token';

  v_caught := false;
  begin
    perform public.public_get_radar_board(v_slug, v_display_token);
  exception when others then
    if sqlerrm like 'FORBIDDEN%' then v_caught := true; end if;
  end;
  assert v_caught, 'Old Radar Board display token must be immediately revoked';

  -- 10. Real-time Dashboard Summary KPIs check
  perform set_config('request.jwt.claim.sub', v_owner::text, true);
  v_summary := public.queue_get_dashboard_summary(v_biz_id, 'today');
  assert ((v_summary -> 'kpis' ->> 'total_customers_today')::integer) = 3, 'Expected 3 total customers today';
  assert ((v_summary -> 'kpis' ->> 'completed_today')::integer) = 1, 'Expected 1 completed today';
  assert ((v_summary -> 'kpis' ->> 'currently_waiting')::integer) = 2, 'Expected 2 currently waiting';

  raise notice 'ALL STRIZH QUEUE INTEGRATION TESTS PASSED!';
end $$;

rollback;
