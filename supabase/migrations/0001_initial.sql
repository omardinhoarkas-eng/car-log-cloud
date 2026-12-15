-- ============================================================
-- Car Log (cloud edition) — initial schema
-- Run this file ONCE in your Supabase project:
--   Supabase CLI:  supabase db push
--   or paste it into: Dashboard → SQL Editor → New query
--
-- Also enable (Dashboard → Authentication → Providers):
--   Google:   create OAuth app, add redirect URL
--             https://<your-project-ref>.supabase.co/auth/redirect
--   Facebook: create app, add Redirect URLs
--             https://<your-project-ref>.supabase.co/auth/callback
-- and enter client ids/secrets under Authentication → Providers.
-- ============================================================

-- ---------- profiles (auto-provisioned on first login) ----------
create table if not exists public.profiles (
  id        uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

-- ---------- user_settings (one row per user, provisioned by trigger) ----------
create table if not exists public.user_settings (
  user_id                 uuid primary key references auth.users (id) on delete cascade,
  currency                text not null default 'EGP',
  distance_unit           text not null default 'km' check (distance_unit in ('km', 'mi')),
  notifications_enabled   boolean not null default true,
  browser_notifications   boolean not null default true,
  reminder_threshold_km   numeric not null default 500 check (reminder_threshold_km >= 0),
  created_at              timestamptz not null default now()
);

-- ---------- vehicles ----------
create table if not exists public.vehicles (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name             text not null check (char_length(name) > 0),
  plate            text not null default '',
  make             text not null default '',
  model            text not null default '',
  year             integer check (year between 1900 and 2100),
  color            text not null default '',
  purchase_price   numeric not null default 0 check (purchase_price >= 0),
  purchase_date    date,
  current_odometer numeric not null default 0 check (current_odometer >= 0),
  notes            text not null default '',
  created_at       timestamptz not null default now()
);
create index if not exists vehicles_user_idx on public.vehicles (user_id);

-- ---------- fuel_records ----------
create table if not exists public.fuel_records (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id      uuid not null references public.vehicles (id) on delete cascade,
  date            date not null,
  odometer        numeric not null default 0 check (odometer >= 0),
  quantity_l      numeric not null default 0 check (quantity_l >= 0),
  price_per_litre numeric not null default 0 check (price_per_litre >= 0),
  total_amount    numeric not null default 0 check (total_amount >= 0),
  full_tank       boolean not null default true,
  fuel_type       text not null default '',
  station         text not null default '',
  notes           text not null default '',
  created_at      timestamptz not null default now()
);
create index if not exists fuel_records_user_vehicle_date_idx
  on public.fuel_records (user_id, vehicle_id, date);

-- ---------- maintenance_schedules ----------
create table if not exists public.maintenance_schedules (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id            uuid not null references public.vehicles (id) on delete cascade,
  category              text not null check (category in (
                          'oil_change', 'oil_filter', 'air_filter', 'cabin_filter',
                          'fuel_filter', 'spark_plugs', 'brake_pads', 'brake_fluid',
                          'coolant', 'transmission_oil', 'gearbox_service', 'battery',
                          'tires', 'wheel_alignment', 'timing_belt', 'general_inspection',
                          'custom')),
  interval_km           numeric not null default 0 check (interval_km >= 0),
  interval_months       integer not null default 0 check (interval_months >= 0),
  last_service_odometer numeric not null default 0 check (last_service_odometer >= 0),
  last_service_date     date,
  enabled               boolean not null default true,
  notes                 text not null default '',
  created_at            timestamptz not null default now()
);
create index if not exists maintenance_schedules_user_vehicle_idx
  on public.maintenance_schedules (user_id, vehicle_id);

-- ---------- maintenance_records (service history) ----------
create table if not exists public.maintenance_records (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  date       date not null,
  odometer   numeric not null default 0 check (odometer >= 0),
  category   text not null default 'general_inspection',
  description text not null default '',
  cost       numeric not null default 0 check (cost >= 0),
  provider   text not null default '',
  notes      text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists maintenance_records_user_vehicle_date_idx
  on public.maintenance_records (user_id, vehicle_id, date);

-- ---------- expense_records ----------
create table if not exists public.expense_records (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  date       date not null,
  category   text not null check (category in (
               'parking', 'tolls', 'cleaning', 'insurance',
               'registration', 'repairs', 'tires', 'other')),
  description text not null default '',
  amount     numeric not null default 0 check (amount >= 0),
  created_at timestamptz not null default now()
);
create index if not exists expense_records_user_vehicle_date_idx
  on public.expense_records (user_id, vehicle_id, date);

-- ---------- expense_budgets (per category, per user, monthly) ----------
create table if not exists public.expense_budgets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category   text not null check (category in (
               'parking', 'tolls', 'cleaning', 'insurance',
               'registration', 'repairs', 'tires', 'other')),
  amount     numeric not null default 0 check (amount >= 0),
  period     text not null default 'monthly',
  created_at timestamptz not null default now(),
  unique (user_id, category)
);

-- ---------- income_records ----------
create table if not exists public.income_records (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete cascade,
  date       date not null,
  source     text not null check (source in
               ('uber', 'indrive', 'freelance', 'delivery', 'other')),
  description text not null default '',
  amount     numeric not null default 0 check (amount >= 0),
  notes      text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists income_records_user_vehicle_date_idx
  on public.income_records (user_id, vehicle_id, date);

-- ============================================================
-- Auto-provision profiles + user_settings on first login
-- (any auth method: email, Google, Facebook)
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(new.raw_user_meta_data->>'name'), ''),
      split_part(new.email, '@', 1)
    )
  );

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- Row Level Security — every table scoped to auth.uid()
-- ============================================================
alter table public.profiles              enable row level security;
alter table public.user_settings          enable row level security;
alter table public.vehicles               enable row level security;
alter table public.fuel_records           enable row level security;
alter table public.maintenance_schedules  enable row level security;
alter table public.maintenance_records   enable row level security;
alter table public.expense_records        enable row level security;
alter table public.expense_budgets        enable row level security;
alter table public.income_records         enable row level security;

do $$
declare
  t text;
begin
  for t in
    'profiles', 'user_settings', 'vehicles', 'fuel_records',
    'maintenance_schedules', 'maintenance_records',
    'expense_records', 'expense_budgets', 'income_records'
  loop
    -- profiles.id IS the user id (no user_id column);
    -- all other tables carry user_id.
    if t = 'profiles' then
      execute format(
        'create policy "%s_select" on public.%s for select using (id = auth.uid());',
        t, t);
    else
      execute format(
        'create policy "%s_select" on public.%s for select using (user_id = auth.uid());',
        t, t);
      execute format(
        'create policy "%s_insert" on public.%s for insert with check (user_id = auth.uid());',
        t, t);
      execute format(
        'create policy "%s_update" on public.%s for update using (user_id = auth.uid()) with check (user_id = auth.uid());',
        t, t);
      execute format(
        'create policy "%s_delete" on public.%s for delete using (user_id = auth.uid());',
        t, t);
    end if;
  end loop;
end;
$$;
