-- ============================================================================
-- STRIZH Orders — Backend Subscription Entitlement Enforcement (Migration 02)
-- Enforces Free / Starter / Business limits directly inside PostgreSQL:
--   - Free:     10 products, 30 customers, 20 orders/month, 1 team member (owner)
--   - Starter:  Unlimited products/customers, 200 orders/month, 1 team member
--   - Business: Unlimited products/customers/orders, up to 5 team members
-- Rules:
--   - Monthly order counts include Cancelled orders (cannot bypass via cancel)
--   - Edits never count as new orders (BEFORE INSERT only)
--   - Existing historical records are NEVER deleted on downgrade/expiry
-- ============================================================================

alter table public.businesses
  add column if not exists plan_selected boolean not null default false;

create or replace function public.enforce_product_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
begin
  select coalesce(plan_code, 'free') into v_plan
  from public.subscriptions
  where business_id = new.business_id
  limit 1;

  if coalesce(v_plan, 'free') = 'free' then
    select count(*) into v_count
    from public.products
    where business_id = new.business_id and is_archived = false;

    if v_count >= 10 then
      raise exception 'PLAN_LIMIT_PRODUCTS: Free plan allows up to 10 products. Upgrade to Starter for unlimited products.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_product_limit on public.products;
create trigger trg_enforce_product_limit
  before insert on public.products
  for each row execute function public.enforce_product_limit();

create or replace function public.enforce_customer_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
begin
  select coalesce(plan_code, 'free') into v_plan
  from public.subscriptions
  where business_id = new.business_id
  limit 1;

  if coalesce(v_plan, 'free') = 'free' then
    select count(*) into v_count
    from public.customers
    where business_id = new.business_id;

    if v_count >= 30 then
      raise exception 'PLAN_LIMIT_CUSTOMERS: Free plan allows up to 30 customers. Upgrade to Starter for unlimited customers.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_customer_limit on public.customers;
create trigger trg_enforce_customer_limit
  before insert on public.customers
  for each row execute function public.enforce_customer_limit();

create or replace function public.enforce_monthly_order_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan text;
  v_limit integer;
  v_count integer;
begin
  select coalesce(plan_code, 'free'), monthly_order_limit
    into v_plan, v_limit
  from public.subscriptions
  where business_id = new.business_id
  limit 1;

  v_plan := coalesce(v_plan, 'free');
  if v_plan = 'free' then
    v_limit := coalesce(v_limit, 20);
  elsif v_plan = 'starter' then
    v_limit := coalesce(v_limit, 200);
  else
    v_limit := null;
  end if;

  if v_limit is not null then
    -- Count ALL orders created this calendar month (including Cancelled)
    select count(*) into v_count
    from public.orders
    where business_id = new.business_id
      and created_at >= date_trunc('month', now());

    if v_count >= v_limit then
      raise exception 'PLAN_LIMIT_ORDERS: You have reached your monthly order limit (% / %). Upgrade your plan to create more orders.', v_count, v_limit;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_monthly_order_limit on public.orders;
create trigger trg_enforce_monthly_order_limit
  before insert on public.orders
  for each row execute function public.enforce_monthly_order_limit();

create or replace function public.enforce_team_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
  v_max integer;
begin
  -- Always allow creating the initial Owner row
  if new.role = 'Owner' then
    return new;
  end if;

  select coalesce(plan_code, 'free') into v_plan
  from public.subscriptions
  where business_id = new.business_id
  limit 1;

  v_max := case when coalesce(v_plan, 'free') = 'business' then 5 else 1 end;

  select count(*) into v_count
  from public.team_members
  where business_id = new.business_id and status <> 'Disabled';

  if v_count >= v_max then
    raise exception 'PLAN_LIMIT_TEAM: Your current plan allows up to % team account(s). Upgrade to Business Plan for up to 5 staff accounts.', v_max;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_team_limit on public.team_members;
create trigger trg_enforce_team_limit
  before insert on public.team_members
  for each row execute function public.enforce_team_limit();
