-- ============================================================================
-- STRIZH Queue — Production Queue Management Schema, RLS & Atomic RPCs
-- Migration 04 (Additive — 100% preserves existing Superadmin, Subscriptions,
-- 48-Hour Temporary Access Grants, Audit Logs, and historical tables!)
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. EXTEND BUSINESSES WITH PUBLIC SLUG, QUEUE & RADAR BOARD CONFIGURATION
-- ----------------------------------------------------------------------------
alter table public.businesses
  add column if not exists public_slug text,
  add column if not exists public_registration_enabled boolean not null default true,
  add column if not exists ticket_prefix text not null default 'A',
  add column if not exists queue_daily_seq integer not null default 0 check (queue_daily_seq >= 0),
  add column if not exists queue_seq_date date,
  add column if not exists display_access_token text,
  add column if not exists display_theme text not null default 'navy' check (display_theme in ('light', 'dark', 'navy')),
  add column if not exists display_show_stations boolean not null default true,
  add column if not exists display_upcoming_limit integer not null default 6 check (display_upcoming_limit between 1 and 20),
  add column if not exists display_announcement text not null default '',
  add column if not exists display_sound_enabled boolean not null default true;

-- Backfill unique public_slug & cryptographically random display_access_token for existing businesses
update public.businesses
set
  public_slug = coalesce(
    nullif(btrim(public_slug), ''),
    lower(regexp_replace(coalesce(nullif(btrim(name), ''), 'business'), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || left(id::text, 6)
  ),
  display_access_token = coalesce(
    nullif(btrim(display_access_token), ''),
    encode(extensions.gen_random_bytes(24), 'hex')
  )
where public_slug is null or display_access_token is null;

create unique index if not exists idx_businesses_public_slug on public.businesses (lower(public_slug));
create unique index if not exists idx_businesses_display_token on public.businesses (display_access_token) where display_access_token is not null;

-- ----------------------------------------------------------------------------
-- 2. EXTEND TEAM MEMBERS FOR QUEUE ROLES (Owner, Manager, Receptionist, Service Staff, Display Operator)
--    Preserves legacy roles cleanly for existing data compatibility
-- ----------------------------------------------------------------------------
alter table public.team_members
  drop constraint if exists team_members_role_check;

alter table public.team_members
  add constraint team_members_role_check
  check (role in ('Owner', 'Manager', 'Receptionist', 'Service Staff', 'Display Operator', 'Salesperson', 'Accountant'));

-- Helper: Return user's effective role inside a business workspace
create or replace function private.get_business_role(
  p_business_id uuid,
  p_user_id uuid default auth.uid()
)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := coalesce(p_user_id, auth.uid());
  v_role text;
begin
  if v_uid is null then
    return null;
  end if;

  if exists (select 1 from public.businesses b where b.id = p_business_id and b.owner_id = v_uid) then
    return 'Owner';
  end if;

  select tm.role into v_role
  from public.team_members tm
  where tm.business_id = p_business_id
    and tm.member_user_id = v_uid
    and tm.status = 'Active'
  limit 1;

  return v_role;
end;
$$;
revoke all on function private.get_business_role(uuid, uuid) from public;
grant execute on function private.get_business_role(uuid, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. SERVICE CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.service_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  code_prefix text not null default 'A',
  avg_duration_minutes integer not null default 15 check (avg_duration_minutes between 1 and 480),
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_categories_business on public.service_categories (business_id, sort_order);
create index if not exists idx_service_categories_owner on public.service_categories (owner_id);

drop trigger if exists trg_service_categories_updated_at on public.service_categories;
create trigger trg_service_categories_updated_at before update on public.service_categories
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. SERVICE STATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.service_stations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  service_category_id uuid references public.service_categories(id) on delete set null,
  assigned_staff_id uuid references public.team_members(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'paused', 'closed')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_stations_business on public.service_stations (business_id, sort_order);
create index if not exists idx_service_stations_owner on public.service_stations (owner_id);
create index if not exists idx_service_stations_category on public.service_stations (service_category_id);
create index if not exists idx_service_stations_staff on public.service_stations (assigned_staff_id);

drop trigger if exists trg_service_stations_updated_at on public.service_stations;
create trigger trg_service_stations_updated_at before update on public.service_stations
  for each row execute function public.set_updated_at();

-- Seed default Service Category & Service Station for existing businesses that don't have one yet
insert into public.service_categories (business_id, owner_id, name, code_prefix, avg_duration_minutes, sort_order)
select b.id, b.owner_id, 'General Service', 'A', 15, 1
from public.businesses b
where not exists (select 1 from public.service_categories sc where sc.business_id = b.id);

insert into public.service_stations (business_id, owner_id, name, status, sort_order)
select b.id, b.owner_id, 'Station 01', 'open', 1
from public.businesses b
where not exists (select 1 from public.service_stations ss where ss.business_id = b.id);

-- ----------------------------------------------------------------------------
-- 5. QUEUE TICKETS (Core Queue Engine with Concurrency & Offline Idempotency)
-- ----------------------------------------------------------------------------
create table if not exists public.queue_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  ticket_day date not null default ((now() at time zone 'Africa/Kampala')::date),
  ticket_number text not null,
  public_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null default '',
  service_category_id uuid references public.service_categories(id) on delete set null,
  service_name text not null default 'General Service',
  service_station_id uuid references public.service_stations(id) on delete set null,
  station_name text,
  assigned_staff_id uuid references auth.users(id) on delete set null,
  assigned_staff_name text,
  source text not null default 'staff' check (source in ('staff', 'public_qr', 'offline_sync')),
  priority integer not null default 0 check (priority between 0 and 2),
  status text not null default 'waiting' check (status in ('waiting', 'called', 'being_served', 'completed', 'skipped', 'cancelled', 'no_show')),
  notes text,
  consent_given boolean not null default false,
  client_op_id text,
  device_id text,
  created_at timestamptz not null default now(),
  called_at timestamptz,
  served_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_queue_tickets_business_created on public.queue_tickets (business_id, created_at desc);
create index if not exists idx_queue_tickets_business_status on public.queue_tickets (business_id, status, priority desc, created_at asc);
create index if not exists idx_queue_tickets_business_day on public.queue_tickets (business_id, ticket_day);
create index if not exists idx_queue_tickets_customer on public.queue_tickets (customer_id);
create index if not exists idx_queue_tickets_service on public.queue_tickets (service_category_id);
create index if not exists idx_queue_tickets_station on public.queue_tickets (service_station_id);
create index if not exists idx_queue_tickets_owner on public.queue_tickets (owner_id);
create index if not exists idx_queue_tickets_assigned_staff on public.queue_tickets (assigned_staff_id);

-- Strict idempotency guarantee for offline sync retries (no duplicate tickets!)
create unique index if not exists idx_queue_tickets_client_op_id
  on public.queue_tickets (business_id, client_op_id)
  where client_op_id is not null and btrim(client_op_id) <> '';

-- Prevent ticket-number collisions per business per Kampala service day
create unique index if not exists idx_queue_tickets_unique_daily_number
  on public.queue_tickets (business_id, ticket_day, ticket_number);

drop trigger if exists trg_queue_tickets_updated_at on public.queue_tickets;
create trigger trg_queue_tickets_updated_at before update on public.queue_tickets
  for each row execute function public.set_updated_at();

-- Enable Supabase Realtime streaming on queue_tickets
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'queue_tickets'
    ) then
      alter publication supabase_realtime add table public.queue_tickets;
    end if;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 6. QUEUE EVENTS (Auditable Append-Only Ticket Lifecycle History)
-- ----------------------------------------------------------------------------
create table if not exists public.queue_events (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.queue_tickets(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_role text not null default 'staff',
  event_type text not null,
  previous_status text,
  new_status text not null,
  station_id uuid references public.service_stations(id) on delete set null,
  note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_queue_events_ticket on public.queue_events (ticket_id, created_at desc);
create index if not exists idx_queue_events_business on public.queue_events (business_id, created_at desc);
create index if not exists idx_queue_events_owner on public.queue_events (owner_id);
create index if not exists idx_queue_events_actor on public.queue_events (actor_user_id);

-- ----------------------------------------------------------------------------
-- 7. PUBLIC REGISTRATION RATE LIMIT TRACKING (Abuse Protection)
-- ----------------------------------------------------------------------------
create table if not exists public.public_registration_rate_limits (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_pub_reg_rl_lookup on public.public_registration_rate_limits (business_id, ip_hash, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. UPDATE NEW-USER BOOTSTRAP TRIGGER FOR STRIZH QUEUE DEFAULTS
-- ----------------------------------------------------------------------------
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business_id uuid;
  v_business_name text;
  v_full_name text;
  v_phone text;
  v_slug text;
begin
  v_business_name := nullif(btrim(new.raw_user_meta_data ->> 'business_name'), '');
  v_full_name := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'Owner'), '@', 1));
  if v_business_name is null then
    v_business_name := v_full_name || ' Queue';
  end if;
  v_phone := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'phone'), ''), new.phone);
  v_slug := lower(regexp_replace(v_business_name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || left(new.id::text, 6);

  insert into public.businesses (
    owner_id, owner_full_name, name, email, phone, whatsapp_number,
    public_slug, display_access_token
  )
  values (
    new.id, v_full_name, v_business_name, new.email, v_phone, v_phone,
    v_slug, encode(extensions.gen_random_bytes(24), 'hex')
  )
  on conflict (owner_id) do nothing
  returning id into v_business_id;

  if v_business_id is not null then
    insert into public.subscriptions (business_id, owner_id, plan_code, plan_name, price_ugx, monthly_order_limit, billing_cycle, status)
    values (v_business_id, new.id, 'free', 'Free Plan', 0, 20, 'monthly', 'active')
    on conflict (business_id) do nothing;

    insert into public.team_members (business_id, owner_id, member_user_id, full_name, email, role, status)
    values (v_business_id, new.id, new.id, v_full_name, coalesce(new.email, 'owner@strizhqueue.app'), 'Owner', 'Active');

    insert into public.service_categories (business_id, owner_id, name, code_prefix, avg_duration_minutes, sort_order)
    values (v_business_id, new.id, 'General Service', 'A', 15, 1);

    insert into public.service_stations (business_id, owner_id, name, status, sort_order)
    values (v_business_id, new.id, 'Station 01', 'open', 1);

    insert into public.notifications (business_id, owner_id, category, title, message)
    values (v_business_id, new.id, 'Security', 'Welcome to STRIZH Queue', 'Your workspace ' || v_business_name || ' is ready with General Service and Station 01. Register your first customer to begin.');
  end if;

  return new;
end;
$$;
revoke all on function private.handle_new_auth_user() from public;

-- Allow 'Queue' notification category alongside existing categories
alter table public.notifications
  drop constraint if exists notifications_category_check;

alter table public.notifications
  add constraint notifications_category_check
  check (category in ('Queue', 'Orders', 'Payments', 'Delivery', 'Subscription', 'Security'));

-- ----------------------------------------------------------------------------
-- 9. ATOMIC ROLE-ENFORCED QUEUE ENGINE RPCs
-- ----------------------------------------------------------------------------

-- 9.1 Register Customer & Generate Sequential Ticket (Idempotent + Concurrency-Safe!)
create or replace function public.queue_register_ticket(
  p_business_id uuid,
  p_customer_name text,
  p_customer_phone text default '',
  p_customer_email text default null,
  p_customer_id uuid default null,
  p_service_category_id uuid default null,
  p_service_station_id uuid default null,
  p_priority integer default 0,
  p_notes text default null,
  p_source text default 'staff',
  p_client_op_id text default null,
  p_device_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'Africa/Kampala')::date;
  v_biz public.businesses;
  v_existing public.queue_tickets;
  v_cust_id uuid := p_customer_id;
  v_clean_name text := btrim(coalesce(p_customer_name, ''));
  v_clean_phone text := btrim(coalesce(p_customer_phone, ''));
  v_svc public.service_categories;
  v_stn public.service_stations;
  v_prefix text;
  v_next_seq integer;
  v_ticket_num text;
  v_ticket public.queue_tickets;
  v_pos integer;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED: Sign in required.';
  end if;

  v_role := private.get_business_role(p_business_id, v_uid);
  if v_role is null or v_role not in ('Owner', 'Manager', 'Receptionist', 'Service Staff', 'Salesperson') then
    raise exception 'FORBIDDEN: Your role (%) cannot register queue tickets.', coalesce(v_role, 'none');
  end if;

  if coalesce(p_priority, 0) > 0 and v_role not in ('Owner', 'Manager') then
    raise exception 'FORBIDDEN: Only Owner or Manager can set priority tickets.';
  end if;

  if length(v_clean_name) < 2 then
    raise exception 'INVALID_NAME: Please enter the customer name.';
  end if;

  -- Lock business row atomically for collision-free sequential ticket numbering!
  select * into v_biz from public.businesses where id = p_business_id for update;
  if v_biz.id is null then
    raise exception 'NOT_FOUND: Business workspace not found.';
  end if;
  if v_biz.account_status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: This workspace is suspended.';
  end if;

  -- Idempotency check for offline sync retries
  if p_client_op_id is not null and btrim(p_client_op_id) <> '' then
    select * into v_existing
    from public.queue_tickets
    where business_id = p_business_id
      and client_op_id = btrim(p_client_op_id)
    limit 1;
    if v_existing.id is not null then
      return jsonb_build_object('ticket', to_jsonb(v_existing), 'idempotent_replay', true);
    end if;
  end if;

  -- Resolve or create customer without duplicating by phone
  if v_cust_id is null then
    if v_clean_phone <> '' then
      select id into v_cust_id
      from public.customers
      where business_id = p_business_id
        and btrim(phone) = v_clean_phone
      limit 1;
    end if;

    if v_cust_id is null then
      insert into public.customers (business_id, owner_id, full_name, phone, email, notes)
      values (
        p_business_id,
        v_biz.owner_id,
        v_clean_name,
        case when v_clean_phone <> '' then v_clean_phone else 'WALKIN-' || left(gen_random_uuid()::text, 8) end,
        nullif(btrim(coalesce(p_customer_email, '')), ''),
        nullif(btrim(coalesce(p_notes, '')), '')
      )
      returning id into v_cust_id;
    else
      update public.customers
      set full_name = v_clean_name,
          email = coalesce(nullif(btrim(coalesce(p_customer_email, '')), ''), email)
      where id = v_cust_id;
    end if;
  end if;

  -- Resolve service category (fallback to first active service)
  if p_service_category_id is not null then
    select * into v_svc from public.service_categories where id = p_service_category_id and business_id = p_business_id;
  end if;
  if v_svc.id is null then
    select * into v_svc from public.service_categories where business_id = p_business_id and is_active = true order by sort_order asc, created_at asc limit 1;
  end if;

  -- Optional service station
  if p_service_station_id is not null then
    select * into v_stn from public.service_stations where id = p_service_station_id and business_id = p_business_id;
  end if;

  -- Generate daily sequential Kampala-day ticket number (e.g. A001, A002)
  v_prefix := upper(coalesce(nullif(btrim(v_svc.code_prefix), ''), nullif(btrim(v_biz.ticket_prefix), ''), 'A'));
  if v_biz.queue_seq_date is distinct from v_today then
    v_next_seq := 1;
  else
    v_next_seq := coalesce(v_biz.queue_daily_seq, 0) + 1;
  end if;

  update public.businesses
  set queue_daily_seq = v_next_seq,
      queue_seq_date = v_today,
      last_activity_at = v_now
  where id = p_business_id;

  v_ticket_num := v_prefix || lpad(v_next_seq::text, 3, '0');

  insert into public.queue_tickets (
    business_id, owner_id, ticket_day, ticket_number,
    customer_id, customer_name, customer_phone,
    service_category_id, service_name,
    service_station_id, station_name,
    source, priority, status, notes,
    client_op_id, device_id
  ) values (
    p_business_id, v_biz.owner_id, v_today, v_ticket_num,
    v_cust_id, v_clean_name, v_clean_phone,
    v_svc.id, coalesce(v_svc.name, 'General Service'),
    v_stn.id, v_stn.name,
    case when p_source in ('staff', 'public_qr', 'offline_sync') then p_source else 'staff' end,
    greatest(0, least(coalesce(p_priority, 0), 2)),
    'waiting',
    nullif(btrim(coalesce(p_notes, '')), ''),
    nullif(btrim(coalesce(p_client_op_id, '')), ''),
    nullif(btrim(coalesce(p_device_id, '')), '')
  )
  returning * into v_ticket;

  insert into public.queue_events (ticket_id, business_id, owner_id, actor_user_id, actor_role, event_type, previous_status, new_status, station_id, note)
  values (v_ticket.id, p_business_id, v_biz.owner_id, v_uid, v_role, 'registered', null, 'waiting', v_stn.id, p_notes);

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (p_business_id, v_biz.owner_id, 'Queue', 'New Ticket ' || v_ticket_num, v_clean_name || ' joined the queue for ' || coalesce(v_svc.name, 'General Service') || '.');

  select count(*)::integer into v_pos
  from public.queue_tickets
  where business_id = p_business_id
    and ticket_day = v_today
    and status = 'waiting'
    and (priority > v_ticket.priority or (priority = v_ticket.priority and created_at <= v_ticket.created_at));

  return jsonb_build_object(
    'ticket', to_jsonb(v_ticket),
    'queue_position', v_pos,
    'idempotent_replay', false
  );
end;
$$;
revoke all on function public.queue_register_ticket(uuid, text, text, text, uuid, uuid, uuid, integer, text, text, text, text) from public, anon;
grant execute on function public.queue_register_ticket(uuid, text, text, text, uuid, uuid, uuid, integer, text, text, text, text) to authenticated;

-- 9.2 Call Next Waiting Customer (Atomic FOR UPDATE SKIP LOCKED — zero double-calls!)
create or replace function public.queue_call_next(
  p_business_id uuid,
  p_service_station_id uuid default null,
  p_service_category_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'Africa/Kampala')::date;
  v_ticket public.queue_tickets;
  v_stn public.service_stations;
  v_staff_name text;
begin
  if v_uid is null then raise exception 'UNAUTHORIZED: Sign in required.'; end if;

  v_role := private.get_business_role(p_business_id, v_uid);
  if v_role is null or v_role not in ('Owner', 'Manager', 'Service Staff', 'Salesperson') then
    raise exception 'FORBIDDEN: Your role (%) cannot call customers.', coalesce(v_role, 'none');
  end if;

  if p_service_station_id is not null then
    select * into v_stn from public.service_stations where id = p_service_station_id and business_id = p_business_id;
  else
    select * into v_stn from public.service_stations where business_id = p_business_id and is_active = true and status = 'open' order by sort_order asc limit 1;
  end if;

  select coalesce(
    (select full_name from public.team_members where business_id = p_business_id and member_user_id = v_uid limit 1),
    (select owner_full_name from public.businesses where id = p_business_id limit 1),
    'Staff'
  ) into v_staff_name;

  select * into v_ticket
  from public.queue_tickets
  where business_id = p_business_id
    and ticket_day = v_today
    and status = 'waiting'
    and (p_service_category_id is null or service_category_id = p_service_category_id)
  order by priority desc, created_at asc
  limit 1
  for update skip locked;

  if v_ticket.id is null then
    return jsonb_build_object('ok', false, 'empty', true, 'message', 'No customers are currently waiting in the queue.');
  end if;

  update public.queue_tickets
  set status = 'called',
      called_at = v_now,
      service_station_id = coalesce(v_stn.id, service_station_id),
      station_name = coalesce(v_stn.name, station_name),
      assigned_staff_id = v_uid,
      assigned_staff_name = v_staff_name
  where id = v_ticket.id
  returning * into v_ticket;

  insert into public.queue_events (ticket_id, business_id, owner_id, actor_user_id, actor_role, event_type, previous_status, new_status, station_id, note)
  values (v_ticket.id, p_business_id, v_ticket.owner_id, v_uid, v_role, 'called', 'waiting', 'called', v_stn.id, 'Called to ' || coalesce(v_stn.name, 'Service Desk'));

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (p_business_id, v_ticket.owner_id, 'Queue', 'Ticket ' || v_ticket.ticket_number || ' Called', v_ticket.customer_name || ' called to ' || coalesce(v_stn.name, 'Service Desk') || '.');

  update public.businesses set last_activity_at = v_now where id = p_business_id;

  return jsonb_build_object('ok', true, 'empty', false, 'ticket', to_jsonb(v_ticket));
end;
$$;
revoke all on function public.queue_call_next(uuid, uuid, uuid) from public, anon;
grant execute on function public.queue_call_next(uuid, uuid, uuid) to authenticated;

-- 9.3 Ticket State Transitions (Enforces Valid Transitions + Backend RBAC!)
create or replace function public.queue_transition_ticket(
  p_ticket_id uuid,
  p_action text,
  p_service_station_id uuid default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_now timestamptz := now();
  v_ticket public.queue_tickets;
  v_prev_status text;
  v_new_status text;
  v_stn public.service_stations;
  v_staff_name text;
begin
  if v_uid is null then raise exception 'UNAUTHORIZED: Sign in required.'; end if;

  select * into v_ticket from public.queue_tickets where id = p_ticket_id for update;
  if v_ticket.id is null then raise exception 'NOT_FOUND: Queue ticket not found.'; end if;

  v_role := private.get_business_role(v_ticket.business_id, v_uid);
  if v_role is null or v_role = 'Display Operator' then
    raise exception 'FORBIDDEN: Your role (%) cannot update ticket statuses.', coalesce(v_role, 'none');
  end if;
  if v_role = 'Receptionist' and p_action not in ('cancel') then
    raise exception 'FORBIDDEN: Receptionists can register or cancel tickets, not perform %.', p_action;
  end if;

  v_prev_status := v_ticket.status;

  if v_prev_status in ('completed', 'cancelled') then
    raise exception 'INVALID_TRANSITION: Ticket % is already % and cannot be modified.', v_ticket.ticket_number, v_prev_status;
  end if;

  if p_service_station_id is not null then
    select * into v_stn from public.service_stations where id = p_service_station_id and business_id = v_ticket.business_id;
  end if;

  select coalesce(
    (select full_name from public.team_members where business_id = v_ticket.business_id and member_user_id = v_uid limit 1),
    (select owner_full_name from public.businesses where id = v_ticket.business_id limit 1),
    'Staff'
  ) into v_staff_name;

  if p_action = 'call' or p_action = 'recall' then
    if v_prev_status not in ('waiting', 'called') then
      raise exception 'INVALID_TRANSITION: Cannot call ticket in % state.', v_prev_status;
    end if;
    v_new_status := 'called';
  elsif p_action = 'recall_skipped' then
    if v_prev_status not in ('skipped', 'no_show') then
      raise exception 'INVALID_TRANSITION: Only skipped or no-show tickets can be recalled.';
    end if;
    v_new_status := 'called';
  elsif p_action = 'start_serving' then
    if v_prev_status not in ('waiting', 'called', 'skipped') then
      raise exception 'INVALID_TRANSITION: Cannot start serving ticket in % state.', v_prev_status;
    end if;
    v_new_status := 'being_served';
  elsif p_action = 'complete' then
    if v_prev_status not in ('called', 'being_served') then
      raise exception 'INVALID_TRANSITION: Start serving or call ticket before completing.';
    end if;
    v_new_status := 'completed';
  elsif p_action = 'skip' then
    if v_prev_status not in ('waiting', 'called') then
      raise exception 'INVALID_TRANSITION: Only waiting or called tickets can be skipped.';
    end if;
    v_new_status := 'skipped';
  elsif p_action = 'no_show' then
    if v_prev_status not in ('called', 'skipped') then
      raise exception 'INVALID_TRANSITION: Only called or skipped tickets can be marked No Show.';
    end if;
    v_new_status := 'no_show';
  elsif p_action = 'cancel' then
    v_new_status := 'cancelled';
  elsif p_action = 'transfer' then
    if v_stn.id is null then
      raise exception 'INVALID_STATION: Select a destination station to transfer.';
    end if;
    v_new_status := v_prev_status;
  else
    raise exception 'INVALID_ACTION: Unsupported ticket action %.', p_action;
  end if;

  update public.queue_tickets
  set status = v_new_status,
      called_at = case when v_new_status = 'called' then v_now else called_at end,
      served_at = case when v_new_status = 'being_served' then coalesce(served_at, v_now) else served_at end,
      completed_at = case when v_new_status in ('completed', 'cancelled', 'no_show') then v_now else completed_at end,
      service_station_id = coalesce(v_stn.id, service_station_id),
      station_name = coalesce(v_stn.name, station_name),
      assigned_staff_id = coalesce(v_uid, assigned_staff_id),
      assigned_staff_name = coalesce(v_staff_name, assigned_staff_name),
      notes = coalesce(nullif(btrim(coalesce(p_note, '')), ''), notes)
  where id = v_ticket.id
  returning * into v_ticket;

  insert into public.queue_events (ticket_id, business_id, owner_id, actor_user_id, actor_role, event_type, previous_status, new_status, station_id, note)
  values (v_ticket.id, v_ticket.business_id, v_ticket.owner_id, v_uid, v_role, p_action, v_prev_status, v_new_status, v_ticket.service_station_id, p_note);

  update public.businesses set last_activity_at = v_now where id = v_ticket.business_id;

  return jsonb_build_object('ok', true, 'ticket', to_jsonb(v_ticket));
end;
$$;
revoke all on function public.queue_transition_ticket(uuid, text, uuid, text) from public, anon;
grant execute on function public.queue_transition_ticket(uuid, text, uuid, text) to authenticated;

-- 9.4 Real-Time Queue Dashboard Summary & Analytics RPC (Zero Fake Numbers!)
create or replace function public.queue_get_dashboard_summary(
  p_business_id uuid,
  p_range text default 'today'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'Africa/Kampala')::date;
  v_from_date date;
  v_kpis jsonb;
  v_hourly jsonb;
  v_recent jsonb;
  v_by_service jsonb;
  v_by_staff jsonb;
begin
  if v_uid is null then raise exception 'UNAUTHORIZED: Sign in required.'; end if;
  v_role := private.get_business_role(p_business_id, v_uid);
  if v_role is null and not private.is_platform_admin(v_uid) then
    raise exception 'FORBIDDEN: Access denied to business queue summary.';
  end if;

  v_from_date := case
    when p_range = '7d' then v_today - 6
    when p_range = '30d' then v_today - 29
    when p_range = 'month' then date_trunc('month', v_today)::date
    else v_today
  end;

  select jsonb_build_object(
    'total_customers_today', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day = v_today),
    'currently_waiting', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day = v_today and status in ('waiting', 'called')),
    'being_served', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day = v_today and status = 'being_served'),
    'completed_today', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day = v_today and status = 'completed'),
    'skipped_in_range', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day >= v_from_date and status = 'skipped'),
    'cancelled_in_range', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day >= v_from_date and status = 'cancelled'),
    'no_show_in_range', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day >= v_from_date and status = 'no_show'),
    'served_in_range', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day >= v_from_date and status = 'completed'),
    'total_in_range', (select count(*)::integer from public.queue_tickets where business_id = p_business_id and ticket_day >= v_from_date),
    'avg_wait_minutes', coalesce((
      select round(avg(extract(epoch from (coalesce(served_at, called_at) - created_at)) / 60.0))::integer
      from public.queue_tickets
      where business_id = p_business_id and ticket_day >= v_from_date and coalesce(served_at, called_at) is not null
    ), 0),
    'avg_service_minutes', coalesce((
      select round(avg(extract(epoch from (completed_at - served_at)) / 60.0))::integer
      from public.queue_tickets
      where business_id = p_business_id and ticket_day >= v_from_date and served_at is not null and completed_at is not null
    ), 0),
    'active_stations', (select count(*)::integer from public.service_stations where business_id = p_business_id and is_active = true and status = 'open'),
    'total_stations', (select count(*)::integer from public.service_stations where business_id = p_business_id and is_active = true)
  ) into v_kpis;

  -- Hourly activity distribution (8am to 6pm EAT)
  select coalesce(jsonb_agg(row_to_json(hr) order by hr.hour_num), '[]'::jsonb) into v_hourly
  from (
    select
      h as hour_num,
      case when h < 12 then h::text || 'am' when h = 12 then '12pm' else (h - 12)::text || 'pm' end as label,
      (
        select count(*)::integer
        from public.queue_tickets qt
        where qt.business_id = p_business_id
          and qt.ticket_day >= v_from_date
          and extract(hour from (qt.created_at at time zone 'Africa/Kampala'))::integer = h
      ) as tickets
    from generate_series(8, 18) as h
  ) hr;

  -- Recent queue activity (latest 8)
  select coalesce(jsonb_agg(to_jsonb(rc) order by rc.updated_at desc), '[]'::jsonb) into v_recent
  from (
    select id, ticket_number, customer_name, service_name, station_name, status, priority, created_at, updated_at, public_token
    from public.queue_tickets
    where business_id = p_business_id
    order by updated_at desc
    limit 8
  ) rc;

  -- Service popularity
  select coalesce(jsonb_agg(row_to_json(sv)), '[]'::jsonb) into v_by_service
  from (
    select service_name, count(*)::integer as total, count(*) filter (where status = 'completed')::integer as completed
    from public.queue_tickets
    where business_id = p_business_id and ticket_day >= v_from_date
    group by service_name
    order by total desc
    limit 10
  ) sv;

  -- Staff activity
  select coalesce(jsonb_agg(row_to_json(st)), '[]'::jsonb) into v_by_staff
  from (
    select
      coalesce(assigned_staff_name, 'Unassigned') as staff_name,
      count(*) filter (where status = 'completed')::integer as completed,
      count(*)::integer as handled
    from public.queue_tickets
    where business_id = p_business_id and ticket_day >= v_from_date and assigned_staff_id is not null
    group by coalesce(assigned_staff_name, 'Unassigned')
    order by completed desc
    limit 10
  ) st;

  return jsonb_build_object(
    'server_now', v_now,
    'range', p_range,
    'kpis', v_kpis,
    'hourly', v_hourly,
    'recent', v_recent,
    'by_service', v_by_service,
    'by_staff', v_by_staff
  );
end;
$$;
revoke all on function public.queue_get_dashboard_summary(uuid, text) from public, anon;
grant execute on function public.queue_get_dashboard_summary(uuid, text) to authenticated;

-- 9.5 Revoke & Regenerate Radar Board Display Access Token
create or replace function public.queue_regenerate_display_token(p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
  v_token text;
begin
  if v_uid is null then raise exception 'UNAUTHORIZED: Sign in required.'; end if;
  v_role := private.get_business_role(p_business_id, v_uid);
  if v_role is null or v_role not in ('Owner', 'Manager', 'Display Operator') then
    raise exception 'FORBIDDEN: Only Owner, Manager, or Display Operator can rotate Radar Board tokens.';
  end if;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');
  update public.businesses
  set display_access_token = v_token
  where id = p_business_id;

  insert into public.audit_logs (business_id, actor_id, actor_role, action, entity_type, entity_id, outcome)
  values (p_business_id, v_uid, v_role, 'radar_display_token_rotated', 'business', p_business_id::text, 'success');

  return jsonb_build_object('ok', true, 'display_access_token', v_token);
end;
$$;
revoke all on function public.queue_regenerate_display_token(uuid) from public, anon;
grant execute on function public.queue_regenerate_display_token(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 10. PUBLIC (NO-LOGIN) RPCs — STRICTLY MINIMAL DATA EXPOSURE & RATE LIMITED
-- ----------------------------------------------------------------------------

-- 10.1 Public Business Registration Info (No sensitive data exposed!)
create or replace function public.public_get_registration_info(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_biz record;
  v_services jsonb;
  v_waiting integer;
  v_today date := (now() at time zone 'Africa/Kampala')::date;
begin
  select id, name, logo_url, category, city, public_slug, public_registration_enabled, account_status
  into v_biz
  from public.businesses
  where lower(public_slug) = lower(btrim(coalesce(p_slug, '')))
  limit 1;

  if v_biz.id is null or v_biz.account_status <> 'active' then
    raise exception 'NOT_FOUND: Business queue not found.';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', sc.id,
    'name', sc.name,
    'avg_duration_minutes', sc.avg_duration_minutes,
    'description', sc.description
  ) order by sc.sort_order asc, sc.created_at asc), '[]'::jsonb) into v_services
  from public.service_categories sc
  where sc.business_id = v_biz.id and sc.is_active = true;

  select count(*)::integer into v_waiting
  from public.queue_tickets
  where business_id = v_biz.id and ticket_day = v_today and status = 'waiting';

  return jsonb_build_object(
    'business_name', v_biz.name,
    'logo_url', v_biz.logo_url,
    'category', v_biz.category,
    'city', v_biz.city,
    'public_slug', v_biz.public_slug,
    'public_registration_enabled', v_biz.public_registration_enabled,
    'currently_waiting', v_waiting,
    'services', v_services
  );
end;
$$;
revoke all on function public.public_get_registration_info(text) from public;
grant execute on function public.public_get_registration_info(text) to anon, authenticated;

-- 10.2 Public Customer Self-Registration (Rate-Limited, Unguessable Ticket Token!)
create or replace function public.public_register_customer(
  p_slug text,
  p_name text,
  p_phone text,
  p_service_category_id uuid default null,
  p_notes text default null,
  p_consent boolean default false,
  p_ip_hash text default 'unknown'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_today date := (v_now at time zone 'Africa/Kampala')::date;
  v_biz public.businesses;
  v_recent_hits integer;
  v_clean_name text := btrim(coalesce(p_name, ''));
  v_clean_phone text := btrim(coalesce(p_phone, ''));
  v_cust_id uuid;
  v_svc public.service_categories;
  v_prefix text;
  v_next_seq integer;
  v_ticket_num text;
  v_ticket public.queue_tickets;
  v_pos integer;
begin
  if length(v_clean_name) < 2 then
    raise exception 'INVALID_NAME: Please enter your name.';
  end if;
  if length(v_clean_phone) < 7 then
    raise exception 'INVALID_PHONE: Please enter a valid phone number.';
  end if;

  select * into v_biz
  from public.businesses
  where lower(public_slug) = lower(btrim(coalesce(p_slug, '')))
  for update;

  if v_biz.id is null or v_biz.account_status <> 'active' then
    raise exception 'NOT_FOUND: Business queue not found.';
  end if;

  if not v_biz.public_registration_enabled then
    raise exception 'REGISTRATION_DISABLED: Online self-registration is currently turned off by this business.';
  end if;

  -- Rate limit: max 10 self-registrations per IP hash per 15 minutes per business
  select count(*)::integer into v_recent_hits
  from public.public_registration_rate_limits
  where business_id = v_biz.id
    and ip_hash = coalesce(nullif(btrim(p_ip_hash), ''), 'unknown')
    and created_at >= v_now - interval '15 minutes';

  if v_recent_hits >= 10 then
    raise exception 'RATE_LIMITED: Too many registration attempts. Please wait a few minutes.';
  end if;

  insert into public.public_registration_rate_limits (business_id, ip_hash)
  values (v_biz.id, coalesce(nullif(btrim(p_ip_hash), ''), 'unknown'));

  -- Upsert customer by normalized phone within business
  select id into v_cust_id
  from public.customers
  where business_id = v_biz.id and btrim(phone) = v_clean_phone
  limit 1;

  if v_cust_id is null then
    insert into public.customers (business_id, owner_id, full_name, phone)
    values (v_biz.id, v_biz.owner_id, v_clean_name, v_clean_phone)
    returning id into v_cust_id;
  end if;

  -- Resolve requested service
  if p_service_category_id is not null then
    select * into v_svc from public.service_categories where id = p_service_category_id and business_id = v_biz.id and is_active = true;
  end if;
  if v_svc.id is null then
    select * into v_svc from public.service_categories where business_id = v_biz.id and is_active = true order by sort_order asc limit 1;
  end if;

  v_prefix := upper(coalesce(nullif(btrim(v_svc.code_prefix), ''), nullif(btrim(v_biz.ticket_prefix), ''), 'A'));
  if v_biz.queue_seq_date is distinct from v_today then
    v_next_seq := 1;
  else
    v_next_seq := coalesce(v_biz.queue_daily_seq, 0) + 1;
  end if;

  update public.businesses
  set queue_daily_seq = v_next_seq,
      queue_seq_date = v_today,
      last_activity_at = v_now
  where id = v_biz.id;

  v_ticket_num := v_prefix || lpad(v_next_seq::text, 3, '0');

  insert into public.queue_tickets (
    business_id, owner_id, ticket_day, ticket_number,
    customer_id, customer_name, customer_phone,
    service_category_id, service_name,
    source, priority, status, notes, consent_given
  ) values (
    v_biz.id, v_biz.owner_id, v_today, v_ticket_num,
    v_cust_id, v_clean_name, v_clean_phone,
    v_svc.id, coalesce(v_svc.name, 'General Service'),
    'public_qr', 0, 'waiting', nullif(btrim(coalesce(p_notes, '')), ''), coalesce(p_consent, false)
  )
  returning * into v_ticket;

  insert into public.queue_events (ticket_id, business_id, owner_id, actor_role, event_type, previous_status, new_status, note)
  values (v_ticket.id, v_biz.id, v_biz.owner_id, 'public_qr', 'registered', null, 'waiting', 'Registered via public QR');

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (v_biz.id, v_biz.owner_id, 'Queue', 'QR Check-In: ' || v_ticket_num, v_clean_name || ' checked in via QR code for ' || coalesce(v_svc.name, 'General Service') || '.');

  select count(*)::integer into v_pos
  from public.queue_tickets
  where business_id = v_biz.id
    and ticket_day = v_today
    and status = 'waiting'
    and created_at <= v_ticket.created_at;

  -- Return ONLY safe public fields (NO internal DB UUIDs!)
  return jsonb_build_object(
    'business_name', v_biz.name,
    'ticket_number', v_ticket.ticket_number,
    'public_token', v_ticket.public_token,
    'service_name', v_ticket.service_name,
    'status', v_ticket.status,
    'queue_position', v_pos,
    'created_at', v_ticket.created_at
  );
end;
$$;
revoke all on function public.public_register_customer(text, text, text, uuid, text, boolean, text) from public;
grant execute on function public.public_register_customer(text, text, text, uuid, text, boolean, text) to anon, authenticated;

-- 10.3 Public Ticket Tracking (Unguessable Token Only — ZERO Private PII!)
create or replace function public.public_get_ticket_status(p_public_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_t record;
  v_ahead integer := 0;
begin
  select
    qt.ticket_number,
    qt.service_name,
    qt.station_name,
    qt.status,
    qt.ticket_day,
    qt.priority,
    qt.created_at,
    qt.called_at,
    qt.served_at,
    qt.completed_at,
    qt.business_id,
    b.name as business_name,
    b.logo_url as business_logo
  into v_t
  from public.queue_tickets qt
  join public.businesses b on b.id = qt.business_id
  where qt.public_token = btrim(coalesce(p_public_token, ''))
  limit 1;

  if v_t.ticket_number is null then
    raise exception 'NOT_FOUND: Ticket not found.';
  end if;

  if v_t.status = 'waiting' then
    select count(*)::integer into v_ahead
    from public.queue_tickets
    where business_id = v_t.business_id
      and ticket_day = v_t.ticket_day
      and status = 'waiting'
      and (priority > v_t.priority or (priority = v_t.priority and created_at < v_t.created_at));
  end if;

  return jsonb_build_object(
    'business_name', v_t.business_name,
    'business_logo', v_t.business_logo,
    'ticket_number', v_t.ticket_number,
    'service_name', v_t.service_name,
    'station_name', v_t.station_name,
    'status', v_t.status,
    'people_ahead', v_ahead,
    'created_at', v_t.created_at,
    'called_at', v_t.called_at,
    'served_at', v_t.served_at,
    'completed_at', v_t.completed_at,
    'server_now', now()
  );
end;
$$;
revoke all on function public.public_get_ticket_status(text) from public;
grant execute on function public.public_get_ticket_status(text) to anon, authenticated;

-- 10.4 Public Radar Board Display (Revocable Display Token — ZERO Customer PII!)
create or replace function public.public_get_radar_board(
  p_slug text,
  p_display_token text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_biz public.businesses;
  v_today date := (now() at time zone 'Africa/Kampala')::date;
  v_serving jsonb;
  v_called jsonb;
  v_upcoming jsonb;
  v_summary jsonb;
begin
  select * into v_biz
  from public.businesses
  where lower(public_slug) = lower(btrim(coalesce(p_slug, '')))
  limit 1;

  if v_biz.id is null or v_biz.account_status <> 'active' then
    raise exception 'NOT_FOUND: Display board not found.';
  end if;

  if v_biz.display_access_token is null or btrim(coalesce(p_display_token, '')) <> v_biz.display_access_token then
    raise exception 'FORBIDDEN: Invalid or revoked Radar Board display access token.';
  end if;

  -- NEVER select customer_phone, customer_name (or only first name/ticket #), email, or notes!
  select coalesce(jsonb_agg(jsonb_build_object(
    'ticket_number', qt.ticket_number,
    'service_name', qt.service_name,
    'station_name', coalesce(qt.station_name, 'Service Desk'),
    'status', qt.status,
    'updated_at', qt.updated_at
  ) order by qt.updated_at desc), '[]'::jsonb) into v_serving
  from public.queue_tickets qt
  where qt.business_id = v_biz.id and qt.ticket_day = v_today and qt.status = 'being_served';

  select coalesce(jsonb_agg(jsonb_build_object(
    'ticket_number', qt.ticket_number,
    'service_name', qt.service_name,
    'station_name', coalesce(qt.station_name, 'Service Desk'),
    'called_at', qt.called_at
  ) order by qt.called_at desc), '[]'::jsonb) into v_called
  from (
    select ticket_number, service_name, station_name, called_at
    from public.queue_tickets
    where business_id = v_biz.id and ticket_day = v_today and status = 'called'
    order by called_at desc
    limit 6
  ) qt;

  select coalesce(jsonb_agg(jsonb_build_object(
    'ticket_number', qt.ticket_number,
    'service_name', qt.service_name,
    'priority', qt.priority
  ) order by qt.priority desc, qt.created_at asc), '[]'::jsonb) into v_upcoming
  from (
    select ticket_number, service_name, priority, created_at
    from public.queue_tickets
    where business_id = v_biz.id and ticket_day = v_today and status = 'waiting'
    order by priority desc, created_at asc
    limit greatest(1, least(coalesce(v_biz.display_upcoming_limit, 6), 20))
  ) qt;

  select jsonb_build_object(
    'waiting_count', (select count(*)::integer from public.queue_tickets where business_id = v_biz.id and ticket_day = v_today and status = 'waiting'),
    'serving_count', (select count(*)::integer from public.queue_tickets where business_id = v_biz.id and ticket_day = v_today and status = 'being_served'),
    'completed_today', (select count(*)::integer from public.queue_tickets where business_id = v_biz.id and ticket_day = v_today and status = 'completed')
  ) into v_summary;

  return jsonb_build_object(
    'business_name', v_biz.name,
    'logo_url', v_biz.logo_url,
    'theme', v_biz.display_theme,
    'show_stations', v_biz.display_show_stations,
    'sound_enabled', v_biz.display_sound_enabled,
    'announcement', v_biz.display_announcement,
    'serving', v_serving,
    'recently_called', v_called,
    'upcoming', v_upcoming,
    'summary', v_summary,
    'server_now', now()
  );
end;
$$;
revoke all on function public.public_get_radar_board(text, text) from public;
grant execute on function public.public_get_radar_board(text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 11. ROW-LEVEL SECURITY ON ALL NEW QUEUE TABLES
-- ----------------------------------------------------------------------------
alter table public.service_categories enable row level security;
alter table public.service_stations enable row level security;
alter table public.queue_tickets enable row level security;
alter table public.queue_events enable row level security;
alter table public.public_registration_rate_limits enable row level security;

-- service_categories
drop policy if exists "service_categories_select_member" on public.service_categories;
create policy "service_categories_select_member" on public.service_categories
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())));

drop policy if exists "service_categories_write_mgr" on public.service_categories;
drop policy if exists "service_categories_insert_mgr" on public.service_categories;
create policy "service_categories_insert_mgr" on public.service_categories
  for insert to authenticated
  with check (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'));
drop policy if exists "service_categories_update_mgr" on public.service_categories;
create policy "service_categories_update_mgr" on public.service_categories
  for update to authenticated
  using (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'))
  with check (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'));
drop policy if exists "service_categories_delete_mgr" on public.service_categories;
create policy "service_categories_delete_mgr" on public.service_categories
  for delete to authenticated
  using (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'));

-- service_stations
drop policy if exists "service_stations_select_member" on public.service_stations;
create policy "service_stations_select_member" on public.service_stations
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())));

drop policy if exists "service_stations_write_mgr" on public.service_stations;
drop policy if exists "service_stations_insert_mgr" on public.service_stations;
create policy "service_stations_insert_mgr" on public.service_stations
  for insert to authenticated
  with check (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'));
drop policy if exists "service_stations_update_mgr" on public.service_stations;
create policy "service_stations_update_mgr" on public.service_stations
  for update to authenticated
  using (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'))
  with check (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'));
drop policy if exists "service_stations_delete_mgr" on public.service_stations;
create policy "service_stations_delete_mgr" on public.service_stations
  for delete to authenticated
  using (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager'));

-- queue_tickets: Read for members; all state changes strictly via atomic RPCs!
drop policy if exists "queue_tickets_select_member" on public.queue_tickets;
create policy "queue_tickets_select_member" on public.queue_tickets
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())));

-- queue_events: Read-only audit trail for members
drop policy if exists "queue_events_select_member" on public.queue_events;
create policy "queue_events_select_member" on public.queue_events
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())));

-- Extend businesses & customers SELECT/UPDATE so active team members can work in their business
drop policy if exists "businesses_select_own" on public.businesses;
drop policy if exists "businesses_select_member" on public.businesses;
create policy "businesses_select_member" on public.businesses
  for select to authenticated
  using (private.is_business_member(id, (select auth.uid())));

drop policy if exists "customers_select_own" on public.customers;
drop policy if exists "customers_select_member" on public.customers;
create policy "customers_select_member" on public.customers
  for select to authenticated
  using (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager', 'Receptionist', 'Service Staff', 'Salesperson', 'Accountant'));

drop policy if exists "customers_insert_own" on public.customers;
drop policy if exists "customers_insert_member" on public.customers;
create policy "customers_insert_member" on public.customers
  for insert to authenticated
  with check (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager', 'Receptionist', 'Service Staff', 'Salesperson'));

drop policy if exists "customers_update_own" on public.customers;
drop policy if exists "customers_update_member" on public.customers;
create policy "customers_update_member" on public.customers
  for update to authenticated
  using (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager', 'Receptionist'))
  with check (private.get_business_role(business_id, (select auth.uid())) in ('Owner', 'Manager', 'Receptionist'));

-- Explicit least-privilege grants
revoke insert, update, delete on public.queue_tickets from anon, authenticated;
revoke insert, update, delete on public.queue_events from anon, authenticated;
revoke all on public.public_registration_rate_limits from anon, authenticated;

grant select, insert, update, delete on public.service_categories to authenticated;
grant select, insert, update, delete on public.service_stations to authenticated;
grant select on public.queue_tickets to authenticated;
grant select on public.queue_events to authenticated;
