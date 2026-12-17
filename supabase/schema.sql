-- =============================================================================
-- Car Log — Cloud Edition  ·  Supabase schema (source of truth)
-- Matches src/lib/types.ts. The client never sends user_id, id, or created_at;
-- they are filled by the DB (triggers/defaults) so RLS stays the single
-- authorization boundary.
--
-- Idempotent: safe to paste and re-run in the Supabase SQL Editor. Triggers are
-- created AFTER their tables so a clean database has nothing out of order.
-- =============================================================================

-- Record tables get user_id automatically from the signed-in user's JWT.
create or replace function public.set_owner()
returns trigger
language plpgsql
as $$
begin
  new.user_id := auth.uid();
  return new;
end;
$$;

-- =============================================================================
-- VEHICLES
-- =============================================================================
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  plate text not null,
  make text not null,
  model text not null,
  year integer,
  color text not null default '',
  purchase_price numeric(12,2) not null default 0,
  purchase_date date,
  current_odometer numeric(12,2) not null default 0,
  initial_odometer numeric(12,2) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists vehicles_user_id_idx on public.vehicles (user_id);
alter table public.vehicles enable row level security;
create policy vehicles_own on public.vehicles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists vehicles_set_owner on public.vehicles;
create trigger vehicles_set_owner before insert on public.vehicles
  for each row execute function public.set_owner();

-- =============================================================================
-- FUEL RECORDS
-- =============================================================================
create table if not exists public.fuel_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  odometer numeric(12,2) not null default 0,
  quantity_l numeric(10,3) not null default 0,
  price_per_litre numeric(10,3) not null default 0,
  total_amount numeric(12,2) not null default 0,
  full_tank boolean not null default true,
  fuel_type text not null default '',
  station text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists fuel_records_user_id_idx on public.fuel_records (user_id);
create index if not exists fuel_records_vehicle_id_idx on public.fuel_records (vehicle_id);
alter table public.fuel_records enable row level security;
create policy fuel_records_own on public.fuel_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists fuel_records_set_owner on public.fuel_records;
create trigger fuel_records_set_owner before insert on public.fuel_records
  for each row execute function public.set_owner();

-- =============================================================================
-- MAINTENANCE SCHEDULES
-- =============================================================================
create table if not exists public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  category text not null,
  interval_km integer not null default 0,
  interval_months integer not null default 0,
  last_service_odometer numeric(12,2) not null default 0,
  last_service_date date,
  enabled boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists maintenance_schedules_user_id_idx on public.maintenance_schedules (user_id);
create index if not exists maintenance_schedules_vehicle_id_idx on public.maintenance_schedules (vehicle_id);
alter table public.maintenance_schedules enable row level security;
create policy maintenance_schedules_own on public.maintenance_schedules
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists maintenance_schedules_set_owner on public.maintenance_schedules;
create trigger maintenance_schedules_set_owner before insert on public.maintenance_schedules
  for each row execute function public.set_owner();

-- =============================================================================
-- MAINTENANCE RECORDS
-- =============================================================================
create table if not exists public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  odometer numeric(12,2) not null default 0,
  category text not null,
  description text not null default '',
  cost numeric(12,2) not null default 0,
  provider text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists maintenance_records_user_id_idx on public.maintenance_records (user_id);
create index if not exists maintenance_records_vehicle_id_idx on public.maintenance_records (vehicle_id);
alter table public.maintenance_records enable row level security;
create policy maintenance_records_own on public.maintenance_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists maintenance_records_set_owner on public.maintenance_records;
create trigger maintenance_records_set_owner before insert on public.maintenance_records
  for each row execute function public.set_owner();

-- =============================================================================
-- EXPENSE RECORDS
-- =============================================================================
create table if not exists public.expense_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  category text not null,
  description text not null default '',
  amount numeric(12,2) not null default 0,
  provider text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists expense_records_user_id_idx on public.expense_records (user_id);
create index if not exists expense_records_vehicle_id_idx on public.expense_records (vehicle_id);
alter table public.expense_records enable row level security;
create policy expense_records_own on public.expense_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists expense_records_set_owner on public.expense_records;
create trigger expense_records_set_owner before insert on public.expense_records
  for each row execute function public.set_owner();

-- =============================================================================
-- EXPENSE BUDGETS
-- Unique on (user_id, category): required by upsertBudget's onConflict: 'user_id,category'.
-- =============================================================================
create table if not exists public.expense_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  category text not null,
  amount numeric(12,2) not null default 0,
  period text not null default 'monthly',
  created_at timestamptz not null default now(),
  unique (user_id, category)
);
create index if not exists expense_budgets_vehicle_id_idx on public.expense_budgets (vehicle_id);
alter table public.expense_budgets enable row level security;
create policy expense_budgets_own on public.expense_budgets
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists expense_budgets_set_owner on public.expense_budgets;
create trigger expense_budgets_set_owner before insert on public.expense_budgets
  for each row execute function public.set_owner();

-- =============================================================================
-- INCOME RECORDS
-- =============================================================================
create table if not exists public.income_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  source text not null,
  description text not null default '',
  amount numeric(12,2) not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists income_records_user_id_idx on public.income_records (user_id);
create index if not exists income_records_vehicle_id_idx on public.income_records (vehicle_id);
alter table public.income_records enable row level security;
create policy income_records_own on public.income_records
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists income_records_set_owner on public.income_records;
create trigger income_records_set_owner before insert on public.income_records
  for each row execute function public.set_owner();

-- =============================================================================
-- USER SETTINGS
-- One row per user; created automatically on signup so the app can UPDATE it.
-- =============================================================================
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  currency text not null default 'EGP',
  distance_unit text not null default 'km',
  notifications_enabled boolean not null default true,
  browser_notifications boolean not null default false,
  reminder_threshold_km integer not null default 500,
  created_at timestamptz not null default now()
);
alter table public.user_settings enable row level security;
create policy user_settings_own on public.user_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Signup: create the default settings row for every new user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- SECURITY DEFINER functions in public are executable by all roles by default;
-- this one is trigger-only, so take it off the public API surface.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Trigger only created after the procedure it calls exists.
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =============================================================================
-- DATA API access: allow anon + authenticated to reach these tables.
-- (RLS above still enforces row-level ownership.)
-- =============================================================================
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;

-- =============================================================================
-- VERIFY (run separately):
--   select table_name from information_schema.tables
--     where table_schema='public' and table_type='BASE TABLE' order by 1;
--   select tablename, rowsecurity from pg_tables where schemaname='public';
-- =============================================================================
