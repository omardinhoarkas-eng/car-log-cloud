# Car Log — Cloud Edition

A modern web app for tracking vehicle maintenance, fuel logs, expenses, income, and running costs, built with React, TypeScript, Tailwind CSS, Vite, and Supabase.

---

## Environment Variables

Create a `.env.local` file in the root directory:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

If these environment variables are omitted or blank, the application automatically runs in **offline/demo mode** using an in-memory / local storage driver so you can test all features without connecting to Supabase.

---

## Database Setup & Row-Level Security (RLS)

Execute the following SQL in your Supabase SQL Editor to set up the database tables and multi-tenant security policies:

```sql
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Profiles table
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  avatar_url text,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Vehicles table
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  make text not null,
  model text not null,
  year integer not null,
  license_plate text,
  vin text,
  fuel_type text default 'gasoline',
  distance_unit text default 'km',
  currency text default 'USD',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Fuel Records table
create table public.fuel_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  odometer numeric not null,
  fuel_amount numeric not null,
  price_per_unit numeric not null,
  total_cost numeric not null,
  is_full_tank boolean default true,
  notes text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Maintenance Schedules table
create table public.maintenance_schedules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  title text not null,
  category text not null,
  interval_km integer,
  interval_months integer,
  last_performed_date date,
  last_performed_odometer numeric,
  due_date date,
  due_odometer numeric,
  notes text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Maintenance Records (Service History) table
create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  schedule_id uuid references public.maintenance_schedules(id) on delete set null,
  category text not null,
  description text not null default '',
  date date not null,
  odometer numeric not null,
  cost numeric not null,
  provider text default '',
  notes text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Expenses table
create table public.expense_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  category text not null,
  description text not null default '',
  date date not null,
  amount numeric not null,
  notes text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Expense Budgets table
create table public.expense_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete cascade,
  category text not null,
  amount numeric not null,
  period text default 'monthly',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique (user_id, vehicle_id, category)
);

-- Income Records table
create table public.income_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  source text not null,
  description text not null default '',
  date date not null,
  amount numeric not null,
  notes text default '',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- User Settings table
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  distance_unit text default 'km',
  currency text default 'USD',
  theme text default 'system',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row-Level Security on all tables
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.fuel_records enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.expense_records enable row level security;
alter table public.expense_budgets enable row level security;
alter table public.income_records enable row level security;
alter table public.user_settings enable row level security;

-- Create generic RLS policies enforcing auth.uid() owner matching
do $$
declare
  tbl text;
begin
  for tbl in select unnest(array[
    'profiles', 'vehicles', 'fuel_records', 'maintenance_schedules',
    'maintenance_records', 'expense_records', 'expense_budgets',
    'income_records', 'user_settings'
  ]) loop
    execute format('
      create policy "%s_owner_all" on public.%s
      for all using (
        auth.uid() = %s
      ) with check (
        auth.uid() = %s
      );',
      tbl, tbl,
      case when tbl in ('profiles', 'user_settings') then 'id' else 'user_id' end,
      case when tbl in ('profiles', 'user_settings') then 'id' else 'user_id' end
    );
  end loop;
end $$;

-- Auto-create profile & settings on new user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));

  insert into public.user_settings (user_id)
  values (new.id);

  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```

---

## Authentication & OAuth Setup

1. Enable **Email/Password** provider under **Supabase Project → Authentication → Providers**.
2. For Social OAuth (e.g. Google, GitHub):
   - Configure the provider in the Supabase Dashboard.
   - Add your site URL and redirect URIs under **Authentication → URL Configuration**:
     - Site URL: `http://localhost:5173` (development) or production domain.
     - Redirect URLs: `http://localhost:5173/auth/callback` (or your app's callback route).

---

## Development & Building

```bash
# Install dependencies
npm install

# Start local Vite development server
npm run dev

# Run TypeScript type-checks and production Vite build
npm run build
```
