-- =============================================================================
-- Profitability feature — new tables + additive columns
--
-- Apply with the Supabase SQL Editor (or `supabase db push`), same as the
-- other migration files. Idempotent: safe to re-run. Nothing here is
-- destructive — all new columns are nullable, no existing data changes.
--
-- Order matters: driver_shifts must exist before income_records.shift_id.
-- =============================================================================

-- =============================================================================
-- ODOMETER READINGS
-- =============================================================================
create table if not exists public.odometer_readings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  reading numeric(12,2) not null default 0 check (reading >= 0),
  recorded_at timestamptz not null default now(),
  source text not null default 'manual',
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists odometer_readings_user_id_idx on public.odometer_readings (user_id);
create index if not exists odometer_readings_vehicle_id_idx on public.odometer_readings (vehicle_id);
create index if not exists odometer_readings_recorded_at_idx on public.odometer_readings (user_id, vehicle_id, recorded_at);
alter table public.odometer_readings enable row level security;
drop policy if exists odometer_readings_own on public.odometer_readings;
create policy odometer_readings_own on public.odometer_readings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists odometer_readings_set_owner on public.odometer_readings;
create trigger odometer_readings_set_owner before insert on public.odometer_readings
  for each row execute function public.set_owner();
grant select, insert, update, delete on public.odometer_readings to anon, authenticated;

-- =============================================================================
-- DRIVER SHIFTS
-- One shift = a work session. Odometers are optional so a shift can be
-- logged from the app clock alone; ended_at is nullable (shift still open).
-- =============================================================================
create table if not exists public.driver_shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  start_odometer numeric(12,2),
  end_odometer numeric(12,2),
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists driver_shifts_user_id_idx on public.driver_shifts (user_id);
create index if not exists driver_shifts_vehicle_id_idx on public.driver_shifts (vehicle_id);
create index if not exists driver_shifts_started_at_idx on public.driver_shifts (user_id, started_at);
alter table public.driver_shifts enable row level security;
drop policy if exists driver_shifts_own on public.driver_shifts;
create policy driver_shifts_own on public.driver_shifts
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
drop trigger if exists driver_shifts_set_owner on public.driver_shifts;
create trigger driver_shifts_set_owner before insert on public.driver_shifts
  for each row execute function public.set_owner();
grant select, insert, update, delete on public.driver_shifts to anon, authenticated;

-- =============================================================================
-- VEHICLES: depreciation inputs (additive, nullable, estimates only)
-- Depreciation/KM is computed client-side as
-- (purchase_price - expected_resale_value) / expected_lifetime_km.
-- =============================================================================
alter table public.vehicles
  add column if not exists expected_resale_value numeric(12,2),
  add column if not exists expected_lifetime_km numeric(12,2);

-- =============================================================================
-- INCOME RECORDS: optional accounting breakdown (additive, nullable)
-- Existing rows keep amount only and stay "unclassified" — the app never
-- reinterprets them. shift_id links a record to a driver shift; deleting a
-- shift orphans the link (SET NULL), it never deletes income.
-- =============================================================================
alter table public.income_records
  add column if not exists gross_amount numeric(12,2),
  add column if not exists commission numeric(12,2),
  add column if not exists bonuses numeric(12,2),
  add column if not exists tips numeric(12,2),
  add column if not exists other_income numeric(12,2),
  add column if not exists shift_id uuid;
alter table public.income_records
  drop constraint if exists income_records_shift_id_fkey;
alter table public.income_records
  add constraint income_records_shift_id_fkey
  foreign key (shift_id) references public.driver_shifts(id) on delete set null;
create index if not exists income_records_shift_id_idx on public.income_records (shift_id);
create index if not exists income_records_user_date_idx on public.income_records (user_id, date);

-- =============================================================================
-- REALTIME: opt the new tables into the default publication so the app's
-- cross-device refetch (src/context/data.tsx) covers them too.
-- =============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'odometer_readings') then
    alter publication supabase_realtime add table public.odometer_readings;
  end if;
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'driver_shifts') then
    alter publication supabase_realtime add table public.driver_shifts;
  end if;
end;
$$;
