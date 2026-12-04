/* ============================================================================
   TB. KIAN JAYA — store.js (Utilitas, SWR Storage, State Global, Telemetry)
   ============================================================================ */
'use strict';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => { n = Math.round(Number(n) || 0); const neg = n < 0; return (neg ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
const rp = n => (Number(n) < 0 ? '-Rp ' : 'Rp ') + nf(Math.abs(Number(n) || 0));
const qf = n => { n = Number(n) || 0; return Number.isInteger(n) ? nf(n) : String(Math.round(n * 100) / 100).replace('.', ','); };
const pad = (n, l) => String(n).padStart(l || 2, '0');
const uid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const MONF = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayStr = () => dstr(new Date());
const isoNow = () => { const d = new Date(); return dstr(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const pd = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return dstr(d); };
const daysTo = s => Math.round((pd(s) - pd(todayStr())) / 86400000);
const fmtD = s => { if (!s) return '—'; const d = pd(s); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
const fmtDL = s => { const d = pd(s); return d.getDate() + ' ' + MONF[d.getMonth()] + ' ' + d.getFullYear(); };
const fmtHM = iso => String(iso || '').slice(11, 16);
const fmtDT = iso => fmtD(iso) + ' ' + fmtHM(iso);
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const sum = (a, f) => a.reduce((s, x) => s + (Number(f ? f(x) : x) || 0), 0);
const by = (a, f, desc) => a.slice().sort((x, y) => { const p = f(x), q = f(y); return (p > q ? 1 : p < q ? -1 : 0) * (desc ? -1 : 1); });
const normPhone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); else if (d.startsWith('8')) d = '62' + d; return d; };

const STORE_VER = 'kb_v2_';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  sget(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  sset(k, v) { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
};

// Telemetry Performa (Prinsip 0 gas-instant-ux-pro)
const Perf = {
  last: { action: '-', total: 0, server: 0, net: 0 },
  record(action, totalMs, serverMs) {
    const srv = Number(serverMs) || 0;
    this.last = { action, total: Math.round(totalMs), server: Math.round(srv), net: Math.max(0, Math.round(totalMs - srv)) };
  }
};

// State Global
let D = null;
const IX = {};
const S = { token: null, page: 'beranda', ui: {}, dirty: false, lastRefresh: 0, lastHash: '', authCfg: null };
const ACT = {}, INP = {}, CHG = {}, PAGES = {};

const isAdmin = () => !!(D && D.user && D.user.role === 'Admin');
const can = p => isAdmin() || (D && D.config && D.config['perm_' + p] === '1');
const CFG = k => (D && D.config && D.config[k]) || '';

function reindex() {
  if (!D) return;
  D.barang = D.barang || [];
  D.pelanggan = D.pelanggan || [];
  D.kendaraan = D.kendaraan || [];
  D.karyawan = D.karyawan || [];
  D.transaksi = D.transaksi || [];
  D.piutang = D.piutang || [];
  D.titipan = D.titipan || [];
  D.jadwal = D.jadwal || [];
  D.opname = D.opname || [];
  D.absensi = D.absensi || [];
  D.gaji = D.gaji || [];
  D.persetujuan = D.persetujuan || [];
  D.log = D.log || [];
  D.stokMasuk = D.stokMasuk || [];
  D.pengeluaran = D.pengeluaran || [];
  D.supplier = D.supplier || [];
  D.hutang = D.hutang || [];
  D.stokKeluar = D.stokKeluar || [];
  D.servis = D.servis || [];

  IX.barang = new Map(D.barang.map(b => [b.ID, b]));
  IX.pel = new Map(D.pelanggan.map(p => [p.ID, p]));
  IX.kend = new Map(D.kendaraan.map(k => [k.ID, k]));
  IX.kar = new Map(D.karyawan.map(k => [k.ID, k]));
}

const barangStatus = b => b.Stok <= 0 ? 'habis' : (b.Stok <= b.StokMin ? 'menipis' : 'tersedia');
const trxAktif = t => t.Status !== 'Batal';
const piutangOpen = p => p.Status !== 'Lunas' && p.Status !== 'Batal' && p.Sisa > 0;
const piutangLate = p => piutangOpen(p) && p.JatuhTempo && daysTo(p.JatuhTempo) < 0;
const pendingApprovals = () => (D ? D.persetujuan : []).filter(p => p.Status === 'Menunggu');
const hmMin = (v, d) => { const m = String(v || '').match(/^(\d{1,2})(?::(\d{2}))?$/); return m ? +m[1] * 60 + +(m[2] || 0) : d; };
const hmStr = n => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
const shiftOfMin = n => n >= hmMin(CFG('shift_sore_mulai'), 960) ? 'Sore' : 'Pagi';
function curShift() { const n = new Date(); return shiftOfMin(n.getHours() * 60 + n.getMinutes()); }
const shiftOfTrx = t => t.Shift || shiftOfMin(Number(t.Tanggal.slice(11, 13)) * 60 + Number(t.Tanggal.slice(14, 16)));
function shiftLabel() {
  const p = hmStr(hmMin(CFG('shift_pagi_mulai'), 420));
  const s = hmStr(hmMin(CFG('shift_sore_mulai'), 960));
  const e = hmStr(hmMin(CFG('shift_selesai'), 1320));
  return curShift() === 'Pagi' ? 'Shift Pagi (' + p + '–' + s + ')' : 'Shift Sore (' + s + '–' + e + ')';
}

function snap() {
  if (!D) return;
  const email = (D.user && D.user.email) || 'anon';
  const payload = { t: Date.now(), u: email, d: D };
  store.sset(STORE_VER + 'snap', D);
  store.set(STORE_VER + 'snap_' + email, payload);
  store.set(STORE_VER + 'last_user', email);
}

function loadSnap(email) {
  const s = store.sget(STORE_VER + 'snap', null);
  if (s && (!email || (s.user && s.user.email === email))) return s;
  const em = email || store.get(STORE_VER + 'last_user', '');
  if (!em) return null;
  const p = store.get(STORE_VER + 'snap_' + em, null);
  if (p && p.d && Date.now() - p.t < 43200000) return p.d;
  return null;
}

function getToken() {
  return S.token || store.sget(STORE_VER + 'token', null) || store.get(STORE_VER + 'token', null);
}

function setToken(tok) {
  S.token = tok || null;
  store.sset(STORE_VER + 'token', tok || null);
  store.set(STORE_VER + 'token', tok || null);
}
