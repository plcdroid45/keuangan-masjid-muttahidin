/* Sistem Informasi Keuangan Masjid Muttahidin
 * Aplikasi satu halaman (tanpa build). Database, login, dan penyimpanan lampiran memakai Supabase.
 */
(() => {
"use strict";
const C = window.APP_CONFIG;
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

// ---------- State ----------
const S = { session: null, me: null, settings: null, categories: [], charts: [] };

// ---------- Helpers ----------
const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(Number(n || 0)));
const rp = (n) => "Rp " + fmt(n);
const BULAN = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const BLN3 = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => iso(new Date());
const tglID = (s) => { if (!s) return "-"; const [y, m, d] = s.slice(0, 10).split("-"); return `${+d} ${BLN3[+m - 1]} ${y}`; };
const dtID = (s) => s ? new Date(s).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "-";
const monthStart = (y, m) => `${y}-${pad(m)}-01`;
const monthEnd = (y, m) => iso(new Date(y, m, 0));
const parseNum = (s) => Number(String(s).replace(/[^\d]/g, "")) || 0;
const role = () => S.me?.role;
const isAdmin = () => role() === "admin";
const canAdd = () => ["admin", "staff"].includes(role());
const canEdit = (t) => isAdmin() || (role() === "staff" && t.created_by === S.me.id);
const canDelete = () => isAdmin();
const ROLE_LABEL = { admin: "Admin", staff: "Staff", user: "User" };
const catName = (id) => S.categories.find((c) => c.id === id)?.nama || "-";

const ICON = {
  dash: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8M8 9h2"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z"/><path d="M20 17v5H6.5A2.5 2.5 0 0 1 4 19.5"/>',
  tag: '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><path d="M7 7h.01"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  log: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  clip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
  xls: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13l4 5M12 13l-4 5"/>',
  menu: '<path d="M3 12h18M3 6h18M3 18h18"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  mosque: '<path d="M12 2c-.8 1-1 1.6-1 2.2 0 .6.4 1 1 1s1-.4 1-1c0-.6-.2-1.2-1-2.2zM12 6c-2.5 1.7-5 3.3-5 6.5V21h10v-8.5C17 9.3 14.5 7.7 12 6zM3 10v11h2V10l-1-1.5zM21 10v11h-2V10l1-1.5zM10 21v-4a2 2 0 0 1 4 0v4"/>',
};
const ic = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;

function toast(msg, err = false) {
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), err ? 5000 : 2800);
}
function errMsg(e) {
  const m = e?.message || String(e);
  if (/row-level security|permission denied|violates row-level/i.test(m)) return "Anda tidak punya hak akses untuk tindakan ini.";
  if (/Invalid login credentials/i.test(m)) return "Username atau password salah.";
  if (/Failed to fetch|NetworkError/i.test(m)) return "Koneksi internet bermasalah. Coba lagi.";
  return m;
}
function modal(html, { wide = false } = {}) {
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal ${wide ? "wide" : ""}">${html}</div>`;
  document.body.appendChild(bg);
  const close = () => bg.remove();
  bg.addEventListener("mousedown", (e) => { if (e.target === bg) close(); });
  $$("[data-close]", bg).forEach((b) => b.addEventListener("click", close));
  const onKey = (e) => { if (e.key === "Escape") { close(); document.removeEventListener("keydown", onKey); } };
  document.addEventListener("keydown", onKey);
  return { el: bg, close };
}
function confirmBox(title, text, okLabel = "Hapus") {
  return new Promise((res) => {
    const m = modal(`<div class="hd"><h3>${esc(title)}</h3></div><div class="bd">${esc(text)}</div>
      <div class="ft"><button class="btn" data-close>Batal</button><button class="btn primary" style="background:var(--red);border-color:var(--red)" id="ok">${esc(okLabel)}</button></div>`);
    $("#ok", m.el).onclick = () => { m.close(); res(true); };
    $$("[data-close]", m.el).forEach((b) => b.addEventListener("click", () => res(false)));
  });
}
function lightbox(url) {
  const d = document.createElement("div");
  d.className = "lightbox";
  d.innerHTML = `<button class="close">&times;</button><img src="${esc(url)}" alt="lampiran">`;
  d.onclick = () => d.remove();
  document.body.appendChild(d);
}
function destroyCharts() { S.charts.forEach((c) => c.destroy()); S.charts = []; }

// ---------- Data ----------
async function loadBase() {
  const [p, s, c] = await Promise.all([
    sb.from("profiles").select("*").eq("id", S.session.user.id).single(),
    sb.from("settings").select("*").eq("id", 1).maybeSingle(),
    sb.from("categories").select("*").order("jenis").order("urutan").order("nama"),
  ]);
  if (p.error) throw p.error;
  S.me = p.data;
  S.settings = s.data;
  S.categories = c.data || [];
}
async function saldoSebelum(tgl) {
  const { data, error } = await sb.rpc("saldo_sebelum", { p_tanggal: tgl });
  if (error) throw error;
  return Number(data || 0);
}
async function fetchTx({ from, to, jenis, category, q, limit } = {}) {
  let qy = sb.from("transactions")
    .select("*, attachments(count), pembuat:profiles!transactions_created_by_profile_fkey(full_name,username)")
    .order("tanggal", { ascending: false }).order("id", { ascending: false });
  if (from) qy = qy.gte("tanggal", from);
  if (to) qy = qy.lte("tanggal", to);
  if (jenis) qy = qy.eq("jenis", jenis);
  if (category) qy = qy.eq("category_id", category);
  if (q) qy = qy.or(`uraian.ilike.%${q.replace(/[%,()"\\*]/g, "")}%,keterangan.ilike.%${q.replace(/[%,()"\\*]/g, "")}%`);
  let data = [];
  if (limit) {
    const r = await qy.limit(limit);
    if (r.error) throw r.error;
    data = r.data;
  } else {
    // server membatasi 1000 baris per permintaan, jadi ambil bertahap
    for (let off = 0; ; off += 1000) {
      const r = await qy.range(off, off + 999);
      if (r.error) throw r.error;
      data = data.concat(r.data);
      if (r.data.length < 1000) break;
    }
  }
  return data.map((t) => ({ ...t, jumlah: Number(t.jumlah), n_lampiran: t.attachments?.[0]?.count || 0 }));
}

// ---------- Auth / boot ----------
async function boot() {
  const { data } = await sb.auth.getSession();
  S.session = data.session;
  if (!S.session) return renderLogin();
  try {
    await loadBase();
  } catch (e) {
    await sb.auth.signOut();
    return renderLogin("Gagal memuat profil: " + errMsg(e));
  }
  if (!S.me.active) {
    await sb.auth.signOut();
    return renderLogin("Akun Anda belum aktif. Hubungi admin.");
  }
  renderShell();
  route();
}
sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { S.session = null; S.me = null; renderLogin(); } });

function renderLogin(msg = "") {
  destroyCharts();
  $("#root").innerHTML = `
  <div class="login-wrap">
    <div class="login-hero">
      <div class="brand"><div class="logo">${ic("mosque", 24)}</div><div>MASJID MUTTAHIDIN<br><small style="font-weight:500;opacity:.75">Desa Klurak</small></div></div>
      <div>
        <h1>Sistem Informasi<br>Keuangan Masjid</h1>
        <p>Pencatatan pemasukan dan pengeluaran kas masjid yang tertib, transparan, dan dapat dipertanggungjawabkan, lengkap dengan bukti lampiran.</p>
      </div>
      <div class="small" style="opacity:.6">&copy; ${new Date().getFullYear()} Takmir Masjid Muttahidin</div>
    </div>
    <div class="login-form">
      <form class="login-card" id="loginForm" autocomplete="on">
        <h2>Masuk</h2>
        <div class="sub">Silakan masuk dengan akun yang diberikan pengurus.</div>
        ${msg ? `<div class="alert err">${esc(msg)}</div>` : ""}
        <div id="lerr"></div>
        <label class="f"><span>Username</span><input name="username" autocomplete="username" required autofocus autocapitalize="none" placeholder="contoh: bendahara"></label>
        <label class="f"><span>Password</span><input name="password" type="password" autocomplete="current-password" required placeholder="••••••••"></label>
        <button class="btn primary block" type="submit">Masuk</button>
      </form>
    </div>
  </div>`;
  $("#loginForm").onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button", f);
    btn.disabled = true; btn.textContent = "Memproses…";
    const username = f.username.value.trim().toLowerCase();
    const { error } = await sb.auth.signInWithPassword({ email: `${username}@${C.EMAIL_DOMAIN}`, password: f.password.value });
    if (error) {
      $("#lerr").innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`;
      btn.disabled = false; btn.textContent = "Masuk";
      return;
    }
    if (!location.hash || location.hash === "#/") location.hash = "#/dashboard";
    boot();
  };
}

// ---------- Shell ----------
const ROUTES = {
  dashboard: { title: "Dashboard", icon: "dash", render: viewDashboard },
  transaksi: { title: "Transaksi Kas", icon: "list", render: viewTransaksi },
  laporan: { title: "Laporan Bulanan", icon: "report", render: viewLaporan },
  "buku-kas": { title: "Buku Kas Umum", icon: "book", render: viewBukuKas },
  rekap: { title: "Rekap Tahunan", icon: "hash", render: viewRekap },
  kategori: { title: "Kategori", icon: "tag", render: viewKategori, admin: true },
  pengguna: { title: "Pengguna & Hak Akses", icon: "users", render: viewPengguna, admin: true },
  pengaturan: { title: "Pengaturan", icon: "gear", render: viewPengaturan, admin: true },
  log: { title: "Riwayat Aktivitas", icon: "log", render: viewLog, admin: true },
  akun: { title: "Akun Saya", icon: "key", render: viewAkun },
};
function renderShell() {
  const link = (k) => `<a href="#/${k}" data-r="${k}">${ic(ROUTES[k].icon)} ${ROUTES[k].title}</a>`;
  $("#root").innerHTML = `
  <div class="app">
    <aside class="sidebar" id="sidebar">
      <div class="brand"><div class="logo">${ic("mosque", 22)}</div><div>${esc(S.settings?.nama_masjid || "Masjid Muttahidin")}<small>${esc(S.settings?.alamat || "")}</small></div></div>
      <nav class="nav">
        <div class="sec">Menu Utama</div>
        ${link("dashboard")}${link("transaksi")}
        <div class="sec">Laporan</div>
        ${link("laporan")}${link("buku-kas")}${link("rekap")}
        ${isAdmin() ? `<div class="sec">Administrasi</div>${link("kategori")}${link("pengguna")}${link("pengaturan")}${link("log")}` : ""}
        <div class="sec">Akun</div>
        ${link("akun")}
        <a href="#" id="logout">${ic("out")} Keluar</a>
      </nav>
      <div class="foot">Sistem Keuangan Masjid v1.1</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div style="display:flex;align-items:center;gap:10px"><button class="menu-btn" id="menuBtn">${ic("menu", 22)}</button><h1 id="pageTitle"></h1></div>
        <div class="user-chip"><div class="who" style="text-align:right"><div style="font-weight:600">${esc(S.me.full_name || S.me.username)}</div><span class="badge ${S.me.role}">${ROLE_LABEL[S.me.role]}</span></div><div class="avatar">${esc((S.me.full_name || S.me.username || "?")[0].toUpperCase())}</div></div>
      </header>
      <main class="content" id="view"></main>
    </div>
  </div>`;
  $("#logout").onclick = async (e) => { e.preventDefault(); await sb.auth.signOut(); location.hash = ""; };
  $("#menuBtn").onclick = (e) => { e.stopPropagation(); $("#sidebar").classList.toggle("open"); };
  document.addEventListener("click", (e) => { const sbEl = $("#sidebar"); if (sbEl?.classList.contains("open") && !sbEl.contains(e.target)) sbEl.classList.remove("open"); });
}
window.addEventListener("hashchange", () => { if (S.me) route(); });
async function route() {
  const [name, qs] = (location.hash.replace(/^#\//, "") || "dashboard").split("?");
  let r = ROUTES[name];
  if (!r || (r.admin && !isAdmin())) { location.hash = "#/dashboard"; return; }
  $$(".nav a[data-r]").forEach((a) => a.classList.toggle("active", a.dataset.r === name));
  $("#sidebar")?.classList.remove("open");
  $("#pageTitle").textContent = r.title;
  document.title = `${r.title} · Keuangan ${S.settings?.nama_masjid || "Masjid"}`;
  destroyCharts();
  $$(".modal-bg,.lightbox").forEach((el) => el.remove()); // tutup jendela yang masih terbuka saat pindah halaman
  S.renderToken = (S.renderToken || 0) + 1;
  const v = document.createElement("div");
  v.innerHTML = `<div class="spinner"></div>`;
  $("#view").replaceChildren(v);
  window.scrollTo(0, 0);
  try { await r.render(v, new URLSearchParams(qs || "")); }
  catch (e) { console.error(e); v.innerHTML = `<div class="alert err">Terjadi kesalahan: ${esc(errMsg(e))}</div>`; }
}

// ---------- Dashboard ----------
const COL_IN = "#0e8a6a", COL_OUT = "#e08a1e"; // tervalidasi aman untuk buta warna
const pct = (a, b) => (b ? ((a - b) / b) * 100 : null);
function deltaHtml(cur, prev, goodWhenUp, prevLabel) {
  const p = pct(cur, prev);
  if (p === null) return `<span class="small muted">${prevLabel}: ${rp(prev)}</span>`;
  const up = p >= 0, good = up === goodWhenUp;
  return `<span class="delta ${good ? "good" : "bad"}">${up ? "▲" : "▼"} ${Math.abs(p).toFixed(0)}%</span> <span class="small muted">vs ${prevLabel}: ${rp(prev)}</span>`;
}
function catBars(list, total, color) {
  if (!list.length) return `<div class="empty" style="padding:24px">Belum ada data bulan ini</div>`;
  return list.map((c) => {
    const w = total ? Math.max(2, (c.jumlah / total) * 100) : 0;
    return `<div class="cbar"><div class="cbar-top"><span>${esc(c.nama)} <span class="muted small">· ${c.n}×</span></span><b>${rp(c.jumlah)}</b></div>
      <div class="cbar-track"><div class="cbar-fill" style="width:${w}%;background:${color}"></div></div>
      <div class="small muted">${total ? ((c.jumlah / total) * 100).toFixed(1) : 0}% dari total</div></div>`;
  }).join("");
}
async function viewDashboard(v, qs) {
  const token = S.renderToken;
  const now = new Date();
  const y = Number(qs.get("y")) || now.getFullYear(), m = Number(qs.get("m")) || now.getMonth() + 1;
  const isNow = y === now.getFullYear() && m === now.getMonth() + 1;
  const [dashRes, recent] = await Promise.all([
    sb.rpc("dashboard_data", { p_year: y, p_month: m }),
    fetchTx({ from: monthStart(y, m), to: monthEnd(y, m), limit: 8 }),
  ]);
  if (dashRes.error) throw dashRes.error;
  if (token !== S.renderToken) return; // pengguna sudah pindah halaman
  const D = dashRes.data;
  const startKey = (S.settings?.tanggal_saldo_awal || "2000-01").slice(0, 7);
  const series = D.series.map((r) => ({ ...r, masuk: +r.masuk, keluar: +r.keluar, saldo: +r.saldo })).filter((r) => r.m >= startKey);
  const cur = series[series.length - 1] || { masuk: 0, keluar: 0, n: 0, saldo: 0 };
  const prev = series[series.length - 2] || { masuk: 0, keluar: 0, saldo: cur.saldo - cur.masuk + cur.keluar };
  const saldoAwalBulan = cur.saldo - cur.masuk + cur.keluar;
  const surplus = cur.masuk - cur.keluar;
  const kIn = D.kategori.filter((c) => c.jenis === "masuk").map((c) => ({ ...c, jumlah: +c.jumlah }));
  const kOut = D.kategori.filter((c) => c.jenis === "keluar").map((c) => ({ ...c, jumlah: +c.jumlah }));
  const bln = `${BULAN[m - 1]} ${y}`;

  v.innerHTML = `
  <div class="dash-head">
    <div class="toolbar">${monthPicker(y, m)}${isNow ? "" : `<a class="btn sm" href="#/dashboard">Bulan ini</a>`}</div>
    <div class="toolbar">${canAdd() ? `<button class="btn primary sm" id="addIn">${ic("plus", 16)} Pemasukan</button><button class="btn sm" id="addOut">${ic("plus", 16)} Pengeluaran</button>` : ""}
      <a class="btn sm" href="#/laporan?y=${y}&m=${m}">${ic("report", 16)} Laporan ${BLN3[m - 1]}</a></div>
  </div>
  ${canAdd() && D.tanpa_lampiran ? `<div class="alert warn">${ic("clip", 16)}<span>Ada <b>${D.tanpa_lampiran}</b> transaksi di ${bln} yang belum punya lampiran bukti.</span><a href="#/transaksi?from=${monthStart(y, m)}&to=${monthEnd(y, m)}">Lengkapi sekarang →</a></div>` : ""}
  <div class="grid g4" style="margin-bottom:16px">
    <div class="card stat saldo"><div class="lbl"><span class="ic">${ic("wallet", 16)}</span>Saldo Kas Saat Ini</div><div class="val">${rp(D.saldo_kini)}</div><div class="small" style="opacity:.8">per ${tglID(today())}</div></div>
    <div class="card stat"><div class="lbl"><span class="ic g">${ic("down", 16)}</span>Pemasukan ${BLN3[m - 1]}</div><div class="val">${rp(cur.masuk)}</div><div>${deltaHtml(cur.masuk, prev.masuk, true, BLN3[(m + 10) % 12])}</div></div>
    <div class="card stat"><div class="lbl"><span class="ic y">${ic("up", 16)}</span>Pengeluaran ${BLN3[m - 1]}</div><div class="val">${rp(cur.keluar)}</div><div>${deltaHtml(cur.keluar, prev.keluar, false, BLN3[(m + 10) % 12])}</div></div>
    <div class="card stat"><div class="lbl"><span class="ic ${surplus >= 0 ? "g" : "y"}">${ic("hash", 16)}</span>${surplus >= 0 ? "Surplus" : "Defisit"} ${BLN3[m - 1]}</div><div class="val">${surplus < 0 ? "− " : ""}${rp(Math.abs(surplus))}</div>
      <div class="small muted">Awal ${rp(saldoAwalBulan)}<br>Akhir ${rp(cur.saldo)} · ${cur.n} transaksi</div></div>
  </div>
  <div class="grid g2" style="margin-bottom:16px">
    <div class="card"><div class="hd"><h3>Pemasukan & Pengeluaran per Bulan</h3><span class="small muted">${series.length} bulan terakhir</span></div><div class="bd"><div style="height:280px"><canvas id="chBar"></canvas></div></div></div>
    <div class="card"><div class="hd"><h3>Saldo Kas Akhir Bulan</h3></div><div class="bd"><div style="height:280px"><canvas id="chLine"></canvas></div></div></div>
  </div>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(320px,1fr));margin-bottom:16px">
    <div class="card"><div class="hd"><h3>Sumber Pemasukan · ${bln}</h3><b style="color:${COL_IN}">${rp(cur.masuk)}</b></div><div class="bd">${catBars(kIn, cur.masuk, COL_IN)}</div></div>
    <div class="card"><div class="hd"><h3>Penggunaan Dana · ${bln}</h3><b>${rp(cur.keluar)}</b></div><div class="bd">${catBars(kOut, cur.keluar, COL_OUT)}</div></div>
  </div>
  <div class="card">
    <div class="hd"><h3>Transaksi ${bln}</h3><a class="btn sm" href="#/transaksi?from=${monthStart(y, m)}&to=${monthEnd(y, m)}">Lihat semua (${cur.n})</a></div>
    <div class="tbl-wrap">${txTable(recent, { compact: true })}</div>
  </div>
  <details class="card no-print" style="margin-top:16px"><summary class="hd" style="cursor:pointer"><h3>Tabel data grafik</h3></summary>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Bulan</th><th class="num">Pemasukan</th><th class="num">Pengeluaran</th><th class="num">Saldo akhir</th></tr></thead><tbody>
    ${series.map((r) => `<tr><td>${BULAN[+r.m.slice(5) - 1]} ${r.m.slice(0, 4)}</td><td class="num">${rp(r.masuk)}</td><td class="num">${rp(r.keluar)}</td><td class="num">${rp(r.saldo)}</td></tr>`).join("")}</tbody></table></div></details>`;

  const go = () => (location.hash = `#/dashboard?y=${$("#pY").value}&m=${$("#pM").value}`);
  $("#pY").onchange = go; $("#pM").onchange = go;
  bindTxTable(v, recent, () => route());
  if (canAdd()) { $("#addIn").onclick = () => txForm({ jenis: "masuk" }, () => route()); $("#addOut").onclick = () => txForm({ jenis: "keluar" }, () => route()); }

  const labels = series.map((r) => `${BLN3[+r.m.slice(5) - 1]} ${r.m.slice(2, 4)}`);
  const tick = { callback: (val) => (Math.abs(val) >= 1e6 ? fmt(val / 1e6) + " jt" : fmt(val)) };
  const grid = { color: "#eef1f4" }, font = { family: "Inter" };
  Chart.defaults.font.family = "Inter";
  Chart.defaults.color = "#7b8594";
  S.charts.push(new Chart($("#chBar"), {
    type: "bar",
    data: { labels, datasets: [
      { label: "Pemasukan", data: series.map((r) => r.masuk), backgroundColor: COL_IN, borderRadius: 4, borderSkipped: "bottom", maxBarThickness: 28, categoryPercentage: 0.7, barPercentage: 0.9 },
      { label: "Pengeluaran", data: series.map((r) => r.keluar), backgroundColor: COL_OUT, borderRadius: 4, borderSkipped: "bottom", maxBarThickness: 28, categoryPercentage: 0.7, barPercentage: 0.9 },
    ] },
    options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { position: "top", labels: { boxWidth: 12, boxHeight: 12, font } }, tooltip: { callbacks: { label: (c) => ` ${c.dataset.label}: ${rp(c.raw)}` } } },
      scales: { y: { beginAtZero: true, ticks: tick, grid, border: { display: false } }, x: { grid: { display: false } } } },
  }));
  S.charts.push(new Chart($("#chLine"), {
    type: "line",
    data: { labels, datasets: [{ label: "Saldo akhir bulan", data: series.map((r) => r.saldo), borderColor: "#0f4c3a", backgroundColor: "rgba(15,76,58,.08)", fill: true, tension: 0.25, borderWidth: 2, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: "#0f4c3a", pointBorderColor: "#fff", pointBorderWidth: 2 }] },
    options: { maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => ` Saldo: ${rp(c.raw)}` } } },
      scales: { y: { ticks: tick, grid, border: { display: false } }, x: { grid: { display: false } } } },
  }));
}

// ---------- Tabel transaksi (dipakai ulang) ----------
function txTable(rows, { compact = false } = {}) {
  if (!rows.length) return `<div class="empty">Belum ada transaksi.</div>`;
  let tin = 0, tout = 0;
  const body = rows.map((t) => {
    if (t.jenis === "masuk") tin += t.jumlah; else tout += t.jumlah;
    return `<tr>
      <td style="white-space:nowrap">${tglID(t.tanggal)}</td>
      <td class="hide-sm"><span class="badge ${t.jenis}">${t.jenis === "masuk" ? "Masuk" : "Keluar"}</span></td>
      <td><div style="font-weight:600">${esc(t.uraian)}</div><div class="small muted">${esc(catName(t.category_id))}${t.keterangan ? " · " + esc(t.keterangan) : ""}</div></td>
      <td class="num ${t.jenis === "masuk" ? "amt-in" : "amt-out"}">${t.jenis === "masuk" ? "+" : "−"} ${rp(t.jumlah)}</td>
      <td class="hide-sm">${t.n_lampiran ? `<span class="clip">${ic("clip", 14)} ${t.n_lampiran}</span>` : `<span class="muted small">-</span>`}</td>
      ${compact ? "" : `<td class="small muted">${esc(t.pembuat?.full_name || t.pembuat?.username || "-")}</td>`}
      <td><div class="actions">
        <button class="btn icon sm" title="Detail" data-act="view" data-id="${t.id}">${ic("eye", 16)}</button>
        ${canEdit(t) ? `<button class="btn icon sm" title="Ubah" data-act="edit" data-id="${t.id}">${ic("edit", 16)}</button>` : ""}
        ${canDelete() ? `<button class="btn icon sm danger" title="Hapus" data-act="del" data-id="${t.id}">${ic("trash", 16)}</button>` : ""}
      </div></td></tr>`;
  }).join("");
  return `<table class="tbl"><thead><tr><th>Tanggal</th><th class="hide-sm">Jenis</th><th>Uraian</th><th class="num">Jumlah</th><th class="hide-sm">Lampiran</th>${compact ? "" : "<th>Diinput oleh</th>"}<th></th></tr></thead>
    <tbody>${body}</tbody>
    ${compact ? "" : `<tfoot><tr><td colspan="3">Total (${rows.length} transaksi)</td><td class="num"><div class="amt-in">+ ${rp(tin)}</div><div class="amt-out">− ${rp(tout)}</div></td><td colspan="3"></td></tr></tfoot>`}</table>`;
}
function bindTxTable(root, rows, refresh) {
  $$("[data-act]", root).forEach((b) => b.addEventListener("click", async () => {
    const t = rows.find((r) => String(r.id) === b.dataset.id);
    if (b.dataset.act === "view") txDetail(t, refresh);
    if (b.dataset.act === "edit") txForm(t, refresh);
    if (b.dataset.act === "del") delTx(t, refresh);
  }));
}
async function delTx(t, refresh) {
  if (!(await confirmBox("Hapus transaksi?", `"${t.uraian}" sebesar ${rp(t.jumlah)} beserta lampirannya akan dihapus permanen.`))) return;
  try {
    const { data: atts } = await sb.from("attachments").select("file_path").eq("transaction_id", t.id);
    if (atts?.length) await sb.storage.from(C.BUCKET).remove(atts.map((a) => a.file_path));
    const { error } = await sb.from("transactions").delete().eq("id", t.id);
    if (error) throw error;
    toast("Transaksi dihapus");
    refresh();
  } catch (e) { toast(errMsg(e), true); }
}

// ---------- Halaman Transaksi ----------
async function viewTransaksi(v, qs) {
  const now = new Date();
  const st = {
    from: qs.get("from") || monthStart(now.getFullYear(), now.getMonth() + 1),
    to: qs.get("to") || monthEnd(now.getFullYear(), now.getMonth() + 1),
    jenis: qs.get("jenis") || "", category: qs.get("cat") || "", q: qs.get("q") || "",
  };
  v.innerHTML = `
  <div class="card">
    <div class="hd">
      <div class="toolbar" style="flex:1">
        <input type="date" id="fFrom" value="${st.from}" title="Dari tanggal">
        <input type="date" id="fTo" value="${st.to}" title="Sampai tanggal">
        <select id="fJenis"><option value="">Semua jenis</option><option value="masuk">Pemasukan</option><option value="keluar">Pengeluaran</option></select>
        <select id="fCat"></select>
        <input class="grow" id="fQ" placeholder="Cari uraian / keterangan…" value="${esc(st.q)}">
      </div>
      <div class="toolbar">
        <button class="btn sm" id="exp">${ic("xls", 16)} Excel</button>
        ${canAdd() ? `<button class="btn primary sm" id="addIn">${ic("plus", 16)} Pemasukan</button><button class="btn sm danger" id="addOut">${ic("plus", 16)} Pengeluaran</button>` : ""}
      </div>
    </div>
    <div id="sum" class="bd" style="display:flex;gap:28px;flex-wrap:wrap;border-bottom:1px solid var(--line)"></div>
    <div class="tbl-wrap" id="tbl"><div class="spinner"></div></div>
  </div>`;
  $("#fJenis").value = st.jenis;
  const fillCat = () => {
    const j = $("#fJenis").value;
    $("#fCat").innerHTML = `<option value="">Semua kategori</option>` + S.categories.filter((c) => !j || c.jenis === j).map((c) => `<option value="${c.id}">${c.jenis === "masuk" ? "↓" : "↑"} ${esc(c.nama)}</option>`).join("");
  };
  fillCat(); $("#fCat").value = st.category;
  let rows = [];
  const load = async () => {
    st.from = $("#fFrom").value; st.to = $("#fTo").value; st.jenis = $("#fJenis").value; st.category = $("#fCat").value; st.q = $("#fQ").value.trim();
    history.replaceState(null, "", `#/transaksi?from=${st.from}&to=${st.to}&jenis=${st.jenis}&cat=${st.category}&q=${encodeURIComponent(st.q)}`);
    $("#tbl").innerHTML = `<div class="spinner"></div>`;
    try {
      rows = await fetchTx(st);
      const tin = rows.filter((t) => t.jenis === "masuk").reduce((a, t) => a + t.jumlah, 0);
      const tout = rows.filter((t) => t.jenis === "keluar").reduce((a, t) => a + t.jumlah, 0);
      $("#sum").innerHTML = `<div><div class="small muted">Pemasukan</div><b style="color:var(--green-700);font-size:16px">${rp(tin)}</b></div>
        <div><div class="small muted">Pengeluaran</div><b style="color:var(--red);font-size:16px">${rp(tout)}</b></div>
        <div><div class="small muted">Selisih</div><b style="font-size:16px">${rp(tin - tout)}</b></div>
        <div><div class="small muted">Jumlah transaksi</div><b style="font-size:16px">${rows.length}</b></div>`;
      $("#tbl").innerHTML = txTable(rows);
      bindTxTable($("#tbl"), rows, load);
    } catch (e) { $("#tbl").innerHTML = `<div class="alert err" style="margin:16px">${esc(errMsg(e))}</div>`; }
  };
  ["fFrom", "fTo", "fCat"].forEach((id) => $("#" + id).addEventListener("change", load));
  $("#fJenis").addEventListener("change", () => { fillCat(); load(); });
  let deb; $("#fQ").addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(load, 350); });
  if (canAdd()) { $("#addIn").onclick = () => txForm({ jenis: "masuk" }, load); $("#addOut").onclick = () => txForm({ jenis: "keluar" }, load); }
  $("#exp").onclick = () => {
    const data = [...rows].reverse().map((t, i) => ({ No: i + 1, Tanggal: t.tanggal, Jenis: t.jenis === "masuk" ? "Pemasukan" : "Pengeluaran", Kategori: catName(t.category_id), Uraian: t.uraian, Keterangan: t.keterangan || "", Pemasukan: t.jenis === "masuk" ? t.jumlah : "", Pengeluaran: t.jenis === "keluar" ? t.jumlah : "", Lampiran: t.n_lampiran, "Diinput oleh": t.pembuat?.full_name || "" }));
    const ws = XLSX.utils.json_to_sheet(data); ws["!cols"] = [{ wch: 5 }, { wch: 12 }, { wch: 12 }, { wch: 22 }, { wch: 34 }, { wch: 24 }, { wch: 14 }, { wch: 14 }, { wch: 9 }, { wch: 18 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Transaksi");
    XLSX.writeFile(wb, `Transaksi_${st.from}_sd_${st.to}.xlsx`);
  };
  load();
}

// ---------- Form transaksi + lampiran ----------
async function compressImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const max = 1800, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
    cv.getContext("2d").drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch { return file; }
}
async function signedUrls(atts) {
  if (!atts.length) return {};
  const { data } = await sb.storage.from(C.BUCKET).createSignedUrls(atts.map((a) => a.file_path), 3600);
  const map = {}; (data || []).forEach((d, i) => (map[atts[i].id] = d.signedUrl)); return map;
}
const canPreview = (t) => /^image\/(jpeg|png|webp|gif)$/.test(t || "");
function fileTile(a, url, removable) {
  const isImg = canPreview(a.mime_type || a.type);
  return `<div class="file ${a._new ? "new" : ""}" data-fid="${a.id}">
    <div class="th">${isImg && url ? `<img src="${esc(url)}" alt="">` : `<span style="color:var(--ink-3)">${ic("file", 30)}</span>`}</div>
    <div class="nm" title="${esc(a.file_name || a.name)}">${esc(a.file_name || a.name)}</div>
    ${removable ? `<button type="button" class="x" data-rm="${a.id}" title="Hapus">&times;</button>` : ""}</div>`;
}
async function txForm(t, refresh) {
  const isEdit = !!t.id;
  if (isEdit && !canEdit(t)) return toast("Anda tidak punya hak mengubah transaksi ini", true);
  if (!canAdd()) return;
  let existing = [];
  if (isEdit) { const r = await sb.from("attachments").select("*").eq("transaction_id", t.id).order("id"); existing = r.data || []; }
  let urls = await signedUrls(existing);
  const pending = []; // {id, file, url}
  const removed = [];
  const minDate = S.settings?.tanggal_saldo_awal ? (([yy, mm, dd]) => iso(new Date(+yy, +mm - 1, +dd + 1)))(S.settings.tanggal_saldo_awal.split("-")) : "";
  const m = modal(`
    <form id="txf">
    <div class="hd"><h3>${isEdit ? "Ubah" : "Tambah"} Transaksi</h3><button type="button" class="btn icon sm" data-close>&times;</button></div>
    <div class="bd">
      <div class="seg" style="margin-bottom:14px">
        <label><input type="radio" name="jenis" value="masuk" ${t.jenis !== "keluar" ? "checked" : ""}><span>↓ Pemasukan</span></label>
        <label><input type="radio" name="jenis" value="keluar" ${t.jenis === "keluar" ? "checked" : ""}><span>↑ Pengeluaran</span></label>
      </div>
      <div class="row2">
        <label class="f"><span>Tanggal *</span><input type="date" name="tanggal" required value="${t.tanggal || today()}" ${minDate ? `min="${minDate}"` : ""}></label>
        <label class="f"><span>Kategori *</span><select name="category_id" required></select></label>
      </div>
      <label class="f"><span>Uraian *</span><input name="uraian" required maxlength="200" value="${esc(t.uraian || "")}" placeholder="contoh: Jum'at I / Honor khotib"></label>
      <label class="f"><span>Jumlah (Rp) *</span><input name="jumlah" required inputmode="numeric" value="${t.jumlah ? fmt(t.jumlah) : ""}" placeholder="0" style="font-size:18px;font-weight:700;text-align:right"></label>
      <label class="f"><span>Keterangan</span><textarea name="keterangan" maxlength="500" placeholder="Opsional">${esc(t.keterangan || "")}</textarea></label>
      <div class="f"><span style="display:block;font-weight:600;font-size:13px;margin-bottom:6px;color:var(--ink-2)">Lampiran bukti (foto nota / kuitansi / PDF)</span>
        <div class="drop" id="drop">${ic("clip", 20)}<div>Klik untuk pilih file / foto, atau seret ke sini</div><div class="small">JPG, PNG, WEBP, HEIC, PDF · maks 10 MB per file</div></div>
        <input type="file" id="fileIn" multiple accept="image/*,application/pdf" class="hidden">
        <div class="files" id="files"></div>
      </div>
      <div id="ferr"></div>
    </div>
    <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary" id="save">Simpan</button></div>
    </form>`);
  const f = $("#txf", m.el);
  const fillCat = () => {
    const j = f.jenis.value;
    f.category_id.innerHTML = S.categories.filter((c) => c.jenis === j && (c.aktif || c.id === t.category_id)).map((c) => `<option value="${c.id}">${esc(c.nama)}</option>`).join("");
    if (t.category_id && t.jenis === j) f.category_id.value = t.category_id;
  };
  fillCat();
  $$("input[name=jenis]", f).forEach((r) => r.addEventListener("change", fillCat));
  f.jumlah.addEventListener("input", () => { const n = parseNum(f.jumlah.value); f.jumlah.value = n ? fmt(n) : ""; });
  const drawFiles = () => {
    $("#files", m.el).innerHTML =
      existing.filter((a) => !removed.includes(a.id)).map((a) => fileTile(a, urls[a.id], isAdmin() || a.uploaded_by === S.me.id)).join("") +
      pending.map((p) => fileTile({ id: p.id, name: p.file.name, type: p.file.type, _new: true }, p.url, true)).join("");
    $$("[data-rm]", m.el).forEach((b) => (b.onclick = () => {
      const id = b.dataset.rm;
      const pi = pending.findIndex((p) => p.id === id);
      if (pi >= 0) pending.splice(pi, 1); else removed.push(Number(id));
      drawFiles();
    }));
  };
  drawFiles();
  const addFiles = (list) => {
    for (const file of list) {
      if (file.size > 10 * 1024 * 1024) { toast(`${file.name} lebih dari 10 MB`, true); continue; }
      pending.push({ id: "n" + Math.random().toString(36).slice(2), file, url: canPreview(file.type) ? URL.createObjectURL(file) : null });
    }
    drawFiles();
  };
  const drop = $("#drop", m.el), fileIn = $("#fileIn", m.el);
  drop.onclick = () => fileIn.click();
  fileIn.onchange = () => { addFiles(fileIn.files); fileIn.value = ""; };
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); addFiles(e.dataTransfer.files); };

  f.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("#save", m.el);
    const rec = {
      tanggal: f.tanggal.value, jenis: f.jenis.value, category_id: Number(f.category_id.value),
      uraian: f.uraian.value.trim(), jumlah: parseNum(f.jumlah.value), keterangan: f.keterangan.value.trim() || null,
    };
    if (!rec.jumlah) { $("#ferr", m.el).innerHTML = `<div class="alert err">Jumlah harus lebih dari 0</div>`; return; }
    btn.disabled = true; btn.textContent = "Menyimpan…";
    try {
      let id = t.id;
      if (isEdit) {
        const { error } = await sb.from("transactions").update(rec).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await sb.from("transactions").insert(rec).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      // hapus lampiran yang ditandai
      for (const rid of removed) {
        const a = existing.find((x) => x.id === rid);
        await sb.storage.from(C.BUCKET).remove([a.file_path]);
        const { error } = await sb.from("attachments").delete().eq("id", rid);
        if (error) throw error;
      }
      // unggah lampiran baru
      let i = 0;
      for (const p of pending) {
        btn.textContent = `Mengunggah ${++i}/${pending.length}…`;
        const file = await compressImage(p.file);
        const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${rec.tanggal.slice(0, 7)}/${id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const up = await sb.storage.from(C.BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream" });
        if (up.error) throw up.error;
        const { error } = await sb.from("attachments").insert({ transaction_id: id, file_path: path, file_name: p.file.name, mime_type: file.type, size_bytes: file.size });
        if (error) throw error;
      }
      toast(isEdit ? "Perubahan disimpan" : "Transaksi ditambahkan");
      m.close();
      refresh && refresh();
    } catch (err) {
      $("#ferr", m.el).innerHTML = `<div class="alert err">${esc(errMsg(err))}</div>`;
      btn.disabled = false; btn.textContent = "Simpan";
    }
  };
}
async function txDetail(t, refresh) {
  const [{ data: atts }, upd] = await Promise.all([
    sb.from("attachments").select("*").eq("transaction_id", t.id).order("id"),
    t.updated_by ? sb.from("profiles").select("full_name,username").eq("id", t.updated_by).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const urls = await signedUrls(atts || []);
  const m = modal(`
    <div class="hd"><h3>Detail Transaksi #${t.id}</h3><button class="btn icon sm" data-close>&times;</button></div>
    <div class="bd">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px">
        <span class="badge ${t.jenis}" style="font-size:12px">${t.jenis === "masuk" ? "Pemasukan" : "Pengeluaran"}</span>
        <div style="font-size:24px;font-weight:800;color:${t.jenis === "masuk" ? "var(--green-700)" : "var(--red)"}">${rp(t.jumlah)}</div>
      </div>
      <dl class="dl">
        <dt>Tanggal</dt><dd>${tglID(t.tanggal)}</dd>
        <dt>Kategori</dt><dd>${esc(catName(t.category_id))}</dd>
        <dt>Uraian</dt><dd>${esc(t.uraian)}</dd>
        <dt>Keterangan</dt><dd>${esc(t.keterangan || "-")}</dd>
        <dt>Diinput oleh</dt><dd>${esc(t.pembuat?.full_name || t.pembuat?.username || "-")} <span class="muted small">· ${dtID(t.created_at)}</span></dd>
        ${t.updated_at ? `<dt>Terakhir diubah</dt><dd>${esc(upd.data?.full_name || upd.data?.username || "-")} <span class="muted small">· ${dtID(t.updated_at)}</span></dd>` : ""}
      </dl>
      <h4 style="margin:20px 0 8px">Lampiran (${atts?.length || 0})</h4>
      ${atts?.length ? `<div class="files">${atts.map((a) => `<a href="${esc(urls[a.id] || "#")}" target="_blank" rel="noopener" data-img="${canPreview(a.mime_type) ? "1" : ""}" data-url="${esc(urls[a.id] || "")}" style="color:inherit">${fileTile(a, urls[a.id], false)}</a>`).join("")}</div>` : `<div class="muted">Tidak ada lampiran.</div>`}
    </div>
    <div class="ft">${canEdit(t) ? `<button class="btn" id="dEdit">${ic("edit", 16)} Ubah</button>` : ""}<button class="btn primary" data-close>Tutup</button></div>`, { wide: true });
  $$("a[data-img='1']", m.el).forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); lightbox(a.dataset.url); }));
  const ed = $("#dEdit", m.el); if (ed) ed.onclick = () => { m.close(); txForm(t, refresh); };
}

// ---------- Laporan bulanan (format seperti lembar laporan takmir) ----------
function monthPicker(y, m) {
  const ys = []; const cy = new Date().getFullYear();
  for (let i = cy + 1; i >= cy - 6; i--) ys.push(i);
  return `<select id="pM">${BULAN.map((b, i) => `<option value="${i + 1}" ${i + 1 === m ? "selected" : ""}>${b}</option>`).join("")}</select>
    <select id="pY">${ys.map((x) => `<option ${x === y ? "selected" : ""}>${x}</option>`).join("")}</select>`;
}
async function viewLaporan(v, qs) {
  const now = new Date();
  let y = Number(qs.get("y")) || now.getFullYear(), m = Number(qs.get("m")) || now.getMonth() + 1;
  const group = qs.get("g") === "1";
  v.innerHTML = `
    <div class="card no-print" style="margin-bottom:16px"><div class="hd">
      <div class="toolbar">${monthPicker(y, m)}
        <label style="display:flex;align-items:center;gap:6px;font-weight:500"><input type="checkbox" id="pG" style="width:auto" ${group ? "checked" : ""}> Gabungkan per kategori</label></div>
      <div class="toolbar"><button class="btn sm" id="xl">${ic("xls", 16)} Excel</button><button class="btn primary sm" id="pr">${ic("print", 16)} Cetak / PDF</button></div>
    </div></div>
    <div id="paper"><div class="spinner"></div></div>`;
  const go = () => { location.hash = `#/laporan?y=${$("#pY").value}&m=${$("#pM").value}&g=${$("#pG").checked ? 1 : 0}`; };
  ["pY", "pM", "pG"].forEach((id) => ($("#" + id).onchange = go));
  $("#pr").onclick = () => window.print();

  const from = monthStart(y, m), to = monthEnd(y, m);
  const [saldoLalu, txs] = await Promise.all([saldoSebelum(from), fetchTx({ from, to })]);
  txs.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);
  const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
  const groupRows = (list) => {
    if (!group) return list.map((t) => ({ uraian: t.uraian, jumlah: t.jumlah }));
    const g = {}; list.forEach((t) => { const k = catName(t.category_id); g[k] = (g[k] || 0) + t.jumlah; });
    return Object.entries(g).map(([uraian, jumlah]) => ({ uraian, jumlah }));
  };
  const masuk = [{ uraian: `Saldo bulan lalu (${BLN3[pm - 1]} ${py})`, jumlah: saldoLalu, saldo: true }, ...groupRows(txs.filter((t) => t.jenis === "masuk"))];
  const keluarTx = groupRows(txs.filter((t) => t.jenis === "keluar"));
  const totalMasuk = masuk.reduce((a, r) => a + r.jumlah, 0);
  const totalKeluarRiil = keluarTx.reduce((a, r) => a + r.jumlah, 0);
  const saldoAkhir = totalMasuk - totalKeluarRiil;
  const keluar = [...keluarTx, { uraian: `Saldo ${BULAN[m - 1]} ${y}`, jumlah: saldoAkhir, saldo: true }];
  const n = Math.max(masuk.length, keluar.length, 8);
  const cell = (r, i) => r
    ? `<td class="no">${i + 1}.</td><td>${esc(r.uraian)}</td><td class="rp">Rp.</td><td class="jml">${fmt(r.jumlah)}</td>`
    : `<td class="no">${i < 8 ? i + 1 + "." : ""}</td><td></td><td class="rp">Rp.</td><td class="jml">-</td>`;
  let rowsHtml = "";
  for (let i = 0; i < n; i++) {
    const a = masuk[i], b = keluar[i];
    rowsHtml += `<tr>${cell(a, i).replace("<td class=\"no\">", a?.saldo ? "<td class=\"no\" style=\"background:#fffbea\">" : "<td class=\"no\">")}${cell(b, i)}</tr>`;
  }
  const st = S.settings || {};
  $("#paper").innerHTML = `
  <div class="paper">
    <div class="band">Laporan Keuangan ${esc(st.nama_masjid || "Masjid Muttahidin")}<br>${esc(st.alamat || "")}</div>
    <div class="meta"><span>MASUK</span><span>BULAN : ${BULAN[m - 1].toUpperCase()} ${y}</span><span>KELUAR</span></div>
    <table>
      <thead><tr><th>No.</th><th>Uraian</th><th colspan="2">Jumlah</th><th>No.</th><th>Uraian</th><th colspan="2">Jumlah</th></tr></thead>
      <tbody>${rowsHtml}</tbody>
      <tfoot><tr class="total"><td></td><td style="text-align:right">TOTAL</td><td class="rp">Rp.</td><td class="jml">${fmt(totalMasuk)}</td><td></td><td style="text-align:right">TOTAL</td><td class="rp">Rp.</td><td class="jml">${fmt(totalKeluarRiil + saldoAkhir)}</td></tr></tfoot>
    </table>
    <table style="margin-top:14px;width:auto;min-width:420px">
      <tr><td>Saldo awal bulan</td><td class="jml">${rp(saldoLalu)}</td></tr>
      <tr><td>Total pemasukan bulan ini</td><td class="jml">${rp(totalMasuk - saldoLalu)}</td></tr>
      <tr><td>Total pengeluaran bulan ini</td><td class="jml">${rp(totalKeluarRiil)}</td></tr>
      <tr class="saldo"><td>Saldo akhir ${BULAN[m - 1]} ${y}</td><td class="jml">${rp(saldoAkhir)}</td></tr>
    </table>
    <div class="sign">
      <div>BENDAHARA,<br><span class="ln">${esc(st.nama_bendahara || "")}&nbsp;</span></div>
      <div>KETUA TAKMIR,<br><span class="ln">${esc(st.nama_ketua || "")}&nbsp;</span></div>
    </div>
    <div class="printed">Dicetak dari Sistem Keuangan ${esc(st.nama_masjid || "")} · ${dtID(new Date().toISOString())}</div>
  </div>`;

  $("#xl").onclick = () => {
    const aoa = [[`LAPORAN KEUANGAN ${(st.nama_masjid || "").toUpperCase()}`], [(st.alamat || "").toUpperCase()], [`BULAN: ${BULAN[m - 1].toUpperCase()} ${y}`], [],
      ["MASUK", "", "", "KELUAR"], ["NO.", "URAIAN", "JUMLAH (Rp)", "NO.", "URAIAN", "JUMLAH (Rp)"]];
    for (let i = 0; i < n; i++) { const a = masuk[i], b = keluar[i]; aoa.push([a ? i + 1 : "", a?.uraian || "", a ? a.jumlah : "", b ? i + 1 : "", b?.uraian || "", b ? b.jumlah : ""]); }
    aoa.push(["", "TOTAL", totalMasuk, "", "TOTAL", totalKeluarRiil + saldoAkhir], [], ["", "BENDAHARA", "", "", "KETUA TAKMIR"], [], [], ["", st.nama_bendahara || "", "", "", st.nama_ketua || ""]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [{ wch: 5 }, { wch: 34 }, { wch: 16 }, { wch: 5 }, { wch: 34 }, { wch: 16 }];
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }, { s: { r: 1, c: 0 }, e: { r: 1, c: 5 } }, { s: { r: 2, c: 0 }, e: { r: 2, c: 5 } }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, `${BLN3[m - 1]} ${y}`);
    XLSX.writeFile(wb, `Laporan_Keuangan_${BULAN[m - 1]}_${y}.xlsx`);
  };
}

// ---------- Buku Kas Umum (saldo berjalan) ----------
async function viewBukuKas(v, qs) {
  const now = new Date();
  const from = qs.get("from") || monthStart(now.getFullYear(), now.getMonth() + 1);
  const to = qs.get("to") || monthEnd(now.getFullYear(), now.getMonth() + 1);
  v.innerHTML = `<div class="card"><div class="hd">
      <div class="toolbar"><input type="date" id="bF" value="${from}"><span class="muted">s/d</span><input type="date" id="bT" value="${to}"></div>
      <div class="toolbar"><button class="btn sm" id="xl">${ic("xls", 16)} Excel</button><button class="btn sm" id="pr">${ic("print", 16)} Cetak</button></div>
    </div><div class="tbl-wrap" id="bk"><div class="spinner"></div></div></div>`;
  const go = () => (location.hash = `#/buku-kas?from=${$("#bF").value}&to=${$("#bT").value}`);
  $("#bF").onchange = go; $("#bT").onchange = go; $("#pr").onclick = () => window.print();
  const [awal, txs] = await Promise.all([saldoSebelum(from), fetchTx({ from, to })]);
  txs.sort((a, b) => a.tanggal.localeCompare(b.tanggal) || a.id - b.id);
  let saldo = awal, tin = 0, tout = 0;
  const rows = txs.map((t, i) => {
    if (t.jenis === "masuk") { saldo += t.jumlah; tin += t.jumlah; } else { saldo -= t.jumlah; tout += t.jumlah; }
    return { i: i + 1, t, saldo };
  });
  $("#bk").innerHTML = `<table class="tbl"><thead><tr><th>No</th><th>Tanggal</th><th>Uraian</th><th>Kategori</th><th class="num">Debet (Masuk)</th><th class="num">Kredit (Keluar)</th><th class="num">Saldo</th></tr></thead><tbody>
    <tr><td></td><td>${tglID(from)}</td><td colspan="4"><b>Saldo awal</b></td><td class="num"><b>${rp(awal)}</b></td></tr>
    ${rows.map(({ i, t, saldo }) => `<tr><td>${i}</td><td style="white-space:nowrap">${tglID(t.tanggal)}</td><td>${esc(t.uraian)}${t.n_lampiran ? ` <span class="clip">${ic("clip", 12)}</span>` : ""}</td><td class="small muted">${esc(catName(t.category_id))}</td>
      <td class="num amt-in">${t.jenis === "masuk" ? rp(t.jumlah) : ""}</td><td class="num amt-out">${t.jenis === "keluar" ? rp(t.jumlah) : ""}</td><td class="num">${rp(saldo)}</td></tr>`).join("")}
    </tbody><tfoot><tr><td colspan="4">Jumlah / Saldo akhir</td><td class="num amt-in">${rp(tin)}</td><td class="num amt-out">${rp(tout)}</td><td class="num">${rp(awal + tin - tout)}</td></tr></tfoot></table>`;
  $("#xl").onclick = () => {
    const aoa = [["BUKU KAS UMUM " + (S.settings?.nama_masjid || "").toUpperCase()], [`Periode ${tglID(from)} s/d ${tglID(to)}`], [], ["No", "Tanggal", "Uraian", "Kategori", "Debet", "Kredit", "Saldo"], ["", from, "Saldo awal", "", "", "", awal]];
    rows.forEach(({ i, t, saldo }) => aoa.push([i, t.tanggal, t.uraian, catName(t.category_id), t.jenis === "masuk" ? t.jumlah : "", t.jenis === "keluar" ? t.jumlah : "", saldo]));
    aoa.push(["", "", "JUMLAH", "", tin, tout, awal + tin - tout]);
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws["!cols"] = [{ wch: 5 }, { wch: 12 }, { wch: 34 }, { wch: 22 }, { wch: 14 }, { wch: 14 }, { wch: 16 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Buku Kas"); XLSX.writeFile(wb, `Buku_Kas_${from}_sd_${to}.xlsx`);
  };
}

// ---------- Rekap tahunan ----------
async function viewRekap(v, qs) {
  const y = Number(qs.get("y")) || new Date().getFullYear();
  const ys = []; for (let i = new Date().getFullYear() + 1; i >= new Date().getFullYear() - 6; i--) ys.push(i);
  v.innerHTML = `<div class="grid" style="gap:16px">
    <div class="card"><div class="hd"><div class="toolbar"><span style="font-weight:600">Tahun</span><select id="rY">${ys.map((x) => `<option ${x === y ? "selected" : ""}>${x}</option>`).join("")}</select></div><div class="toolbar"><button class="btn sm" id="pr">${ic("print", 16)} Cetak</button></div></div>
      <div class="tbl-wrap" id="rk"><div class="spinner"></div></div></div>
    <div class="card"><div class="hd"><h3>Rekap per Kategori ${y}</h3></div><div class="tbl-wrap" id="rc"></div></div></div>`;
  $("#rY").onchange = () => (location.hash = `#/rekap?y=${$("#rY").value}`);
  $("#pr").onclick = () => window.print();
  const [awal, txs] = await Promise.all([saldoSebelum(`${y}-01-01`), fetchTx({ from: `${y}-01-01`, to: `${y}-12-31` })]);
  let saldo = awal, TI = 0, TO = 0;
  const body = BULAN.map((b, i) => {
    const key = `${y}-${pad(i + 1)}`;
    const mi = txs.filter((t) => t.jenis === "masuk" && t.tanggal.startsWith(key)).reduce((a, t) => a + t.jumlah, 0);
    const mo = txs.filter((t) => t.jenis === "keluar" && t.tanggal.startsWith(key)).reduce((a, t) => a + t.jumlah, 0);
    const sa = saldo; saldo += mi - mo; TI += mi; TO += mo;
    return `<tr><td><a href="#/laporan?y=${y}&m=${i + 1}">${b}</a></td><td class="num">${rp(sa)}</td><td class="num amt-in">${rp(mi)}</td><td class="num amt-out">${rp(mo)}</td><td class="num">${rp(saldo)}</td></tr>`;
  }).join("");
  $("#rk").innerHTML = `<table class="tbl"><thead><tr><th>Bulan</th><th class="num">Saldo Awal</th><th class="num">Pemasukan</th><th class="num">Pengeluaran</th><th class="num">Saldo Akhir</th></tr></thead><tbody>${body}</tbody>
    <tfoot><tr><td>Total ${y}</td><td class="num">${rp(awal)}</td><td class="num amt-in">${rp(TI)}</td><td class="num amt-out">${rp(TO)}</td><td class="num">${rp(saldo)}</td></tr></tfoot></table>`;
  const byCat = {};
  txs.forEach((t) => { const k = t.category_id; byCat[k] = (byCat[k] || 0) + t.jumlah; });
  const sec = (j) => S.categories.filter((c) => c.jenis === j && byCat[c.id]).map((c) => `<tr><td><span class="badge ${j}">${j}</span></td><td>${esc(c.nama)}</td><td class="num">${rp(byCat[c.id])}</td><td class="num muted">${((byCat[c.id] / (j === "masuk" ? TI : TO)) * 100).toFixed(1)}%</td></tr>`).join("");
  $("#rc").innerHTML = TI + TO ? `<table class="tbl"><thead><tr><th>Jenis</th><th>Kategori</th><th class="num">Jumlah</th><th class="num">Porsi</th></tr></thead><tbody>${sec("masuk")}${sec("keluar")}</tbody></table>` : `<div class="empty">Belum ada data.</div>`;
}

// ---------- Admin: Kategori ----------
async function viewKategori(v) {
  const { data: cnt } = await sb.from("transactions").select("category_id");
  const used = {}; (cnt || []).forEach((r) => (used[r.category_id] = (used[r.category_id] || 0) + 1));
  const sec = (j) => `<div class="card"><div class="hd"><h3>Kategori ${j === "masuk" ? "Pemasukan" : "Pengeluaran"}</h3><button class="btn primary sm" data-add="${j}">${ic("plus", 16)} Tambah</button></div>
    <table class="tbl"><thead><tr><th>Urutan</th><th>Nama</th><th>Dipakai</th><th>Status</th><th></th></tr></thead><tbody>
    ${S.categories.filter((c) => c.jenis === j).map((c) => `<tr><td>${c.urutan}</td><td>${esc(c.nama)}</td><td>${used[c.id] || 0}×</td><td>${c.aktif ? `<span class="badge masuk">Aktif</span>` : `<span class="badge off">Nonaktif</span>`}</td>
      <td><div class="actions"><button class="btn icon sm" data-ed="${c.id}">${ic("edit", 16)}</button>${used[c.id] ? "" : `<button class="btn icon sm danger" data-del="${c.id}">${ic("trash", 16)}</button>`}</div></td></tr>`).join("")}
    </tbody></table></div>`;
  v.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(380px,1fr))">${sec("masuk")}${sec("keluar")}</div>`;
  const reload = async () => { await loadBase(); viewKategori(v); };
  const form = (c) => {
    const m = modal(`<form id="cf"><div class="hd"><h3>${c.id ? "Ubah" : "Tambah"} Kategori ${c.jenis === "masuk" ? "Pemasukan" : "Pengeluaran"}</h3></div><div class="bd">
      <label class="f"><span>Nama kategori</span><input name="nama" required value="${esc(c.nama || "")}"></label>
      <div class="row2"><label class="f"><span>Urutan tampil</span><input name="urutan" type="number" value="${c.urutan ?? 50}"></label>
      <label class="f"><span>Status</span><select name="aktif"><option value="1">Aktif</option><option value="0" ${c.aktif === false ? "selected" : ""}>Nonaktif</option></select></label></div><div id="e"></div></div>
      <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan</button></div></form>`);
    $("#cf", m.el).onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      const rec = { nama: f.nama.value.trim(), urutan: Number(f.urutan.value) || 50, aktif: f.aktif.value === "1", jenis: c.jenis };
      const r = c.id ? await sb.from("categories").update(rec).eq("id", c.id) : await sb.from("categories").insert(rec);
      if (r.error) return ($("#e", m.el).innerHTML = `<div class="alert err">${esc(/duplicate/.test(r.error.message) ? "Nama kategori sudah ada" : errMsg(r.error))}</div>`);
      m.close(); toast("Kategori disimpan"); reload();
    };
  };
  $$("[data-add]", v).forEach((b) => (b.onclick = () => form({ jenis: b.dataset.add })));
  $$("[data-ed]", v).forEach((b) => (b.onclick = () => form(S.categories.find((c) => c.id == b.dataset.ed))));
  $$("[data-del]", v).forEach((b) => (b.onclick = async () => {
    if (!(await confirmBox("Hapus kategori?", "Kategori yang belum dipakai akan dihapus."))) return;
    const { error } = await sb.from("categories").delete().eq("id", b.dataset.del);
    if (error) return toast(errMsg(error), true);
    toast("Kategori dihapus"); reload();
  }));
}

// ---------- Admin: Pengguna ----------
async function callUsers(body) {
  const { data, error } = await sb.functions.invoke("kelola-pengguna", { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); msg = j.error || msg; } catch {}
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}
async function viewPengguna(v) {
  const { users } = await callUsers({ action: "list" });
  v.innerHTML = `
  <div class="card" style="margin-bottom:16px"><div class="bd">
    <b>Hak akses:</b>
    <ul style="margin:8px 0 0;padding-left:20px;color:var(--ink-2)">
      <li><span class="badge admin">Admin</span> semua fitur: input, ubah &amp; hapus semua transaksi, kelola kategori, pengguna, pengaturan, dan melihat riwayat aktivitas.</li>
      <li><span class="badge staff">Staff</span> boleh input pemasukan/pengeluaran dan lampiran, hanya boleh mengubah transaksi yang ia input sendiri, tidak bisa menghapus.</li>
      <li><span class="badge user">User</span> hanya bisa melihat data, laporan, dan lampiran (tidak bisa input atau mengubah).</li>
    </ul></div></div>
  <div class="card"><div class="hd"><h3>Daftar Pengguna (${users.length})</h3><button class="btn primary sm" id="addU">${ic("plus", 16)} Tambah Pengguna</button></div>
  <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Status</th><th>Login terakhir</th><th></th></tr></thead><tbody>
  ${users.map((u) => `<tr><td><b>${esc(u.full_name || "-")}</b>${u.id === S.me.id ? ` <span class="muted small">(Anda)</span>` : ""}</td><td>${esc(u.username)}</td><td><span class="badge ${u.role}">${ROLE_LABEL[u.role]}</span></td>
    <td>${u.active ? `<span class="badge masuk">Aktif</span>` : `<span class="badge off">Nonaktif</span>`}</td><td class="small muted">${u.last_sign_in_at ? dtID(u.last_sign_in_at) : "Belum pernah"}</td>
    <td><div class="actions"><button class="btn icon sm" data-ed="${u.id}" title="Ubah">${ic("edit", 16)}</button>${u.id !== S.me.id ? `<button class="btn icon sm danger" data-del="${u.id}" title="Hapus">${ic("trash", 16)}</button>` : ""}</div></td></tr>`).join("")}
  </tbody></table></div></div>`;
  const reload = () => viewPengguna(v);
  const form = (u) => {
    const isNew = !u.id;
    const m = modal(`<form id="uf"><div class="hd"><h3>${isNew ? "Tambah Pengguna" : "Ubah Pengguna"}</h3></div><div class="bd">
      <label class="f"><span>Nama lengkap</span><input name="full_name" required value="${esc(u.full_name || "")}"></label>
      <label class="f"><span>Username (untuk login)</span><input name="username" ${isNew ? "required" : "disabled"} value="${esc(u.username || "")}" pattern="[a-z0-9._\\-]{3,30}" autocapitalize="none" placeholder="huruf kecil, tanpa spasi"></label>
      <div class="row2"><label class="f"><span>Peran</span><select name="role"><option value="user">User (lihat saja)</option><option value="staff">Staff (input data)</option><option value="admin">Admin (semua akses)</option></select></label>
      <label class="f"><span>Status</span><select name="active"><option value="1">Aktif</option><option value="0">Nonaktif</option></select></label></div>
      <label class="f"><span>${isNew ? "Password" : "Password baru (kosongkan jika tidak diganti)"}</span><input name="password" type="text" ${isNew ? "required" : ""} minlength="6" autocomplete="new-password"></label>
      <div id="e"></div></div>
      <div class="ft"><button type="button" class="btn" data-close>Batal</button><button class="btn primary">Simpan</button></div></form>`);
    const f = $("#uf", m.el); f.role.value = u.role || "user"; f.active.value = u.active === false ? "0" : "1";
    if (isNew) f.active.closest("label").classList.add("hidden");
    f.onsubmit = async (e) => {
      e.preventDefault(); const btn = $(".ft .primary", m.el); btn.disabled = true;
      try {
        if (isNew) await callUsers({ action: "create", username: f.username.value.trim().toLowerCase(), full_name: f.full_name.value.trim(), role: f.role.value, password: f.password.value });
        else await callUsers({ action: "update", id: u.id, full_name: f.full_name.value.trim(), role: f.role.value, active: f.active.value === "1", password: f.password.value || undefined });
        m.close(); toast("Pengguna disimpan"); reload();
      } catch (err) { $("#e", m.el).innerHTML = `<div class="alert err">${esc(err.message)}</div>`; btn.disabled = false; }
    };
  };
  $("#addU").onclick = () => form({});
  $$("[data-ed]", v).forEach((b) => (b.onclick = () => form(users.find((u) => u.id === b.dataset.ed))));
  $$("[data-del]", v).forEach((b) => (b.onclick = async () => {
    const u = users.find((x) => x.id === b.dataset.del);
    if (!(await confirmBox("Hapus pengguna?", `Akun "${u.username}" akan dihapus. Transaksi yang pernah ia input tetap tersimpan.`))) return;
    try { await callUsers({ action: "delete", id: u.id }); toast("Pengguna dihapus"); reload(); } catch (e) { toast(e.message, true); }
  }));
}

// ---------- Admin: Pengaturan ----------
async function viewPengaturan(v) {
  const s = S.settings || {};
  v.innerHTML = `<div class="card" style="max-width:720px"><form id="sf"><div class="hd"><h3>Identitas Masjid & Laporan</h3></div><div class="bd">
    <label class="f"><span>Nama masjid</span><input name="nama_masjid" required value="${esc(s.nama_masjid)}"></label>
    <label class="f"><span>Alamat / desa (tampil di kop laporan)</span><input name="alamat" value="${esc(s.alamat)}"></label>
    <div class="row2"><label class="f"><span>Nama Bendahara</span><input name="nama_bendahara" value="${esc(s.nama_bendahara)}"></label>
    <label class="f"><span>Nama Ketua Takmir</span><input name="nama_ketua" value="${esc(s.nama_ketua)}"></label></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:8px 0 18px">
    <div class="alert info">Saldo awal adalah saldo kas pada tanggal mulai pencatatan. Transaksi harus bertanggal setelah tanggal ini.</div>
    <div class="row2"><label class="f"><span>Saldo awal (Rp)</span><input name="saldo_awal" inputmode="numeric" value="${fmt(s.saldo_awal)}"></label>
    <label class="f"><span>Per tanggal</span><input name="tanggal_saldo_awal" type="date" value="${s.tanggal_saldo_awal}"></label></div>
    <div id="e"></div></div>
    <div class="ft"><button class="btn primary">Simpan Pengaturan</button></div></form></div>`;
  const f = $("#sf");
  f.saldo_awal.oninput = () => (f.saldo_awal.value = fmt(parseNum(f.saldo_awal.value)));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const rec = { nama_masjid: f.nama_masjid.value.trim(), alamat: f.alamat.value.trim(), nama_bendahara: f.nama_bendahara.value.trim(), nama_ketua: f.nama_ketua.value.trim(), saldo_awal: parseNum(f.saldo_awal.value), tanggal_saldo_awal: f.tanggal_saldo_awal.value, updated_at: new Date().toISOString() };
    const { error } = await sb.from("settings").update(rec).eq("id", 1);
    if (error) return ($("#e").innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`);
    await loadBase(); renderShell(); route(); toast("Pengaturan disimpan");
  };
}

// ---------- Admin: Riwayat aktivitas ----------
async function viewLog(v) {
  const [{ data, error }, { data: ppl }] = await Promise.all([
    sb.from("audit_log").select("*").order("at", { ascending: false }).limit(300),
    sb.from("profiles").select("id,full_name,username"),
  ]);
  if (error) throw error;
  const who = (id) => { const p = (ppl || []).find((x) => x.id === id); return p ? p.full_name || p.username : "Sistem"; };
  const desc = (r) => { const d = r.data_baru || r.data_lama || {}; return `${esc(d.uraian || "")} <span class="muted">(${d.jenis || ""}, ${rp(d.jumlah)}, ${tglID(d.tanggal)})</span>`; };
  const diff = (r) => {
    if (r.aksi !== "UBAH") return "";
    const ch = ["tanggal", "jenis", "category_id", "uraian", "jumlah", "keterangan"].filter((k) => String(r.data_lama?.[k] ?? "") !== String(r.data_baru?.[k] ?? ""));
    return ch.map((k) => `<div class="small muted">${k}: <s>${esc(k === "category_id" ? catName(r.data_lama[k]) : r.data_lama[k] ?? "-")}</s> → ${esc(k === "category_id" ? catName(r.data_baru[k]) : r.data_baru[k] ?? "-")}</div>`).join("");
  };
  const col = { TAMBAH: "masuk", UBAH: "staff", HAPUS: "keluar" };
  v.innerHTML = `<div class="card"><div class="hd"><h3>300 aktivitas terakhir</h3><span class="small muted">Semua penambahan, perubahan, dan penghapusan transaksi tercatat otomatis.</span></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Transaksi</th></tr></thead><tbody>
    ${(data || []).map((r) => `<tr><td class="small" style="white-space:nowrap">${dtID(r.at)}</td><td>${esc(who(r.user_id))}</td><td><span class="badge ${col[r.aksi]}">${r.aksi}</span></td><td>#${esc(r.record_id)} ${desc(r)}${diff(r)}</td></tr>`).join("") || `<tr><td colspan="4" class="empty">Belum ada aktivitas.</td></tr>`}
    </tbody></table></div></div>`;
}

// ---------- Akun saya ----------
async function viewAkun(v) {
  v.innerHTML = `<div class="card" style="max-width:520px"><form id="pf"><div class="hd"><h3>Ganti Password</h3></div><div class="bd">
    <dl class="dl" style="margin-bottom:18px"><dt>Nama</dt><dd>${esc(S.me.full_name)}</dd><dt>Username</dt><dd>${esc(S.me.username)}</dd><dt>Peran</dt><dd><span class="badge ${S.me.role}">${ROLE_LABEL[S.me.role]}</span></dd></dl>
    <label class="f"><span>Password baru</span><input name="p1" type="password" minlength="6" required autocomplete="new-password"></label>
    <label class="f"><span>Ulangi password baru</span><input name="p2" type="password" minlength="6" required autocomplete="new-password"></label><div id="e"></div></div>
    <div class="ft"><button class="btn primary">Simpan Password</button></div></form></div>`;
  $("#pf").onsubmit = async (e) => {
    e.preventDefault(); const f = e.target;
    if (f.p1.value !== f.p2.value) return ($("#e").innerHTML = `<div class="alert err">Password tidak sama</div>`);
    const { error } = await sb.auth.updateUser({ password: f.p1.value });
    if (error) return ($("#e").innerHTML = `<div class="alert err">${esc(errMsg(error))}</div>`);
    f.reset(); toast("Password berhasil diganti");
  };
}

boot();
})();
