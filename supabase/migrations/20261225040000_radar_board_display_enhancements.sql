-- Add safe public Radar Board presentation metadata without exposing customer PII.
alter table public.businesses
  add column if not exists display_show_staff boolean not null default false;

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

  -- The display endpoint deliberately omits customer names, phone numbers, emails and notes.
  select coalesce(jsonb_agg(jsonb_build_object(
    'ticket_number', qt.ticket_number,
    'service_name', qt.service_name,
    'station_name', coalesce(qt.station_name, 'Service Desk'),
    'staff_name', case when v_biz.display_show_staff then qt.assigned_staff_name else null end,
    'status', qt.status,
    'called_at', qt.called_at,
    'updated_at', qt.updated_at
  ) order by qt.updated_at desc), '[]'::jsonb) into v_serving
  from public.queue_tickets qt
  where qt.business_id = v_biz.id and qt.ticket_day = v_today and qt.status = 'being_served';

  select coalesce(jsonb_agg(jsonb_build_object(
    'ticket_number', qt.ticket_number,
    'service_name', qt.service_name,
    'station_name', coalesce(qt.station_name, 'Service Desk'),
    'staff_name', case when v_biz.display_show_staff then qt.assigned_staff_name else null end,
    'status', 'called',
    'called_at', qt.called_at
  ) order by qt.called_at desc), '[]'::jsonb) into v_called
  from (
    select ticket_number, service_name, station_name, assigned_staff_name, called_at
    from public.queue_tickets
    where business_id = v_biz.id and ticket_day = v_today and status = 'called'
    order by called_at desc
    limit 6
  ) qt;

  select coalesce(jsonb_agg(jsonb_build_object(
    'ticket_number', qt.ticket_number,
    'service_name', qt.service_name,
    'station_name', coalesce(qt.station_name, 'Service Desk'),
    'priority', qt.priority
  ) order by qt.priority desc, qt.created_at asc), '[]'::jsonb) into v_upcoming
  from (
    select ticket_number, service_name, station_name, priority, created_at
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
    'show_staff', v_biz.display_show_staff,
    'sound_enabled', v_biz.display_sound_enabled,
    'announcement', v_biz.display_announcement,
    'station_names', (select coalesce(jsonb_agg(name order by sort_order), '[]'::jsonb) from public.service_stations where business_id = v_biz.id and is_active),
    'service_names', (select coalesce(jsonb_agg(name order by sort_order), '[]'::jsonb) from public.service_categories where business_id = v_biz.id and is_active),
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
