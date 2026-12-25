-- =====================================================================
-- Skema PostgreSQL / Supabase untuk Jaga Barang (MVP) — sesuai PRD bagian 5
-- Jalankan seluruh skrip ini di SQL Editor Supabase.
-- =====================================================================

-- 1. users (profil, terhubung ke Supabase Auth)
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. households
create table if not exists public.households (
  id text primary key,
  name text not null,
  invite_code text not null unique,
  owner_id uuid not null references public.users(id),
  created_at timestamptz not null default now()
);

-- 3. household_members (maks. 10 anggota per rumah tangga)
create table if not exists public.household_members (
  id text primary key,
  household_id text not null references public.households(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  joined_at date not null default current_date,
  unique (household_id, user_id)
);

-- 4. assets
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
  production_year integer,
  odometer_km integer,
  image_url text,
  notes text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. maintenance_schedules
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

-- 6. maintenance_logs
create table if not exists public.maintenance_logs (
  id text primary key,
  schedule_id text not null,
  asset_id text not null references public.assets(id) on delete cascade,
  completed_by uuid references public.users(id) on delete set null,
  completed_date text not null,
  cost_idr integer not null default 0,
  vendor_name text,
  notes text,
  receipt_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_members_user on public.household_members(user_id);
create index if not exists idx_assets_household on public.assets(household_id);
create index if not exists idx_schedules_asset on public.maintenance_schedules(asset_id);
create index if not exists idx_logs_asset on public.maintenance_logs(asset_id);

-- =====================================================================
-- Fungsi bantu
-- =====================================================================
create or replace function public.is_household_member(p_household_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from household_members
    where household_id = p_household_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_household_owner(p_household_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from households where id = p_household_id and owner_id = auth.uid()
  );
$$;

create or replace function public.create_household(p_id text, p_name text, p_invite_code text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'Anda sudah tergabung di ruang rumah tangga';
  end if;
  insert into households (id, name, invite_code, owner_id)
  values (p_id, p_name, p_invite_code, auth.uid());
  insert into household_members (id, household_id, user_id, role)
  values ('mem-' || substr(md5(random()::text), 1, 10), p_id, auth.uid(), 'owner');
  return p_id;
end;
$$;

create or replace function public.join_household(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_household text;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  select id into v_household from households where upper(invite_code) = upper(trim(p_code));
  if v_household is null then
    raise exception 'Kode undangan tidak ditemukan';
  end if;
  if exists (select 1 from household_members where user_id = auth.uid()) then
    raise exception 'Anda sudah tergabung di ruang rumah tangga';
  end if;
  select count(*) into v_count from household_members where household_id = v_household;
  if v_count >= 10 then
    raise exception 'Ruang ini sudah penuh (maksimal 10 anggota)';
  end if;
  insert into household_members (id, household_id, user_id, role)
  values ('mem-' || substr(md5(random()::text), 1, 10), v_household, auth.uid(), 'member');
  return v_household;
end;
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.users enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.assets enable row level security;
alter table public.maintenance_schedules enable row level security;
alter table public.maintenance_logs enable row level security;

drop policy if exists users_select on public.users;
create policy users_select on public.users for select using (
  id = auth.uid() or exists (
    select 1 from household_members m1
    join household_members m2 on m1.household_id = m2.household_id
    where m1.user_id = auth.uid() and m2.user_id = users.id
  )
);
drop policy if exists users_update on public.users;
create policy users_update on public.users for update using (id = auth.uid());

drop policy if exists households_select on public.households;
create policy households_select on public.households for select using (public.is_household_member(id));
drop policy if exists households_update on public.households;
create policy households_update on public.households for update using (public.is_household_owner(id));

drop policy if exists members_select on public.household_members;
create policy members_select on public.household_members for select using (public.is_household_member(household_id));
drop policy if exists members_delete on public.household_members;
create policy members_delete on public.household_members for delete
  using (public.is_household_owner(household_id) and role <> 'owner');

drop policy if exists assets_all on public.assets;
create policy assets_all on public.assets for all
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));

drop policy if exists schedules_all on public.maintenance_schedules;
create policy schedules_all on public.maintenance_schedules for all
  using (exists (select 1 from assets a where a.id = asset_id and public.is_household_member(a.household_id)))
  with check (exists (select 1 from assets a where a.id = asset_id and public.is_household_member(a.household_id)));

drop policy if exists logs_all on public.maintenance_logs;
create policy logs_all on public.maintenance_logs for all
  using (exists (select 1 from assets a where a.id = asset_id and public.is_household_member(a.household_id)))
  with check (exists (select 1 from assets a where a.id = asset_id and public.is_household_member(a.household_id)));

-- =====================================================================
-- Storage untuk foto aset, kartu garansi & nota servis
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('jaga-barang', 'jaga-barang', true)
on conflict (id) do nothing;

drop policy if exists jaga_barang_upload on storage.objects;
create policy jaga_barang_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'jaga-barang');
