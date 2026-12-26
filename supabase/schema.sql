-- =====================================================================
-- Migrasi Keamanan Siber & Row Level Security (AppSec Hardening)
-- File: supabase/migrations/security_rls.sql
-- Mencakup:
-- 1. Isolasi penuh antar rumah tangga (Anti-IDOR + FORCE ROW LEVEL SECURITY)
-- 2. Kode undangan kriptografis (>= 16 karakter) + masa berlaku 48 jam + fitur cabut kode
-- 3. Trigger database keras batas maksimal 10 anggota per rumah tangga
-- 4. Private Storage Bucket (maks 5 MB, JPEG/PNG/WebP/PDF) untuk Signed URL
-- 5. Fungsi penghapusan akun & seluruh data pribadi (Kepatuhan UU PDP)
-- =====================================================================

-- 1. Tabel users
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  email text not null check (char_length(email) <= 120),
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, name, email)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), 80),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Tabel households (mendukung pencabutan kode & masa berlaku 48 jam)
create table if not exists public.households (
  id text primary key,
  name text not null check (char_length(name) between 2 and 80),
  invite_code text unique check (invite_code is null or char_length(invite_code) >= 16),
  invite_expires_at timestamptz default (now() + interval '48 hours'),
  owner_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.households alter column invite_code drop not null;
alter table public.households add column if not exists invite_expires_at timestamptz default (now() + interval '48 hours');

-- 3. Tabel household_members + Trigger keras maksimal 10 anggota
create table if not exists public.household_members (
  id text primary key,
  household_id text not null references public.households(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  joined_at date not null default current_date,
  unique (household_id, user_id)
);

create or replace function public.enforce_max_household_members()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_count integer;
begin
  -- Kunci baris household untuk mencegah race condition saat anggota bergabung bersamaan
  perform 1 from public.households where id = new.household_id for update;
  select count(*) into v_count from public.household_members where household_id = new.household_id;
  if v_count >= 10 then
    raise exception 'Batas maksimal 10 anggota per rumah tangga telah tercapai';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_max_10_members on public.household_members;
create trigger trg_enforce_max_10_members
  before insert on public.household_members
  for each row execute function public.enforce_max_household_members();

-- 4. Tabel assets, maintenance_schedules, maintenance_logs
create table if not exists public.assets (
  id text primary key,
  household_id text not null references public.households(id) on delete cascade,
  category text not null check (category in ('home', 'vehicle')),
  sub_category text not null check (char_length(sub_category) between 2 and 40),
  name text not null check (char_length(name) between 1 and 100),
  brand_model text not null default '' check (char_length(brand_model) <= 100),
  location_or_plate text not null default '' check (char_length(location_or_plate) <= 60),
  purchase_date text not null default '',
  warranty_expiry text not null default '',
  production_year integer check (production_year is null or (production_year between 1950 and 2100)),
  odometer_km integer check (odometer_km is null or (odometer_km between 0 and 9999999)),
  image_url text,
  notes text check (notes is null or char_length(notes) <= 1000),
  is_archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_schedules (
  id text primary key,
  asset_id text not null references public.assets(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  interval_value integer not null check (interval_value between 1 and 3650),
  interval_unit text not null check (interval_unit in ('days', 'weeks', 'months', 'years')),
  last_done_date text,
  next_due_date text not null,
  reminder_days_before integer not null default 7 check (reminder_days_before between 0 and 365),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.maintenance_logs (
  id text primary key,
  schedule_id text not null,
  asset_id text not null references public.assets(id) on delete cascade,
  completed_by uuid references public.users(id) on delete set null,
  completed_date text not null,
  cost_idr integer not null default 0 check (cost_idr between 0 and 1000000000),
  vendor_name text check (vendor_name is null or char_length(vendor_name) <= 100),
  notes text check (notes is null or char_length(notes) <= 1000),
  receipt_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_members_user on public.household_members(user_id);
create index if not exists idx_assets_household on public.assets(household_id);
create index if not exists idx_schedules_asset on public.maintenance_schedules(asset_id);
create index if not exists idx_logs_asset on public.maintenance_logs(asset_id);

-- =====================================================================
-- Fungsi Keamanan & RPC Terproteksi
-- =====================================================================
create or replace function public.is_household_member(p_household_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.household_members
    where household_id = p_household_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_household_owner(p_household_id text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.households where id = p_household_id and owner_id = auth.uid()
  );
$$;

create or replace function public.create_household(p_id text, p_name text, p_invite_code text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  if char_length(p_invite_code) < 16 then
    raise exception 'Kode undangan harus minimal 16 karakter acak kriptografis';
  end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'Anda sudah tergabung di ruang rumah tangga';
  end if;
  insert into public.households (id, name, invite_code, invite_expires_at, owner_id)
  values (p_id, trim(p_name), upper(trim(p_invite_code)), now() + interval '48 hours', auth.uid());

  insert into public.household_members (id, household_id, user_id, role)
  values ('mem-' || encode(gen_random_bytes(8), 'hex'), p_id, auth.uid(), 'owner');
  return p_id;
end;
$$;

create or replace function public.join_household(p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_household text;
  v_expires timestamptz;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;
  select id, invite_expires_at
    into v_household, v_expires
    from public.households
    where invite_code is not null
      and upper(invite_code) = upper(trim(p_code))
    for update;

  if v_household is null then
    raise exception 'Kode undangan tidak ditemukan atau telah dicabut';
  end if;
  if v_expires is null or v_expires <= now() then
    raise exception 'Kode undangan telah kedaluwarsa (batas 48 jam)';
  end if;
  if exists (select 1 from public.household_members where user_id = auth.uid()) then
    raise exception 'Anda sudah tergabung di ruang rumah tangga';
  end if;
  select count(*) into v_count from public.household_members where household_id = v_household;
  if v_count >= 10 then
    raise exception 'Ruang ini sudah penuh (maksimal 10 anggota)';
  end if;

  insert into public.household_members (id, household_id, user_id, role)
  values ('mem-' || encode(gen_random_bytes(8), 'hex'), v_household, auth.uid(), 'member');
  return v_household;
end;
$$;

create or replace function public.regenerate_household_invite(p_household_id text, p_new_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_household_owner(p_household_id) then
    raise exception 'Hanya pemilik ruang rumah tangga yang dapat mereset kode undangan';
  end if;
  if char_length(p_new_code) < 16 then
    raise exception 'Kode undangan harus minimal 16 karakter';
  end if;
  update public.households
     set invite_code = upper(trim(p_new_code)),
         invite_expires_at = now() + interval '48 hours'
   where id = p_household_id;
end;
$$;

create or replace function public.revoke_household_invite(p_household_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_household_owner(p_household_id) then
    raise exception 'Hanya pemilik ruang rumah tangga yang dapat mencabut kode undangan';
  end if;
  update public.households
     set invite_code = null,
         invite_expires_at = null
   where id = p_household_id;
end;
$$;

-- Fungsi Hapus Akun & Seluruh Data Pribadi (Kepatuhan UU PDP)
create or replace function public.delete_my_account_and_data()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_hh record;
begin
  if v_uid is null then
    raise exception 'Silakan masuk terlebih dahulu';
  end if;

  -- Hapus seluruh file di bucket privat milik rumah tangga yang dimiliki pengguna
  for v_hh in select id from public.households where owner_id = v_uid loop
    delete from storage.objects
     where bucket_id = 'jaga-barang'
       and (storage.foldername(name))[1] = v_hh.id;
  end loop;

  -- Hapus rumah tangga milik pengguna (otomatis CASCADE ke members, assets, schedules, logs)
  delete from public.households where owner_id = v_uid;

  -- Keluarkan dari rumah tangga lain jika menjadi anggota
  delete from public.household_members where user_id = v_uid;

  -- Hapus akun pengguna dari auth.users (otomatis CASCADE ke public.users)
  delete from auth.users where id = v_uid;
end;
$$;

-- =====================================================================
-- Row Level Security (ENABLE + FORCE RLS di Seluruh Tabel)
-- =====================================================================
alter table public.users enable row level security;
alter table public.users force row level security;

alter table public.households enable row level security;
alter table public.households force row level security;

alter table public.household_members enable row level security;
alter table public.household_members force row level security;

alter table public.assets enable row level security;
alter table public.assets force row level security;

alter table public.maintenance_schedules enable row level security;
alter table public.maintenance_schedules force row level security;

alter table public.maintenance_logs enable row level security;
alter table public.maintenance_logs force row level security;

-- Policy: users
drop policy if exists users_select on public.users;
create policy users_select on public.users for select using (
  id = auth.uid() or exists (
    select 1 from public.household_members m1
    join public.household_members m2 on m1.household_id = m2.household_id
    where m1.user_id = auth.uid() and m2.user_id = users.id
  )
);

drop policy if exists users_update on public.users;
create policy users_update on public.users for update
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists users_delete on public.users;
create policy users_delete on public.users for delete
  using (id = auth.uid());

-- Policy: households
drop policy if exists households_select on public.households;
create policy households_select on public.households for select
  using (public.is_household_member(id));

drop policy if exists households_update on public.households;
create policy households_update on public.households for update
  using (public.is_household_owner(id))
  with check (public.is_household_owner(id));

drop policy if exists households_delete on public.households;
create policy households_delete on public.households for delete
  using (public.is_household_owner(id));

-- Policy: household_members
drop policy if exists members_select on public.household_members;
create policy members_select on public.household_members for select
  using (public.is_household_member(household_id));

drop policy if exists members_delete on public.household_members;
create policy members_delete on public.household_members for delete
  using (
    (public.is_household_owner(household_id) and role <> 'owner')
    or (user_id = auth.uid() and role <> 'owner')
  );

-- Policy: assets (READ, CREATE, UPDATE, DELETE ketat per household_id)
drop policy if exists assets_all on public.assets;
drop policy if exists assets_select on public.assets;
drop policy if exists assets_insert on public.assets;
drop policy if exists assets_update on public.assets;
drop policy if exists assets_delete on public.assets;

create policy assets_select on public.assets for select
  using (public.is_household_member(household_id));
create policy assets_insert on public.assets for insert
  with check (public.is_household_member(household_id));
create policy assets_update on public.assets for update
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
create policy assets_delete on public.assets for delete
  using (public.is_household_member(household_id));

-- Policy: maintenance_schedules
drop policy if exists schedules_all on public.maintenance_schedules;
drop policy if exists schedules_select on public.maintenance_schedules;
drop policy if exists schedules_insert on public.maintenance_schedules;
drop policy if exists schedules_update on public.maintenance_schedules;
drop policy if exists schedules_delete on public.maintenance_schedules;

create policy schedules_select on public.maintenance_schedules for select
  using (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));
create policy schedules_insert on public.maintenance_schedules for insert
  with check (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));
create policy schedules_update on public.maintenance_schedules for update
  using (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)))
  with check (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));
create policy schedules_delete on public.maintenance_schedules for delete
  using (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));

-- Policy: maintenance_logs
drop policy if exists logs_all on public.maintenance_logs;
drop policy if exists logs_select on public.maintenance_logs;
drop policy if exists logs_insert on public.maintenance_logs;
drop policy if exists logs_update on public.maintenance_logs;
drop policy if exists logs_delete on public.maintenance_logs;

create policy logs_select on public.maintenance_logs for select
  using (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));
create policy logs_insert on public.maintenance_logs for insert
  with check (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));
create policy logs_update on public.maintenance_logs for update
  using (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)))
  with check (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));
create policy logs_delete on public.maintenance_logs for delete
  using (exists (select 1 from public.assets a where a.id = asset_id and public.is_household_member(a.household_id)));

-- =====================================================================
-- Private Storage Bucket + Storage RLS (Signed URL Only, Maks 5 MB)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'jaga-barang',
  'jaga-barang',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists jaga_barang_upload on storage.objects;
drop policy if exists jaga_barang_storage_select on storage.objects;
drop policy if exists jaga_barang_storage_insert on storage.objects;
drop policy if exists jaga_barang_storage_delete on storage.objects;

create policy jaga_barang_storage_select on storage.objects for select to authenticated
  using (
    bucket_id = 'jaga-barang'
    and public.is_household_member((storage.foldername(name))[1])
  );

create policy jaga_barang_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'jaga-barang'
    and public.is_household_member((storage.foldername(name))[1])
  );

create policy jaga_barang_storage_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'jaga-barang'
    and public.is_household_member((storage.foldername(name))[1])
  );
