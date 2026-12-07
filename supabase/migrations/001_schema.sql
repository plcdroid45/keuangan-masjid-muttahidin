-- Skema database Sistem Keuangan Masjid Muttahidin (Supabase / PostgreSQL)
-- Sudah diterapkan ke project Supabase. File ini sebagai dokumentasi / cadangan.

create extension if not exists pgcrypto;
create type public.app_role as enum ('admin','staff','user');
create type public.jenis_transaksi as enum ('masuk','keluar');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text,
  role public.app_role not null default 'user',
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  nama_masjid text not null default 'Masjid Muttahidin',
  alamat text default 'Desa Klurak',
  nama_bendahara text default '',
  nama_ketua text default 'Wakip Santoso',
  saldo_awal numeric(16,2) not null default 0,
  tanggal_saldo_awal date not null default '2026-10-31',
  updated_at timestamptz default now()
);

create table public.categories (
  id serial primary key,
  jenis public.jenis_transaksi not null,
  nama text not null,
  urutan int not null default 100,
  aktif boolean not null default true,
  unique (jenis, nama)
);

create table public.transactions (
  id bigserial primary key,
  tanggal date not null,
  jenis public.jenis_transaksi not null,
  category_id int references public.categories(id),
  uraian text not null,
  jumlah numeric(16,2) not null check (jumlah > 0),
  keterangan text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz,
  constraint transactions_created_by_profile_fkey foreign key (created_by) references public.profiles(id) on delete set null
);

create table public.attachments (
  id bigserial primary key,
  transaction_id bigint not null references public.transactions(id) on delete cascade,
  file_path text not null,
  file_name text not null,
  mime_type text,
  size_bytes bigint,
  uploaded_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id uuid default auth.uid(),
  aksi text not null, tabel text not null, record_id text,
  data_lama jsonb, data_baru jsonb
);

-- Fungsi bantu hak akses
create function public.my_role() returns public.app_role language sql stable security definer set search_path = public as
$$ select role from public.profiles where id = auth.uid() and active $$;
create function public.is_active_user() returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.profiles where id = auth.uid() and active) $$;

-- Akun baru otomatis punya profil. Peran hanya bisa diisi oleh server (Edge Function admin).
-- Pendaftaran mandiri otomatis NONAKTIF sehingga tidak bisa melihat data apa pun.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username, full_name, role, active)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1)),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
    coalesce((new.raw_app_meta_data->>'role')::public.app_role, 'user'),
    (new.raw_app_meta_data ? 'role'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Riwayat aktivitas otomatis untuk setiap tambah / ubah / hapus transaksi
create function public.trg_tx_audit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    new.updated_by := auth.uid(); new.updated_at := now();
    new.created_by := old.created_by; new.created_at := old.created_at;
    insert into audit_log(aksi,tabel,record_id,data_lama,data_baru) values ('UBAH','transactions',old.id::text,to_jsonb(old),to_jsonb(new));
    return new;
  elsif tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    insert into audit_log(aksi,tabel,record_id,data_baru) values ('TAMBAH','transactions',new.id::text,to_jsonb(new));
    return new;
  else
    insert into audit_log(aksi,tabel,record_id,data_lama) values ('HAPUS','transactions',old.id::text,to_jsonb(old));
    return old;
  end if;
end $$;
create trigger tx_audit_biu before insert or update on public.transactions for each row execute function public.trg_tx_audit();
create trigger tx_audit_d after delete on public.transactions for each row execute function public.trg_tx_audit();

-- Saldo kas sebelum tanggal tertentu
create function public.saldo_sebelum(p_tanggal date) returns numeric language sql stable security invoker set search_path = public as $$
  select s.saldo_awal + coalesce((select sum(case when jenis='masuk' then jumlah else -jumlah end)
    from public.transactions where tanggal < p_tanggal and tanggal > s.tanggal_saldo_awal),0)
  from public.settings s where s.id = 1 $$;

-- ROW LEVEL SECURITY: admin = semua, staff = input + ubah milik sendiri, user = lihat saja
alter table public.profiles enable row level security;
alter table public.settings enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.attachments enable row level security;
alter table public.audit_log enable row level security;

create policy "profiles read" on public.profiles for select to authenticated using (id = auth.uid() or public.is_active_user());
create policy "profiles admin update" on public.profiles for update to authenticated using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "settings read" on public.settings for select to authenticated using (public.is_active_user());
create policy "settings admin" on public.settings for update to authenticated using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "cat read" on public.categories for select to authenticated using (public.is_active_user());
create policy "cat admin ins" on public.categories for insert to authenticated with check (public.my_role()='admin');
create policy "cat admin upd" on public.categories for update to authenticated using (public.my_role()='admin') with check (public.my_role()='admin');
create policy "cat admin del" on public.categories for delete to authenticated using (public.my_role()='admin');
create policy "tx read" on public.transactions for select to authenticated using (public.is_active_user());
create policy "tx insert" on public.transactions for insert to authenticated with check (public.my_role() in ('admin','staff'));
create policy "tx update" on public.transactions for update to authenticated
  using (public.my_role()='admin' or (public.my_role()='staff' and created_by = auth.uid()))
  with check (public.my_role()='admin' or (public.my_role()='staff' and created_by = auth.uid()));
create policy "tx delete" on public.transactions for delete to authenticated using (public.my_role()='admin');
create policy "att read" on public.attachments for select to authenticated using (public.is_active_user());
create policy "att insert" on public.attachments for insert to authenticated with check (public.my_role()='admin' or (public.my_role()='staff'
  and exists (select 1 from public.transactions t where t.id = transaction_id and t.created_by = auth.uid())));
create policy "att delete" on public.attachments for delete to authenticated using (public.my_role()='admin' or (public.my_role()='staff' and uploaded_by = auth.uid()));
create policy "audit admin read" on public.audit_log for select to authenticated using (public.my_role()='admin');

-- Penyimpanan lampiran (privat, maks 10 MB, gambar & PDF)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lampiran','lampiran', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']);
create policy "lampiran read" on storage.objects for select to authenticated using (bucket_id='lampiran' and public.is_active_user());
create policy "lampiran insert" on storage.objects for insert to authenticated with check (bucket_id='lampiran' and public.my_role() in ('admin','staff'));
create policy "lampiran delete" on storage.objects for delete to authenticated using (bucket_id='lampiran' and (public.my_role()='admin' or owner_id = auth.uid()::text));

revoke execute on function public.my_role(), public.is_active_user(), public.saldo_sebelum(date) from public, anon;
grant execute on function public.my_role(), public.is_active_user(), public.saldo_sebelum(date) to authenticated;
