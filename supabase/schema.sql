-- Skema PostgreSQL / Supabase untuk Jaga Barang (MVP)
-- Jalankan di SQL Editor Supabase saat siap menghubungkan aplikasi ke database cloud.

create table if not exists public.households (
  id text primary key,
  name text not null,
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  id text primary key,
  household_id text not null references public.households(id) on delete cascade,
  name text not null,
  role text not null check (role in ('owner', 'member')),
  contact text,
  joined_at date not null default current_date
);

create table if not exists public.assets (
  id text primary key,
  household_id text not null references public.households(id) on delete cascade,
  category text not null check (category in ('home', 'vehicle')),
  sub_category text not null,
  name text not null,
  brand_model text not null default '',
  location_or_plate text not null default '',
  purchase_date text not null default '',
  warranty_expiry text not null default '',
  odometer_km integer,
  image_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_schedules (
  id text primary key,
  asset_id text not null references public.assets(id) on delete cascade,
  title text not null,
  interval_value integer not null check (interval_value > 0),
  interval_unit text not null check (interval_unit in ('days', 'weeks', 'months', 'years')),
  last_done_date text,
  next_due_date text not null,
  reminder_days_before integer not null default 7,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_logs (
  id text primary key,
  schedule_id text not null,
  asset_id text not null references public.assets(id) on delete cascade,
  completed_by text not null,
  completed_date text not null,
  cost_idr integer not null default 0,
  vendor_name text,
  notes text,
  receipt_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_assets_household on public.assets(household_id);
create index if not exists idx_schedules_asset on public.maintenance_schedules(asset_id);
create index if not exists idx_schedules_due on public.maintenance_schedules(next_due_date);
create index if not exists idx_logs_asset on public.maintenance_logs(asset_id);
