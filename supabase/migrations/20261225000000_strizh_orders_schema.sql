-- ============================================================================
-- STRIZH Orders — Complete Production Database Schema (PostgreSQL 17 / Supabase)
-- Implements Sections 1–20 of the STRIZH Orders Specification:
--   1.  businesses            (onboarding profile, prefs, delivery, appearance)
--   2.  subscriptions         (Free / Starter / Business SaaS plans)
--   3.  subscription_payments (verified billing history)
--   4.  team_members          (Owner / Manager / Salesperson / Accountant)
--   5.  products              (catalogue, SKU, stock, Cloudflare R2 image_url, archive)
--   6.  customers             (deduped per-business customer directory)
--   7.  orders                (8 lifecycle statuses, 6 sources, delivery & totals)
--   8.  order_items           (immutable snapshot of product name & selling price)
--   9.  order_status_history  (automatic timestamped status audit log)
--   10. payments              (independent transactions, auto balance & payment_status)
--   11. notifications         (real read/unread & deletable business alerts)
--   12. audit_logs            (security & financial compliance trail)
-- ============================================================================

-- 1. BUSINESSES
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  owner_full_name text not null default '',
  name text not null default 'My Business',
  description text,
  category text not null default 'Fashion & Apparel',
  logo_url text,
  email text,
  phone text,
  whatsapp_number text,
  country text not null default 'Uganda',
  city text not null default 'Kampala',
  address text not null default 'Kampala, Uganda',
  currency text not null default 'UGX',
  timezone text not null default 'Africa/Kampala',
  date_format text not null default 'DD/MM/YYYY',
  pickup_enabled boolean not null default true,
  delivery_enabled boolean not null default true,
  default_delivery_fee_ugx bigint not null default 5000 check (default_delivery_fee_ugx >= 0),
  accepted_payment_methods text[] not null default array['MTN Mobile Money', 'Airtel Money', 'Bank Transfer', 'Cash'],
  is_active boolean not null default true,
  onboarding_completed boolean not null default false,
  appearance_mode text not null default 'light' check (appearance_mode in ('light', 'dark')),
  notify_email boolean not null default true,
  notify_sms boolean not null default true,
  notify_order_alerts boolean not null default true,
  notify_payment_reminders boolean not null default true,
  next_order_seq integer not null default 1 check (next_order_seq > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_businesses_owner_id on public.businesses (owner_id);

-- 2. SUBSCRIPTIONS
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null default 'free' check (plan_code in ('free', 'starter', 'business')),
  plan_name text not null default 'Free Plan',
  price_ugx bigint not null default 0 check (price_ugx >= 0),
  monthly_order_limit integer default 20,
  billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  status text not null default 'active' check (status in ('active', 'trialing', 'past_due', 'cancelled')),
  next_billing_date date not null default (current_date + interval '30 days')::date,
  grace_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_owner_id on public.subscriptions (owner_id);
create index if not exists idx_subscriptions_business_id on public.subscriptions (business_id);

-- 3. SUBSCRIPTION PAYMENTS (Billing History)
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references public.subscriptions(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  plan_name text not null,
  amount_ugx bigint not null check (amount_ugx >= 0),
  payment_method text not null default 'MTN Mobile Money',
  reference text,
  status text not null default 'Verified' check (status in ('Pending', 'Verified', 'Failed')),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_sub_payments_owner_id on public.subscription_payments (owner_id);
create index if not exists idx_sub_payments_sub_id on public.subscription_payments (subscription_id);
create index if not exists idx_sub_payments_business_id on public.subscription_payments (business_id);

-- 4. TEAM MEMBERS
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  member_user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text not null,
  role text not null default 'Salesperson' check (role in ('Owner', 'Manager', 'Salesperson', 'Accountant')),
  status text not null default 'Active' check (status in ('Active', 'Invited', 'Disabled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_team_members_owner_id on public.team_members (owner_id);
create index if not exists idx_team_members_business_id on public.team_members (business_id);
create index if not exists idx_team_members_member_user_id on public.team_members (member_user_id);

-- 5. PRODUCTS
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  sku text,
  price_ugx bigint not null check (price_ugx >= 0),
  stock integer not null default 0 check (stock >= 0),
  status text not null default 'Active' check (status in ('Active', 'Low Stock', 'Inactive', 'Archived')),
  is_archived boolean not null default false,
  artwork text not null default 'shoes' check (artwork in ('shoes', 'tshirt', 'hoodie', 'cap', 'bag', 'phone')),
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_owner_id on public.products (owner_id);
create index if not exists idx_products_business_id on public.products (business_id);
create index if not exists idx_products_owner_created on public.products (owner_id, created_at desc);

-- 6. CUSTOMERS (Deduplicated per business by normalized phone)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  delivery_address text not null default 'Kampala, Uganda',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, phone)
);

create index if not exists idx_customers_owner_id on public.customers (owner_id);
create index if not exists idx_customers_business_id on public.customers (business_id);

-- 7. ORDERS
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  order_number text not null,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  source text not null default 'WhatsApp' check (source in ('WhatsApp', 'Instagram', 'TikTok', 'Facebook', 'Walk-in', 'Other')),
  delivery_type text not null default 'delivery' check (delivery_type in ('delivery', 'pickup')),
  delivery_location text not null default 'Kampala, Uganda',
  delivery_person text,
  delivery_status text not null default 'Awaiting Dispatch' check (delivery_status in ('Awaiting Dispatch', 'Dispatched', 'Delivered', 'Failed', 'Returned')),
  product_summary text not null,
  subtotal_ugx bigint not null default 0 check (subtotal_ugx >= 0),
  discount_ugx bigint not null default 0 check (discount_ugx >= 0),
  delivery_fee_ugx bigint not null default 0 check (delivery_fee_ugx >= 0),
  total_amount_ugx bigint not null check (total_amount_ugx >= 0),
  paid_amount_ugx bigint not null default 0 check (paid_amount_ugx >= 0),
  payment_status text not null default 'Unpaid' check (payment_status in ('Unpaid', 'Partially Paid', 'Paid')),
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'Processing', 'Ready', 'Out for Delivery', 'Delivered', 'Cancelled', 'Returned')),
  notes text,
  ordered_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, order_number)
);

create index if not exists idx_orders_owner_id on public.orders (owner_id);
create index if not exists idx_orders_business_id on public.orders (business_id);
create index if not exists idx_orders_customer_id on public.orders (customer_id);
create index if not exists idx_orders_owner_ordered_at on public.orders (owner_id, ordered_at desc);
create index if not exists idx_orders_owner_status on public.orders (owner_id, status);

-- 8. ORDER ITEMS (Immutable price/name snapshot at order time)
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  artwork text not null default 'shoes',
  image_url text,
  quantity integer not null check (quantity > 0),
  unit_price_ugx bigint not null check (unit_price_ugx >= 0),
  line_total_ugx bigint generated always as (quantity * unit_price_ugx) stored,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_owner_id on public.order_items (owner_id);
create index if not exists idx_order_items_business_id on public.order_items (business_id);
create index if not exists idx_order_items_product_id on public.order_items (product_id);

-- 9. ORDER STATUS HISTORY
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  previous_status text,
  new_status text not null,
  changed_by_user_id uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_history_order_id on public.order_status_history (order_id, created_at desc);
create index if not exists idx_order_history_owner_id on public.order_status_history (owner_id);
create index if not exists idx_order_history_business_id on public.order_status_history (business_id);
create index if not exists idx_order_history_changed_by on public.order_status_history (changed_by_user_id);

-- 10. PAYMENTS
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  amount_ugx bigint not null check (amount_ugx > 0),
  payment_method text not null default 'MTN Mobile Money' check (payment_method in ('MTN Mobile Money', 'Airtel Money', 'Bank Transfer', 'Cash', 'Other')),
  transaction_reference text,
  payment_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_owner_id on public.payments (owner_id);
create index if not exists idx_payments_business_id on public.payments (business_id);
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_payments_owner_date on public.payments (owner_id, payment_date desc);
create unique index if not exists idx_payments_unique_ref on public.payments (business_id, transaction_reference)
  where transaction_reference is not null and btrim(transaction_reference) <> '';

-- 11. NOTIFICATIONS (Real, persistent, read/unread & deletable)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  category text not null default 'Orders' check (category in ('Orders', 'Payments', 'Delivery', 'Subscription', 'Security')),
  title text not null,
  message text not null,
  related_order_id uuid references public.orders(id) on delete set null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_owner_created on public.notifications (owner_id, created_at desc);
create index if not exists idx_notifications_business_id on public.notifications (business_id);
create index if not exists idx_notifications_related_order on public.notifications (related_order_id);

-- 12. AUDIT LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_owner_created on public.audit_logs (owner_id, created_at desc);
create index if not exists idx_audit_logs_business_id on public.audit_logs (business_id);
create index if not exists idx_audit_logs_actor_id on public.audit_logs (actor_id);

-- ============================================================================
-- TRIGGERS & AUTOMATION FUNCTIONS
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at before update on public.customers
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Auto-assign sequential #ORD-XXXX order number per business
create or replace function public.assign_order_number()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_seq integer;
begin
  if new.order_number is null or btrim(new.order_number) = '' then
    update public.businesses
    set next_order_seq = next_order_seq + 1
    where id = new.business_id
    returning next_order_seq - 1 into v_seq;

    new.order_number := '#ORD-' || lpad(coalesce(v_seq, 1)::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_assign_number on public.orders;
create trigger trg_orders_assign_number
  before insert on public.orders
  for each row execute function public.assign_order_number();

-- Auto-log order creation + status transitions into order_status_history & notifications
create or replace function public.log_order_lifecycle()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, business_id, owner_id, previous_status, new_status, changed_by_user_id, note)
    values (new.id, new.business_id, new.owner_id, null, new.status, auth.uid(), 'Order created');

    insert into public.notifications (business_id, owner_id, category, title, message, related_order_id)
    values (new.business_id, new.owner_id, 'Orders', 'New Order Created', new.order_number || ' • ' || new.customer_name || ' (UGX ' || new.total_amount_ugx || ')', new.id);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.order_status_history (order_id, business_id, owner_id, previous_status, new_status, changed_by_user_id, note)
    values (new.id, new.business_id, new.owner_id, old.status, new.status, auth.uid(), 'Status updated');

    insert into public.notifications (business_id, owner_id, category, title, message, related_order_id)
    values (
      new.business_id,
      new.owner_id,
      case when new.status in ('Out for Delivery', 'Delivered', 'Returned') then 'Delivery' else 'Orders' end,
      'Order ' || new.status,
      new.order_number || ' moved from ' || old.status || ' to ' || new.status,
      new.id
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_orders_lifecycle on public.orders;
create trigger trg_orders_lifecycle
  after insert or update of status on public.orders
  for each row execute function public.log_order_lifecycle();

-- Recalculate orders.paid_amount_ugx & payment_status whenever payments change + notify
create or replace function public.sync_order_paid_amount()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_paid bigint;
  v_total bigint;
  v_order_num text;
  v_pay_status text;
begin
  v_order_id := coalesce(new.order_id, old.order_id);
  select coalesce(sum(amount_ugx), 0) into v_paid
  from public.payments
  where order_id = v_order_id;

  select total_amount_ugx, order_number into v_total, v_order_num
  from public.orders
  where id = v_order_id;

  v_pay_status := case
    when v_paid <= 0 then 'Unpaid'
    when v_paid >= coalesce(v_total, 0) then 'Paid'
    else 'Partially Paid'
  end;

  update public.orders
  set paid_amount_ugx = v_paid,
      payment_status = v_pay_status,
      updated_at = now()
  where id = v_order_id;

  if tg_op = 'INSERT' then
    insert into public.notifications (business_id, owner_id, category, title, message, related_order_id)
    values (new.business_id, new.owner_id, 'Payments', 'Payment Received', 'UGX ' || new.amount_ugx || ' via ' || new.payment_method || ' for ' || coalesce(v_order_num, 'Order'), v_order_id);
  end if;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_payments_sync_order on public.payments;
create trigger trg_payments_sync_order
  after insert or update or delete on public.payments
  for each row execute function public.sync_order_paid_amount();

-- Auto-bootstrap business, Free Plan subscription, owner team row, and welcome notification on auth.users signup
create schema if not exists private;
revoke all on schema private from public;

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
begin
  v_business_name := nullif(btrim(new.raw_user_meta_data ->> 'business_name'), '');
  v_full_name := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(coalesce(new.email, 'Owner'), '@', 1));
  if v_business_name is null then
    v_business_name := v_full_name || ' Store';
  end if;
  v_phone := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'phone'), ''), new.phone);

  insert into public.businesses (owner_id, owner_full_name, name, email, phone, whatsapp_number)
  values (new.id, v_full_name, v_business_name, new.email, v_phone, v_phone)
  on conflict (owner_id) do nothing
  returning id into v_business_id;

  if v_business_id is not null then
    insert into public.subscriptions (business_id, owner_id, plan_code, plan_name, price_ugx, monthly_order_limit, billing_cycle, status)
    values (v_business_id, new.id, 'free', 'Free Plan', 0, 20, 'monthly', 'active')
    on conflict (business_id) do nothing;

    insert into public.team_members (business_id, owner_id, member_user_id, full_name, email, role, status)
    values (v_business_id, new.id, new.id, v_full_name, coalesce(new.email, 'owner@strizhorders.app'), 'Owner', 'Active');

    insert into public.notifications (business_id, owner_id, category, title, message)
    values (v_business_id, new.id, 'Security', 'Welcome to STRIZH Orders', 'Your business workspace ' || v_business_name || ' is ready. Add products and start tracking orders.');
  end if;

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_auth_user();

-- ============================================================================
-- ROW LEVEL SECURITY (STRICT OWNER ISOLATION ON EVERY PUBLIC TABLE)
-- ============================================================================
alter table public.businesses enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_payments enable row level security;
alter table public.team_members enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;

-- businesses
drop policy if exists "businesses_select_own" on public.businesses;
create policy "businesses_select_own" on public.businesses for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "businesses_insert_own" on public.businesses;
create policy "businesses_insert_own" on public.businesses for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "businesses_update_own" on public.businesses;
create policy "businesses_update_own" on public.businesses for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "businesses_delete_own" on public.businesses;
create policy "businesses_delete_own" on public.businesses for delete to authenticated using ((select auth.uid()) = owner_id);

-- subscriptions
drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own" on public.subscriptions for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "subscriptions_insert_own" on public.subscriptions;
create policy "subscriptions_insert_own" on public.subscriptions for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "subscriptions_update_own" on public.subscriptions;
create policy "subscriptions_update_own" on public.subscriptions for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

-- subscription_payments
drop policy if exists "sub_payments_select_own" on public.subscription_payments;
create policy "sub_payments_select_own" on public.subscription_payments for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "sub_payments_insert_own" on public.subscription_payments;
create policy "sub_payments_insert_own" on public.subscription_payments for insert to authenticated with check ((select auth.uid()) = owner_id);

-- team_members
drop policy if exists "team_members_select_own" on public.team_members;
create policy "team_members_select_own" on public.team_members for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "team_members_insert_own" on public.team_members;
create policy "team_members_insert_own" on public.team_members for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "team_members_update_own" on public.team_members;
create policy "team_members_update_own" on public.team_members for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "team_members_delete_own" on public.team_members;
create policy "team_members_delete_own" on public.team_members for delete to authenticated using ((select auth.uid()) = owner_id);

-- products
drop policy if exists "products_select_own" on public.products;
create policy "products_select_own" on public.products for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products for delete to authenticated using ((select auth.uid()) = owner_id);

-- customers
drop policy if exists "customers_select_own" on public.customers;
create policy "customers_select_own" on public.customers for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "customers_insert_own" on public.customers;
create policy "customers_insert_own" on public.customers for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "customers_delete_own" on public.customers;
create policy "customers_delete_own" on public.customers for delete to authenticated using ((select auth.uid()) = owner_id);

-- orders
drop policy if exists "orders_select_own" on public.orders;
create policy "orders_select_own" on public.orders for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "orders_insert_own" on public.orders;
create policy "orders_insert_own" on public.orders for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "orders_update_own" on public.orders;
create policy "orders_update_own" on public.orders for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "orders_delete_own" on public.orders;
create policy "orders_delete_own" on public.orders for delete to authenticated using ((select auth.uid()) = owner_id);

-- order_items
drop policy if exists "order_items_select_own" on public.order_items;
create policy "order_items_select_own" on public.order_items for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "order_items_insert_own" on public.order_items;
create policy "order_items_insert_own" on public.order_items for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "order_items_update_own" on public.order_items;
create policy "order_items_update_own" on public.order_items for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "order_items_delete_own" on public.order_items;
create policy "order_items_delete_own" on public.order_items for delete to authenticated using ((select auth.uid()) = owner_id);

-- order_status_history (append-only auditable history)
drop policy if exists "order_history_select_own" on public.order_status_history;
create policy "order_history_select_own" on public.order_status_history for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "order_history_insert_own" on public.order_status_history;
create policy "order_history_insert_own" on public.order_status_history for insert to authenticated with check ((select auth.uid()) = owner_id);

-- payments
drop policy if exists "payments_select_own" on public.payments;
create policy "payments_select_own" on public.payments for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "payments_insert_own" on public.payments;
create policy "payments_insert_own" on public.payments for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "payments_update_own" on public.payments;
create policy "payments_update_own" on public.payments for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "payments_delete_own" on public.payments;
create policy "payments_delete_own" on public.payments for delete to authenticated using ((select auth.uid()) = owner_id);

-- notifications (full read/update/delete for real deletable notifications)
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "notifications_insert_own" on public.notifications;
create policy "notifications_insert_own" on public.notifications for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications for delete to authenticated using ((select auth.uid()) = owner_id);

-- audit_logs (append-only)
drop policy if exists "audit_logs_select_own" on public.audit_logs;
create policy "audit_logs_select_own" on public.audit_logs for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "audit_logs_insert_own" on public.audit_logs;
create policy "audit_logs_insert_own" on public.audit_logs for insert to authenticated with check ((select auth.uid()) = owner_id);

-- Explicit PostgREST Data API Grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.businesses to authenticated;
grant select, insert, update on public.subscriptions to authenticated;
grant select, insert on public.subscription_payments to authenticated;
grant select, insert, update, delete on public.team_members to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.orders to authenticated;
grant select, insert, update, delete on public.order_items to authenticated;
grant select, insert on public.order_status_history to authenticated;
grant select, insert, update, delete on public.payments to authenticated;
grant select, insert, update, delete on public.notifications to authenticated;
grant select, insert on public.audit_logs to authenticated;
