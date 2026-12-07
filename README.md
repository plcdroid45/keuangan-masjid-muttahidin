# Sistem Informasi Keuangan Masjid Muttahidin — Desa Klurak

Website pencatatan kas masjid: pemasukan & pengeluaran, lampiran bukti (foto nota/kuitansi/PDF),
laporan bulanan dengan format lembar laporan takmir, buku kas umum, rekap tahunan, serta ekspor Excel dan cetak PDF.

## Teknologi
- **Website**: HTML + JavaScript murni (tanpa build), di-hosting gratis di **GitHub Pages**.
- **Database, login, penyimpanan file**: **Supabase** (PostgreSQL + Auth + Storage), project `keuangan-masjid-muttahidin`.
- Semua data dilindungi login dan **Row Level Security** di database, jadi meskipun kode website ini publik,
  data keuangan dan lampiran hanya bisa dibaca oleh akun aktif.

## Hak akses
| Peran | Lihat data & laporan | Input transaksi + lampiran | Ubah transaksi | Hapus transaksi | Kelola kategori, pengguna, pengaturan, riwayat |
|---|---|---|---|---|---|
| **Admin** | ✔ | ✔ | ✔ semua | ✔ | ✔ |
| **Staff** | ✔ | ✔ | ✔ hanya milik sendiri | ✘ | ✘ |
| **User**  | ✔ | ✘ | ✘ | ✘ | ✘ |

Login memakai **username + password**. Akun dibuat oleh admin di menu *Pengguna & Hak Akses*.

## Struktur
```
index.html                     Halaman utama (SPA)
assets/app.js                  Logika aplikasi
assets/style.css               Tampilan
assets/config.js               URL & kunci publik Supabase
assets/vendor/                 supabase-js, Chart.js, SheetJS (disimpan lokal)
supabase/migrations/           Skema database (dokumentasi)
supabase/functions/kelola-pengguna/  Edge Function untuk admin membuat/mengubah/menghapus pengguna
```

## Menjalankan di komputer
Cukup buka dengan server statis, misalnya `npx http-server .` lalu buka `http://localhost:8080`.

## Publikasi (GitHub Pages)
Settings → Pages → *Deploy from a branch* → branch `main`, folder `/ (root)`.
