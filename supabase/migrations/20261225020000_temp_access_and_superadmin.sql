-- ============================================================================
-- STRIZH Orders — 48-Hour Payment Verification Access System & Superadmin
-- Migration 03:
--   1. platform_admins             (strict backend Superadmin RBAC, no self-reg)
--   2. subscription_plans          (single source of truth + grandfathering)
--   3. businesses extensions       (account_status, suspension metadata)
--   4. subscriptions extensions    (started_at, expires_at, grandfathered limits)
--   5. subscription_payments ext   (manual verification, unique ref, grant link)
--   6. temporary_access_grants     (48h grants, max 1 active, 5/mo Kampala)
--   7. audit_logs immutability     (append-only + admin columns)
--   8. support_tickets & messages  (internal notes strictly hidden by RLS)
--   9. platform_settings           (validated global SaaS configuration)
--  10. Atomic RPCs & live entitlement enforcement across all tables
-- ============================================================================

-- Ensure private schema exists for internal security helpers
create schema if not exists private;
revoke all on schema private from public;

-- ----------------------------------------------------------------------------
-- 1. PLATFORM ADMINS (No self-registration; backend-only RBAC)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default 'STRIZH Administrator',
  role text not null default 'superadmin' check (role in ('superadmin', 'billing_admin', 'support_admin')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  mfa_required boolean not null default false,
  last_login_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_platform_admins_user_id on public.platform_admins (user_id);
create index if not exists idx_platform_admins_status on public.platform_admins (status);

drop trigger if exists trg_platform_admins_updated_at on public.platform_admins;
create trigger trg_platform_admins_updated_at before update on public.platform_admins
  for each row execute function public.set_updated_at();

-- Helper: Check if user is an active platform administrator
create or replace function private.is_platform_admin(
  p_user_id uuid default auth.uid(),
  p_allowed_roles text[] default array['superadmin', 'billing_admin', 'support_admin']
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.platform_admins pa
    where pa.user_id = coalesce(p_user_id, auth.uid())
      and pa.status = 'active'
      and pa.role = any(p_allowed_roles)
  );
$$;
revoke all on function private.is_platform_admin(uuid, text[]) from public;

-- Helper: Require active platform administrator (raises exception if unauthorized)
create or replace function private.require_platform_admin(
  p_allowed_roles text[] default array['superadmin', 'billing_admin', 'support_admin']
)
returns public.platform_admins
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED: Authentication required.';
  end if;

  select * into v_admin
  from public.platform_admins
  where user_id = auth.uid()
    and status = 'active'
    and role = any(p_allowed_roles)
  limit 1;

  if v_admin.id is null then
    raise exception 'FORBIDDEN: Platform administrator authorization required.';
  end if;

  return v_admin;
end;
$$;
revoke all on function private.require_platform_admin(text[]) from public;

-- Helper: Check if user is owner or active staff member of a business
create or replace function private.is_business_member(
  p_business_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.businesses b
    where b.id = p_business_id
      and b.owner_id = coalesce(p_user_id, auth.uid())
  )
  or exists (
    select 1
    from public.team_members tm
    where tm.business_id = p_business_id
      and tm.member_user_id = coalesce(p_user_id, auth.uid())
      and tm.status = 'Active'
  );
$$;
revoke all on function private.is_business_member(uuid, uuid) from public;

-- ----------------------------------------------------------------------------
-- 2. SUBSCRIPTION PLANS (Single Source of Truth)
-- ----------------------------------------------------------------------------
create table if not exists public.subscription_plans (
  code text primary key,
  name text not null,
  short_name text not null,
  tagline text not null default '',
  price_ugx bigint not null default 0 check (price_ugx >= 0),
  billing_duration_days integer not null default 30 check (billing_duration_days > 0),
  max_products integer check (max_products is null or max_products >= 0),
  max_customers integer check (max_customers is null or max_customers >= 0),
  max_monthly_orders integer check (max_monthly_orders is null or max_monthly_orders >= 0),
  max_team_members integer not null default 1 check (max_team_members >= 1),
  can_export boolean not null default false,
  has_advanced_reports boolean not null default false,
  has_staff_roles boolean not null default false,
  has_audit_logs boolean not null default false,
  has_priority_support boolean not null default false,
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  apply_changes_to_existing boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_subscription_plans_updated_at on public.subscription_plans;
create trigger trg_subscription_plans_updated_at before update on public.subscription_plans
  for each row execute function public.set_updated_at();

insert into public.subscription_plans (
  code, name, short_name, tagline, price_ugx, billing_duration_days,
  max_products, max_customers, max_monthly_orders, max_team_members,
  can_export, has_advanced_reports, has_staff_roles, has_audit_logs, has_priority_support,
  features, is_active, sort_order
) values
(
  'free', 'Free Plan', 'Free', 'For beginners testing the platform.', 0, 30,
  10, 30, 20, 1,
  false, false, false, false, false,
  '["Up to 10 products","Up to 30 customers","20 orders / month","Record payments & track deliveries","WhatsApp order & invoice sharing","Basic sales & order summaries","Owner account only"]'::jsonb,
  true, 1
),
(
  'starter', 'Starter Plan', 'Starter', 'For individual sellers managing regular orders.', 10000, 30,
  null, null, 200, 1,
  true, true, false, false, false,
  '["Unlimited products","Unlimited customers","200 orders / month","PDF & CSV report exports","Sales by source & payment breakdown","Outstanding balances & top products","Full searchable order history"]'::jsonb,
  true, 2
),
(
  'business', 'Business Plan', 'Business', 'For established sellers with higher order volumes and staff.', 25000, 30,
  null, null, null, 5,
  true, true, true, true, true,
  '["Unlimited orders, products & customers","Up to 5 staff accounts (Owner, Manager, Salesperson, Accountant)","Staff accountability & audit logs","Full analytics, PDF & CSV exports","Advanced delivery assignment & tracking","Priority support"]'::jsonb,
  true, 3
)
on conflict (code) do nothing;

-- ----------------------------------------------------------------------------
-- 3. PLATFORM SETTINGS (Singleton Configuration)
-- ----------------------------------------------------------------------------
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  platform_name text not null default 'STRIZH Orders',
  support_email text not null default 'support@strizhorders.com',
  default_currency text not null default 'UGX',
  default_timezone text not null default 'Africa/Kampala',
  temp_access_duration_hours integer not null default 48 check (temp_access_duration_hours between 1 and 168),
  temp_access_monthly_limit integer not null default 5 check (temp_access_monthly_limit between 0 and 20),
  grace_period_days integer not null default 3 check (grace_period_days between 0 and 30),
  payment_instructions text not null default 'Pay via MTN Mobile Money, Airtel Money, or Bank Transfer, then enter your official Transaction Reference below. Eligible businesses receive 48 hours of temporary paid access while our team verifies your transaction.',
  notify_on_payment_submit boolean not null default true,
  notify_on_temp_expiry boolean not null default true,
  maintenance_mode boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

drop trigger if exists trg_platform_settings_updated_at on public.platform_settings;
create trigger trg_platform_settings_updated_at before update on public.platform_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. EXTEND BUSINESSES (Suspension & Activity Tracking — Never Deletes Data)
-- ----------------------------------------------------------------------------
alter table public.businesses
  add column if not exists account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_reason text,
  add column if not exists suspended_by uuid references auth.users(id) on delete set null,
  add column if not exists last_activity_at timestamptz not null default now();

create index if not exists idx_businesses_account_status on public.businesses (account_status);

-- ----------------------------------------------------------------------------
-- 5. EXTEND SUBSCRIPTIONS (Strict Paid Period vs Temporary Access Separation)
-- ----------------------------------------------------------------------------
alter table public.subscriptions
  drop constraint if exists subscriptions_plan_code_check;

alter table public.subscriptions
  add column if not exists started_at timestamptz,
  add column if not exists expires_at timestamptz,
  add column if not exists max_products integer,
  add column if not exists max_customers integer,
  add column if not exists max_team_members integer not null default 1,
  add column if not exists can_export boolean not null default false,
  add column if not exists has_advanced_reports boolean not null default false,
  add column if not exists has_staff_roles boolean not null default false,
  add column if not exists has_audit_logs boolean not null default false,
  add column if not exists has_priority_support boolean not null default false,
  add column if not exists last_verified_payment_id uuid;

-- Backfill limits on existing subscription rows from subscription_plans
update public.subscriptions s
set
  max_products = p.max_products,
  max_customers = p.max_customers,
  monthly_order_limit = p.max_monthly_orders,
  max_team_members = p.max_team_members,
  can_export = p.can_export,
  has_advanced_reports = p.has_advanced_reports,
  has_staff_roles = p.has_staff_roles,
  has_audit_logs = p.has_audit_logs,
  has_priority_support = p.has_priority_support
from public.subscription_plans p
where s.plan_code = p.code
  and s.max_products is null
  and s.plan_code = 'free';

-- Add FK from subscriptions.plan_code -> subscription_plans.code
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_subscriptions_plan_code'
  ) then
    alter table public.subscriptions
      add constraint fk_subscriptions_plan_code
      foreign key (plan_code) references public.subscription_plans(code);
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 6. EXTEND SUBSCRIPTION PAYMENTS (Manual Verification + Temporary Grant Link)
-- ----------------------------------------------------------------------------
alter table public.subscription_payments
  add column if not exists plan_code text not null default 'starter' references public.subscription_plans(code),
  add column if not exists expected_amount_ugx bigint not null default 0 check (expected_amount_ugx >= 0),
  add column if not exists submitted_amount_ugx bigint not null default 0 check (submitted_amount_ugx >= 0),
  add column if not exists evidence_url text,
  add column if not exists verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'expired', 'refunded')),
  add column if not exists submitted_at timestamptz not null default now(),
  add column if not exists submitted_by_user_id uuid references auth.users(id) on delete set null,
  add column if not exists verified_at timestamptz,
  add column if not exists verified_by_admin_id uuid references auth.users(id) on delete set null,
  add column if not exists rejection_reason text,
  add column if not exists info_request_note text,
  add column if not exists temporary_access_granted boolean not null default false,
  add column if not exists temporary_access_grant_id uuid,
  add column if not exists notes text;

create index if not exists idx_sub_payments_verification_status on public.subscription_payments (verification_status, submitted_at desc);
create index if not exists idx_sub_payments_plan_code on public.subscription_payments (plan_code);
create index if not exists idx_sub_payments_verified_at on public.subscription_payments (verified_at desc);

-- Enforce globally unique non-empty transaction reference (normalized uppercase trimmed)
create unique index if not exists idx_sub_payments_unique_ref
  on public.subscription_payments (upper(btrim(reference)))
  where reference is not null and btrim(reference) <> '';

-- ----------------------------------------------------------------------------
-- 7. TEMPORARY ACCESS GRANTS (48-Hour Access, Max 1 Active, 5/Month Kampala)
-- ----------------------------------------------------------------------------
create table if not exists public.temporary_access_grants (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  payment_id uuid not null unique references public.subscription_payments(id) on delete cascade,
  plan_code text not null references public.subscription_plans(code),
  granted_by_user_id uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'expired', 'revoked', 'converted')),
  revoked_at timestamptz,
  revoked_by_admin_id uuid references auth.users(id) on delete set null,
  revoked_reason text,
  converted_at timestamptz,
  notified_nearing_expiry boolean not null default false,
  notified_expired boolean not null default false,
  created_at timestamptz not null default now(),
  constraint chk_temp_grant_48h check (expires_at = granted_at + interval '48 hours')
);

create index if not exists idx_temp_grants_business_granted on public.temporary_access_grants (business_id, granted_at desc);
create index if not exists idx_temp_grants_status_expires on public.temporary_access_grants (status, expires_at);
create index if not exists idx_temp_grants_owner_id on public.temporary_access_grants (owner_id);
create index if not exists idx_temp_grants_plan_code on public.temporary_access_grants (plan_code);

-- Database-level guarantee: NEVER more than one active temporary grant per business
create unique index if not exists idx_temp_grants_one_active_per_biz
  on public.temporary_access_grants (business_id)
  where status = 'active';

-- Link subscription_payments.temporary_access_grant_id -> temporary_access_grants.id
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_sub_payments_temp_grant'
  ) then
    alter table public.subscription_payments
      add constraint fk_sub_payments_temp_grant
      foreign key (temporary_access_grant_id) references public.temporary_access_grants(id) on delete set null;
  end if;
end $$;

create index if not exists idx_sub_payments_temp_grant_id on public.subscription_payments (temporary_access_grant_id);

-- ----------------------------------------------------------------------------
-- 8. AUDIT LOGS — IMMUTABLE + ADMIN GOVERNANCE COLUMNS
-- ----------------------------------------------------------------------------
alter table public.audit_logs
  alter column owner_id drop not null;

alter table public.audit_logs
  add column if not exists actor_role text not null default 'user',
  add column if not exists target_user_id uuid references auth.users(id) on delete set null,
  add column if not exists reason text,
  add column if not exists outcome text not null default 'success' check (outcome in ('success', 'denied', 'failed'));

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs (action);

-- Enforce strict immutability: nobody (not even admins) may UPDATE or DELETE audit logs
create or replace function public.prevent_audit_log_mutation()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  raise exception 'AUDIT_LOG_IMMUTABLE: Audit logs are immutable and cannot be modified or deleted.';
end;
$$;

drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row execute function public.prevent_audit_log_mutation();

-- ----------------------------------------------------------------------------
-- 9. SUPPORT CENTRE (Tickets + Messages with Admin-Only Internal Notes)
-- ----------------------------------------------------------------------------
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_by_user_id uuid references auth.users(id) on delete set null,
  subject text not null,
  category text not null default 'General' check (category in ('General', 'Billing', 'Technical', 'Account', 'Feature Request')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'waiting_customer', 'resolved', 'closed')),
  assigned_admin_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_business_id on public.support_tickets (business_id);
create index if not exists idx_support_tickets_status on public.support_tickets (status, created_at desc);
create index if not exists idx_support_tickets_assigned on public.support_tickets (assigned_admin_id);

drop trigger if exists trg_support_tickets_updated_at on public.support_tickets;
create trigger trg_support_tickets_updated_at before update on public.support_tickets
  for each row execute function public.set_updated_at();

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  sender_user_id uuid references auth.users(id) on delete set null,
  sender_role text not null default 'customer' check (sender_role in ('customer', 'admin')),
  body text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_messages_ticket_id on public.support_ticket_messages (ticket_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 10. AFRICA/KAMPALA CALENDAR MONTH BOUNDARIES (UTC-Stored, Timezone-Safe)
-- ----------------------------------------------------------------------------
create or replace function public.kampala_month_bounds(p_at timestamptz default now())
returns table (month_start timestamptz, month_end timestamptz, month_label text)
language sql
immutable
set search_path = ''
as $$
  select
    (date_trunc('month', p_at at time zone 'Africa/Kampala') at time zone 'Africa/Kampala') as month_start,
    ((date_trunc('month', p_at at time zone 'Africa/Kampala') + interval '1 month') at time zone 'Africa/Kampala') as month_end,
    to_char(p_at at time zone 'Africa/Kampala', 'FMMonth YYYY') as month_label;
$$;

-- ----------------------------------------------------------------------------
-- 11. EFFECTIVE ENTITLEMENT RESOLVER (Priority: 1. Paid -> 2. Active Temp -> 3. Free)
--     Enforces expiration in REAL TIME without depending on any cron job!
-- ----------------------------------------------------------------------------
create or replace function public.get_effective_entitlements(
  p_business_id uuid,
  p_now timestamptz default now()
)
returns table (
  effective_plan_code text,
  effective_plan_name text,
  access_source text,
  is_temporary boolean,
  temp_grant_id uuid,
  temp_granted_at timestamptz,
  temp_expires_at timestamptz,
  paid_plan_code text,
  paid_status text,
  paid_started_at timestamptz,
  paid_expires_at timestamptz,
  max_products integer,
  max_customers integer,
  max_monthly_orders integer,
  max_team_members integer,
  can_export boolean,
  has_advanced_reports boolean,
  has_staff_roles boolean,
  has_audit_logs boolean,
  has_priority_support boolean,
  server_now timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_sub public.subscriptions;
  v_grant public.temporary_access_grants;
  v_plan public.subscription_plans;
  v_free public.subscription_plans;
  v_now timestamptz := coalesce(p_now, now());
begin
  -- Enforce workspace isolation when called directly via API (triggers run with pg_trigger_depth() > 0)
  if auth.uid() is not null and pg_trigger_depth() = 0 then
    if not private.is_business_member(p_business_id, auth.uid()) and not private.is_platform_admin(auth.uid()) then
      raise exception 'FORBIDDEN: Access denied to business entitlements.';
    end if;
    -- Never allow authenticated clients to spoof p_now
    v_now := now();
  end if;

  select * into v_free from public.subscription_plans where code = 'free' limit 1;
  select * into v_sub from public.subscriptions where business_id = p_business_id limit 1;

  -- Priority 1: Valid actual paid subscription (started via admin approval & unexpired)
  if v_sub.id is not null
     and v_sub.plan_code <> 'free'
     and v_sub.status = 'active'
     and v_sub.started_at is not null
     and (v_sub.expires_at is null or v_sub.expires_at > v_now)
  then
    select * into v_plan from public.subscription_plans where code = v_sub.plan_code limit 1;
    return query select
      v_sub.plan_code,
      coalesce(v_sub.plan_name, v_plan.name, 'Paid Plan'),
      'paid_subscription'::text,
      false,
      null::uuid,
      null::timestamptz,
      null::timestamptz,
      v_sub.plan_code,
      v_sub.status,
      v_sub.started_at,
      v_sub.expires_at,
      coalesce(v_sub.max_products, v_plan.max_products),
      coalesce(v_sub.max_customers, v_plan.max_customers),
      coalesce(v_sub.monthly_order_limit, v_plan.max_monthly_orders),
      coalesce(v_sub.max_team_members, v_plan.max_team_members, 1),
      coalesce(v_sub.can_export, v_plan.can_export, false),
      coalesce(v_sub.has_advanced_reports, v_plan.has_advanced_reports, false),
      coalesce(v_sub.has_staff_roles, v_plan.has_staff_roles, false),
      coalesce(v_sub.has_audit_logs, v_plan.has_audit_logs, false),
      coalesce(v_sub.has_priority_support, v_plan.has_priority_support, false),
      v_now;
    return;
  end if;

  -- Priority 2: Valid active temporary access grant (real-time expiry check: expires_at > v_now)
  select g.* into v_grant
  from public.temporary_access_grants g
  join public.subscription_payments sp on sp.id = g.payment_id
  where g.business_id = p_business_id
    and g.status = 'active'
    and g.granted_at <= v_now
    and g.expires_at > v_now
    and sp.verification_status = 'pending'
  order by g.granted_at desc
  limit 1;

  if v_grant.id is not null then
    select * into v_plan from public.subscription_plans where code = v_grant.plan_code limit 1;
    if v_plan.code is not null then
      return query select
        v_plan.code,
        v_plan.name,
        'temporary_access'::text,
        true,
        v_grant.id,
        v_grant.granted_at,
        v_grant.expires_at,
        coalesce(v_sub.plan_code, 'free'),
        coalesce(v_sub.status, 'active'),
        v_sub.started_at,
        v_sub.expires_at,
        v_plan.max_products,
        v_plan.max_customers,
        v_plan.max_monthly_orders,
        v_plan.max_team_members,
        v_plan.can_export,
        v_plan.has_advanced_reports,
        v_plan.has_staff_roles,
        v_plan.has_audit_logs,
        v_plan.has_priority_support,
        v_now;
      return;
    end if;
  end if;

  -- Priority 3: Free-plan entitlements
  return query select
    'free'::text,
    coalesce(v_free.name, 'Free Plan'),
    'free'::text,
    false,
    null::uuid,
    null::timestamptz,
    null::timestamptz,
    coalesce(v_sub.plan_code, 'free'),
    coalesce(v_sub.status, 'active'),
    v_sub.started_at,
    v_sub.expires_at,
    coalesce(v_free.max_products, 10),
    coalesce(v_free.max_customers, 30),
    coalesce(v_free.max_monthly_orders, 20),
    coalesce(v_free.max_team_members, 1),
    coalesce(v_free.can_export, false),
    coalesce(v_free.has_advanced_reports, false),
    coalesce(v_free.has_staff_roles, false),
    coalesce(v_free.has_audit_logs, false),
    coalesce(v_free.has_priority_support, false),
    v_now;
end;
$$;
revoke all on function public.get_effective_entitlements(uuid, timestamptz) from public;
grant execute on function public.get_effective_entitlements(uuid, timestamptz) to authenticated;

-- ----------------------------------------------------------------------------
-- 12. UPDATE EXISTING PLAN LIMIT TRIGGERS TO USE REAL-TIME EFFECTIVE ENTITLEMENTS
-- ----------------------------------------------------------------------------
create or replace function public.enforce_product_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ent record;
  v_count integer;
begin
  select max_products, effective_plan_name into v_ent
  from public.get_effective_entitlements(new.business_id, now())
  limit 1;

  if v_ent.max_products is not null then
    select count(*) into v_count
    from public.products
    where business_id = new.business_id and is_archived = false;

    if v_count >= v_ent.max_products then
      raise exception 'PLAN_LIMIT_PRODUCTS: Your % allows up to % products. Upgrade to Starter for unlimited products.', v_ent.effective_plan_name, v_ent.max_products;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.enforce_customer_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ent record;
  v_count integer;
begin
  select max_customers, effective_plan_name into v_ent
  from public.get_effective_entitlements(new.business_id, now())
  limit 1;

  if v_ent.max_customers is not null then
    select count(*) into v_count
    from public.customers
    where business_id = new.business_id;

    if v_count >= v_ent.max_customers then
      raise exception 'PLAN_LIMIT_CUSTOMERS: Your % allows up to % customers. Upgrade to Starter for unlimited customers.', v_ent.effective_plan_name, v_ent.max_customers;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.enforce_monthly_order_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ent record;
  v_bounds record;
  v_count integer;
begin
  select max_monthly_orders, effective_plan_name into v_ent
  from public.get_effective_entitlements(new.business_id, now())
  limit 1;

  if v_ent.max_monthly_orders is not null then
    select month_start, month_end into v_bounds from public.kampala_month_bounds(now());

    select count(*) into v_count
    from public.orders
    where business_id = new.business_id
      and created_at >= v_bounds.month_start
      and created_at < v_bounds.month_end;

    if v_count >= v_ent.max_monthly_orders then
      raise exception 'PLAN_LIMIT_ORDERS: You have reached your monthly order limit (% / %). Upgrade your plan to create more orders.', v_count, v_ent.max_monthly_orders;
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.enforce_team_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_ent record;
  v_count integer;
begin
  if new.role = 'Owner' then
    return new;
  end if;

  select max_team_members into v_ent
  from public.get_effective_entitlements(new.business_id, now())
  limit 1;

  select count(*) into v_count
  from public.team_members
  where business_id = new.business_id and status <> 'Disabled';

  if v_count >= coalesce(v_ent.max_team_members, 1) then
    raise exception 'PLAN_LIMIT_TEAM: Your current plan allows up to % team account(s). Upgrade to Business Plan for up to 5 staff accounts.', coalesce(v_ent.max_team_members, 1);
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 13. EXPIRATION & NEARING-EXPIRY MAINTENANCE FUNCTION (Idempotent, Deduped)
-- ----------------------------------------------------------------------------
create or replace function public.expire_due_temporary_grants(
  p_business_id uuid default null,
  p_now timestamptz default now()
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := coalesce(p_now, now());
  v_grant record;
  v_expired_count integer := 0;
begin
  -- 1. Expire grants where expires_at <= v_now
  for v_grant in
    select g.*, p.name as plan_name
    from public.temporary_access_grants g
    join public.subscription_plans p on p.code = g.plan_code
    where g.status = 'active'
      and g.expires_at <= v_now
      and (p_business_id is null or g.business_id = p_business_id)
    for update of g skip locked
  loop
    update public.temporary_access_grants
    set status = 'expired',
        notified_expired = true
    where id = v_grant.id;

    insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome, metadata)
    values (
      v_grant.business_id,
      v_grant.owner_id,
      null,
      'system',
      'temporary_access_expired',
      'temporary_access_grant',
      v_grant.id::text,
      '48-hour temporary verification access elapsed while payment remained pending.',
      'success',
      jsonb_build_object('payment_id', v_grant.payment_id, 'plan_code', v_grant.plan_code, 'expires_at', v_grant.expires_at)
    );

    if not v_grant.notified_expired then
      insert into public.notifications (business_id, owner_id, category, title, message)
      values (
        v_grant.business_id,
        v_grant.owner_id,
        'Subscription',
        'Temporary Paid Access Expired',
        'Your 48-hour temporary access for ' || v_grant.plan_name || ' has expired because your payment is still awaiting verification. Your previous plan entitlements have been restored and all business records are safe.'
      );
    end if;

    v_expired_count := v_expired_count + 1;
  end loop;

  -- 2. Send one-time nearing-expiry notifications (within 6 hours of expiry)
  for v_grant in
    select g.*, p.name as plan_name
    from public.temporary_access_grants g
    join public.subscription_plans p on p.code = g.plan_code
    where g.status = 'active'
      and g.notified_nearing_expiry = false
      and g.expires_at > v_now
      and g.expires_at <= v_now + interval '6 hours'
      and (p_business_id is null or g.business_id = p_business_id)
    for update of g skip locked
  loop
    update public.temporary_access_grants
    set notified_nearing_expiry = true
    where id = v_grant.id;

    insert into public.notifications (business_id, owner_id, category, title, message)
    values (
      v_grant.business_id,
      v_grant.owner_id,
      'Subscription',
      'Temporary Paid Access Expiring Soon',
      'Your temporary ' || v_grant.plan_name || ' access expires in less than 6 hours while payment verification is pending.'
    );
  end loop;

  return v_expired_count;
end;
$$;
revoke all on function public.expire_due_temporary_grants(uuid, timestamptz) from public;

-- ----------------------------------------------------------------------------
-- 14. CUSTOMER ATOMIC RPC: SUBMIT SUBSCRIPTION PAYMENT + 48H TEMP ACCESS
--     Concurrency-safe via SELECT ... FOR UPDATE on public.businesses!
-- ----------------------------------------------------------------------------
create or replace function public.submit_subscription_payment(
  p_business_id uuid,
  p_plan_code text,
  p_submitted_amount_ugx bigint,
  p_payment_method text,
  p_transaction_reference text,
  p_evidence_url text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_biz public.businesses;
  v_sub public.subscriptions;
  v_plan public.subscription_plans;
  v_settings public.platform_settings;
  v_bounds record;
  v_clean_ref text;
  v_monthly_limit integer;
  v_monthly_used integer;
  v_active_grant public.temporary_access_grants;
  v_payment_id uuid;
  v_grant_id uuid;
  v_grant_expires_at timestamptz;
  v_outcome text;
  v_message text;
begin
  if v_user_id is null then
    raise exception 'UNAUTHORIZED: Sign in to submit a subscription payment.';
  end if;

  -- 1. Validate business membership (owner or active staff)
  if not private.is_business_member(p_business_id, v_user_id) then
    raise exception 'FORBIDDEN: You do not belong to this business workspace.';
  end if;

  -- 2. Lock business row atomically so concurrent requests cannot race the 5-grant limit!
  select * into v_biz
  from public.businesses
  where id = p_business_id
  for update;

  if v_biz.id is null then
    raise exception 'NOT_FOUND: Business workspace not found.';
  end if;

  if v_biz.account_status = 'suspended' then
    raise exception 'ACCOUNT_SUSPENDED: This business account is suspended. Contact STRIZH Support.';
  end if;

  -- 3. Confirm requested plan exists, is active, and is a paid plan
  select * into v_plan
  from public.subscription_plans
  where code = lower(btrim(p_plan_code))
    and is_active = true;

  if v_plan.code is null then
    raise exception 'INVALID_PLAN: Selected subscription plan is not available.';
  end if;

  if v_plan.price_ugx <= 0 then
    raise exception 'INVALID_PLAN: Free plan does not require a payment submission.';
  end if;

  -- 4. Validate expected payment amount, payment method & transaction reference
  if p_submitted_amount_ugx is null or p_submitted_amount_ugx < v_plan.price_ugx then
    raise exception 'INVALID_AMOUNT: Submitted amount (UGX %) is less than the % price (UGX %).', coalesce(p_submitted_amount_ugx, 0), v_plan.name, v_plan.price_ugx;
  end if;

  if p_payment_method is null or btrim(p_payment_method) not in ('MTN Mobile Money', 'Airtel Money', 'Bank Transfer', 'Cash', 'Other') then
    raise exception 'INVALID_METHOD: Unsupported payment method.';
  end if;

  v_clean_ref := upper(btrim(coalesce(p_transaction_reference, '')));
  if length(v_clean_ref) < 4 then
    raise exception 'INVALID_REFERENCE: Please enter a valid transaction reference (at least 4 characters).';
  end if;

  -- 5. Prevent duplicate transaction reference
  if exists (
    select 1
    from public.subscription_payments sp
    where sp.reference is not null
      and upper(btrim(sp.reference)) = v_clean_ref
  ) then
    raise exception 'DUPLICATE_REFERENCE: Transaction reference % has already been submitted.', v_clean_ref;
  end if;

  -- Ensure subscription row exists
  select * into v_sub
  from public.subscriptions
  where business_id = p_business_id
  for update;

  if v_sub.id is null then
    insert into public.subscriptions (business_id, owner_id, plan_code, plan_name, price_ugx, monthly_order_limit, status)
    values (p_business_id, v_biz.owner_id, 'free', 'Free Plan', 0, 20, 'active')
    returning * into v_sub;
  end if;

  -- 6. Lazily expire any elapsed active grant for this business first
  perform public.expire_due_temporary_grants(p_business_id, v_now);

  -- Check if business already has an active temporary access grant
  select * into v_active_grant
  from public.temporary_access_grants
  where business_id = p_business_id
    and status = 'active'
    and expires_at > v_now
  limit 1;

  -- 7. Calculate Africa/Kampala calendar-month grants issued for this business
  select * into v_settings from public.platform_settings where id = 1;
  v_monthly_limit := coalesce(v_settings.temp_access_monthly_limit, 5);
  select * into v_bounds from public.kampala_month_bounds(v_now);

  select count(*) into v_monthly_used
  from public.temporary_access_grants
  where business_id = p_business_id
    and granted_at >= v_bounds.month_start
    and granted_at < v_bounds.month_end;

  -- Create payment record (status strictly 'pending' — paid subscription NEVER modified here!)
  insert into public.subscription_payments (
    subscription_id, business_id, owner_id, plan_code, plan_name,
    amount_ugx, expected_amount_ugx, submitted_amount_ugx,
    payment_method, reference, evidence_url, notes,
    status, verification_status, submitted_at, submitted_by_user_id,
    temporary_access_granted
  ) values (
    v_sub.id, p_business_id, v_biz.owner_id, v_plan.code, v_plan.name,
    p_submitted_amount_ugx, v_plan.price_ugx, p_submitted_amount_ugx,
    btrim(p_payment_method), v_clean_ref, nullif(btrim(coalesce(p_evidence_url, '')), ''), nullif(btrim(coalesce(p_notes, '')), ''),
    'Pending', 'pending', v_now, v_user_id,
    false
  )
  returning id into v_payment_id;

  -- Log payment submission
  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, outcome, metadata)
  values (
    p_business_id, v_biz.owner_id, v_user_id, 'user', 'payment_submitted', 'subscription_payment', v_payment_id::text, 'success',
    jsonb_build_object(
      'plan_code', v_plan.code,
      'expected_amount_ugx', v_plan.price_ugx,
      'submitted_amount_ugx', p_submitted_amount_ugx,
      'payment_method', btrim(p_payment_method),
      'reference', v_clean_ref
    )
  );

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (
    p_business_id, v_biz.owner_id, 'Subscription', 'Payment Submission Received',
    'We received your ' || v_plan.name || ' payment submission (Ref: ' || v_clean_ref || ', UGX ' || p_submitted_amount_ugx || '). It is now awaiting administrator verification.'
  );

  -- 8. Apply eligibility rules
  if v_active_grant.id is not null then
    v_outcome := 'already_active_grant';
    v_message := 'Your payment has been submitted for verification. You already have an active 48-hour temporary access grant; existing expiry was not changed.';
  elsif v_monthly_used >= v_monthly_limit then
    v_outcome := 'monthly_limit_reached';
    v_message := 'Your business has used all five temporary access grants available this month. You can still submit your subscription payment, but paid-plan access will begin after administrator verification.';
  else
    -- Issue exactly 48-hour temporary access grant!
    v_grant_expires_at := v_now + interval '48 hours';

    insert into public.temporary_access_grants (
      business_id, owner_id, payment_id, plan_code, granted_by_user_id,
      granted_at, expires_at, status
    ) values (
      p_business_id, v_biz.owner_id, v_payment_id, v_plan.code, v_user_id,
      v_now, v_grant_expires_at, 'active'
    )
    returning id into v_grant_id;

    update public.subscription_payments
    set temporary_access_granted = true,
        temporary_access_grant_id = v_grant_id
    where id = v_payment_id;

    v_monthly_used := v_monthly_used + 1;
    v_outcome := 'granted';
    v_message := 'Temporary Paid Access Active: Your temporary access is valid for 48 hours while we verify your payment. Your paid subscription period will begin only after your payment is approved.';

    insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, outcome, metadata)
    values (
      p_business_id, v_biz.owner_id, v_user_id, 'system', 'temporary_access_granted', 'temporary_access_grant', v_grant_id::text, 'success',
      jsonb_build_object(
        'payment_id', v_payment_id,
        'plan_code', v_plan.code,
        'granted_at', v_now,
        'expires_at', v_grant_expires_at,
        'monthly_grant_number', v_monthly_used,
        'monthly_limit', v_monthly_limit
      )
    );

    insert into public.notifications (business_id, owner_id, category, title, message)
    values (
      p_business_id, v_biz.owner_id, 'Subscription', 'Temporary Paid Access Active (48h)',
      'Your 48-hour temporary access for ' || v_plan.name || ' is now active while we verify Ref ' || v_clean_ref || ' (Monthly grants used: ' || v_monthly_used || '/' || v_monthly_limit || ').'
    );
  end if;

  update public.businesses set last_activity_at = v_now where id = p_business_id;

  return jsonb_build_object(
    'payment_id', v_payment_id,
    'verification_status', 'pending',
    'eligibility_outcome', v_outcome,
    'temporary_access_granted', (v_grant_id is not null),
    'temporary_grant_id', coalesce(v_grant_id, v_active_grant.id),
    'granted_at', case when v_grant_id is not null then v_now else v_active_grant.granted_at end,
    'expires_at', case when v_grant_id is not null then v_grant_expires_at else v_active_grant.expires_at end,
    'monthly_grants_used', v_monthly_used,
    'monthly_grants_limit', v_monthly_limit,
    'monthly_grants_remaining', greatest(0, v_monthly_limit - v_monthly_used),
    'kampala_month', v_bounds.month_label,
    'message', v_message,
    'server_now', v_now
  );
end;
$$;
revoke all on function public.submit_subscription_payment(uuid, text, bigint, text, text, text, text) from public;
grant execute on function public.submit_subscription_payment(uuid, text, bigint, text, text, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 15. CUSTOMER RPC: GET BUSINESS BILLING & TEMP ACCESS STATUS (Server-Synced)
-- ----------------------------------------------------------------------------
create or replace function public.get_business_billing_status(p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_ent record;
  v_bounds record;
  v_settings public.platform_settings;
  v_monthly_limit integer;
  v_monthly_used integer;
  v_active_grant jsonb;
  v_latest_grant jsonb;
  v_payments jsonb;
  v_plans jsonb;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED: Sign in required.';
  end if;
  if not private.is_business_member(p_business_id, auth.uid()) and not private.is_platform_admin(auth.uid()) then
    raise exception 'FORBIDDEN: Access denied to business billing.';
  end if;

  -- Lazily sync expiry & nearing-expiry notifications for this business
  perform public.expire_due_temporary_grants(p_business_id, v_now);

  select * into v_ent from public.get_effective_entitlements(p_business_id, v_now) limit 1;
  select * into v_bounds from public.kampala_month_bounds(v_now);
  select * into v_settings from public.platform_settings where id = 1;
  v_monthly_limit := coalesce(v_settings.temp_access_monthly_limit, 5);

  select count(*) into v_monthly_used
  from public.temporary_access_grants
  where business_id = p_business_id
    and granted_at >= v_bounds.month_start
    and granted_at < v_bounds.month_end;

  select to_jsonb(row_data) into v_active_grant
  from (
    select
      g.id, g.payment_id, g.plan_code, p.name as plan_name,
      g.granted_at, g.expires_at, g.status,
      sp.submitted_amount_ugx, sp.payment_method, sp.reference, sp.verification_status
    from public.temporary_access_grants g
    join public.subscription_plans p on p.code = g.plan_code
    join public.subscription_payments sp on sp.id = g.payment_id
    where g.business_id = p_business_id
      and g.status = 'active'
      and g.expires_at > v_now
    order by g.granted_at desc
    limit 1
  ) row_data;

  select to_jsonb(row_data) into v_latest_grant
  from (
    select
      g.id, g.payment_id, g.plan_code, p.name as plan_name,
      g.granted_at, g.expires_at, g.status, g.revoked_at, g.revoked_reason, g.converted_at,
      sp.submitted_amount_ugx, sp.payment_method, sp.reference, sp.verification_status, sp.rejection_reason, sp.info_request_note
    from public.temporary_access_grants g
    join public.subscription_plans p on p.code = g.plan_code
    join public.subscription_payments sp on sp.id = g.payment_id
    where g.business_id = p_business_id
    order by g.created_at desc
    limit 1
  ) row_data;

  select coalesce(jsonb_agg(to_jsonb(p_row) order by p_row.submitted_at desc), '[]'::jsonb) into v_payments
  from (
    select
      sp.id, sp.plan_code, sp.plan_name,
      sp.expected_amount_ugx, sp.submitted_amount_ugx, sp.amount_ugx,
      sp.payment_method, sp.reference, sp.evidence_url, sp.notes,
      sp.verification_status, sp.submitted_at, sp.verified_at,
      sp.rejection_reason, sp.info_request_note,
      sp.temporary_access_granted, sp.temporary_access_grant_id
    from public.subscription_payments sp
    where sp.business_id = p_business_id
    order by sp.submitted_at desc
    limit 25
  ) p_row;

  select coalesce(jsonb_agg(to_jsonb(pl) order by pl.sort_order asc), '[]'::jsonb) into v_plans
  from public.subscription_plans pl
  where pl.is_active = true;

  return jsonb_build_object(
    'server_now', v_now,
    'entitlements', to_jsonb(v_ent),
    'monthly_grants_used', v_monthly_used,
    'monthly_grants_limit', v_monthly_limit,
    'monthly_grants_remaining', greatest(0, v_monthly_limit - v_monthly_used),
    'kampala_month', v_bounds.month_label,
    'active_temporary_grant', v_active_grant,
    'latest_temporary_grant', v_latest_grant,
    'payments', v_payments,
    'plans', v_plans,
    'payment_instructions', coalesce(v_settings.payment_instructions, ''),
    'temp_access_duration_hours', coalesce(v_settings.temp_access_duration_hours, 48)
  );
end;
$$;
revoke all on function public.get_business_billing_status(uuid) from public;
grant execute on function public.get_business_billing_status(uuid) to authenticated;

-- Safe customer downgrade to Free (never allows self-upgrade to paid!)
create or replace function public.downgrade_to_free_plan(p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_free public.subscription_plans;
  v_biz public.businesses;
begin
  if auth.uid() is null then
    raise exception 'UNAUTHORIZED: Sign in required.';
  end if;
  select * into v_biz from public.businesses where id = p_business_id for update;
  if v_biz.id is null or v_biz.owner_id <> auth.uid() then
    raise exception 'FORBIDDEN: Only the business owner can downgrade to Free.';
  end if;

  select * into v_free from public.subscription_plans where code = 'free';

  update public.subscriptions
  set plan_code = 'free',
      plan_name = v_free.name,
      price_ugx = 0,
      monthly_order_limit = v_free.max_monthly_orders,
      max_products = v_free.max_products,
      max_customers = v_free.max_customers,
      max_team_members = v_free.max_team_members,
      can_export = v_free.can_export,
      has_advanced_reports = v_free.has_advanced_reports,
      has_staff_roles = v_free.has_staff_roles,
      has_audit_logs = v_free.has_audit_logs,
      has_priority_support = v_free.has_priority_support,
      status = 'active',
      started_at = null,
      expires_at = null
  where business_id = p_business_id;

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, outcome)
  values (p_business_id, v_biz.owner_id, auth.uid(), 'user', 'subscription_downgraded_free', 'subscription', p_business_id::text, 'success');

  return jsonb_build_object('ok', true, 'plan_code', 'free');
end;
$$;
revoke all on function public.downgrade_to_free_plan(uuid) from public;
grant execute on function public.downgrade_to_free_plan(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 16. SUPERADMIN ATOMIC APPROVAL & REJECTION WORKFLOWS
-- ----------------------------------------------------------------------------
create or replace function public.admin_approve_subscription_payment(
  p_payment_id uuid,
  p_admin_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_now timestamptz := now();
  v_pay public.subscription_payments;
  v_plan public.subscription_plans;
  v_sub public.subscriptions;
  v_sub_expires_at timestamptz;
  v_grant public.temporary_access_grants;
begin
  v_admin := private.require_platform_admin(array['superadmin', 'billing_admin']);

  -- Lock payment row atomically to prevent duplicate approval
  select * into v_pay
  from public.subscription_payments
  where id = p_payment_id
  for update;

  if v_pay.id is null then
    raise exception 'NOT_FOUND: Payment record not found.';
  end if;

  if v_pay.verification_status <> 'pending' then
    raise exception 'PAYMENT_NOT_PENDING: Payment is already % and cannot be approved again.', v_pay.verification_status;
  end if;

  select * into v_plan
  from public.subscription_plans
  where code = v_pay.plan_code;

  if v_plan.code is null then
    raise exception 'INVALID_PLAN: Plan % no longer exists.', v_pay.plan_code;
  end if;

  -- Lock subscription row atomically
  select * into v_sub
  from public.subscriptions
  where business_id = v_pay.business_id
  for update;

  -- CRITICAL POLICY: Paid subscription starts strictly at APPROVAL timestamp (v_now),
  -- NEVER at payment submission or temporary grant issuance! Full billing duration granted.
  v_sub_expires_at := v_now + make_interval(days => v_plan.billing_duration_days);

  -- Mark payment verified
  update public.subscription_payments
  set verification_status = 'verified',
      status = 'Verified',
      verified_at = v_now,
      verified_by_admin_id = v_admin.user_id,
      paid_at = v_now,
      notes = coalesce(nullif(btrim(p_admin_note), ''), notes)
  where id = v_pay.id;

  -- Activate paid subscription with plan's full duration & entitlement snapshot
  update public.subscriptions
  set plan_code = v_plan.code,
      plan_name = v_plan.name,
      price_ugx = v_plan.price_ugx,
      monthly_order_limit = v_plan.max_monthly_orders,
      max_products = v_plan.max_products,
      max_customers = v_plan.max_customers,
      max_team_members = v_plan.max_team_members,
      can_export = v_plan.can_export,
      has_advanced_reports = v_plan.has_advanced_reports,
      has_staff_roles = v_plan.has_staff_roles,
      has_audit_logs = v_plan.has_audit_logs,
      has_priority_support = v_plan.has_priority_support,
      status = 'active',
      started_at = v_now,
      expires_at = v_sub_expires_at,
      next_billing_date = v_sub_expires_at::date,
      last_verified_payment_id = v_pay.id
  where id = v_sub.id;

  -- Convert/close any associated active temporary access grant
  select * into v_grant
  from public.temporary_access_grants
  where payment_id = v_pay.id
  for update;

  if v_grant.id is not null and v_grant.status = 'active' then
    update public.temporary_access_grants
    set status = 'converted',
        converted_at = v_now
    where id = v_grant.id;
  end if;

  -- Immutable Audit Trail
  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome, metadata)
  values
  (
    v_pay.business_id, v_pay.owner_id, v_admin.user_id, v_admin.role,
    'payment_approved', 'subscription_payment', v_pay.id::text, p_admin_note, 'success',
    jsonb_build_object('plan_code', v_plan.code, 'amount_ugx', v_pay.submitted_amount_ugx, 'reference', v_pay.reference, 'approved_at', v_now)
  ),
  (
    v_pay.business_id, v_pay.owner_id, v_admin.user_id, v_admin.role,
    'subscription_activated', 'subscription', v_sub.id::text, 'Activated upon verified payment', 'success',
    jsonb_build_object('plan_code', v_plan.code, 'started_at', v_now, 'expires_at', v_sub_expires_at, 'duration_days', v_plan.billing_duration_days)
  ),
  (
    v_pay.business_id, v_pay.owner_id, v_admin.user_id, v_admin.role,
    'subscription_expiration_updated', 'subscription', v_sub.id::text, 'Full billing duration applied from approval time', 'success',
    jsonb_build_object('expires_at', v_sub_expires_at)
  );

  -- Notify customer (Payment Approved + Paid Subscription Activated)
  insert into public.notifications (business_id, owner_id, category, title, message)
  values (
    v_pay.business_id, v_pay.owner_id, 'Subscription',
    'Payment Approved & ' || v_plan.name || ' Activated',
    'Your payment (Ref: ' || coalesce(v_pay.reference, 'N/A') || ', UGX ' || v_pay.submitted_amount_ugx || ') has been verified. Your full ' || v_plan.billing_duration_days || '-day ' || v_plan.name || ' subscription started now and is active until ' || to_char(v_sub_expires_at at time zone 'Africa/Kampala', 'Mon DD, YYYY HH24:MI') || ' EAT.'
  );

  return jsonb_build_object(
    'ok', true,
    'payment_id', v_pay.id,
    'verification_status', 'verified',
    'plan_code', v_plan.code,
    'subscription_started_at', v_now,
    'subscription_expires_at', v_sub_expires_at,
    'temporary_grant_status', case when v_grant.id is not null then (case when v_grant.status = 'active' then 'converted' else v_grant.status end) else null end
  );
end;
$$;
revoke all on function public.admin_approve_subscription_payment(uuid, text) from public;
grant execute on function public.admin_approve_subscription_payment(uuid, text) to authenticated;

-- Reject Payment + Immediately Revoke Associated Active Temporary Grant
create or replace function public.admin_reject_subscription_payment(
  p_payment_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_now timestamptz := now();
  v_pay public.subscription_payments;
  v_grant public.temporary_access_grants;
  v_clean_reason text := btrim(coalesce(p_reason, ''));
begin
  v_admin := private.require_platform_admin(array['superadmin', 'billing_admin']);

  if length(v_clean_reason) < 3 then
    raise exception 'REASON_REQUIRED: Please provide a clear rejection reason.';
  end if;

  select * into v_pay
  from public.subscription_payments
  where id = p_payment_id
  for update;

  if v_pay.id is null then
    raise exception 'NOT_FOUND: Payment record not found.';
  end if;

  if v_pay.verification_status <> 'pending' then
    raise exception 'PAYMENT_NOT_PENDING: Payment is already %.', v_pay.verification_status;
  end if;

  update public.subscription_payments
  set verification_status = 'rejected',
      status = 'Failed',
      verified_at = v_now,
      verified_by_admin_id = v_admin.user_id,
      rejection_reason = v_clean_reason
  where id = v_pay.id;

  -- Immediately revoke any associated active temporary grant
  select * into v_grant
  from public.temporary_access_grants
  where payment_id = v_pay.id
  for update;

  if v_grant.id is not null and v_grant.status = 'active' then
    update public.temporary_access_grants
    set status = 'revoked',
        revoked_at = v_now,
        revoked_by_admin_id = v_admin.user_id,
        revoked_reason = v_clean_reason
    where id = v_grant.id;

    insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome, metadata)
    values (
      v_pay.business_id, v_pay.owner_id, v_admin.user_id, v_admin.role,
      'temporary_access_revoked', 'temporary_access_grant', v_grant.id::text, v_clean_reason, 'success',
      jsonb_build_object('payment_id', v_pay.id, 'plan_code', v_grant.plan_code)
    );
  end if;

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome, metadata)
  values (
    v_pay.business_id, v_pay.owner_id, v_admin.user_id, v_admin.role,
    'payment_rejected', 'subscription_payment', v_pay.id::text, v_clean_reason, 'success',
    jsonb_build_object('plan_code', v_pay.plan_code, 'reference', v_pay.reference, 'amount_ugx', v_pay.submitted_amount_ugx)
  );

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (
    v_pay.business_id, v_pay.owner_id, 'Subscription',
    'Subscription Payment Rejected',
    'Your payment (Ref: ' || coalesce(v_pay.reference, 'N/A') || ') could not be verified. Temporary paid access has been revoked. Reason: ' || v_clean_reason
  );

  return jsonb_build_object(
    'ok', true,
    'payment_id', v_pay.id,
    'verification_status', 'rejected',
    'rejection_reason', v_clean_reason,
    'temporary_grant_revoked', (v_grant.id is not null and v_grant.status = 'active')
  );
end;
$$;
revoke all on function public.admin_reject_subscription_payment(uuid, text) from public;
grant execute on function public.admin_reject_subscription_payment(uuid, text) to authenticated;

-- Request additional information on pending payment
create or replace function public.admin_request_payment_info(
  p_payment_id uuid,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_pay public.subscription_payments;
  v_clean_note text := btrim(coalesce(p_note, ''));
begin
  v_admin := private.require_platform_admin(array['superadmin', 'billing_admin', 'support_admin']);
  if length(v_clean_note) < 3 then
    raise exception 'NOTE_REQUIRED: Enter the information requested from the business.';
  end if;

  select * into v_pay from public.subscription_payments where id = p_payment_id for update;
  if v_pay.id is null then
    raise exception 'NOT_FOUND: Payment record not found.';
  end if;

  update public.subscription_payments
  set info_request_note = v_clean_note
  where id = v_pay.id;

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome)
  values (v_pay.business_id, v_pay.owner_id, v_admin.user_id, v_admin.role, 'payment_info_requested', 'subscription_payment', v_pay.id::text, v_clean_note, 'success');

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (
    v_pay.business_id, v_pay.owner_id, 'Subscription',
    'Additional Payment Details Requested',
    'Our verification team requested more info for Ref ' || coalesce(v_pay.reference, 'N/A') || ': ' || v_clean_note
  );

  return jsonb_build_object('ok', true, 'payment_id', v_pay.id, 'info_request_note', v_clean_note);
end;
$$;
revoke all on function public.admin_request_payment_info(uuid, text) from public;
grant execute on function public.admin_request_payment_info(uuid, text) to authenticated;

-- Admin Revoke Active Temporary Grant Directly
create or replace function public.admin_revoke_temporary_grant(
  p_grant_id uuid,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_grant public.temporary_access_grants;
  v_clean_reason text := btrim(coalesce(p_reason, ''));
begin
  v_admin := private.require_platform_admin(array['superadmin', 'billing_admin']);
  if length(v_clean_reason) < 3 then
    raise exception 'REASON_REQUIRED: Provide a reason for revoking temporary access.';
  end if;

  select * into v_grant from public.temporary_access_grants where id = p_grant_id for update;
  if v_grant.id is null then
    raise exception 'NOT_FOUND: Temporary access grant not found.';
  end if;
  if v_grant.status <> 'active' then
    raise exception 'GRANT_NOT_ACTIVE: Temporary grant is already %.', v_grant.status;
  end if;

  update public.temporary_access_grants
  set status = 'revoked',
      revoked_at = now(),
      revoked_by_admin_id = v_admin.user_id,
      revoked_reason = v_clean_reason
  where id = v_grant.id;

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome, metadata)
  values (v_grant.business_id, v_grant.owner_id, v_admin.user_id, v_admin.role, 'temporary_access_revoked', 'temporary_access_grant', v_grant.id::text, v_clean_reason, 'success', jsonb_build_object('payment_id', v_grant.payment_id, 'plan_code', v_grant.plan_code));

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (v_grant.business_id, v_grant.owner_id, 'Subscription', 'Temporary Paid Access Revoked', 'Temporary paid access was revoked by an administrator. Reason: ' || v_clean_reason);

  return jsonb_build_object('ok', true, 'grant_id', v_grant.id, 'status', 'revoked');
end;
$$;
revoke all on function public.admin_revoke_temporary_grant(uuid, text) from public;
grant execute on function public.admin_revoke_temporary_grant(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 17. SUPERADMIN DASHBOARD READ & MANAGEMENT RPCs (All Live DB Records!)
-- ----------------------------------------------------------------------------

-- Check admin session & log privileged access attempts (success or denied!)
create or replace function public.admin_verify_session()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_admin public.platform_admins;
begin
  if v_user_id is null then
    return jsonb_build_object('authorized', false, 'reason', 'Authentication required.');
  end if;

  select * into v_admin from public.platform_admins where user_id = v_user_id limit 1;

  if v_admin.id is null or v_admin.status <> 'active' then
    insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, reason, outcome)
    values (
      v_user_id, 'user', 'admin_access_attempt', 'platform_admin', v_user_id::text,
      case when v_admin.id is not null then 'Suspended admin account attempted access' else 'Unauthorized user attempted superadmin access' end,
      'denied'
    );
    return jsonb_build_object(
      'authorized', false,
      'reason', case when v_admin.id is not null then 'Administrator account is suspended.' else 'Account is not an authorized STRIZH platform administrator.' end
    );
  end if;

  update public.platform_admins set last_login_at = now() where id = v_admin.id;

  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, outcome)
  values (v_user_id, v_admin.role, 'admin_session_verified', 'platform_admin', v_admin.id::text, 'success');

  return jsonb_build_object(
    'authorized', true,
    'admin', jsonb_build_object(
      'id', v_admin.id,
      'user_id', v_admin.user_id,
      'email', v_admin.email,
      'full_name', v_admin.full_name,
      'role', v_admin.role,
      'status', v_admin.status,
      'mfa_required', v_admin.mfa_required
    )
  );
end;
$$;
revoke all on function public.admin_verify_session() from public;
grant execute on function public.admin_verify_session() to authenticated;

-- 17.1 Overview Live Metrics + Growth + Recent Tables
create or replace function public.admin_get_overview(p_days integer default 30)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_now timestamptz := now();
  v_bounds record;
  v_days integer := greatest(7, least(coalesce(p_days, 30), 365));
  v_metrics jsonb;
  v_plan_breakdown jsonb;
  v_growth jsonb;
  v_recent_businesses jsonb;
  v_pending_payments jsonb;
  v_active_grants jsonb;
  v_recent_activity jsonb;
begin
  v_admin := private.require_platform_admin();
  perform public.expire_due_temporary_grants(null, v_now);
  select * into v_bounds from public.kampala_month_bounds(v_now);

  select jsonb_build_object(
    'total_businesses', (select count(*) from public.businesses),
    'active_businesses', (select count(*) from public.businesses where account_status = 'active'),
    'suspended_businesses', (select count(*) from public.businesses where account_status = 'suspended'),
    'total_users', (select count(*) from auth.users),
    'active_subscriptions', (select count(*) from public.subscriptions where status = 'active' and plan_code <> 'free' and started_at is not null and (expires_at is null or expires_at > v_now)),
    'free_plan_businesses', (select count(*) from public.subscriptions where plan_code = 'free'),
    'starter_plan_businesses', (select count(*) from public.subscriptions where plan_code = 'starter' and status = 'active' and started_at is not null and (expires_at is null or expires_at > v_now)),
    'business_plan_businesses', (select count(*) from public.subscriptions where plan_code = 'business' and status = 'active' and started_at is not null and (expires_at is null or expires_at > v_now)),
    'pending_payments', (select count(*) from public.subscription_payments where verification_status = 'pending'),
    'verified_payments', (select count(*) from public.subscription_payments where verification_status = 'verified'),
    'rejected_payments', (select count(*) from public.subscription_payments where verification_status = 'rejected'),
    'active_temp_grants', (select count(*) from public.temporary_access_grants where status = 'active' and expires_at > v_now),
    'expired_temp_grants', (select count(*) from public.temporary_access_grants where status = 'expired'),
    'monthly_verified_revenue_ugx', coalesce((select sum(submitted_amount_ugx) from public.subscription_payments where verification_status = 'verified' and verified_at >= v_bounds.month_start and verified_at < v_bounds.month_end), 0),
    'total_verified_revenue_ugx', coalesce((select sum(submitted_amount_ugx) from public.subscription_payments where verification_status = 'verified'), 0),
    'total_orders', (select count(*) from public.orders),
    'open_tickets', (select count(*) from public.support_tickets where status in ('open', 'in_progress'))
  ) into v_metrics;

  select coalesce(jsonb_agg(row_to_json(pb)), '[]'::jsonb) into v_plan_breakdown
  from (
    select
      p.code,
      p.short_name as name,
      count(s.id)::integer as count
    from public.subscription_plans p
    left join public.subscriptions s on s.plan_code = p.code
    group by p.code, p.short_name, p.sort_order
    order by p.sort_order
  ) pb;

  select coalesce(jsonb_agg(row_to_json(gr) order by gr.bucket_date), '[]'::jsonb) into v_growth
  from (
    select
      d::date as bucket_date,
      to_char(d, 'Mon DD') as label,
      (select count(*) from public.businesses b where b.created_at::date <= d::date)::integer as businesses,
      (select count(*) from public.subscriptions s where s.plan_code <> 'free' and s.started_at is not null and s.started_at::date <= d::date)::integer as subscriptions,
      coalesce((select sum(sp.submitted_amount_ugx) from public.subscription_payments sp where sp.verification_status = 'verified' and sp.verified_at::date <= d::date), 0)::bigint as revenue_ugx
    from generate_series(current_date - (v_days - 1), current_date, greatest(1, v_days / 10) * interval '1 day') as d
  ) gr;

  select coalesce(jsonb_agg(row_to_json(rb)), '[]'::jsonb) into v_recent_businesses
  from (
    select
      b.id, b.name, b.owner_full_name as owner, b.account_status as status, b.created_at,
      coalesce(s.plan_code, 'free') as plan_code,
      coalesce(s.plan_name, 'Free Plan') as plan_name
    from public.businesses b
    left join public.subscriptions s on s.business_id = b.id
    order by b.created_at desc
    limit 6
  ) rb;

  select coalesce(jsonb_agg(row_to_json(pp)), '[]'::jsonb) into v_pending_payments
  from (
    select
      sp.id, sp.business_id, b.name as business_name,
      sp.plan_code, sp.plan_name, sp.submitted_amount_ugx as amount_ugx,
      sp.payment_method, sp.reference, sp.submitted_at
    from public.subscription_payments sp
    join public.businesses b on b.id = sp.business_id
    where sp.verification_status = 'pending'
    order by sp.submitted_at desc
    limit 6
  ) pp;

  select coalesce(jsonb_agg(row_to_json(ag)), '[]'::jsonb) into v_active_grants
  from (
    select
      g.id, g.business_id, b.name as business_name,
      g.plan_code, p.short_name as plan_name,
      g.granted_at, g.expires_at, g.status,
      (
        select count(*)::integer from public.temporary_access_grants g2
        where g2.business_id = g.business_id
          and g2.granted_at >= v_bounds.month_start
          and g2.granted_at < v_bounds.month_end
      ) as monthly_used
    from public.temporary_access_grants g
    join public.businesses b on b.id = g.business_id
    join public.subscription_plans p on p.code = g.plan_code
    where g.status = 'active' and g.expires_at > v_now
    order by g.expires_at asc
    limit 6
  ) ag;

  select coalesce(jsonb_agg(row_to_json(al)), '[]'::jsonb) into v_recent_activity
  from (
    select
      a.id, a.action, a.entity_type, a.entity_id, a.reason, a.outcome, a.created_at,
      b.name as business_name, a.metadata
    from public.audit_logs a
    left join public.businesses b on b.id = a.business_id
    order by a.created_at desc
    limit 8
  ) al;

  return jsonb_build_object(
    'server_now', v_now,
    'kampala_month', v_bounds.month_label,
    'metrics', v_metrics,
    'plan_breakdown', v_plan_breakdown,
    'growth', v_growth,
    'recent_businesses', v_recent_businesses,
    'pending_payments', v_pending_payments,
    'active_temp_grants', v_active_grants,
    'recent_activity', v_recent_activity
  );
end;
$$;
revoke all on function public.admin_get_overview(integer) from public;
grant execute on function public.admin_get_overview(integer) to authenticated;

-- 17.2 Business Directory & Detail Inspection & Suspension
create or replace function public.admin_list_businesses(
  p_search text default '',
  p_status text default 'all',
  p_plan text default 'all'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_q text := lower(btrim(coalesce(p_search, '')));
  v_rows jsonb;
begin
  v_admin := private.require_platform_admin();
  perform public.expire_due_temporary_grants(null, now());

  select coalesce(jsonb_agg(row_to_json(r) order by r.created_at desc), '[]'::jsonb) into v_rows
  from (
    select
      b.id, b.name, b.owner_id, b.owner_full_name, b.email, b.phone,
      b.category, b.city, b.country, b.account_status, b.suspended_at, b.suspended_reason,
      b.created_at, b.last_activity_at,
      coalesce(s.plan_code, 'free') as plan_code,
      coalesce(s.plan_name, 'Free Plan') as plan_name,
      coalesce(s.status, 'active') as subscription_status,
      s.started_at as subscription_started_at,
      s.expires_at as subscription_expires_at,
      (select count(*)::integer from public.orders o where o.business_id = b.id) as order_count,
      (select count(*)::integer from public.customers c where c.business_id = b.id) as customer_count,
      (select count(*)::integer from public.products p where p.business_id = b.id and p.is_archived = false) as product_count,
      exists(select 1 from public.temporary_access_grants g where g.business_id = b.id and g.status = 'active' and g.expires_at > now()) as has_active_temp_grant
    from public.businesses b
    left join public.subscriptions s on s.business_id = b.id
    where (v_q = '' or lower(b.name) like '%' || v_q || '%' or lower(coalesce(b.owner_full_name, '')) like '%' || v_q || '%' or lower(coalesce(b.email, '')) like '%' || v_q || '%' or b.id::text like '%' || v_q || '%')
      and (p_status = 'all' or b.account_status = p_status)
      and (p_plan = 'all' or coalesce(s.plan_code, 'free') = p_plan)
  ) r;

  return jsonb_build_object('businesses', v_rows, 'server_now', now());
end;
$$;
revoke all on function public.admin_list_businesses(text, text, text) from public;
grant execute on function public.admin_list_businesses(text, text, text) to authenticated;

create or replace function public.admin_get_business_detail(p_business_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_biz jsonb;
  v_sub jsonb;
  v_ent jsonb;
  v_payments jsonb;
  v_grants jsonb;
  v_activity jsonb;
  v_team jsonb;
begin
  v_admin := private.require_platform_admin();
  perform public.expire_due_temporary_grants(p_business_id, now());

  select to_jsonb(b) into v_biz from public.businesses b where b.id = p_business_id;
  if v_biz is null then
    raise exception 'NOT_FOUND: Business not found.';
  end if;

  select to_jsonb(s) into v_sub from public.subscriptions s where s.business_id = p_business_id;
  select to_jsonb(e) into v_ent from public.get_effective_entitlements(p_business_id, now()) e;

  select coalesce(jsonb_agg(to_jsonb(sp) order by sp.submitted_at desc), '[]'::jsonb) into v_payments
  from public.subscription_payments sp where sp.business_id = p_business_id;

  select coalesce(jsonb_agg(to_jsonb(g) order by g.granted_at desc), '[]'::jsonb) into v_grants
  from public.temporary_access_grants g where g.business_id = p_business_id;

  select coalesce(jsonb_agg(to_jsonb(tm) order by tm.created_at asc), '[]'::jsonb) into v_team
  from public.team_members tm where tm.business_id = p_business_id;

  select coalesce(jsonb_agg(to_jsonb(a) order by a.created_at desc), '[]'::jsonb) into v_activity
  from (select * from public.audit_logs where business_id = p_business_id order by created_at desc limit 30) a;

  return jsonb_build_object(
    'business', v_biz,
    'subscription', v_sub,
    'entitlements', v_ent,
    'payments', v_payments,
    'temporary_grants', v_grants,
    'team', v_team,
    'activity', v_activity
  );
end;
$$;
revoke all on function public.admin_get_business_detail(uuid) from public;
grant execute on function public.admin_get_business_detail(uuid) to authenticated;

create or replace function public.admin_set_business_status(
  p_business_id uuid,
  p_status text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_biz public.businesses;
  v_clean_reason text := btrim(coalesce(p_reason, ''));
begin
  v_admin := private.require_platform_admin(array['superadmin']);
  if p_status not in ('active', 'suspended') then
    raise exception 'INVALID_STATUS: Status must be active or suspended.';
  end if;
  if p_status = 'suspended' and length(v_clean_reason) < 3 then
    raise exception 'REASON_REQUIRED: A suspension reason is required.';
  end if;

  select * into v_biz from public.businesses where id = p_business_id for update;
  if v_biz.id is null then
    raise exception 'NOT_FOUND: Business not found.';
  end if;

  update public.businesses
  set account_status = p_status,
      is_active = (p_status = 'active'),
      suspended_at = case when p_status = 'suspended' then now() else null end,
      suspended_reason = case when p_status = 'suspended' then v_clean_reason else null end,
      suspended_by = case when p_status = 'suspended' then v_admin.user_id else null end
  where id = p_business_id;

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, reason, outcome)
  values (
    p_business_id, v_biz.owner_id, v_admin.user_id, v_admin.role,
    case when p_status = 'suspended' then 'business_suspended' else 'business_restored' end,
    'business', p_business_id::text, nullif(v_clean_reason, ''), 'success'
  );

  insert into public.notifications (business_id, owner_id, category, title, message)
  values (
    p_business_id, v_biz.owner_id, 'Security',
    case when p_status = 'suspended' then 'Business Account Suspended' else 'Business Account Restored' end,
    case when p_status = 'suspended'
      then 'Your workspace has been suspended. Reason: ' || v_clean_reason || '. Your business records remain preserved.'
      else 'Your business workspace has been restored to active status.'
    end
  );

  return jsonb_build_object('ok', true, 'business_id', p_business_id, 'account_status', p_status);
end;
$$;
revoke all on function public.admin_set_business_status(uuid, text, text) from public;
grant execute on function public.admin_set_business_status(uuid, text, text) to authenticated;

-- 17.3 User Management (Safe non-sensitive metadata ONLY — never passwords/tokens!)
create or replace function public.admin_list_users(p_search text default '')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_q text := lower(btrim(coalesce(p_search, '')));
  v_rows jsonb;
begin
  v_admin := private.require_platform_admin();

  select coalesce(jsonb_agg(row_to_json(u_row) order by u_row.created_at desc), '[]'::jsonb) into v_rows
  from (
    select
      u.id,
      u.email,
      u.phone,
      coalesce(nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(u.email, 'User'), '@', 1)) as full_name,
      (u.email_confirmed_at is not null or u.phone_confirmed_at is not null) as is_verified,
      u.created_at,
      u.last_sign_in_at,
      case when u.banned_until is not null and u.banned_until > now() then 'suspended' else 'active' end as account_status,
      coalesce(pa.role, coalesce((select tm.role from public.team_members tm where tm.member_user_id = u.id order by tm.created_at asc limit 1), 'Owner')) as primary_role,
      (pa.id is not null and pa.status = 'active') as is_platform_admin,
      coalesce(
        (
          select jsonb_agg(jsonb_build_object('business_id', b.id, 'business_name', b.name, 'role', 'Owner'))
          from public.businesses b where b.owner_id = u.id
        ),
        '[]'::jsonb
      ) as businesses
    from auth.users u
    left join public.platform_admins pa on pa.user_id = u.id
    where v_q = ''
       or lower(coalesce(u.email, '')) like '%' || v_q || '%'
       or lower(coalesce(u.phone, '')) like '%' || v_q || '%'
       or lower(coalesce(u.raw_user_meta_data ->> 'full_name', '')) like '%' || v_q || '%'
  ) u_row;

  return jsonb_build_object('users', v_rows);
end;
$$;
revoke all on function public.admin_list_users(text) from public;
grant execute on function public.admin_list_users(text) to authenticated;

-- 17.4 Payment Verification Centre List (All details + Temp Grant + Monthly Usage X/5)
create or replace function public.admin_list_payments(
  p_status text default 'all',
  p_search text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_now timestamptz := now();
  v_bounds record;
  v_limit integer;
  v_q text := lower(btrim(coalesce(p_search, '')));
  v_rows jsonb;
begin
  v_admin := private.require_platform_admin();
  perform public.expire_due_temporary_grants(null, v_now);
  select * into v_bounds from public.kampala_month_bounds(v_now);
  select coalesce(temp_access_monthly_limit, 5) into v_limit from public.platform_settings where id = 1;

  select coalesce(jsonb_agg(row_to_json(r) order by r.submitted_at desc), '[]'::jsonb) into v_rows
  from (
    select
      sp.id,
      sp.business_id,
      b.name as business_name,
      b.owner_full_name as business_owner,
      b.email as business_email,
      sp.plan_code,
      sp.plan_name,
      sp.expected_amount_ugx,
      sp.submitted_amount_ugx,
      sp.payment_method,
      sp.reference,
      sp.evidence_url,
      sp.notes,
      sp.verification_status,
      sp.submitted_at,
      sp.verified_at,
      sp.verified_by_admin_id,
      sp.rejection_reason,
      sp.info_request_note,
      sp.temporary_access_granted,
      g.id as temp_grant_id,
      g.status as temp_grant_status,
      g.granted_at as temp_granted_at,
      g.expires_at as temp_expires_at,
      case
        when g.id is not null and g.status = 'active' and g.expires_at > v_now
          then extract(epoch from (g.expires_at - v_now))::bigint
        else 0
      end as temp_remaining_seconds,
      (
        select count(*)::integer from public.temporary_access_grants g2
        where g2.business_id = sp.business_id
          and g2.granted_at >= v_bounds.month_start
          and g2.granted_at < v_bounds.month_end
      ) as monthly_grants_used,
      v_limit as monthly_grants_limit
    from public.subscription_payments sp
    join public.businesses b on b.id = sp.business_id
    left join public.temporary_access_grants g on g.payment_id = sp.id
    where (p_status = 'all' or sp.verification_status = p_status)
      and (
        v_q = ''
        or lower(b.name) like '%' || v_q || '%'
        or lower(coalesce(b.owner_full_name, '')) like '%' || v_q || '%'
        or lower(coalesce(sp.reference, '')) like '%' || v_q || '%'
        or lower(sp.plan_name) like '%' || v_q || '%'
      )
  ) r;

  return jsonb_build_object(
    'payments', v_rows,
    'server_now', v_now,
    'kampala_month', v_bounds.month_label
  );
end;
$$;
revoke all on function public.admin_list_payments(text, text) from public;
grant execute on function public.admin_list_payments(text, text) to authenticated;

-- 17.5 Temporary Access Management List
create or replace function public.admin_list_temp_grants(
  p_status text default 'all',
  p_search text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_now timestamptz := now();
  v_bounds record;
  v_limit integer;
  v_q text := lower(btrim(coalesce(p_search, '')));
  v_rows jsonb;
begin
  v_admin := private.require_platform_admin();
  perform public.expire_due_temporary_grants(null, v_now);
  select * into v_bounds from public.kampala_month_bounds(v_now);
  select coalesce(temp_access_monthly_limit, 5) into v_limit from public.platform_settings where id = 1;

  select coalesce(jsonb_agg(row_to_json(r) order by r.granted_at desc), '[]'::jsonb) into v_rows
  from (
    select
      g.id,
      g.business_id,
      b.name as business_name,
      b.owner_full_name as business_owner,
      g.payment_id,
      sp.reference as payment_reference,
      sp.verification_status as payment_status,
      g.plan_code,
      p.name as plan_name,
      g.granted_at,
      g.expires_at,
      g.status,
      g.revoked_at,
      g.revoked_reason,
      g.converted_at,
      case
        when g.status = 'active' and g.expires_at > v_now
          then extract(epoch from (g.expires_at - v_now))::bigint
        else 0
      end as remaining_seconds,
      (
        select count(*)::integer from public.temporary_access_grants g2
        where g2.business_id = g.business_id
          and g2.granted_at >= v_bounds.month_start
          and g2.granted_at < v_bounds.month_end
      ) as monthly_grants_used,
      v_limit as monthly_grants_limit
    from public.temporary_access_grants g
    join public.businesses b on b.id = g.business_id
    join public.subscription_payments sp on sp.id = g.payment_id
    join public.subscription_plans p on p.code = g.plan_code
    where (p_status = 'all' or g.status = p_status)
      and (
        v_q = ''
        or lower(b.name) like '%' || v_q || '%'
        or lower(coalesce(sp.reference, '')) like '%' || v_q || '%'
        or lower(p.name) like '%' || v_q || '%'
      )
  ) r;

  return jsonb_build_object(
    'grants', v_rows,
    'server_now', v_now,
    'kampala_month', v_bounds.month_label
  );
end;
$$;
revoke all on function public.admin_list_temp_grants(text, text) from public;
grant execute on function public.admin_list_temp_grants(text, text) to authenticated;

-- 17.6 Plans & Subscriptions Management (with explicit grandfathering control!)
create or replace function public.admin_list_plans_and_subscriptions()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_plans jsonb;
  v_subs jsonb;
begin
  v_admin := private.require_platform_admin();

  select coalesce(jsonb_agg(row_to_json(pl) order by pl.sort_order asc), '[]'::jsonb) into v_plans
  from (
    select
      p.*,
      (select count(*)::integer from public.subscriptions s where s.plan_code = p.code and s.status = 'active') as active_subscribers
    from public.subscription_plans p
  ) pl;

  select coalesce(jsonb_agg(row_to_json(sr) order by sr.updated_at desc), '[]'::jsonb) into v_subs
  from (
    select
      s.id, s.business_id, b.name as business_name, b.owner_full_name,
      s.plan_code, s.plan_name, s.price_ugx, s.status,
      s.started_at, s.expires_at, s.next_billing_date, s.updated_at
    from public.subscriptions s
    join public.businesses b on b.id = s.business_id
  ) sr;

  return jsonb_build_object('plans', v_plans, 'subscriptions', v_subs, 'server_now', now());
end;
$$;
revoke all on function public.admin_list_plans_and_subscriptions() from public;
grant execute on function public.admin_list_plans_and_subscriptions() to authenticated;

create or replace function public.admin_upsert_plan(
  p_code text,
  p_name text,
  p_short_name text,
  p_tagline text,
  p_price_ugx bigint,
  p_billing_duration_days integer,
  p_max_products integer,
  p_max_customers integer,
  p_max_monthly_orders integer,
  p_max_team_members integer,
  p_can_export boolean,
  p_has_advanced_reports boolean,
  p_has_staff_roles boolean,
  p_has_audit_logs boolean,
  p_has_priority_support boolean,
  p_features jsonb,
  p_is_active boolean,
  p_apply_to_existing boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_code text := lower(regexp_replace(btrim(coalesce(p_code, '')), '[^a-z0-9_-]', '', 'g'));
begin
  v_admin := private.require_platform_admin(array['superadmin']);
  if length(v_code) < 2 then
    raise exception 'INVALID_CODE: Plan code must be at least 2 alphanumeric characters.';
  end if;

  insert into public.subscription_plans (
    code, name, short_name, tagline, price_ugx, billing_duration_days,
    max_products, max_customers, max_monthly_orders, max_team_members,
    can_export, has_advanced_reports, has_staff_roles, has_audit_logs, has_priority_support,
    features, is_active, apply_changes_to_existing
  ) values (
    v_code, btrim(p_name), btrim(p_short_name), coalesce(p_tagline, ''),
    greatest(0, coalesce(p_price_ugx, 0)), greatest(1, coalesce(p_billing_duration_days, 30)),
    p_max_products, p_max_customers, p_max_monthly_orders, greatest(1, coalesce(p_max_team_members, 1)),
    coalesce(p_can_export, false), coalesce(p_has_advanced_reports, false), coalesce(p_has_staff_roles, false),
    coalesce(p_has_audit_logs, false), coalesce(p_has_priority_support, false),
    coalesce(p_features, '[]'::jsonb), coalesce(p_is_active, true), coalesce(p_apply_to_existing, false)
  )
  on conflict (code) do update set
    name = excluded.name,
    short_name = excluded.short_name,
    tagline = excluded.tagline,
    price_ugx = excluded.price_ugx,
    billing_duration_days = excluded.billing_duration_days,
    max_products = excluded.max_products,
    max_customers = excluded.max_customers,
    max_monthly_orders = excluded.max_monthly_orders,
    max_team_members = excluded.max_team_members,
    can_export = excluded.can_export,
    has_advanced_reports = excluded.has_advanced_reports,
    has_staff_roles = excluded.has_staff_roles,
    has_audit_logs = excluded.has_audit_logs,
    has_priority_support = excluded.has_priority_support,
    features = excluded.features,
    is_active = excluded.is_active,
    apply_changes_to_existing = excluded.apply_changes_to_existing;

  -- Explicit grandfathering rule: ONLY propagate to existing subscribers if p_apply_to_existing = true!
  if p_apply_to_existing then
    update public.subscriptions
    set plan_name = btrim(p_name),
        price_ugx = greatest(0, coalesce(p_price_ugx, 0)),
        max_products = p_max_products,
        max_customers = p_max_customers,
        monthly_order_limit = p_max_monthly_orders,
        max_team_members = greatest(1, coalesce(p_max_team_members, 1)),
        can_export = coalesce(p_can_export, false),
        has_advanced_reports = coalesce(p_has_advanced_reports, false),
        has_staff_roles = coalesce(p_has_staff_roles, false),
        has_audit_logs = coalesce(p_has_audit_logs, false),
        has_priority_support = coalesce(p_has_priority_support, false)
    where plan_code = v_code;
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, outcome, metadata)
  values (
    v_admin.user_id, v_admin.role, 'plan_upserted', 'subscription_plan', v_code, 'success',
    jsonb_build_object('price_ugx', p_price_ugx, 'apply_to_existing', p_apply_to_existing, 'is_active', p_is_active)
  );

  return jsonb_build_object('ok', true, 'code', v_code);
end;
$$;
revoke all on function public.admin_upsert_plan(text, text, text, text, bigint, integer, integer, integer, integer, integer, boolean, boolean, boolean, boolean, boolean, jsonb, boolean, boolean) from public;
grant execute on function public.admin_upsert_plan(text, text, text, text, bigint, integer, integer, integer, integer, integer, boolean, boolean, boolean, boolean, boolean, jsonb, boolean, boolean) to authenticated;

-- 17.7 Revenue & Financial Reports (Strictly VERIFIED payments only!)
create or replace function public.admin_get_revenue_report(
  p_from date default (current_date - 30),
  p_to date default current_date
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_from timestamptz := (coalesce(p_from, current_date - 30)::timestamp at time zone 'Africa/Kampala');
  v_to timestamptz := ((coalesce(p_to, current_date) + 1)::timestamp at time zone 'Africa/Kampala');
  v_summary jsonb;
  v_by_plan jsonb;
  v_by_method jsonb;
  v_expirations jsonb;
begin
  v_admin := private.require_platform_admin();

  select jsonb_build_object(
    'verified_revenue_ugx', coalesce((select sum(submitted_amount_ugx) from public.subscription_payments where verification_status = 'verified' and verified_at >= v_from and verified_at < v_to), 0),
    'verified_count', (select count(*) from public.subscription_payments where verification_status = 'verified' and verified_at >= v_from and verified_at < v_to),
    'pending_amount_ugx', coalesce((select sum(submitted_amount_ugx) from public.subscription_payments where verification_status = 'pending' and submitted_at >= v_from and submitted_at < v_to), 0),
    'pending_count', (select count(*) from public.subscription_payments where verification_status = 'pending' and submitted_at >= v_from and submitted_at < v_to),
    'rejected_amount_ugx', coalesce((select sum(submitted_amount_ugx) from public.subscription_payments where verification_status = 'rejected' and verified_at >= v_from and verified_at < v_to), 0),
    'rejected_count', (select count(*) from public.subscription_payments where verification_status = 'rejected' and verified_at >= v_from and verified_at < v_to),
    'refunded_amount_ugx', coalesce((select sum(submitted_amount_ugx) from public.subscription_payments where verification_status = 'refunded' and verified_at >= v_from and verified_at < v_to), 0)
  ) into v_summary;

  select coalesce(jsonb_agg(row_to_json(bp)), '[]'::jsonb) into v_by_plan
  from (
    select plan_code, plan_name, count(*)::integer as payments, coalesce(sum(submitted_amount_ugx), 0)::bigint as revenue_ugx
    from public.subscription_payments
    where verification_status = 'verified' and verified_at >= v_from and verified_at < v_to
    group by plan_code, plan_name
    order by revenue_ugx desc
  ) bp;

  select coalesce(jsonb_agg(row_to_json(bm)), '[]'::jsonb) into v_by_method
  from (
    select payment_method, count(*)::integer as payments, coalesce(sum(submitted_amount_ugx), 0)::bigint as revenue_ugx
    from public.subscription_payments
    where verification_status = 'verified' and verified_at >= v_from and verified_at < v_to
    group by payment_method
    order by revenue_ugx desc
  ) bm;

  select coalesce(jsonb_agg(row_to_json(ex)), '[]'::jsonb) into v_expirations
  from (
    select s.id, b.name as business_name, s.plan_name, s.expires_at, s.status
    from public.subscriptions s
    join public.businesses b on b.id = s.business_id
    where s.plan_code <> 'free' and s.expires_at is not null
    order by s.expires_at asc
    limit 20
  ) ex;

  return jsonb_build_object(
    'currency', 'UGX',
    'from', p_from,
    'to', p_to,
    'summary', v_summary,
    'by_plan', v_by_plan,
    'by_method', v_by_method,
    'expirations', v_expirations
  );
end;
$$;
revoke all on function public.admin_get_revenue_report(date, date) from public;
grant execute on function public.admin_get_revenue_report(date, date) to authenticated;

-- 17.8 Audit Logs List
create or replace function public.admin_list_audit_logs(
  p_action text default 'all',
  p_limit integer default 100
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_rows jsonb;
begin
  v_admin := private.require_platform_admin();

  select coalesce(jsonb_agg(row_to_json(r) order by r.created_at desc), '[]'::jsonb) into v_rows
  from (
    select
      a.id, a.business_id, b.name as business_name,
      a.actor_id, a.actor_role, a.action, a.entity_type, a.entity_id,
      a.reason, a.outcome, a.metadata, a.created_at
    from public.audit_logs a
    left join public.businesses b on b.id = a.business_id
    where p_action = 'all' or a.action = p_action
    order by a.created_at desc
    limit greatest(1, least(coalesce(p_limit, 100), 500))
  ) r;

  return jsonb_build_object('logs', v_rows);
end;
$$;
revoke all on function public.admin_list_audit_logs(text, integer) from public;
grant execute on function public.admin_list_audit_logs(text, integer) to authenticated;

-- 17.9 Support Centre RPCs (Customer + Admin with Internal Notes)
create or replace function public.create_support_ticket(
  p_business_id uuid,
  p_subject text,
  p_category text,
  p_priority text,
  p_body text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_biz public.businesses;
  v_ticket_id uuid;
begin
  if auth.uid() is null then raise exception 'UNAUTHORIZED: Sign in required.'; end if;
  if not private.is_business_member(p_business_id, auth.uid()) then
    raise exception 'FORBIDDEN: Not a member of this business.';
  end if;
  select * into v_biz from public.businesses where id = p_business_id;

  insert into public.support_tickets (business_id, owner_id, created_by_user_id, subject, category, priority, status)
  values (p_business_id, v_biz.owner_id, auth.uid(), btrim(p_subject), coalesce(p_category, 'General'), coalesce(p_priority, 'normal'), 'open')
  returning id into v_ticket_id;

  insert into public.support_ticket_messages (ticket_id, sender_user_id, sender_role, body, is_internal)
  values (v_ticket_id, auth.uid(), 'customer', btrim(p_body), false);

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, outcome)
  values (p_business_id, v_biz.owner_id, auth.uid(), 'user', 'support_ticket_created', 'support_ticket', v_ticket_id::text, 'success');

  return jsonb_build_object('ok', true, 'ticket_id', v_ticket_id);
end;
$$;
revoke all on function public.create_support_ticket(uuid, text, text, text, text) from public;
grant execute on function public.create_support_ticket(uuid, text, text, text, text) to authenticated;

create or replace function public.admin_list_support_tickets(p_status text default 'all')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_rows jsonb;
begin
  v_admin := private.require_platform_admin();

  select coalesce(jsonb_agg(row_to_json(r) order by r.updated_at desc), '[]'::jsonb) into v_rows
  from (
    select
      t.id, t.business_id, b.name as business_name, b.owner_full_name, b.email as business_email,
      t.subject, t.category, t.priority, t.status, t.assigned_admin_id,
      t.created_at, t.updated_at,
      coalesce(
        (
          select jsonb_agg(to_jsonb(m) order by m.created_at asc)
          from public.support_ticket_messages m where m.ticket_id = t.id
        ),
        '[]'::jsonb
      ) as messages
    from public.support_tickets t
    join public.businesses b on b.id = t.business_id
    where p_status = 'all' or t.status = p_status
  ) r;

  return jsonb_build_object('tickets', v_rows);
end;
$$;
revoke all on function public.admin_list_support_tickets(text) from public;
grant execute on function public.admin_list_support_tickets(text) to authenticated;

create or replace function public.admin_reply_support_ticket(
  p_ticket_id uuid,
  p_body text,
  p_is_internal boolean default false,
  p_status text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
  v_ticket public.support_tickets;
begin
  v_admin := private.require_platform_admin();
  select * into v_ticket from public.support_tickets where id = p_ticket_id for update;
  if v_ticket.id is null then raise exception 'NOT_FOUND: Support ticket not found.'; end if;

  if btrim(coalesce(p_body, '')) <> '' then
    insert into public.support_ticket_messages (ticket_id, sender_user_id, sender_role, body, is_internal)
    values (p_ticket_id, v_admin.user_id, 'admin', btrim(p_body), coalesce(p_is_internal, false));
  end if;

  update public.support_tickets
  set status = coalesce(p_status, status),
      assigned_admin_id = coalesce(assigned_admin_id, v_admin.user_id)
  where id = p_ticket_id;

  if not coalesce(p_is_internal, false) and btrim(coalesce(p_body, '')) <> '' then
    insert into public.notifications (business_id, owner_id, category, title, message)
    values (v_ticket.business_id, v_ticket.owner_id, 'Security', 'Support Reply: ' || v_ticket.subject, left(btrim(p_body), 200));
  end if;

  insert into public.audit_logs (business_id, owner_id, actor_id, actor_role, action, entity_type, entity_id, outcome, metadata)
  values (v_ticket.business_id, v_ticket.owner_id, v_admin.user_id, v_admin.role, 'support_ticket_updated', 'support_ticket', p_ticket_id::text, 'success', jsonb_build_object('is_internal', p_is_internal, 'status', coalesce(p_status, v_ticket.status)));

  return jsonb_build_object('ok', true, 'ticket_id', p_ticket_id);
end;
$$;
revoke all on function public.admin_reply_support_ticket(uuid, text, boolean, text) from public;
grant execute on function public.admin_reply_support_ticket(uuid, text, boolean, text) to authenticated;

-- 17.10 Platform Settings Read & Validated Admin Update
create or replace function public.admin_update_platform_settings(
  p_platform_name text,
  p_support_email text,
  p_default_currency text,
  p_default_timezone text,
  p_temp_access_duration_hours integer,
  p_temp_access_monthly_limit integer,
  p_grace_period_days integer,
  p_payment_instructions text,
  p_notify_on_payment_submit boolean,
  p_notify_on_temp_expiry boolean,
  p_maintenance_mode boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin public.platform_admins;
begin
  v_admin := private.require_platform_admin(array['superadmin']);

  update public.platform_settings
  set platform_name = btrim(coalesce(p_platform_name, platform_name)),
      support_email = btrim(coalesce(p_support_email, support_email)),
      default_currency = upper(btrim(coalesce(p_default_currency, default_currency))),
      default_timezone = btrim(coalesce(p_default_timezone, default_timezone)),
      temp_access_duration_hours = greatest(1, least(coalesce(p_temp_access_duration_hours, 48), 168)),
      temp_access_monthly_limit = greatest(0, least(coalesce(p_temp_access_monthly_limit, 5), 20)),
      grace_period_days = greatest(0, least(coalesce(p_grace_period_days, 3), 30)),
      payment_instructions = coalesce(p_payment_instructions, payment_instructions),
      notify_on_payment_submit = coalesce(p_notify_on_payment_submit, true),
      notify_on_temp_expiry = coalesce(p_notify_on_temp_expiry, true),
      maintenance_mode = coalesce(p_maintenance_mode, false),
      updated_by = v_admin.user_id
  where id = 1;

  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, outcome, metadata)
  values (v_admin.user_id, v_admin.role, 'platform_settings_updated', 'platform_settings', '1', 'success', jsonb_build_object('maintenance_mode', p_maintenance_mode, 'temp_access_monthly_limit', p_temp_access_monthly_limit));

  return (select to_jsonb(ps) from public.platform_settings ps where id = 1);
end;
$$;
revoke all on function public.admin_update_platform_settings(text, text, text, text, integer, integer, integer, text, boolean, boolean, boolean) from public;
grant execute on function public.admin_update_platform_settings(text, text, text, text, integer, integer, integer, text, boolean, boolean, boolean) to authenticated;

-- ----------------------------------------------------------------------------
-- 18. STRICT ROW-LEVEL SECURITY & HARDENED GRANTS
-- ----------------------------------------------------------------------------
alter table public.platform_admins enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.platform_settings enable row level security;
alter table public.temporary_access_grants enable row level security;
alter table public.support_tickets enable row level security;
alter table public.support_ticket_messages enable row level security;

-- platform_admins: Only see own row (or active superadmins); ZERO direct write policies!
drop policy if exists "platform_admins_select_self" on public.platform_admins;
create policy "platform_admins_select_self" on public.platform_admins
  for select to authenticated
  using ((select auth.uid()) = user_id or private.is_platform_admin((select auth.uid())));

-- subscription_plans: Readable by authenticated users; modifications ONLY via admin RPC
drop policy if exists "subscription_plans_select_active" on public.subscription_plans;
create policy "subscription_plans_select_active" on public.subscription_plans
  for select to authenticated
  using (is_active = true or private.is_platform_admin((select auth.uid())));

-- platform_settings: Readable by authenticated users; modifications ONLY via admin RPC
drop policy if exists "platform_settings_select_auth" on public.platform_settings;
create policy "platform_settings_select_auth" on public.platform_settings
  for select to authenticated
  using (true);

-- HARDEN subscriptions: Prevent client-side plan/status/expiry tampering!
drop policy if exists "subscriptions_update_own" on public.subscriptions;
revoke update on public.subscriptions from authenticated;

-- HARDEN subscription_payments: All submissions & verification MUST go through atomic RPCs!
drop policy if exists "sub_payments_insert_own" on public.subscription_payments;
revoke insert, update, delete on public.subscription_payments from authenticated;

drop policy if exists "sub_payments_select_own" on public.subscription_payments;
drop policy if exists "sub_payments_select_member" on public.subscription_payments;
create policy "sub_payments_select_member" on public.subscription_payments
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())) or private.is_platform_admin((select auth.uid())));

-- temporary_access_grants: Read-only for business members; ZERO client write access!
drop policy if exists "temp_grants_select_member" on public.temporary_access_grants;
create policy "temp_grants_select_member" on public.temporary_access_grants
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())) or private.is_platform_admin((select auth.uid())));

-- support_tickets: Business members can view their own tickets; admins see all
drop policy if exists "support_tickets_select_member" on public.support_tickets;
create policy "support_tickets_select_member" on public.support_tickets
  for select to authenticated
  using (private.is_business_member(business_id, (select auth.uid())) or private.is_platform_admin((select auth.uid())));

-- support_ticket_messages: Internal notes STRICTLY hidden from customers!
drop policy if exists "support_messages_select_visible" on public.support_ticket_messages;
create policy "support_messages_select_visible" on public.support_ticket_messages
  for select to authenticated
  using (
    private.is_platform_admin((select auth.uid()))
    or (
      is_internal = false
      and exists (
        select 1 from public.support_tickets t
        where t.id = ticket_id
          and private.is_business_member(t.business_id, (select auth.uid()))
      )
    )
  );

-- Allow RLS policies evaluated under authenticated role to call private membership/admin predicates
-- (private schema is not exposed to PostgREST, so these cannot be invoked via HTTP RPC)
grant usage on schema private to authenticated;
grant execute on function private.is_business_member(uuid, uuid) to authenticated;
grant execute on function private.is_platform_admin(uuid, text[]) to authenticated;

-- Explicit PostgREST Data API Grants (least privilege — explicitly revoke Supabase default table writes!)
revoke insert, update, delete on public.platform_admins from anon, authenticated;
revoke insert, update, delete on public.subscription_plans from anon, authenticated;
revoke insert, update, delete on public.platform_settings from anon, authenticated;
revoke insert, update, delete on public.temporary_access_grants from anon, authenticated;
revoke insert, update, delete on public.support_tickets from anon, authenticated;
revoke insert, update, delete on public.support_ticket_messages from anon, authenticated;
revoke update, delete on public.audit_logs from anon, authenticated;

grant select on public.platform_admins to authenticated;
grant select on public.subscription_plans to authenticated;
grant select on public.platform_settings to authenticated;
grant select on public.temporary_access_grants to authenticated;
grant select on public.support_tickets to authenticated;
grant select on public.support_ticket_messages to authenticated;

-- Revoke anon EXECUTE on all privileged public RPCs (defense in depth!)
revoke execute on function public.get_effective_entitlements(uuid, timestamptz) from anon;
revoke execute on function public.expire_due_temporary_grants(uuid, timestamptz) from anon, authenticated;
revoke execute on function public.submit_subscription_payment(uuid, text, bigint, text, text, text, text) from anon;
revoke execute on function public.get_business_billing_status(uuid) from anon;
revoke execute on function public.downgrade_to_free_plan(uuid) from anon;
revoke execute on function public.create_support_ticket(uuid, text, text, text, text) from anon;
revoke execute on function public.admin_verify_session() from anon;
revoke execute on function public.admin_approve_subscription_payment(uuid, text) from anon;
revoke execute on function public.admin_reject_subscription_payment(uuid, text) from anon;
revoke execute on function public.admin_request_payment_info(uuid, text) from anon;
revoke execute on function public.admin_revoke_temporary_grant(uuid, text) from anon;
revoke execute on function public.admin_get_overview(integer) from anon;
revoke execute on function public.admin_list_businesses(text, text, text) from anon;
revoke execute on function public.admin_get_business_detail(uuid) from anon;
revoke execute on function public.admin_set_business_status(uuid, text, text) from anon;
revoke execute on function public.admin_list_users(text) from anon;
revoke execute on function public.admin_list_payments(text, text) from anon;
revoke execute on function public.admin_list_temp_grants(text, text) from anon;
revoke execute on function public.admin_list_plans_and_subscriptions() from anon;
revoke execute on function public.admin_upsert_plan(text, text, text, text, bigint, integer, integer, integer, integer, integer, boolean, boolean, boolean, boolean, boolean, jsonb, boolean, boolean) from anon;
revoke execute on function public.admin_get_revenue_report(date, date) from anon;
revoke execute on function public.admin_list_audit_logs(text, integer) from anon;
revoke execute on function public.admin_list_support_tickets(text) from anon;
revoke execute on function public.admin_reply_support_ticket(uuid, text, boolean, text) from anon;
revoke execute on function public.admin_update_platform_settings(text, text, text, text, integer, integer, integer, text, boolean, boolean, boolean) from anon;
