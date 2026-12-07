-- Ringkasan dashboard dalam satu panggilan (12 bulan s/d bulan terpilih, kategori bulan terpilih,
-- jumlah transaksi tanpa lampiran). SECURITY INVOKER: tetap tunduk pada aturan hak akses (RLS).
create or replace function public.dashboard_data(p_year int, p_month int)
returns json language sql stable security invoker set search_path = public as $$
with s as (select saldo_awal, tanggal_saldo_awal from settings where id = 1),
b as (select make_date(p_year, p_month, 1) as m0),
r as (select (m0 - interval '11 months')::date as d0, (m0 + interval '1 month')::date as d1, m0 from b),
months as (select generate_series((select d0 from r), (select m0 from r), interval '1 month')::date as m),
tx as (select t.* from transactions t, s where t.tanggal > s.tanggal_saldo_awal),
agg as (
  select m.m,
    coalesce(sum(t.jumlah) filter (where t.jenis='masuk'),0) as masuk,
    coalesce(sum(t.jumlah) filter (where t.jenis='keluar'),0) as keluar,
    count(t.id) as n
  from months m left join tx t on t.tanggal >= m.m and t.tanggal < (m.m + interval '1 month')
  group by m.m),
base as (select s.saldo_awal + coalesce((select sum(case when jenis='masuk' then jumlah else -jumlah end) from tx where tanggal < (select d0 from r)),0) as saldo0 from s),
series as (
  select a.m, a.masuk, a.keluar, a.n,
    (select saldo0 from base) + sum(a.masuk - a.keluar) over (order by a.m) as saldo_akhir
  from agg a),
cur as (select t.* from tx t, r where t.tanggal >= r.m0 and t.tanggal < r.d1),
cats as (
  select c.jenis, c.nama, sum(t.jumlah) as jumlah, count(*) as n
  from cur t join categories c on c.id = t.category_id group by c.jenis, c.nama)
select json_build_object(
  'saldo_kini', (select s.saldo_awal + coalesce((select sum(case when jenis='masuk' then jumlah else -jumlah end) from tx where tanggal <= (now() at time zone 'Asia/Jakarta')::date),0) from s),
  'series', (select json_agg(json_build_object('m', to_char(m,'YYYY-MM'), 'masuk', masuk, 'keluar', keluar, 'n', n, 'saldo', saldo_akhir) order by m) from series),
  'kategori', coalesce((select json_agg(json_build_object('jenis', jenis, 'nama', nama, 'jumlah', jumlah, 'n', n) order by jumlah desc) from cats), '[]'::json),
  'tanpa_lampiran', (select count(*) from cur t where not exists (select 1 from attachments a where a.transaction_id = t.id))
)
$$;
revoke execute on function public.dashboard_data(int,int) from public, anon;
grant execute on function public.dashboard_data(int,int) to authenticated;
