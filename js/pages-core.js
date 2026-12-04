/* ============================================================================
   TB. KIAN JAYA — pages-core.js
   Auth (Email+PIN, Darurat, Google OAuth), Shell SPA, Router Hash,
   Beranda, Barang (+Salin/Bulk/Foto/Konversi), Kasir (+Multi-Bill), & Riwayat
   ============================================================================ */
'use strict';

// ───────────────────── Toast, Modal & Helper UI ─────────────────────
function toast(msg, type, ms) {
  const el = document.createElement('div');
  el.className = 'toast ' + (type || 'ok');
  el.setAttribute('role', 'status');
  el.innerHTML = ic(type === 'bad' ? 'x-octagon-fill' : type === 'warn' ? 'exclamation-triangle-fill' : 'check-circle-fill') + '<div>' + esc(msg) + '</div>';
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; setTimeout(() => el.remove(), 300); }, ms || (type === 'bad' ? 5000 : 2600));
}

const MODALS = [];
function openModal(o) {
  const id = uid(), bd = document.createElement('div');
  bd.className = 'backdrop';
  bd.dataset.mid = id;
  bd.innerHTML = '<div class="modal ' + (o.size || '') + ' ' + (o.cls || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title || '') + '">' +
    (o.title ? '<div class="modal-h"><div><h2>' + esc(o.title) + '</h2>' + (o.sub ? '<p>' + o.sub + '</p>' : '') + '</div><button class="iconbtn" data-a="mclose" aria-label="Tutup">' + ic('x-lg') + '</button></div>' : '') +
    '<div class="modal-b">' + (o.body || '') + '</div>' +
    (o.footer ? '<div class="modal-f">' + o.footer + '</div>' : '') + '</div>';
  bd.addEventListener('mousedown', e => { if (e.target === bd && !o.sticky) closeModal(id); });
  $('#modalRoot').appendChild(bd);
  const m = { id, el: bd, onClose: o.onClose };
  MODALS.push(m);
  const f = $('input:not([type=hidden]):not([readonly]),select,textarea', bd);
  if (f && o.focus !== false && window.innerWidth > 900) setTimeout(() => f.focus(), 30);
  return m;
}
function closeModal(id) {
  const i = id ? MODALS.findIndex(m => m.id === id) : MODALS.length - 1;
  if (i < 0) return;
  const m = MODALS.splice(i, 1)[0];
  m.el.remove();
  if (m.onClose) m.onClose();
  if (!MODALS.length && S.dirty) { S.dirty = false; refreshView(); }
}
function confirmBox(msg, okLabel, danger, title) {
  return new Promise(res => {
    let done = false;
    const m = openModal({
      title: title || 'Konfirmasi',
      body: '<p>' + msg + '</p>',
      footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-a="mok">' + esc(okLabel || 'Ya, lanjutkan') + '</button>',
      onClose: () => { if (!done) { done = true; res(false); } }
    });
    m.el.querySelector('[data-a=mok]').addEventListener('click', () => { done = true; closeModal(m.id); res(true); });
  });
}
function promptBox(title, label, opts) {
  opts = opts || {};
  return new Promise(res => {
    let done = false;
    const m = openModal({
      title,
      body: '<div class="field"><label>' + esc(label) + '</label>' + (opts.area ? '<textarea class="textarea" id="pbIn" placeholder="' + esc(opts.ph || '') + '"></textarea>' : '<input class="input" id="pbIn" type="' + (opts.type || 'text') + '" value="' + esc(opts.val || '') + '" placeholder="' + esc(opts.ph || '') + '">') + '</div>',
      footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="pbOk">' + esc(opts.ok || 'Simpan') + '</button>',
      onClose: () => { if (!done) { done = true; res(null); } }
    });
    const ok = () => { done = true; const v = $('#pbIn', m.el).value; closeModal(m.id); res(v); };
    $('#pbOk', m.el).addEventListener('click', ok);
    $('#pbIn', m.el).addEventListener('keydown', e => { if (e.key === 'Enter' && !opts.area) ok(); });
  });
}
function formVals(root) {
  const o = {};
  $$('[name]', root).forEach(el => { o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
  return o;
}
const val = (root, n) => { const el = $('[name="' + n + '"]', root); return el ? el.value.trim() : ''; };
const numv = (root, n) => Number(String(val(root, n)).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')) || 0;
function moneyInput(name, v, extra) { return '<input class="input num" name="' + name + '" inputmode="numeric" data-money value="' + (v ? nf(v) : '') + '" ' + (extra || '') + '>'; }
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches && el.matches('[data-money]')) {
    const raw = el.value.replace(/[^\d]/g, ''), pos = el.selectionStart, len = el.value.length;
    el.value = raw ? nf(raw) : '';
    try { el.setSelectionRange(pos + el.value.length - len, pos + el.value.length - len); } catch (x) { }
  }
});

// Ekspor & Pill Helper
function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function exportCSV(name, rows) {
  const csv = rows.map(r => r.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
  downloadBlob(name, new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  toast('File ' + name + ' diunduh.');
}
function openWA(phone, text) {
  const p = normPhone(phone);
  const a = document.createElement('a');
  a.href = 'https://wa.me/' + p + '?text=' + encodeURIComponent(text);
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}
function pill(cls, txt, dot) { return '<span class="pill ' + cls + '">' + (dot ? '<span class="dot"></span>' : '') + esc(txt) + '</span>'; }
function stokPill(b) { const s = barangStatus(b); return s === 'habis' ? pill('bad', 'Habis') : s === 'menipis' ? pill('warn', 'Menipis') : pill('ok', 'Tersedia'); }
function trxPill(t) {
  if (t.Status === 'Batal') return pill('bad', 'Void / Batal');
  if (t.Status === 'Menunggu') return pill('warn', 'Menunggu Persetujuan', true);
  if (t.Status === 'Piutang') return pill('info', 'Piutang Aktif', true);
  return pill('ok', 'Selesai', true);
}
function emptyBox(icon, msg) { return '<div class="empty">' + ic(icon) + '<div>' + esc(msg) + '</div></div>'; }
function pager(total, page, per, act) {
  const pages = Math.max(1, Math.ceil(total / per));
  page = Math.min(page, pages);
  const from = total ? (page - 1) * per + 1 : 0, to = Math.min(total, page * per);
  let nums = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return '<div class="pager"><span>Menampilkan <b>' + from + '–' + to + '</b> dari <b>' + nf(total) + '</b></span><div class="pg">' +
    '<button data-a="' + act + '" data-pg="' + (page - 1) + '" ' + (page <= 1 ? 'disabled' : '') + ' aria-label="Sebelumnya">' + ic('chevron-left') + '</button>' +
    nums.map(n => n === '…' ? '<span style="align-self:center">…</span>' : '<button class="' + (n === page ? 'on' : '') + '" data-a="' + act + '" data-pg="' + n + '">' + n + '</button>').join('') +
    '<button data-a="' + act + '" data-pg="' + (page + 1) + '" ' + (page >= pages ? 'disabled' : '') + ' aria-label="Berikutnya">' + ic('chevron-right') + '</button></div></div>';
}
function jadwalAktif() { return (D ? D.jadwal : []).filter(j => j.Status !== 'Selesai').sort((a, b) => a.JatuhTempo.localeCompare(b.JatuhTempo)); }

// ───────────────────── Autentikasi & SWR Boot ─────────────────────
let _loginMode = 'normal';

function initStaticIcons() {
  const map = {
    bootLogo: 'tools', loginLogo: 'tools', sbToggle: 'tools', mLogo: 'tools',
    btnLogout: 'box-arrow-right', chipDateIc: 'calendar3',
    btnSync: 'arrow-repeat', btnSyncM: 'arrow-repeat',
    btnBell: 'bell', btnBellM: 'bell'
  };
  Object.keys(map).forEach(id => {
    const el = $('#' + id);
    if (el) el.innerHTML = ic(map[id]) + (id.startsWith('btnBell') ? '<span class="dot hide" id="' + (id === 'btnBell' ? 'bellDot' : 'bellDotM') + '"></span>' : '');
  });
}

function showLogin(msg) {
  $('#app').classList.remove('on');
  $('#verifyView').classList.add('hide');
  $('#login').classList.remove('hide');
  $('#boot').classList.add('off');
  const e = $('#lgErr');
  if (msg) { e.textContent = msg; e.classList.remove('hide'); } else e.classList.add('hide');
  const cw = $('#cfgWarn');
  if (cw) {
    if (!isGasConfigured()) {
      cw.innerHTML = '<span><b>URL Backend GAS belum disetel.</b> Isi <code>GAS_URL</code> di <code>js/config.js</code> atau klik "Atur URL API" di bawah untuk menempel URL <code>/exec</code>.</span>';
      cw.classList.remove('hide');
    } else cw.classList.add('hide');
  }
  setTimeout(() => {
    const el = _loginMode === 'normal' ? $('#lgEmail') : $('#lgDarPass');
    if (el && !el.value) el.focus();
  }, 50);
}

function sessionExpired() {
  setToken(null);
  while (MODALS.length) closeModal();
  showLogin('Sesi berakhir. Silakan masuk lagi — perubahan yang belum terkirim tetap tersimpan.');
}

function enterApp(d, token) {
  setToken(token);
  D = d;
  reindex();
  snap();
  S.lastRefresh = Date.now();
  if (d.struk && typeof StrukPrinter !== 'undefined') StrukPrinter.pasang(d.struk);
  $('#login').classList.add('hide');
  $('#verifyView').classList.add('hide');
  $('#app').classList.add('on');
  $('#boot').classList.add('off');
  buildShell();
  const hashPg = (window.location.hash || '').replace(/^#\/?/, '').split('/')[0];
  const first = NAVIDS().includes(hashPg) ? hashPg : store.get('kb_page', 'beranda');
  go(NAVIDS().includes(first) ? first : 'beranda');
  setSync();
  pump();
}

async function refresh(silent) {
  if (!getToken()) return;
  try {
    const d = await call('bootstrap');
    setOffline(false);
    if (Q.items.length) return;
    D = d;
    reindex();
    snap();
    S.lastRefresh = Date.now();
    if (d.struk && typeof StrukPrinter !== 'undefined') StrukPrinter.pasang(d.struk);
    if (silent && (MODALS.length || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))) {
      S.dirty = true;
      refreshChrome();
      return;
    }
    refreshView();
  } catch (e) {
    if (e.code === 'AUTH') sessionExpired();
    else if (e.net) setOffline(true);
    else if (!silent) toast('Gagal memuat data: ' + e.message, 'bad');
  }
}

async function boot() {
  initStaticIcons();
  const th = store.get('kb_theme', 'dark');
  document.documentElement.setAttribute('data-theme', th);
  if (store.get('kb_collapsed')) document.body.classList.add('collapsed');

  // Cek apakah URL adalah pindai QR verifikasi publik (#verifikasi=NO.SIG)
  if (window.location.hash && window.location.hash.indexOf('#verifikasi=') === 0) {
    const raw = decodeURIComponent(window.location.hash.slice('#verifikasi='.length));
    const dot = raw.lastIndexOf('.');
    const no = dot > 0 ? raw.slice(0, dot) : raw;
    const sig = dot > 0 ? raw.slice(dot + 1) : '';
    if (typeof showPublicVerify === 'function') {
      await showPublicVerify(no, sig);
      return;
    }
  }

  const tok = getToken();
  const sn = loadSnap();
  if (tok && sn) {
    S.token = tok;
    D = sn;
    reindex();
    enterApp(sn, tok);
    refresh(true); // SWR: paint 0ms lalu validasi di latar belakang
    return;
  }
  if (tok) {
    S.token = tok;
    try {
      const d = await call('bootstrap');
      enterApp(d, tok);
      return;
    } catch (e) { }
  }
  showLogin();
  if (isGasConfigured()) checkAuthConfig();
}

async function checkAuthConfig() {
  const stEl = $('#loginApiStatus');
  try {
    const cfg = await call('auth.config');
    S.authCfg = cfg;
    if (stEl) stEl.textContent = cfg.ready ? 'Server siap • ' + Perf.last.total + ' ms' : 'Jalankan setupAppEnvironment() di GAS';
    if (cfg.hasGoogleAuth && cfg.googleClientId) renderGoogleSignIn(cfg.googleClientId);
  } catch (e) {
    if (stEl) stEl.textContent = 'Mode Offline / Belum terhubung';
  }
}

function renderGoogleSignIn(clientId) {
  const wrap = $('#googleBtnWrap');
  if (!wrap) return;
  wrap.classList.remove('hide');
  const s = document.createElement('script');
  s.src = 'https://accounts.google.com/gsi/client';
  s.async = true;
  s.onload = () => {
    if (!window.google || !google.accounts || !google.accounts.id) return;
    google.accounts.id.initialize({
      client_id: clientId,
      callback: async (resp) => {
        try {
          const r = await call('auth.loginGoogle', { idToken: resp.credential });
          setToken(r.token);
          const d = await call('bootstrap');
          enterApp(d, r.token);
        } catch (err) {
          showLogin(err.message);
        }
      }
    });
    google.accounts.id.renderButton(wrap, { theme: 'filled_blue', size: 'large', width: 340, text: 'signin_with' });
  };
  document.head.appendChild(s);
}

// Login Tabs & Form
$('#tabLoginNormal').addEventListener('click', () => {
  _loginMode = 'normal';
  $('#tabLoginNormal').classList.add('on');
  $('#tabLoginDarurat').classList.remove('on');
  $('#boxLoginNormal').classList.remove('hide');
  $('#boxLoginDarurat').classList.add('hide');
  $('#lgEmail').required = true;
  $('#lgPin').required = true;
});
$('#tabLoginDarurat').addEventListener('click', () => {
  _loginMode = 'darurat';
  $('#tabLoginDarurat').classList.add('on');
  $('#tabLoginNormal').classList.remove('on');
  $('#boxLoginDarurat').classList.remove('hide');
  $('#boxLoginNormal').classList.add('hide');
  $('#lgEmail').required = false;
  $('#lgPin').required = false;
  setTimeout(() => { const p = $('#lgDarPass'); if (p) p.focus(); }, 30);
});
$('#btnSetGasUrl').addEventListener('click', async () => {
  const v = await promptBox('Atur URL Backend GAS (/exec)', 'Tempel URL Web App Google Apps Script', { val: gasUrl(), ph: 'https://script.google.com/macros/s/.../exec' });
  if (v === null) return;
  const u = v.trim();
  if (u && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u)) return toast('Format URL harus berakhiran /exec dari script.google.com', 'bad');
  store.set('kb_v2_gas_url_override', u || null);
  showLogin('');
  if (isGasConfigured()) checkAuthConfig();
});

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#lgBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner sm w"></span> Memeriksa…';
  try {
    let r;
    if (_loginMode === 'darurat') {
      const username = $('#lgDarUser').value.trim(), password = $('#lgDarPass').value;
      if (!username || !password) throw new Error('Isi username dan password darurat.');
      r = await call('auth.loginDarurat', { username, password });
      $('#lgDarPass').value = '';
    } else {
      const email = $('#lgEmail').value.trim(), pin = $('#lgPin').value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Masukkan email yang valid.');
      if (!pin) throw new Error('Masukkan PIN.');
      r = await call('auth.login', { email, pin });
      $('#lgPin').value = '';
    }
    setToken(r.token);
    const d = await call('bootstrap');
    enterApp(d, r.token);
  } catch (err) {
    showLogin(err.message);
  }
  btn.disabled = false;
  btn.textContent = 'Masuk';
});

async function logout() {
  if (Q.items.length && !(await confirmBox('Masih ada <b>' + Q.items.length + ' perubahan</b> yang belum terkirim ke server. Keluar sekarang?', 'Tetap keluar', true))) return;
  try { call('auth.logout'); } catch (e) { }
  setToken(null);
  store.sset(STORE_VER + 'snap', null);
  D = null;
  while (MODALS.length) closeModal();
  showLogin();
}

// ───────────────────── Navigasi SPA & Hash Router ─────────────────────
const NAV = [
  { id: 'beranda', ic: 'grid-1x2', t: 'Beranda', g: 'MENU' },
  { id: 'barang', ic: 'box-seam', t: 'Barang', g: 'MENU' },
  { id: 'kasir', ic: 'calculator', t: 'Kasir', g: 'MENU' },
  { id: 'riwayat', ic: 'receipt', t: 'Riwayat', g: 'MENU', perm: 'riwayat_lihat' },
  { id: 'pelanggan', ic: 'people', t: 'Pelanggan', g: 'LAINNYA' },
  { id: 'stok', ic: 'boxes', t: 'Stok', g: 'LAINNYA' },
  { id: 'pengeluaran', ic: 'cash-coin', t: 'Pengeluaran', g: 'LAINNYA', admin: true },
  { id: 'piutang', ic: 'wallet2', t: 'Piutang & Titipan', g: 'LAINNYA' },
  { id: 'kendaraan', ic: 'truck', t: 'Kendaraan', g: 'LAINNYA', perm: 'kendaraan_lihat' },
  { id: 'absensi', ic: 'person-vcard', t: 'Absensi & Gaji', g: 'LAINNYA' },
  { id: 'persetujuan', ic: 'patch-check', t: 'Persetujuan', g: 'LAINNYA', admin: true, badge: true },
  { id: 'pengaturan', ic: 'gear', t: 'Pengaturan', g: 'LAINNYA', admin: true }
];
const navVisible = () => NAV.filter(n => !(n.admin && !isAdmin()) && !(n.perm && !can(n.perm)));
const NAVIDS = () => navVisible().map(n => n.id).concat(['lainnya']);
const navTitle = n => (n.id === 'absensi' && !isAdmin()) ? 'Absensi' : n.t;

function buildShell() {
  $('#sbName').textContent = CFG('nama_toko') || 'TB. Kian Jaya';
  $('#mTitle').textContent = CFG('nama_toko') || 'TB. Kian Jaya';
  const nav = navVisible();
  let h = '', g = '';
  nav.forEach(n => {
    if (n.g !== g) { g = n.g; h += '<div class="sb-group">' + g + '</div>'; }
    h += '<button class="nav-item" data-a="go" data-p="' + n.id + '" title="' + esc(navTitle(n)) + '">' + ic(n.ic) + '<span class="lbl">' + esc(navTitle(n)) + '</span>' + (n.badge ? '<span class="badge hide" data-badge="ap">0</span>' : '') + '</button>';
  });
  $('#sbNav').innerHTML = h;
  const bn = nav.filter(n => n.g === 'MENU');
  $('#bottomnav').innerHTML = bn.map(n => '<button class="bn" data-a="go" data-p="' + n.id + '" aria-label="' + esc(n.t) + '">' + ic(n.ic) + '<span>' + esc(n.t) + '</span></button>').join('') +
    '<button class="bn" data-a="go" data-p="lainnya" aria-label="Lainnya">' + ic('three-dots') + '<span>Lainnya</span><i class="badge hide" data-badge="ap"></i></button>';
  const u = D.user;
  ['sbAv', 'tbAv'].forEach(id => $('#' + id).textContent = initials(u.nama));
  $('#sbUser').textContent = u.nama;
  $('#sbRole').textContent = u.role === 'Admin' ? 'Administrator' : 'Karyawan Kasir';
  $('#chipRole').textContent = u.role === 'Admin' ? 'ADMIN TOKO (OWNER)' : 'KASIR • ' + u.nama.toUpperCase();
  $('#mRole').textContent = u.role === 'Admin' ? 'OWNER' : 'KASIR';
  themeIcon();
}

function go(p, opt) {
  if (!NAVIDS().includes(p)) p = 'beranda';
  S.page = p;
  store.set('kb_page', p);
  if (window.location.hash !== '#/' + p && (!window.location.hash || !window.location.hash.startsWith('#verifikasi='))) {
    try { history.replaceState(null, '', '#/' + p); } catch (e) { }
  }
  $$('.page').forEach(el => el.classList.toggle('on', el.id === 'pg-' + p));
  const pg = PAGES[p];
  if (pg) pg.render(opt || {});
  refreshChrome();
  window.scrollTo(0, 0);
}

function refreshChrome() {
  if (!D) return;
  const n = NAV.find(x => x.id === S.page), cnt = pendingApprovals().length;
  $$('.nav-item,.bn').forEach(el => el.classList.toggle('on', el.dataset.p === S.page || (el.dataset.p === 'lainnya' && !NAV.some(x => x.g === 'MENU' && x.id === S.page))));
  $$('[data-badge=ap]').forEach(el => { el.textContent = cnt; el.classList.toggle('hide', !cnt || !isAdmin()); });
  $('#crumb').innerHTML = esc(CFG('nama_toko') || 'TB. Kian Jaya') + ' ' + ic('chevron-right') + ' <b>' + esc(n ? navTitle(n) : 'Menu Lainnya') + '</b>';
  const now = new Date();
  $('#chipDateT').textContent = DAYS[now.getDay()] + ', ' + now.getDate() + ' ' + MON[now.getMonth()] + ' ' + now.getFullYear() + ' • ' + shiftLabel();
  const alerts = cnt + notifications().filter(x => x.lvl === 'bad').length;
  if ($('#bellDot')) $('#bellDot').classList.toggle('hide', !alerts);
  if ($('#bellDotM')) $('#bellDotM').classList.toggle('hide', !alerts);
  renderCartBar();
}

function refreshView() {
  if (!D) return;
  const pg = PAGES[S.page];
  if (pg) (pg.update || pg.render)();
  refreshChrome();
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (!el) return;
  const f = ACT[el.dataset.a];
  if (f) { e.preventDefault(); f(el.dataset, el, e); }
});
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (el && INP[el.dataset.i]) INP[el.dataset.i](el.value, el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (el && CHG[el.dataset.c]) CHG[el.dataset.c](el.value, el, e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && MODALS.length) closeModal();
  if (e.key === 'F2' && S.page === 'kasir') { e.preventDefault(); const i = $('#ksSearch'); if (i) { i.focus(); i.select(); } }
  if (e.key === 'F2' && S.page === 'barang') { e.preventDefault(); const i = $('#brSearch'); if (i) { i.focus(); i.select(); } }
  if (e.key === 'F8' && $('#payTunai')) { e.preventDefault(); $('#payTunai').focus(); $('#payTunai').select(); }
  if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-enter]') && ACT[e.target.dataset.enter]) {
    e.preventDefault();
    ACT[e.target.dataset.enter](e.target.dataset, e.target, e);
  }
});

ACT.go = d => go(d.p);
ACT.mclose = (d, el) => { const bd = el.closest('.backdrop'); closeModal(bd ? bd.dataset.mid : undefined); };

function themeIcon() {
  const dk = document.documentElement.getAttribute('data-theme') === 'dark';
  ['btnTheme', 'btnThemeM'].forEach(id => { const b = $('#' + id); if (b) b.innerHTML = ic(dk ? 'sun' : 'moon-stars'); });
}
function toggleTheme() {
  const dk = document.documentElement.getAttribute('data-theme') === 'dark';
  document.documentElement.setAttribute('data-theme', dk ? 'light' : 'dark');
  store.set('kb_theme', dk ? 'light' : 'dark');
  themeIcon();
}
$('#btnTheme').addEventListener('click', toggleTheme);
$('#btnThemeM').addEventListener('click', toggleTheme);
$('#sbToggle').addEventListener('click', () => {
  document.body.classList.toggle('collapsed');
  store.set('kb_collapsed', document.body.classList.contains('collapsed'));
});
$('#btnLogout').addEventListener('click', e => { e.stopPropagation(); logout(); });
$('#sbAv').addEventListener('click', () => accountModal());
$('#tbAv').addEventListener('click', () => accountModal());

let syncBusy = false;
async function syncPaksa() {
  if (syncBusy || !getToken()) return;
  syncBusy = true;
  const btns = ['#btnSync', '#btnSyncM'].map(x => $(x)).filter(Boolean);
  btns.forEach(b => b.classList.add('spin'));
  try {
    if (Q.items.length) await pump();
    if (Q.items.length) {
      toast('Masih ada ' + Q.items.length + ' perubahan belum terkirim.', 'warn', 3500);
      return;
    }
    const d = await call('sync.paksa');
    D = d;
    reindex();
    snap();
    S.lastRefresh = Date.now();
    S.dirty = false;
    refreshView();
    toast('Data diperbarui dari spreadsheet (' + Perf.last.total + ' ms).', 'ok', 2000);
  } catch (e) {
    if (e.code === 'AUTH') sessionExpired();
    else toast('Gagal sinkron: ' + e.message, 'bad', 3500);
  } finally {
    btns.forEach(b => b.classList.remove('spin'));
    syncBusy = false;
  }
}
['#btnSync', '#btnSyncM'].forEach(x => { const b = $(x); if (b) b.addEventListener('click', syncPaksa); });
$('#btnBell').addEventListener('click', () => notifModal());
$('#btnBellM').addEventListener('click', () => notifModal());

function notifications() {
  const n = [];
  if (isAdmin() && pendingApprovals().length) n.push({ lvl: 'warn', ic: 'patch-check', t: pendingApprovals().length + ' permintaan menunggu persetujuan', go: 'persetujuan' });
  const late = D.piutang.filter(piutangLate);
  if (late.length) n.push({ lvl: 'bad', ic: 'wallet2', t: late.length + ' piutang melewati jatuh tempo (' + rp(sum(late, x => x.Sisa)) + ')', go: 'piutang' });
  jadwalAktif().filter(j => daysTo(j.JatuhTempo) <= 14).forEach(j => {
    const k = IX.kend.get(j.KendaraanID);
    const d = daysTo(j.JatuhTempo);
    n.push({ lvl: 'bad', ic: 'truck', t: j.Judul + ' — ' + (k ? k.NoPolisi : '') + ' (' + (d < 0 ? 'terlambat ' + (-d) : d) + ' hari)', go: 'kendaraan' });
  });
  const low = D.barang.filter(b => b.Stok <= b.StokMin);
  if (low.length) n.push({ lvl: 'warn', ic: 'box-seam', t: low.length + ' barang perlu restok', go: 'barang', filt: 'restok' });
  return n;
}
function notifModal() {
  const n = notifications();
  const m = openModal({
    title: 'Notifikasi',
    body: n.length ? n.map((x, i) => '<button class="btn block" style="justify-content:flex-start;margin-bottom:8px;text-align:left;white-space:normal;min-height:52px" data-a="notifgo" data-i="' + i + '"><span class="item-ic" style="' + (x.lvl === 'bad' ? 'background:var(--bad-bg);color:var(--bad)' : 'background:var(--warn-bg);color:var(--warn)') + '">' + ic(x.ic) + '</span><span class="grow" style="font-weight:500">' + esc(x.t) + '</span></button>').join('') : emptyBox('bell-slash', 'Tidak ada notifikasi.'),
  });
  window.__notif = n;
  if (typeof waRemindBtn === 'function') waRemindBtn(m.el);
}
ACT.notifgo = d => { const x = window.__notif[+d.i]; closeModal(); if (x.filt) S.ui.brStatus = x.filt; go(x.go); };

function accountModal() {
  const u = D.user;
  openModal({
    title: 'Akun Saya',
    sub: esc(u.email) + ' • Latensi terakhir: ' + Perf.last.total + ' ms (Server ' + Perf.last.server + ' ms)',
    body: '<div class="row gap-12"><div class="avatar" style="width:48px;height:48px;font-size:18px">' + initials(u.nama) + '</div><div><div class="bold">' + esc(u.nama) + '</div><div class="muted">' + (isAdmin() ? 'Administrator' : 'Karyawan Kasir') + '</div></div></div>' +
      '<div class="col mt-16">' +
      (u.darurat ? '' : '<button class="btn block" data-a="pinModal">' + ic('key') + ' Ganti PIN</button>') +
      '<button class="btn block" data-a="themeBtn">' + ic('circle-half') + ' Ganti tema terang / gelap</button>' +
      '<button class="btn danger block" data-a="logout2">' + ic('box-arrow-right') + ' Keluar</button></div>'
  });
}
ACT.themeBtn = () => toggleTheme();
ACT.logout2 = () => { closeModal(); logout(); };
ACT.pinModal = () => {
  const m = openModal({
    title: 'Ganti PIN',
    body: '<div class="col" style="gap:12px"><div class="field"><label>PIN lama</label><input class="input" name="lama" type="password" inputmode="numeric" maxlength="8"></div><div class="field"><label>PIN baru (4–8 angka)</label><input class="input" name="baru" type="password" inputmode="numeric" maxlength="8"></div></div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="pinOk">Simpan PIN</button>'
  });
  $('#pinOk', m.el).addEventListener('click', async () => {
    const v = formVals(m.el);
    if (!/^\d{4,8}$/.test(v.baru)) return toast('PIN baru harus 4–8 angka.', 'bad');
    const b = $('#pinOk', m.el);
    b.disabled = true;
    try {
      await call('pin.change', v);
      D.pinDefault = false;
      toast('PIN berhasil diganti.');
      closeModal(m.id);
      refreshView();
    } catch (e) { toast(e.message, 'bad'); b.disabled = false; }
  });
};

// ───────────────────── Sinkronisasi Hasil Server ─────────────────────
function onSynced(it, data) {
  if (it.aksi === 'trx.save' && data) {
    const t = D.transaksi.find(x => x.ClientID === it.payload.clientId);
    if (!t) return;
    if (data.no && data.no !== t.No) {
      D.piutang.forEach(p => { if (p.No === t.No) p.No = data.no; });
      D.titipan.forEach(p => { if (p.No === t.No) p.No = data.no; });
      t.No = data.no;
      toast('Nomor struk final: ' + data.no, 'warn');
    }
    t.Tanggal = data.tanggal || t.Tanggal;
    t.Shift = data.shift || t.Shift;
    t.qrSig = data.qrSig || t.qrSig;
    t._pending = false;
    (data.stok || []).forEach(s => { const b = IX.barang.get(s.id); if (b) b.Stok = s.stok; });
    snap();
    uploadStruk(t);
    if (data.stokMinus && data.stokMinus.length) {
      openModal({
        title: 'Stok menjadi minus',
        sub: 'Penjualan saat offline sudah dicatat, tetapi stok di server tidak cukup.',
        size: 'md',
        body: '<p class="muted sm">Lakukan <b>Stok Opname</b> / cek fisik untuk barang berikut:</p><div class="col mt-8" style="gap:6px">' + data.stokMinus.map(m => '<div class="row between" style="padding:8px 10px;background:var(--surface-2);border-radius:10px"><b>' + esc(m.nama) + '</b><span class="bad-t num">' + nf(m.sisa) + ' ' + esc(m.satuan) + '</span></div>').join('') + '</div>',
        footer: '<button class="btn primary" data-a="mclose">Mengerti</button>'
      });
    }
    const sb = $('#payStatus');
    if (sb) sb.innerHTML = pill('ok', 'Tersimpan di server', true);
  } else if (it.aksi === 'barang.foto' && data) {
    const b = IX.barang.get(it.payload.id);
    if (b) { b.Foto = data.foto || ''; snap(); }
  }
}

// ═════════════════════════════════ BERANDA ═════════════════════════════════
PAGES.beranda = {
  render() { PAGES.beranda.update(); },
  update() {
    const td = todayStr(), yd = addDays(td, -1), adm = isAdmin();
    const trx = D.transaksi.filter(t => t.Tanggal.slice(0, 10) === td && trxAktif(t));
    const trxY = D.transaksi.filter(t => t.Tanggal.slice(0, 10) === yd && trxAktif(t));
    const tot = sum(trx, t => t.Total), totY = sum(trxY, t => t.Total), chg = totY ? (tot - totY) / totY * 100 : null;
    const pOpen = D.piutang.filter(piutangOpen), pSum = sum(pOpen, p => p.Sisa), pLate = pOpen.filter(piutangLate).length;
    const low = by(D.barang.filter(b => b.Stok <= b.StokMin), b => b.StokMin ? b.Stok / b.StokMin : 0);
    const habis = low.filter(b => b.Stok <= 0).length;
    const jd = jadwalAktif().slice(0, 3), ap = pendingApprovals().length;
    const sh = trx.filter(t => shiftOfTrx(t) === curShift());
    const kasFisik = sum(sh.filter(t => t.Metode === 'Tunai' || t.Metode === 'Kombinasi' || t.Metode === 'Tempo'), t => t._tunai != null ? t._tunai : (t.Metode === 'Transfer' ? 0 : t.Bayar - t.Kembalian));
    const bank = sum(sh.filter(t => t.Metode === 'Transfer'), t => t.Total) + sum(sh.filter(t => t.Metode === 'Kombinasi'), t => t._transfer || 0);
    const piu = sum(sh.filter(t => t.Status === 'Piutang'), t => t.Total - t.Bayar);
    const recent = D.transaksi.slice().sort((a, b) => b.Tanggal.localeCompare(a.Tanggal)).slice(0, 6);

    $('#pg-beranda').innerHTML =
      (typeof waBanner === 'function' ? waBanner() : '') +
      (D.pinDefault ? '<div class="banner warn"><div>' + ic('shield-exclamation') + ' <b>PIN Anda masih PIN bawaan.</b> Ganti sekarang agar akun aman.</div><button class="btn sm primary" data-a="pinModal">Ganti PIN</button></div>' : '') +
      (adm && ap ? '<div class="banner"><div class="row" style="gap:12px"><span class="item-ic" style="background:var(--nav);color:#fff">' + ic('bell') + '</span><div><div><span class="tag">ADMIN ONLY</span><b>' + ap + ' permintaan transaksi menunggu persetujuan Admin</b></div><div class="sm muted">• Terakhir diajukan oleh ' + esc(pendingApprovals().slice(-1)[0].Pengaju) + '</div></div></div><button class="btn sm" data-a="go" data-p="persetujuan">Tinjau Sekarang ' + ic('arrow-right') + '</button></div>' : '') +
      '<div class="grid g4 mb-16">' +
      '<div class="kpi"><div class="lb">Total penjualan hari ini</div><div class="ic">' + ic('cash-stack') + '</div><div class="v">' + rp(tot) + '</div><div class="ft">' + (chg == null ? '<span>Belum ada pembanding kemarin</span>' : '<span class="' + (chg >= 0 ? 'ok-t' : 'bad-t') + ' bold">' + ic(chg >= 0 ? 'graph-up-arrow' : 'graph-down-arrow') + ' ' + (chg >= 0 ? '+' : '') + chg.toFixed(1).replace('.', ',') + '%</span><span>vs kemarin</span>') + '</div></div>' +
      '<div class="kpi"><div class="lb">Jumlah transaksi</div><div class="ic">' + ic('receipt') + '</div><div class="v">' + nf(trx.length) + '<small>Nota</small></div><div class="ft"><span>Rata-rata ' + rp(trx.length ? tot / trx.length : 0) + ' / nota</span></div></div>' +
      '<div class="kpi"><div class="lb">Piutang belum lunas</div><div class="ic bad">' + ic('wallet2') + '</div><div class="v">' + rp(pSum) + '</div><div class="ft">' + (pLate ? pill('bad', pLate + ' lewat jatuh tempo') : '') + '<span>' + pOpen.length + ' piutang aktif</span></div></div>' +
      '<div class="kpi" data-a="brlow" role="button" tabindex="0" style="cursor:pointer" title="Klik untuk melihat barangnya"><div class="lb">Stok perlu restok</div><div class="ic warn">' + ic('box-seam') + '</div><div class="v">' + low.length + '<small>Material</small></div><div class="ft">' + (habis ? '<span data-a="brfilt" data-s="habis" style="cursor:pointer">' + pill('bad', habis + ' Habis') + '</span>' : '') + (low.length - habis ? '<span data-a="brfilt" data-s="menipis" style="cursor:pointer">' + pill('warn', (low.length - habis) + ' Menipis') + '</span>' : '') + (!low.length ? pill('ok', 'Semua aman') : '') + '</div></div></div>' +
      '<div class="grid g-split mb-16">' +
      '<div class="card"><div class="card-h"><div><h3>' + ic('exclamation-triangle') + ' Peringatan Stok Menipis</h3><p>Material di bawah batas minimum pemesanan gudang</p></div><span class="pill mute">Update Otomatis</span></div><div class="col" style="gap:10px">' +
      (low.slice(0, 5).map(b => {
        const pr = b.StokMin ? Math.min(100, b.Stok / b.StokMin * 100) : 0;
        return '<div class="lcard" data-a="brfind" data-k="' + esc(b.Kode) + '" role="button" tabindex="0" style="cursor:pointer;background:var(--surface-2);border-color:var(--line-soft);padding:12px;gap:8px"><div class="row between top"><div class="grow"><div class="bold">' + esc(b.Nama) + ' <span class="mono faint">' + esc(b.Kode) + '</span></div><div class="sm muted">Sisa <b class="' + (b.Stok <= 0 ? 'bad-t' : '') + '">' + qf(b.Stok) + ' ' + esc(b.Satuan) + '</b> (Batas Minimum: ' + qf(b.StokMin) + ' ' + esc(b.Satuan) + ')</div></div>' + (b.Stok <= 0 ? pill('bad', 'Habis Total') : pill('warn', 'Menipis')) + '</div><div class="progress ' + (b.Stok <= 0 ? 'bad' : 'warn') + '"><i style="width:' + pr + '%"></i></div></div>';
      }).join('') || emptyBox('check2-circle', 'Semua stok aman.')) +
      '</div><div class="row between mt-16 wrap"><button class="btn sm soft" data-a="brlow">Lihat Semua Barang (' + low.length + ')</button>' + (adm ? '<button class="btn sm primary" data-a="restokPO">' + ic('cart-plus') + ' Buat Pesanan Restok (PO)</button>' : '') + '</div></div>' +
      (can('kendaraan_lihat') ? '<div class="card"><div class="card-h"><div><h3>' + ic('truck') + ' Armada & Operasional</h3><p>Jadwal pajak STNK & servis rutin armada</p></div></div><div class="col" style="gap:10px">' +
        (jd.map(j => {
          const k = IX.kend.get(j.KendaraanID) || {}, n = daysTo(j.JatuhTempo);
          return '<div class="lcard" style="background:var(--surface-2);border-color:var(--line-soft);padding:12px;gap:4px"><div class="row between top"><div class="bold">' + esc(k.Nama || '?') + '</div>' + pill(n <= 14 ? 'bad' : n <= 30 ? 'warn' : 'info', n < 0 ? 'Terlambat ' + (-n) + ' hari' : n + ' Hari Lagi') + '</div><div class="sm muted">PLAT: ' + esc(k.NoPolisi || '') + '</div><div class="sm">' + esc(j.Judul) + ': <b>' + fmtD(j.JatuhTempo) + '</b></div></div>';
        }).join('') || emptyBox('truck', 'Belum ada jadwal aktif.')) +
        '</div><div class="row between mt-16"><button class="btn sm soft" data-a="go" data-p="kendaraan">Kelola Armada</button></div></div>' : '<div class="card">' + emptyBox('truck', 'Armada tidak ditampilkan.') + '</div>') + '</div>' +
      (can('riwayat_lihat') ? '<div class="card flat"><div class="card-h" style="padding:18px 20px 0"><div><h3>Transaksi Kasir Terbaru</h3><p>Aktivitas penjualan langsung, faktur tempo, dan status verifikasi nota</p></div><button class="btn sm primary" data-a="go" data-p="riwayat">Lihat Semua Riwayat ' + ic('chevron-right') + '</button></div>' + trxTable(recent) + '</div>' : '') +
      '<div class="card mt-16 row between wrap" style="gap:12px"><div class="row" style="gap:12px"><span class="item-ic">' + ic('person-badge') + '</span><div><div class="bold">Ringkasan ' + esc(shiftLabel()) + '</div><div class="sm muted">Total Fisik Kas: <b class="num" style="color:var(--ink)">' + rp(kasFisik) + '</b> | Bank Transfer: <b class="num" style="color:var(--ink)">' + rp(bank) + '</b> | Piutang: <b class="num" style="color:var(--ink)">' + rp(piu) + '</b></div></div></div><div class="row wrap" style="gap:8px"><button class="btn sm hide-m" data-a="rekapShift">' + ic('printer') + ' Cetak Rekap Shift</button><button class="btn primary" data-a="go" data-p="kasir">' + ic('calculator') + ' Buka Kasir Baru</button></div></div>';
  }
};
ACT.brlow = () => { S.ui.br = { q: '', kat: '', status: 'restok', page: 1, per: 10 }; go('barang'); };
ACT.brfilt = d => { S.ui.br = { q: '', kat: '', status: d.s || '', page: 1, per: 10 }; go('barang'); };
ACT.brfind = d => { S.ui.br = { q: d.k || '', kat: '', status: '', page: 1, per: 10 }; go('barang'); };

function trxTable(rows) {
  if (!rows.length) return emptyBox('receipt', 'Belum ada transaksi.');
  const desk = '<div class="tbl-wrap hide-m"><table class="tbl"><thead><tr><th>No. Nota</th><th>Waktu</th><th>Pelanggan</th><th>Kasir</th><th class="r">Total Belanja</th><th>Metode Bayar</th><th>Status Transaksi</th><th class="c">Aksi</th></tr></thead><tbody>' +
    rows.map(t => '<tr class="' + (t.Status === 'Menunggu' ? 'warnrow' : '') + '"><td style="font-size:12px"><button class="lnk mono" data-a="trxview" data-no="' + esc(t.No) + '">#' + esc(t.No) + '</button></td><td class="num">' + fmtHM(t.Tanggal) + '</td><td><div class="bold">' + esc(t.PelangganNama) + '</div><div class="sm muted">' + esc((t.items || []).map(i => i.Nama).slice(0, 2).join(', ')) + '</div></td><td>' + esc(t.Kasir) + '</td><td class="r ' + (t.Status === 'Batal' ? 'strike' : '') + '">' + rp(t.Total) + '</td><td>' + esc(t.Metode) + '</td><td>' + trxPill(t) + '</td><td class="c"><button class="iconbtn" style="display:inline-grid" data-a="trxview" data-no="' + esc(t.No) + '" aria-label="Lihat">' + ic('eye') + '</button></td></tr>').join('') + '</tbody></table></div>';
  const mob = '<div class="show-m" style="padding:12px">' + rows.map(t => '<div class="lcard" data-a="trxview" data-no="' + esc(t.No) + '"><div class="row between"><span class="mono primary-t">#' + esc(t.No) + '</span>' + trxPill(t) + '</div><div class="row between"><div class="grow"><div class="bold">' + esc(t.PelangganNama) + '</div><div class="sm muted">' + fmtHM(t.Tanggal) + ' • ' + esc(t.Kasir) + ' • ' + esc(t.Metode) + '</div></div><div class="bold num ' + (t.Status === 'Batal' ? 'strike' : '') + '">' + rp(t.Total) + '</div></div></div>').join('') + '</div>';
  return desk + mob;
}
ACT.rekapShift = () => {
  const td = todayStr(), tr = D.transaksi.filter(t => t.Tanggal.slice(0, 10) === td && trxAktif(t));
  const row = (l, v) => '<div class="kv"><span>' + l + '</span><b class="num">' + v + '</b></div>';
  openModal({
    title: 'Rekap Hari Ini', sub: fmtDL(td),
    body: '<div class="col" style="gap:10px">' + row('Jumlah nota', tr.length) + row('Total penjualan', rp(sum(tr, t => t.Total))) + row('Tunai', rp(sum(tr.filter(t => t.Metode === 'Tunai'), t => t.Total))) + row('Transfer', rp(sum(tr.filter(t => t.Metode === 'Transfer'), t => t.Total))) + row('Kombinasi', rp(sum(tr.filter(t => t.Metode === 'Kombinasi'), t => t.Total))) + row('Piutang (tempo)', rp(sum(tr.filter(t => t.Status === 'Piutang'), t => t.Total - t.Bayar))) + '</div>',
    footer: '<button class="btn" data-a="mclose">Tutup</button><button class="btn primary" onclick="window.print()">' + ic('printer') + ' Cetak</button>'
  });
};
ACT.restokPO = () => {
  const low = by(D.barang.filter(b => b.Stok <= b.StokMin), b => b.Kategori + b.Nama);
  const rows = low.map(b => ({ b, qty: Math.max(1, Math.ceil(b.StokMin * 2 - b.Stok)) }));
  const text = 'PESANAN RESTOK — ' + (CFG('nama_toko') || '') + '\nTanggal: ' + fmtD(todayStr()) + '\n\n' + rows.map((r, i) => (i + 1) + '. ' + r.b.Nama + ' — ' + qf(r.qty) + ' ' + r.b.Satuan + ' (sisa ' + qf(r.b.Stok) + ')').join('\n');
  S.poText = text;
  openModal({
    title: 'Pesanan Restok (PO)', sub: 'Saran jumlah = 2× stok minimum dikurangi sisa stok', size: 'md',
    body: rows.length ? '<div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Material</th><th class="r">Sisa</th><th class="r">Pesan</th></tr></thead><tbody>' + rows.map(r => '<tr><td>' + esc(r.b.Nama) + '</td><td class="r">' + qf(r.b.Stok) + '</td><td class="r primary-t">' + qf(r.qty) + ' ' + esc(r.b.Satuan) + '</td></tr>').join('') + '</tbody></table></div>' : emptyBox('check2-circle', 'Tidak ada yang perlu direstok.'),
    footer: '<button class="btn" data-a="mclose">Tutup</button>' + (rows.length ? '<button class="btn" data-a="poCopy">' + ic('clipboard') + ' Salin</button><button class="btn ok" data-a="poWA">' + ic('whatsapp') + ' Kirim ke Supplier (WA)</button>' : '')
  });
};
ACT.poCopy = () => { navigator.clipboard.writeText(S.poText).then(() => toast('Daftar restok disalin.')).catch(() => toast('Gagal menyalin.', 'warn')); };
ACT.poWA = () => openWA('', S.poText);

// ═════════════════════════════════ BARANG ═════════════════════════════════
S.ui.br = { q: '', kat: '', status: '', page: 1, per: 10 };
Object.defineProperty(S.ui, 'brStatus', { get() { return S.ui.br.status; }, set(v) { S.ui.br.status = v; S.ui.br.page = 1; } });

PAGES.barang = {
  render() {
    const f = S.ui.br, adm = isAdmin(), kats = [...new Set(D.barang.map(b => b.Kategori))].sort();
    $('#pg-barang').innerHTML =
      '<div class="page-head"><div><h1>Katalog &amp; Manajemen Stok Barang <span class="pill info" style="vertical-align:middle">LIVE SYNC</span></h1><p>' + (adm ? 'Kelola harga jual, harga modal, ambang batas minimum, dan pergerakan stok material toko bangunan.' : 'Cek harga jual dan ketersediaan stok material.') + '</p></div><div class="row wrap" style="gap:8px"><button class="btn" data-a="brExport">' + ic('download') + ' Ekspor CSV</button><button class="btn primary" data-a="brEdit">' + ic('plus-lg') + ' Tambah Barang Baru</button></div></div>' +
      '<div id="brKpi"></div>' +
      '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" id="brSearch" data-i="brq" placeholder="Cari nama atau kode…" value="' + esc(f.q) + '" autocomplete="off"><kbd class="hide-m">F2</kbd></div>' +
      '<select class="select" data-c="brkat" aria-label="Kategori"><option value="">Semua Kategori</option>' + kats.map(k => '<option ' + (f.kat === k ? 'selected' : '') + '>' + esc(k) + '</option>').join('') + '</select>' +
      '<select class="select" data-c="brst" aria-label="Status stok"><option value="">Semua Status Stok</option><option value="restok" ' + (f.status === 'restok' ? 'selected' : '') + '>Perlu restok (menipis + habis)</option><option value="tersedia" ' + (f.status === 'tersedia' ? 'selected' : '') + '>Tersedia</option><option value="menipis" ' + (f.status === 'menipis' ? 'selected' : '') + '>Menipis</option><option value="habis" ' + (f.status === 'habis' ? 'selected' : '') + '>Habis</option></select>' +
      '<button class="btn" data-a="brReset">' + ic('arrow-counterclockwise') + ' Reset</button><button class="btn" data-a="syncNow">' + ic('arrow-repeat') + ' Sinkron</button></div>' +
      '<div class="card flat" id="brRes"></div>' +
      '<div class="banner" style="margin:16px 0 0;background:var(--primary-soft);color:var(--ink)"><div class="row" style="gap:12px">' + ic('shield-check') + '<div><b>Otoritas Hak Akses Terjamin: ' + (adm ? 'Mode Owner / Administrator' : 'Mode Karyawan Kasir') + '</b><div class="sm muted">Kolom Harga Modal (HPP) hanya terlihat oleh Admin. Akun Kasir dapat melihat harga jual, ketersediaan stok, dan menambahkan barang baru.</div></div></div></div>';
    PAGES.barang.update();
  },
  update() {
    if (!$('#brRes')) return PAGES.barang.render();
    const f = S.ui.br, adm = isAdmin(), q = f.q.toLowerCase().trim();
    const aman = D.barang.filter(b => b.Stok > b.StokMin).length, low = D.barang.length - aman, habis = D.barang.filter(b => b.Stok <= 0).length;
    $('#brKpi').innerHTML = '<div class="grid g3 mb-16">' +
      '<div class="kpi" data-a="brfilt" data-s="" role="button" tabindex="0" style="min-height:104px;cursor:pointer"><div class="lb">Total item terdaftar</div><div class="ic">' + ic('clipboard-check') + '</div><div class="v">' + nf(D.barang.length) + '<small>SKU / Material</small></div></div>' +
      '<div class="kpi" data-a="brfilt" data-s="tersedia" role="button" tabindex="0" style="min-height:104px;cursor:pointer"><div class="lb">Stok aman (tersedia)</div><div class="ic ok">' + ic('check-circle') + '</div><div class="v">' + nf(aman) + '<small>SKU</small></div><div class="ft"><div class="progress ok grow"><i style="width:' + (D.barang.length ? aman / D.barang.length * 100 : 0) + '%"></i></div><span>' + (D.barang.length ? (aman / D.barang.length * 100).toFixed(1).replace('.', ',') : 0) + '% di atas buffer</span></div></div>' +
      '<div class="kpi" data-a="brfilt" data-s="restok" role="button" tabindex="0" style="min-height:104px;cursor:pointer"><div class="lb bad-t">Perlu restok (kritis)</div><div class="ic bad">' + ic('exclamation-triangle') + '</div><div class="v bad-t">' + nf(low) + '<small>Material</small></div><div class="ft"><span data-a="brfilt" data-s="habis">' + pill('bad', habis + ' Habis Total') + '</span><span data-a="brfilt" data-s="menipis">' + pill('warn', (low - habis) + ' Menipis') + '</span></div></div></div>';
    let rows = D.barang.filter(b => (!q || (b.Nama + ' ' + b.Kode + ' ' + b.Barcode + ' ' + b.Kategori).toLowerCase().includes(q)) && (!f.kat || b.Kategori === f.kat) && (!f.status || (f.status === 'restok' ? b.Stok <= b.StokMin : barangStatus(b) === f.status)));
    rows = by(rows, b => b.Nama.toLowerCase());
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages);
    const sl = rows.slice((f.page - 1) * f.per, f.page * f.per);
    const bar = b => { const pr = b.StokMin ? Math.min(100, b.Stok / (b.StokMin * 3) * 100) : 100, st = barangStatus(b); return '<div class="progress ' + (st === 'habis' ? 'bad' : st === 'menipis' ? 'warn' : '') + '"><i style="width:' + pr + '%"></i></div>'; };
    const act = b => adm ? '<button class="iconbtn" data-a="brEdit" data-id="' + b.ID + '" aria-label="Edit">' + ic('pencil') + '</button><button class="iconbtn" data-a="brDup" data-id="' + b.ID + '" aria-label="Salin" title="Salin untuk ukuran/harga lain">' + ic('copy') + '</button><button class="iconbtn" data-a="brDel" data-id="' + b.ID + '" aria-label="Hapus" style="color:var(--bad)">' + ic('trash') + '</button>' : '';
    $('#brRes').innerHTML = !rows.length ? emptyBox('search', 'Tidak ada barang yang cocok dengan filter.') :
      '<div class="tbl-wrap hide-m"><table class="tbl"><thead><tr>' + (adm ? '<th style="width:34px"><input type="checkbox" data-c="brSelAll" aria-label="Pilih semua"' + (rows.length && rows.every(b => BRSEL.has(b.ID)) ? ' checked' : '') + '></th>' : '') + '<th>SKU / Kode</th><th>Nama Material &amp; Kategori</th><th>Satuan</th>' + (adm ? '<th class="r">Harga Modal ' + ic('lock') + '</th>' : '') + '<th class="r">Harga Jual POS</th><th style="min-width:170px">Sisa Fisik &amp; Buffer</th><th>Status</th>' + (adm ? '<th class="c">Aksi</th>' : '') + '</tr></thead><tbody>' +
      sl.map(b => '<tr class="' + (b.Stok <= 0 ? 'badrow' : '') + '">' + (adm ? '<td><input type="checkbox" data-c="brSel" data-id="' + b.ID + '" aria-label="Pilih"' + (BRSEL.has(b.ID) ? ' checked' : '') + '></td>' : '') + '<td><div class="mono">' + esc(b.Kode) + '</div><div class="mono faint">BRC: ' + esc(b.Barcode || '—') + '</div></td><td><div class="row" style="gap:10px">' + fotoBtn(b) + '<div><div class="bold">' + esc(b.Nama) + '</div><div class="sm muted">' + esc(b.Kategori) + (b.Lokasi ? ' • ' + esc(b.Lokasi) : '') + '</div></div></div></td><td><span class="pill mute">' + esc(b.Satuan) + '</span>' + (hasKonv(b) ? '<div class="sm muted">+' + konvOf(b).length + ' satuan</div>' : '') + '</td>' + (adm ? '<td class="r">' + rp(b.HargaBeli) + '</td>' : '') + '<td class="r">' + rp(b.HargaJual) + (adm && b.HargaBeli ? '<div class="sm ok-t">+' + ((b.HargaJual - b.HargaBeli) / b.HargaBeli * 100).toFixed(1).replace('.', ',') + '% margin</div>' : '') + '</td><td><div class="row between sm"><b class="' + (b.Stok <= 0 ? 'bad-t' : '') + '">' + qf(b.Stok) + ' ' + esc(b.Satuan) + '</b><span class="muted">Min: ' + qf(b.StokMin) + '</span></div>' + bar(b) + '</td><td>' + stokPill(b) + '</td>' + (adm ? '<td class="c" style="white-space:nowrap">' + act(b) + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>' +
      '<div class="show-m" style="padding:12px">' + sl.map(b => '<div class="lcard"><div class="row between top" style="gap:10px">' + (adm ? '<input type="checkbox" data-c="brSel" data-id="' + b.ID + '"' + (BRSEL.has(b.ID) ? ' checked' : '') + ' style="margin-top:6px">' : '') + fotoBtn(b) + '<div class="grow"><div class="mono muted">' + esc(b.Kode) + '</div><div class="bold">' + esc(b.Nama) + '</div><div class="sm muted">' + esc(b.Kategori) + '</div></div>' + stokPill(b) + '</div><div class="row between"><div class="bold primary-t num" style="font-size:16px">' + rp(b.HargaJual) + ' <span class="sm muted">/ ' + esc(b.Satuan) + '</span></div><div class="sm"><b>' + qf(b.Stok) + '</b> <span class="muted">/ min ' + qf(b.StokMin) + '</span></div></div>' + bar(b) + (adm ? '<div class="row sm muted between"><span>Modal ' + rp(b.HargaBeli) + '</span><span>' + act(b) + '</span></div>' : '') + '</div>').join('') + '</div>' +
      pager(rows.length, f.page, f.per, 'brPage');
    if (adm) $('#brRes').insertAdjacentHTML('afterbegin', brSelBar(rows));
  }
};
INP.brq = debounce(v => { S.ui.br.q = v; S.ui.br.page = 1; PAGES.barang.update(); }, 120);
CHG.brkat = v => { S.ui.br.kat = v; S.ui.br.page = 1; PAGES.barang.update(); };
CHG.brst = v => { S.ui.br.status = v; S.ui.br.page = 1; PAGES.barang.update(); };
ACT.brReset = () => { S.ui.br = { q: '', kat: '', status: '', page: 1, per: 10 }; PAGES.barang.render(); };
ACT.brPage = d => { S.ui.br.page = Math.max(1, +d.pg); PAGES.barang.update(); window.scrollTo(0, 0); };
ACT.syncNow = () => syncPaksa();
ACT.brExport = () => {
  const adm = isAdmin();
  exportCSV('barang_' + todayStr() + '.csv', [['Kode', 'Nama', 'Kategori', 'Satuan'].concat(adm ? ['Harga Beli'] : []).concat(['Harga Jual', 'Stok', 'Stok Min', 'Lokasi', 'Barcode'])].concat(D.barang.map(b => [b.Kode, b.Nama, b.Kategori, b.Satuan].concat(adm ? [b.HargaBeli] : []).concat([b.HargaJual, b.Stok, b.StokMin, b.Lokasi, b.Barcode]))));
};

ACT.brEdit = d => {
  const adm = isAdmin();
  if (d.id && !adm) return;
  const src = d.from || (d.dup && d.id ? IX.barang.get(d.id) : null), isDup = !!src, isEdit = !!d.id && !isDup;
  const b = isDup ? { ID: '', Kode: '', Nama: src.Nama, Kategori: src.Kategori, Satuan: src.Satuan, HargaBeli: src.HargaBeli, HargaJual: src.HargaJual, Stok: 0, StokMin: src.StokMin, Lokasi: src.Lokasi, Barcode: '', Konversi: konvOf(src).length ? JSON.stringify(konvOf(src).map(u => ({ n: u.n, i: u.i, h: 0 }))) : '', Foto: '' } : isEdit ? IX.barang.get(d.id) : { ID: '', Kode: '', Nama: '', Kategori: '', Satuan: 'Pcs', HargaBeli: 0, HargaJual: 0, Stok: 0, StokMin: 0, Lokasi: '', Barcode: '', Konversi: '', Foto: '' };
  const kl = opsiList('kategori'), katCur = b.Kategori || (kl.includes('Lainnya') ? 'Lainnya' : kl[0] || ''), satCur = b.Satuan || 'Pcs';
  const m = openModal({
    title: isEdit ? 'Edit Barang' : isDup ? 'Salin Barang — ubah ukuran & harga' : 'Tambah Barang Baru',
    size: 'md',
    body: '<div class="form-grid">' +
      '<div class="field full"><label class="req">Nama material</label><input class="input" name="Nama" data-i="brNama" value="' + esc(b.Nama) + '" autocomplete="off"><div class="faint sm mt-4">' + (isDup ? 'Ubah ukuran pada nama dan harga, lalu simpan. Kode dibuat otomatis, stok mulai 0.' : 'Huruf kapital otomatis di awal setiap kata.') + '</div></div>' +
      '<div class="field"><label>Kode / SKU</label><input class="input" name="Kode" data-i="brKode" data-new="' + (isEdit ? '0' : '1') + '" data-auto="' + (isEdit ? '' : '1') + '" value="' + esc(b.Kode) + '" style="text-transform:uppercase" placeholder="Otomatis dari inisial nama"></div><div class="field"><label>Barcode</label><input class="input" name="Barcode" value="' + esc(b.Barcode) + '"></div>' +
      '<div class="field"><label>Kategori</label>' + opsiSelect('Kategori', 'kategori', katCur) + '</div><div class="field"><label>Satuan</label>' + opsiSelect('Satuan', 'satuan', satCur) + '</div>' +
      (adm ? '<div class="field"><label>Harga modal (beli)</label>' + moneyInput('HargaBeli', b.HargaBeli) + '</div><div class="field"><label>Untung dari modal (%)</label><input class="input num" name="Margin" inputmode="decimal" placeholder="mis. 25" value="' + (b.HargaBeli > 0 && b.HargaJual > 0 ? String(Math.round((b.HargaJual / b.HargaBeli - 1) * 1000) / 10).replace('.', ',') : '') + '"></div>' : '') +
      '<div class="field full"><label class="req">Harga jual</label>' + moneyInput('HargaJual', b.HargaJual) + (adm ? '<div class="faint sm mt-4">Isi persen untung, harga jual terisi otomatis dari harga modal.</div>' : '') + '</div>' +
      '<div class="field"><label>Stok saat ini</label><input class="input num" name="Stok" inputmode="decimal" value="' + b.Stok + '"></div><div class="field"><label>Stok minimum</label><input class="input num" name="StokMin" inputmode="decimal" value="' + b.StokMin + '"></div>' +
      '<div class="field full"><label>Lokasi gudang / rak</label>' + opsiSelect('Lokasi', 'lokasi', b.Lokasi, true) + '</div>' + konvField(b) + fotoField(b) + '</div>',
    footer: '<button class="btn" data-a="mclose">Batal</button>' + (isEdit ? '' : '<button class="btn" id="brSaveMore">Simpan &amp; Salin Lagi</button>') + '<button class="btn primary" id="brSave">Simpan</button>'
  });
  const iB = m.el.querySelector('[name=HargaBeli]'), iM = m.el.querySelector('[name=Margin]'), iJ = m.el.querySelector('[name=HargaJual]');
  if (iB && iM && iJ) {
    const setJ = v => { iJ.value = v > 0 ? nf(v) : ''; }, pct = () => parseFloat(String(iM.value).replace(',', '.'));
    iM.addEventListener('input', () => { const beli = numv(m.el, 'HargaBeli'), g = pct(); if (beli > 0 && isFinite(g)) setJ(Math.round(beli * (1 + g / 100))); });
    iB.addEventListener('input', () => { const beli = numv(m.el, 'HargaBeli'), g = pct(); if (beli > 0 && isFinite(g) && iM.value !== '') setJ(Math.round(beli * (1 + g / 100))); });
    iJ.addEventListener('input', () => { const beli = numv(m.el, 'HargaBeli'), j = numv(m.el, 'HargaJual'); iM.value = beli > 0 && j > 0 ? String(Math.round((j / beli - 1) * 1000) / 10).replace('.', ',') : ''; });
  }
  const saveBr = again => {
    const nama = titleCase(val(m.el, 'Nama')).trim();
    let kode = val(m.el, 'Kode').toUpperCase();
    if (!nama) return toast('Nama barang wajib diisi.', 'bad');
    if (!(numv(m.el, 'HargaJual') >= 0)) return toast('Harga jual tidak valid.', 'bad');
    const satD = val(m.el, 'Satuan') || 'Pcs', kv = readKonv(m.el, satD);
    if (kv === false) return;
    if (!kode) kode = genKode(nama);
    if (D.barang.some(x => x.Kode.toUpperCase() === kode && x.ID !== b.ID)) return toast('Kode "' + kode + '" sudah dipakai.', 'bad');
    const rec = { ID: b.ID || uid(), Kode: kode, Nama: nama, Kategori: val(m.el, 'Kategori') || 'Lainnya', Satuan: satD, HargaBeli: adm ? numv(m.el, 'HargaBeli') : 0, HargaJual: numv(m.el, 'HargaJual'), Stok: Number(val(m.el, 'Stok').replace(',', '.')) || 0, StokMin: Number(val(m.el, 'StokMin').replace(',', '.')) || 0, Lokasi: val(m.el, 'Lokasi'), Barcode: val(m.el, 'Barcode'), Diubah: isoNow(), Konversi: kv.length ? JSON.stringify(kv) : '', Foto: b.Foto || '' };
    const fst = fotoState(m.el);
    closeModal(m.id);
    mutate('barang.save', { barang: rec }, () => { const i = D.barang.findIndex(x => x.ID === rec.ID); if (i >= 0) D.barang[i] = rec; else D.barang.push(rec); });
    if (fst.data) fotoSave(rec.ID, fst.data); else if (fst.hapus && b.ID) fotoHapus(rec.ID);
    toast(isEdit ? 'Barang diperbarui.' : 'Barang ditambahkan (' + kode + ').');
    if (again) setTimeout(() => ACT.brEdit({ from: rec }), 120);
  };
  $('#brSave', m.el).addEventListener('click', () => saveBr(false));
  const bm = $('#brSaveMore', m.el);
  if (bm) bm.addEventListener('click', () => saveBr(true));
  if (isDup) setTimeout(() => { const n = $('[name=Nama]', m.el); if (n) { n.focus(); n.select(); } }, 80);
};
ACT.brDup = d => ACT.brEdit({ id: d.id, dup: 1 });
INP.brNama = (v, el) => { applyTitle(el); const k = $('[name=Kode]', el.closest('.modal')); if (k && k.dataset.auto === '1') k.value = genKode(el.value); };
INP.brKode = (v, el) => { el.dataset.auto = (!v.trim() && el.dataset.new === '1') ? '1' : ''; };
ACT.brDel = async d => {
  const b = IX.barang.get(d.id);
  if (b && await confirmBox('Hapus <b>' + esc(b.Nama) + '</b> dari katalog?', 'Hapus', true)) {
    mutate('barang.delete', { id: d.id }, () => { D.barang = D.barang.filter(x => x.ID !== d.id); });
    toast('Barang dihapus.');
  }
};

// ═════════════════════════════════ KASIR (POS & MULTI-BILL) ═════════════════════════════════
const cartKey = () => 'kb_cart_' + (D ? D.user.id : '');
const billsKey = () => 'kb_bills_' + (D ? D.user.id : '');
const emptyCart = () => ({ items: [], pel: '', dt: 'Rp', dv: 0, ppn: 0, ongkir: 0, note: '' });
let CART = emptyCart(), BILLS = null;
const CARTMEM = {};

function loadBills() {
  const uid_ = D ? D.user.id : '';
  if (BILLS && BILLS._u === uid_) return;
  let b = store.get(billsKey(), null) || CARTMEM[billsKey()];
  if (!b || !Array.isArray(b.list) || !b.list.length) {
    const old = store.get(cartKey(), null) || CARTMEM[cartKey()];
    b = { active: 'b1', seq: 1, list: [{ id: 'b1', label: 'Bill 1', cart: old || emptyCart() }] };
  }
  b._u = uid_;
  BILLS = b;
}
const curBill = () => BILLS.list.find(x => x.id === BILLS.active) || BILLS.list[0];
function loadCart() { loadBills(); const cur = curBill(); BILLS.active = cur.id; CART = cur.cart; CART.items = CART.items.filter(i => IX.barang.get(i.id)); }
function saveCart() { loadBills(); curBill().cart = CART; CARTMEM[billsKey()] = BILLS; store.set(billsKey(), BILLS); }

const r4 = x => Math.round(x * 10000) / 10000;
function konvOf(b) { try { const a = JSON.parse(b.Konversi || '[]'); return Array.isArray(a) ? a.filter(u => u && u.n && Number(u.i) > 0) : []; } catch (e) { return []; } }
const hasKonv = b => konvOf(b).length > 0;
const unitList = b => [{ n: b.Satuan, i: 1, h: b.HargaJual }].concat(konvOf(b).map(u => ({ n: u.n, i: Number(u.i), h: Number(u.h) > 0 ? Number(u.h) : Math.round(Number(u.i) * b.HargaJual) })));
const unitOf = (b, sat) => (sat && unitList(b).find(u => u.n === sat)) || unitList(b)[0];

S.ui.ks = { q: '', kat: '', limit: 60 };
const ciKey = ci => ci.sat ? ci.id + '~' + ci.sat : ci.id;
const findLine = k => CART.items.find(i => ciKey(i) === k);
const ckey = d => d.k || d.id;
const ciIsi = ci => ci.isi > 0 ? ci.isi : 1;
const ciName = (ci, b) => ci.sat || b.Satuan;
const ciHarga = (ci, b) => ci.harga != null ? ci.harga : unitOf(b, ci.sat).h;
const needBase = id => r4(sum(CART.items.filter(i => i.id === id), i => i.qty * ciIsi(i)));
const availStok = b => b.Stok + (CART.edit && CART.edit.lama ? (CART.edit.lama[b.ID] || 0) : 0);
function cartTotals() {
  let sub = 0, qty = 0;
  CART.items.forEach(ci => {
    const b = IX.barang.get(ci.id);
    if (!b) return;
    const g = Math.round(ci.qty * ciHarga(ci, b));
    sub += g - Math.min(ci.diskon || 0, g);
    qty += ci.qty;
  });
  const dsc = Math.min(sub, CART.dt === '%' ? Math.round(sub * Math.min(100, CART.dv || 0) / 100) : (CART.dv || 0));
  const ppnP = Math.min(100, Math.max(0, Number(CART.ppn) || 0)), ppn = Math.round((sub - dsc) * ppnP / 100), ong = Math.max(0, Math.round(Number(CART.ongkir) || 0));
  return { sub, dsc, ppnP, ppn, ong, total: sub - dsc + ppn + ong, n: CART.items.length, qty };
}
const cartQty = id => { const c = findLine(id); return c ? c.qty : 0; };
function stockOver() { const ids = [...new Set(CART.items.map(i => i.id))]; const id = ids.find(x => { const b = IX.barang.get(x); return !b || needBase(x) > availStok(b); }); return id ? IX.barang.get(id) || { Nama: '(barang dihapus)' } : null; }
function nextNo() {
  const pre = 'TRX-' + todayStr().replace(/-/g, '') + '-', idx = Math.max(0, D.karyawan.findIndex(k => k.ID === D.user.id)), L = String.fromCharCode(65 + (idx % 26));
  let mx = 0;
  D.transaksi.forEach(t => { if (t.No.startsWith(pre + L)) mx = Math.max(mx, Number(t.No.slice(pre.length + 1)) || 0); });
  return pre + L + pad(mx + 1, 3);
}

PAGES.kasir = {
  render() {
    loadCart();
    const f = S.ui.ks;
    $('#pg-kasir').innerHTML =
      '<div class="pos"><div class="pos-cat">' + editBanner() + '<div id="billBar"></div>' +
      '<div class="row between wrap" style="gap:8px"><div class="muted sm"><span class="mono">' + nextNo() + '</span> • Kasir: <b>' + esc(D.user.nama) + '</b></div>' + pill(isOffline() ? 'warn' : 'ok', isOffline() ? 'OFFLINE' : 'ONLINE', true) + '</div>' +
      '<div class="row" style="gap:8px"><div class="search grow"><span class="ico-s">' + ic('upc-scan') + '</span><input class="input" id="ksSearch" data-i="ksq" data-enter="ksEnter" placeholder="Scan barcode atau ketik SKU / nama material…" value="' + esc(f.q) + '" autocomplete="off" inputmode="search"><kbd class="hide-m">F2</kbd></div></div>' +
      '<div class="chips" id="ksChips"></div><div class="tiles" id="ksTiles"></div></div>' +
      '<aside class="cart d" id="cartPanel"></aside></div>';
    PAGES.kasir.update();
  },
  update() {
    if (!$('#ksTiles')) return PAGES.kasir.render();
    const f = S.ui.ks, q = f.q.toLowerCase().trim(), kats = [...new Set(D.barang.map(b => b.Kategori))].sort();
    $('#ksChips').innerHTML = '<button class="fchip ' + (!f.kat ? 'on' : '') + '" data-a="kskat" data-k="">Semua <span class="n">' + D.barang.length + '</span></button>' + kats.map(k => '<button class="fchip ' + (f.kat === k ? 'on' : '') + '" data-a="kskat" data-k="' + esc(k) + '">' + esc(k) + '</button>').join('');
    let rows = D.barang.filter(b => (!f.kat || b.Kategori === f.kat) && (!q || q.split(/\s+/).every(w => (b.Nama + ' ' + b.Kode + ' ' + b.Barcode).toLowerCase().includes(w))));
    rows = by(rows, b => (b.Stok <= 0 ? 1 : 0) + b.Nama.toLowerCase());
    const sl = rows.slice(0, f.limit);
    $('#ksTiles').innerHTML = sl.map(b => {
      const qn = cartQty(b.ID), st = barangStatus(b), kv = hasKonv(b), inCart = CART.items.some(i => i.id === b.ID);
      const act = st === 'habis' ? '<button class="btn sm dis" disabled>Habis</button>' : kv ? '<button class="btn primary sm" data-a="cadd" data-id="' + b.ID + '">' + ic('layers') + (inCart ? ' Tambah Lagi' : ' Pilih Satuan') + '</button>' : qn ? '<div class="stepper" data-a="noop"><button data-a="cdec" data-id="' + b.ID + '" aria-label="Kurangi">−</button><input value="' + qf(qn) + '" data-c="cqty" data-id="' + b.ID + '" inputmode="decimal"><button class="p" data-a="cinc" data-id="' + b.ID + '" aria-label="Tambah">+</button></div>' : '<button class="btn primary sm" data-a="cadd" data-id="' + b.ID + '">' + ic('plus-lg') + ' Tambah</button>';
      return '<div class="tile ' + (st === 'habis' ? 'out' : '') + '" data-a="cadd" data-id="' + b.ID + '" role="button" tabindex="0">' +
        (inCart && st !== 'habis' ? '<span class="qtybadge hide-m">' + (kv ? ic('check-lg') : qf(qn)) + '</span>' : '') +
        (fotoSrc(b) ? fotoThumb(b, 'item-ic') : '<span class="item-ic show-m-flex">' + ic('box-seam') + '</span>') +
        '<div class="grow col" style="gap:4px"><div class="row" style="gap:6px;flex-wrap:wrap"><span class="mono faint">' + esc(b.Kode) + '</span>' + (st === 'habis' ? pill('bad', 'Habis') : st === 'menipis' ? pill('warn', 'Menipis • ' + qf(b.Stok) + ' ' + b.Satuan) : '<span class="pill mute">' + qf(b.Stok) + ' ' + esc(b.Satuan) + '</span>') + '</div>' +
        '<div class="nm">' + esc(b.Nama) + '</div><div class="pr">' + rp(b.HargaJual) + ' <small>/ ' + esc(b.Satuan.toLowerCase()) + '</small></div></div>' +
        '<div class="tile-act" data-a="noop">' + act + '</div></div>';
    }).join('') + (rows.length > f.limit ? '<button class="btn" style="grid-column:1/-1" data-a="ksmore">Tampilkan lebih banyak (' + (rows.length - f.limit) + ' lagi)</button>' : '') + (!rows.length ? '<div style="grid-column:1/-1">' + emptyBox('search', 'Tidak ada barang cocok.') + '</div>' : '');
    renderCart();
  }
};

function cartHTML() {
  const T = cartTotals();
  const lines = CART.items.map(ci => {
    const b = IX.barang.get(ci.id), k = ciKey(ci), hg = ciHarga(ci, b), g = Math.round(ci.qty * hg), dsc = Math.min(ci.diskon || 0, g), nm = ciName(ci, b), ka = esc(k);
    const ul = unitList(b).map(u => u.n);
    if (!ul.includes(nm)) ul.push(nm);
    const unitUI = ul.length > 1 ? '<select class="select" style="height:26px;padding:0 6px;font-size:12px;width:auto;max-width:130px;display:inline-block" data-c="csat" data-k="' + ka + '">' + ul.map(n => '<option value="' + esc(n === b.Satuan ? '' : n) + '" ' + (n === nm ? 'selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' : esc(nm);
    return '<div class="line"><div><div class="bold" style="line-height:18px">' + esc(b.Nama) + '</div><div class="sm muted num">' + rp(hg) + ' / ' + unitUI + (ciIsi(ci) !== 1 ? ' <span class="faint">(= ' + qf(ciIsi(ci)) + ' ' + esc(b.Satuan) + ')</span>' : '') + (needBase(ci.id) > availStok(b) ? ' • <span class="bad-t">stok ' + qf(availStok(b)) + ' ' + esc(b.Satuan) + '</span>' : '') + '</div>' + (dsc ? '<div class="sm bad-t">Diskon -' + rp(dsc) + '</div>' : '') + '</div><div class="r bold num">' + rp(g - dsc) + '</div>' +
      '<div class="row" style="gap:6px"><div class="stepper sm"><button data-a="cdec" data-k="' + ka + '">−</button><input value="' + qf(ci.qty) + '" data-c="cqty" data-k="' + ka + '" inputmode="decimal"><button class="p" data-a="cinc" data-k="' + ka + '">+</button></div><button class="btn sm ghost" data-a="cdisc" data-k="' + ka + '" title="Diskon item">' + ic('percent') + '</button></div><div class="r"><button class="btn sm ghost" data-a="cdel" data-k="' + ka + '" style="color:var(--bad)" aria-label="Hapus">' + ic('trash') + '</button></div></div>';
  }).join('');
  return '<div class="cart-h"><div class="row between"><h3 style="font-size:16px">Keranjang Aktif <span class="muted" style="font-weight:500">(' + T.n + ' item)</span></h3>' + (T.n ? '<button class="btn sm ghost" data-a="cclear" style="color:var(--bad)">Kosongkan</button>' : '') + '</div>' +
    '<div class="row mt-8" style="gap:8px"><select class="select" data-c="cpel" aria-label="Pelanggan"><option value="">Umum (Pelanggan Walk-in)</option>' + by(D.pelanggan, p => p.Nama.toLowerCase()).map(p => '<option value="' + p.ID + '" ' + (CART.pel === p.ID ? 'selected' : '') + '>' + esc(p.Nama) + '</option>').join('') + '</select><button class="btn icon" data-a="pelnew" aria-label="Pelanggan baru">' + ic('person-plus') + '</button></div></div>' +
    '<div class="cart-b">' + (lines || '<div class="empty">' + ic('cart') + '<div>Keranjang kosong.<br><span class="sm">Pilih barang untuk memulai transaksi.</span></div></div>') + '</div>' +
    '<div class="cart-f"><div class="kv"><span>Subtotal</span><b class="num">' + rp(T.sub) + '</b></div>' +
    '<div class="row" style="gap:8px"><span class="muted grow sm">Diskon transaksi</span><div class="tabs" style="padding:2px"><button class="tab ' + (CART.dt === 'Rp' ? 'on' : '') + '" style="height:30px;padding:0 10px" data-a="cdt" data-t="Rp">Rp</button><button class="tab ' + (CART.dt === '%' ? 'on' : '') + '" style="height:30px;padding:0 10px" data-a="cdt" data-t="%">%</button></div><input class="input num" style="width:104px;height:36px" data-c="cdv" inputmode="numeric" value="' + (CART.dv ? nf(CART.dv) : '') + '" placeholder="0"></div>' +
    '<div class="row" style="gap:8px"><span class="muted grow sm">PPN (%)</span><input class="input num" style="width:104px;height:36px" data-c="cppn" inputmode="decimal" value="' + (CART.ppn ? String(CART.ppn).replace('.', ',') : '') + '" placeholder="0">' + (T.ppn ? '<b class="num sm" style="min-width:72px;text-align:right">+' + rp(T.ppn) + '</b>' : '') + '</div>' +
    '<div class="row" style="gap:8px"><span class="muted grow sm">Biaya pengiriman</span><input class="input num" style="width:104px;height:36px" data-c="cong" inputmode="numeric" value="' + (CART.ongkir ? nf(CART.ongkir) : '') + '" placeholder="0"></div>' +
    '<div class="row between" style="align-items:flex-end"><span class="muted">Total tagihan</span><span class="total">' + rp(T.total) + '</span></div>' +
    '<button class="btn primary lg block" data-a="cpay" ' + (T.n ? '' : 'disabled') + '>' + ic('credit-card') + ' Bayar <span class="num">' + (T.n ? rp(T.total) : '') + '</span></button>' +
    '<div class="faint sm c">' + ic('percent') + ' Diskon grosir &amp; opsi tempo/piutang tersedia di kasir</div></div>';
}

function renderCart() {
  const p = $('#cartPanel'), sh = $('#cartSheet');
  if (p) p.innerHTML = cartHTML();
  if (sh) sh.innerHTML = cartHTML();
  renderCartBar();
  renderBills();
}
function renderCartBar() {
  const b = $('#cartbar');
  if (!b) return;
  if (S.page !== 'kasir' || !CART.items.length || !D) { b.style.display = 'none'; return; }
  const T = cartTotals();
  b.style.display = '';
  b.innerHTML = '<button class="row grow" style="gap:12px;text-align:left;color:#fff" data-a="cartsheet"><span class="logo-tile" style="background:rgba(255,255,255,.18);width:42px;height:42px;position:relative">' + ic('cart3') + '<span style="position:absolute;top:-6px;right:-6px;background:var(--bad);border-radius:10px;min-width:20px;height:20px;font-size:11px;display:grid;place-items:center;font-weight:700">' + T.n + '</span></span><span><span class="sm" style="opacity:.85;display:block">Keranjang (' + T.n + ' Item)</span><b class="num" style="font-size:18px">' + rp(T.total) + '</b></span></button><button class="btn lg" style="background:#fff;color:#2563EB;border:0" data-a="cpay">Bayar ' + ic('arrow-right') + '</button>';
}
ACT.noop = () => { };
ACT.cartsheet = () => { openModal({ title: '', body: '<aside class="cart" id="cartSheet" style="position:static;max-height:none;border:0">' + cartHTML() + '</aside>', cls: 'nopad', focus: false }); };
function cartChanged() { saveCart(); renderCart(); const t = $('#ksTiles'); if (t) PAGES.kasir.update(); }
function cartAdd(id, sat, qty) {
  const b = IX.barang.get(id);
  if (!b) return false;
  const u = unitOf(b, sat), name = u.i === 1 ? '' : u.n, k = name ? id + '~' + name : id, c = findLine(k), add = qty || 1;
  if (r4(needBase(id) + add * u.i) > availStok(b)) { toast('Stok ' + b.Nama + ' hanya ' + qf(availStok(b)) + ' ' + b.Satuan + '.', 'warn'); return false; }
  if (c) c.qty = r4(c.qty + add);
  else CART.items.push({ id, qty: add, diskon: 0, sat: name, isi: u.i });
  return true;
}
ACT.cadd = d => { const b = IX.barang.get(d.id); if (!b || availStok(b) <= 0) return; if (hasKonv(b) && !d.base) return unitPicker(b); if (cartAdd(d.id, '', 1)) cartChanged(); };
ACT.cinc = d => { const c = findLine(ckey(d)); if (!c) return ACT.cadd(d); const b = IX.barang.get(c.id); if (r4(needBase(c.id) + ciIsi(c)) > availStok(b)) return toast('Stok tidak mencukupi.', 'warn'); c.qty = r4(c.qty + 1); cartChanged(); };
ACT.cdec = d => { const c = findLine(ckey(d)); if (!c) return; c.qty = r4(c.qty - 1); if (c.qty <= 0) CART.items = CART.items.filter(i => i !== c); cartChanged(); };
ACT.cdel = d => { const c = findLine(ckey(d)); CART.items = CART.items.filter(i => i !== c); cartChanged(); };
ACT.cclear = async () => { if (await confirmBox('Kosongkan seluruh keranjang?', 'Kosongkan', true)) { CART.items = []; CART.dv = 0; cartChanged(); } };
CHG.cqty = (v, el) => {
  const q = Number(String(v).replace(',', '.')), c = findLine(el.dataset.k || el.dataset.id);
  if (!c) return cartChanged();
  const b = IX.barang.get(c.id);
  if (!(q > 0)) { CART.items = CART.items.filter(i => i !== c); return cartChanged(); }
  if (r4(needBase(c.id) - c.qty * ciIsi(c) + q * ciIsi(c)) > availStok(b)) { toast('Stok tidak mencukupi.', 'warn'); return cartChanged(); }
  c.qty = q;
  cartChanged();
};
CHG.csat = (v, el) => {
  const c = findLine(el.dataset.k);
  if (!c) return;
  const b = IX.barang.get(c.id), u = unitOf(b, v), name = u.i === 1 ? '' : u.n;
  if (r4(needBase(c.id) - c.qty * ciIsi(c) + c.qty * u.i) > availStok(b)) { toast('Stok tidak mencukupi.', 'warn'); return cartChanged(); }
  const ex = findLine(name ? c.id + '~' + name : c.id);
  if (ex && ex !== c) { ex.qty = r4(ex.qty + c.qty); CART.items = CART.items.filter(i => i !== c); }
  else { c.sat = name; c.isi = u.i; delete c.harga; }
  cartChanged();
};
function unitPicker(b) {
  const inC = u => { const n = u.i === 1 ? '' : u.n, c = findLine(n ? b.ID + '~' + n : b.ID); return c ? c.qty : 0; };
  openModal({
    title: 'Pilih Satuan', sub: esc(b.Nama) + ' • stok ' + qf(availStok(b)) + ' ' + esc(b.Satuan), size: 'sm',
    body: '<div class="col" style="gap:8px">' + unitList(b).map(u => '<button class="btn block lg" style="justify-content:space-between;height:auto;min-height:52px;padding:10px 14px" data-a="cunit" data-id="' + b.ID + '" data-sat="' + esc(u.i === 1 ? '' : u.n) + '"><span style="text-align:left"><b>' + esc(u.n) + '</b>' + (u.i !== 1 ? '<span class="sm muted" style="display:block;font-weight:400">= ' + qf(u.i) + ' ' + esc(b.Satuan) + '</span>' : '<span class="sm muted" style="display:block;font-weight:400">Satuan dasar</span>') + '</span><span class="num bold">' + rp(u.h) + (inC(u) ? '<span class="sm ok-t" style="display:block;font-weight:500">di keranjang: ' + qf(inC(u)) + '</span>' : '') + '</span></button>').join('') + '</div>',
    footer: '<button class="btn" data-a="mclose">Tutup</button>'
  });
}
ACT.cunit = d => { if (cartAdd(d.id, d.sat || '', 1)) { cartChanged(); closeModal(); } };
CHG.cpel = v => { CART.pel = v; saveCart(); renderBills(); };
CHG.cdv = v => { CART.dv = Number(String(v).replace(/\D/g, '')) || 0; if (CART.dt === '%') CART.dv = Math.min(100, CART.dv); cartChanged(); };
CHG.cppn = v => { const n = parseFloat(String(v).replace(',', '.')); CART.ppn = isFinite(n) ? Math.min(100, Math.max(0, Math.round(n * 100) / 100)) : 0; cartChanged(); };
CHG.cong = v => { CART.ongkir = Number(String(v).replace(/\D/g, '')) || 0; cartChanged(); };
ACT.cdt = d => { CART.dt = d.t; CART.dv = 0; cartChanged(); };
ACT.cdisc = async d => {
  const c = findLine(ckey(d)), b = c && IX.barang.get(c.id);
  if (!c) return;
  const v = await promptBox('Diskon item', 'Potongan harga untuk ' + b.Nama + ' (Rp)', { type: 'number', val: c.diskon || '', ph: '0' });
  if (v === null) return;
  c.diskon = Math.max(0, Number(v) || 0);
  cartChanged();
};
INP.ksq = debounce(v => { S.ui.ks.q = v; S.ui.ks.limit = 60; PAGES.kasir.update(); }, 90);
ACT.kskat = d => { S.ui.ks.kat = d.k; S.ui.ks.limit = 60; PAGES.kasir.update(); };
ACT.ksmore = () => { S.ui.ks.limit += 60; PAGES.kasir.update(); };
ACT.ksEnter = (d, el) => {
  const q = el.value.trim().toLowerCase();
  if (!q) return;
  const hit = D.barang.find(b => b.Barcode && b.Barcode.toLowerCase() === q) || D.barang.find(b => b.Kode.toLowerCase() === q);
  if (hit) { ACT.cadd({ id: hit.ID, base: '1' }); el.value = ''; S.ui.ks.q = ''; PAGES.kasir.update(); toast(hit.Nama + ' ditambahkan'); }
  else {
    const r = D.barang.filter(b => b.Nama.toLowerCase().includes(q));
    if (r.length === 1) { ACT.cadd({ id: r[0].ID, base: '1' }); el.value = ''; S.ui.ks.q = ''; PAGES.kasir.update(); }
    else toast('Tidak ada barcode/kode yang sama persis.', 'warn');
  }
};
ACT.pelnew = () => pelangganModal(null, p => { CART.pel = p.ID; saveCart(); renderCart(); });
function pelangganModal(p, cb) {
  const o = p || { ID: '', Nama: '', WhatsApp: '', Alamat: '', Catatan: '', Tipe: 'Eceran' };
  const m = openModal({
    title: p ? 'Edit Pelanggan' : 'Pelanggan Baru',
    body: '<div class="form-grid"><div class="field full"><label class="req">Nama</label><input class="input" name="Nama" value="' + esc(o.Nama) + '"></div><div class="field"><label>Nomor WhatsApp</label><input class="input num" name="WhatsApp" inputmode="tel" placeholder="08xxxxxxxxxx" value="' + esc(o.WhatsApp) + '"></div><div class="field"><label>Tipe</label><select class="select" name="Tipe">' + ['Eceran', 'Kontraktor', 'Proyek', 'Toko'].map(t => '<option ' + (o.Tipe === t ? 'selected' : '') + '>' + t + '</option>').join('') + '</select></div><div class="field full"><label>Alamat / catatan</label><input class="input" name="Alamat" value="' + esc(o.Alamat) + '"></div></div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="plSave">Simpan</button>'
  });
  $('#plSave', m.el).addEventListener('click', () => {
    if (!val(m.el, 'Nama')) return toast('Nama wajib diisi.', 'bad');
    const rec = { ID: o.ID || uid(), Nama: val(m.el, 'Nama'), WhatsApp: val(m.el, 'WhatsApp'), Alamat: val(m.el, 'Alamat'), Catatan: o.Catatan, Tipe: val(m.el, 'Tipe') };
    closeModal(m.id);
    mutate('pelanggan.save', { pelanggan: rec }, () => { const i = D.pelanggan.findIndex(x => x.ID === rec.ID); if (i >= 0) D.pelanggan[i] = rec; else D.pelanggan.push(rec); });
    if (cb) cb(rec);
  });
}

// Pembayaran Kasir
let PAY = null;
function payCalc() {
  const T = PAY.T, due = T.total;
  let bayar = 0, kemb = 0, ok = false, msg = '', sisa = 0;
  if (PAY.metode === 'Tunai') { bayar = PAY.tunai; kemb = Math.max(0, bayar - due); ok = bayar >= due; msg = ok ? '' : 'Uang diterima kurang ' + rp(due - bayar); }
  else if (PAY.metode === 'Transfer') { bayar = due; ok = true; }
  else if (PAY.metode === 'Kombinasi') { bayar = PAY.tunai + PAY.transfer; kemb = Math.max(0, bayar - due); ok = bayar >= due && PAY.transfer <= due && PAY.transfer > 0 && PAY.tunai > 0; msg = bayar < due ? 'Masih kurang ' + rp(due - bayar) : (!PAY.tunai || !PAY.transfer ? 'Isi nominal tunai dan transfer' : (PAY.transfer > due ? 'Transfer melebihi total' : '')); }
  else { bayar = Math.min(PAY.dp, due); sisa = due - bayar; ok = !!(PAY.pel && sisa > 0 && PAY.tempo); msg = !PAY.pel ? 'Pilih pelanggan terdaftar untuk transaksi tempo' : sisa <= 0 ? 'DP harus lebih kecil dari total' : !PAY.tempo ? 'Isi tanggal jatuh tempo' : ''; }
  return { bayar, kemb, ok, msg, sisa };
}
function payTrx() {
  const c = payCalc(), T = PAY.T, pel = PAY.pel ? IX.pel.get(PAY.pel) : null;
  const items = CART.items.map(ci => {
    const b = IX.barang.get(ci.id), hg = ciHarga(ci, b), g = Math.round(ci.qty * hg), d = Math.min(ci.diskon || 0, g);
    return { BarangID: b.ID, Nama: b.Nama, Satuan: ciName(ci, b), Qty: ci.qty, HargaSatuan: hg, Isi: ciIsi(ci), Diskon: d, Subtotal: g - d };
  });
  return { No: PAY.no, Tanggal: isoNow(), PelangganID: pel ? pel.ID : '', PelangganNama: pel ? pel.Nama : 'Umum (Walk-in)', Subtotal: T.sub, Diskon: T.dsc, Ongkir: T.ong, PPNPersen: T.ppnP, PPN: T.ppn, Total: T.total, Bayar: c.bayar, Kembalian: c.kemb, Metode: PAY.metode, Kasir: D.user.nama, KasirEmail: D.user.email, Status: c.sisa > 0 ? 'Piutang' : 'Selesai', Catatan: PAY.note || '', ClientID: PAY.cid, Shift: curShift(), TempoTanggal: PAY.metode === 'Tempo' ? PAY.tempo : '', items, _tunai: PAY.metode === 'Kombinasi' ? PAY.tunai : null, _transfer: PAY.metode === 'Kombinasi' ? PAY.transfer : null };
}
ACT.cpay = () => {
  if (!CART.items.length) return toast('Keranjang masih kosong.', 'warn');
  const bad = stockOver();
  if (bad) return toast('Stok ' + bad.Nama + ' tidak mencukupi.', 'bad');
  const T = cartTotals(), pel = CART.pel ? IX.pel.get(CART.pel) : null;
  const ed = CART.edit || null, edT = ed ? findTrx(ed.no) : null;
  if (ed && (!edT || edT.Status === 'Batal' || edT.Status === 'Menunggu')) { CART.edit = null; saveCart(); return toast('Transaksi ini tidak dapat diedit lagi.', 'bad'); }
  PAY = { T, metode: ed ? ed.metode : 'Tunai', tunai: ed && ed.metode === 'Tunai' ? ed.bayar : 0, transfer: 0, dp: ed && ed.metode === 'Tempo' ? ed.bayar : 0, tempo: (ed && ed.tempo) || addDays(todayStr(), 30), titipan: false, pel: CART.pel, wa: pel ? pel.WhatsApp : '', note: ed ? (ed.catatan || '') : '', no: ed ? ed.no : nextNo(), cid: uid(), saved: null, edit: ed, alasan: '' };
  while (MODALS.length) closeModal();
  const m = openModal({
    title: PAY.edit ? 'Simpan Perubahan Transaksi' : 'Selesaikan Pembayaran & Terbitkan Struk',
    sub: '<span class="mono">' + PAY.no + '</span> • Kasir: <b>' + esc(D.user.nama) + '</b> • ' + fmtDL(todayStr()),
    size: 'lg', cls: 'nopad',
    body: '<div class="pay-grid"><div class="pay-l" id="payL"></div><div class="pay-r"><div class="row between"><span class="muted sm bold" style="letter-spacing:.06em">PRATINJAU NOTA TERMAL <span id="rcMm">(' + rcPaper() + ' MM)</span></span><span id="payStatus">' + pill('info', 'Siap Cetak') + '</span></div><div id="payRc"></div></div></div>',
    sticky: true, focus: false, onClose: () => { PAY = null; }
  });
  PAY.m = m;
  payRender();
  payPreview();
};
function payRender() {
  const T = PAY.T, L = $('#payL');
  if (!L) return;
  if (PAY.saved) {
    const t = PAY.saved;
    L.innerHTML = '<div class="change"><div class="row" style="gap:12px">' + ic('check-circle-fill') + '<div><div>Transaksi tersimpan</div><div class="sm" style="font-weight:500">' + esc(t.No) + ' • ' + (t.Status === 'Piutang' ? 'Piutang tercatat' : 'Lunas') + '</div></div></div>' + (t.Kembalian > 0 ? '<div class="v">' + rp(t.Kembalian) + '</div>' : '') + '</div>' + (t.Kembalian > 0 ? '<div class="sm muted c" style="margin-top:-6px">Kembalian untuk pelanggan</div>' : '') + shareRow(t, PAY.wa) + '<div class="row mt-16" style="gap:8px;margin-top:auto"><button class="btn block lg primary" data-a="payNew">' + ic('plus-lg') + ' Transaksi Baru</button></div>';
    return;
  }
  const quick = (() => { const q = [T.total], steps = [10000, 50000, 100000]; steps.forEach(s => { const v = Math.ceil(T.total / s) * s; if (!q.includes(v)) q.push(v); }); const v2 = Math.ceil(T.total / 100000) * 100000 + 100000; if (!q.includes(v2) && q.length < 5) q.push(v2); return q.slice(0, 5); })();
  L.innerHTML = '<div class="totalbox"><div><div class="muted sm bold" style="letter-spacing:.06em">TOTAL TAGIHAN BERSIH</div><div class="sm muted">' + T.n + ' item' + (T.dsc ? ' • diskon ' + rp(T.dsc) : '') + (T.ppn ? ' • PPN ' + rp(T.ppn) : '') + (T.ong ? ' • kirim ' + rp(T.ong) : '') + '</div></div><div class="v">' + rp(T.total) + '</div></div>' +
    '<div><div class="muted sm bold mb-12" style="letter-spacing:.06em;margin-bottom:6px">METODE PEMBAYARAN</div><div class="method">' + [['Tunai', 'cash-coin', 'Tunai'], ['Transfer', 'bank', 'Transfer'], ['Tempo', 'credit-card-2-front', 'Tempo'], ['Kombinasi', 'shuffle', 'Kombinasi']].map(m => '<button class="' + (PAY.metode === m[0] ? 'on' : '') + '" data-a="paym" data-m="' + m[0] + '">' + ic(m[1]) + m[2] + '</button>').join('') + '</div></div>' +
    (PAY.metode === 'Tunai' ? '<div class="field"><label>Nominal Uang Diterima <span class="faint">(F8)</span></label><input class="input num" id="payTunai" data-money data-i="payTunai" inputmode="numeric" style="font-size:20px;font-weight:700;height:52px" value="' + (PAY.tunai ? nf(PAY.tunai) : '') + '" placeholder="0"></div><div class="quick">' + quick.map((v, i) => '<button data-a="payq" data-v="' + v + '" class="' + (PAY.tunai === v ? 'on' : '') + '">' + (i === 0 ? 'Uang Pas' : rp(v)) + '</button>').join('') + '</div>' :
      PAY.metode === 'Transfer' ? '<div class="change" style="background:var(--primary-soft);color:var(--primary)"><span>' + ic('bank') + ' Transfer sebesar total tagihan</span><b class="num">' + rp(T.total) + '</b></div><div class="field"><label>Catatan transfer (opsional)</label><input class="input" data-i="payNote" value="' + esc(PAY.note) + '" placeholder="Mis. BCA a.n. Suparman"></div>' :
        PAY.metode === 'Kombinasi' ? '<div class="form-grid"><div class="field"><label>Tunai</label><input class="input num" id="payTunai" data-money data-i="payTunai" inputmode="numeric" value="' + (PAY.tunai ? nf(PAY.tunai) : '') + '" placeholder="0"></div><div class="field"><label>Transfer</label><input class="input num" data-money data-i="payTransfer" inputmode="numeric" value="' + (PAY.transfer ? nf(PAY.transfer) : '') + '" placeholder="0"></div></div>' :
          '<div class="form-grid"><div class="field"><label>Uang muka / DP (opsional)</label><input class="input num" data-money data-i="payDP" inputmode="numeric" value="' + (PAY.dp ? nf(PAY.dp) : '') + '" placeholder="0"></div><div class="field"><label class="req">Jatuh tempo</label><input class="input" type="date" data-c="payTempo" value="' + PAY.tempo + '" min="' + todayStr() + '"></div></div>') +
    '<div id="payChg"></div>' +
    '<div class="field"><label>Pelanggan</label><div class="row" style="gap:8px"><select class="select" data-c="payPel"><option value="">Umum (Pelanggan Walk-in)</option>' + by(D.pelanggan, p => p.Nama.toLowerCase()).map(p => '<option value="' + p.ID + '" ' + (PAY.pel === p.ID ? 'selected' : '') + '>' + esc(p.Nama) + '</option>').join('') + '</select><button class="btn icon" data-a="payPelNew" aria-label="Pelanggan baru">' + ic('person-plus') + '</button></div></div>' +
    (PAY.edit ? '' : '<label class="checkrow"><input type="checkbox" data-c="payTit" ' + (PAY.titipan ? 'checked' : '') + '><span>Tandai sebagai <b>Barang Titipan</b></span></label>') +
    (PAY.edit && !isAdmin() ? '<div class="field"><label class="req">Alasan perubahan (untuk Admin)</label><input class="input" data-i="payAlasan" value="' + esc(PAY.alasan) + '" placeholder="Mis. salah input jumlah"></div>' : '') +
    '<div class="field"><label>Nomor WhatsApp pelanggan (opsional)</label><input class="input num" data-i="payWa" inputmode="tel" placeholder="08xxxxxxxxxx" value="' + esc(PAY.wa) + '"></div>' +
    '<button class="btn primary lg block" id="payGo" data-a="payGo">' + ic('check2-circle') + (PAY.edit ? (isAdmin() ? ' Simpan Perubahan' : ' Kirim Perubahan ke Admin') : ' Simpan & Terbitkan Struk') + '</button>';
  payChg();
}
function payChg() {
  const el = $('#payChg'), goBtn = $('#payGo');
  if (!el || PAY.saved) return;
  const c = payCalc();
  if (PAY.metode === 'Transfer') el.innerHTML = '';
  else if (PAY.metode === 'Tempo') el.innerHTML = '<div class="change ' + (c.ok ? '' : 'bad') + '" style="' + (c.ok ? 'background:var(--warn-bg);color:var(--warn)' : '') + '"><span>' + (c.ok ? 'Tercatat sebagai piutang' : c.msg) + '</span><b class="v">' + rp(c.sisa) + '</b></div>';
  else el.innerHTML = '<div class="change ' + (c.ok ? '' : 'bad') + '"><div><div>' + (c.ok ? 'Kembalian Pelanggan' : (c.msg || 'Masukkan nominal')) + '</div>' + (c.ok ? '<div class="sm" style="font-weight:500">Status: Lunas ' + PAY.metode + '</div>' : '') + '</div><div class="v">' + (c.ok ? rp(c.kemb) : '—') + '</div></div>';
  if (goBtn) goBtn.disabled = !c.ok;
}
const payPreview = debounce(() => { const r = $('#payRc'); if (!r || !PAY) return; const t = PAY.saved || payTrx(); S.tmpTrx = t; r.innerHTML = receiptBlock(t, 'rcImg'); }, 60);
function payUpd() { payChg(); payPreview(); }
INP.payTunai = v => { PAY.tunai = Number(v.replace(/\D/g, '')) || 0; payUpd(); };
INP.payTransfer = v => { PAY.transfer = Number(v.replace(/\D/g, '')) || 0; payUpd(); };
INP.payDP = v => { PAY.dp = Number(v.replace(/\D/g, '')) || 0; payUpd(); };
INP.payWa = v => { PAY.wa = v; };
INP.payNote = v => { PAY.note = v; payPreview(); };
INP.payAlasan = v => { PAY.alasan = v; };
CHG.payTempo = v => { PAY.tempo = v; payUpd(); };
CHG.payTit = (v, el) => { PAY.titipan = el.checked; };
CHG.payPel = v => { PAY.pel = v; CART.pel = v; saveCart(); const pel = v ? IX.pel.get(v) : null; PAY.wa = pel ? pel.WhatsApp : ''; payRender(); payPreview(); };
ACT.payPelNew = () => pelangganModal(null, p => { PAY.pel = p.ID; CART.pel = p.ID; PAY.wa = p.WhatsApp || ''; saveCart(); payRender(); payPreview(); });
ACT.paym = d => { PAY.metode = d.m; if (d.m === 'Transfer') PAY.tunai = 0; payRender(); payPreview(); if (d.m === 'Tunai' || d.m === 'Kombinasi') setTimeout(() => { const i = $('#payTunai'); if (i && innerWidth > 900) i.focus(); }, 20); };
ACT.payq = d => { PAY.tunai = +d.v; payRender(); payPreview(); };
ACT.payNew = () => { closeModal(); S.ui.ks.q = ''; PAGES.kasir.render(); };
ACT.payGo = () => {
  const c = payCalc();
  if (!c.ok || PAY.saved) return;
  if (stockOver()) return toast('Stok tidak mencukupi untuk salah satu barang.', 'bad');
  if (PAY.edit) return payEditGo(c);
  if (PAY.metode === 'Tempo' && !PAY.pel) return toast('Pilih pelanggan terdaftar untuk transaksi tempo.', 'bad');
  const t = payTrx();
  const payload = {
    clientId: PAY.cid, no: t.No,
    items: CART.items.map(ci => ({ id: ci.id, qty: ci.qty, diskon: ci.diskon || 0, sat: ci.sat || '' })),
    diskon: t.Diskon, ongkir: t.Ongkir || 0, ppnPersen: t.PPNPersen || 0,
    metode: t.Metode,
    bayar: t.Metode === 'Tempo' ? t.Bayar : (t.Metode === 'Transfer' ? t.Total : (t.Metode === 'Kombinasi' ? PAY.tunai + PAY.transfer : PAY.tunai)),
    pelangganId: t.PelangganID, pelangganNama: t.PelangganNama, tempoTanggal: t.TempoTanggal,
    titipan: PAY.titipan, catatan: t.Catatan
  };
  t._pending = true;
  mutate('trx.save', payload, () => {
    D.transaksi.unshift(t);
    t.items.forEach(i => { const b = IX.barang.get(i.BarangID); if (b) b.Stok = r4(b.Stok - i.Qty * (i.Isi || 1)); });
    if (t.Status === 'Piutang') D.piutang.push({ ID: 'pt-' + t.ClientID, No: t.No, PelangganID: t.PelangganID, PelangganNama: t.PelangganNama, Tanggal: todayStr(), Jumlah: t.Total, SudahDibayar: t.Bayar, Sisa: t.Total - t.Bayar, JatuhTempo: t.TempoTanggal, Status: t.Bayar > 0 ? 'Sebagian' : 'Belum Lunas', Riwayat: '[]', Catatan: '' });
    if (PAY.titipan) D.titipan.push({ ID: 'tt-' + t.ClientID, PelangganID: t.PelangganID, PelangganNama: t.PelangganNama, Barang: t.items.map(i => i.Nama + ' ×' + i.Qty).join(', '), Jumlah: sum(t.items, i => i.Qty), Satuan: 'item', Tanggal: todayStr(), Status: 'Belum Diambil', Catatan: 'Dari ' + t.No, No: t.No });
  });
  billFinish();
  PAY.saved = t;
  S.tmpTrx = t;
  payRender();
  payPreview();
  const b = $('#payStatus');
  if (b) b.innerHTML = pill('warn', 'Menyinkronkan…', true);
  toast('Transaksi ' + t.No + ' tersimpan.');
};

// ═════════════════════════════════ RIWAYAT ═════════════════════════════════
S.ui.rw = { q: '', preset: 'all', from: todayStr(), to: todayStr(), pel: '', kasir: '', metode: '', status: '', page: 1, per: 8 };
function rwRange() { const f = S.ui.rw, t = todayStr(); return f.preset === 'today' ? [t, t] : f.preset === '7' ? [addDays(t, -6), t] : f.preset === '30' ? [addDays(t, -29), t] : f.preset === 'all' ? ['0000-01-01', '9999-12-31'] : [f.from || '0000-01-01', f.to || '9999-12-31']; }
function rwFiltered(ignoreStatus) {
  const f = S.ui.rw, q = f.q.toLowerCase().trim(), [a, b] = rwRange();
  return D.transaksi.filter(t => {
    const d = t.Tanggal.slice(0, 10);
    return d >= a && d <= b && (!q || (t.No + ' ' + t.PelangganNama + ' ' + (t.items || []).map(i => i.Nama).join(' ')).toLowerCase().includes(q)) && (!f.pel || t.PelangganNama === f.pel) && (!f.kasir || t.Kasir === f.kasir) && (!f.metode || t.Metode === f.metode) && (ignoreStatus || !f.status || t.Status === f.status);
  }).sort((x, y) => y.Tanggal.localeCompare(x.Tanggal));
}
PAGES.riwayat = {
  render() {
    const f = S.ui.rw, pels = [...new Set(D.transaksi.map(t => t.PelangganNama))].sort(), kas = [...new Set(D.transaksi.map(t => t.Kasir))].sort();
    $('#pg-riwayat').innerHTML = '<div class="page-head"><div><h1>Riwayat Transaksi &amp; Laporan Penjualan</h1><p>Arsip seluruh transaksi penjualan langsung, nota tempo proyek, dan rekap mutasi kasir shift berjalan.</p></div><div class="row wrap" style="gap:8px"><button class="btn" data-a="rwExport">' + ic('download') + ' Ekspor CSV/Excel</button><button class="btn hide-m" onclick="window.print()">' + ic('printer') + ' Cetak Rekap Laporan</button></div></div><div id="rwKpi"></div>' +
      '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="rwq" placeholder="Cari No. Transaksi, pelanggan, atau barang…" value="' + esc(f.q) + '" autocomplete="off"></div>' +
      '<select class="select d" data-c="rwpre"><option value="today" ' + (f.preset === 'today' ? 'selected' : '') + '>Hari ini</option><option value="7" ' + (f.preset === '7' ? 'selected' : '') + '>7 hari terakhir</option><option value="30" ' + (f.preset === '30' ? 'selected' : '') + '>30 hari terakhir</option><option value="all" ' + (f.preset === 'all' ? 'selected' : '') + '>Semua yang termuat</option><option value="custom" ' + (f.preset === 'custom' ? 'selected' : '') + '>Pilih tanggal…</option></select>' +
      (f.preset === 'custom' ? '<input class="input d" type="date" data-c="rwfrom" value="' + f.from + '"><input class="input d" type="date" data-c="rwto" value="' + f.to + '">' : '') +
      '<select class="select" data-c="rwpel"><option value="">Semua Pelanggan</option>' + pels.map(p => '<option ' + (f.pel === p ? 'selected' : '') + '>' + esc(p) + '</option>').join('') + '</select>' +
      '<select class="select" data-c="rwkas"><option value="">Semua Kasir</option>' + kas.map(p => '<option ' + (f.kasir === p ? 'selected' : '') + '>' + esc(p) + '</option>').join('') + '</select>' +
      '<select class="select" data-c="rwmet"><option value="">Semua Pembayaran</option>' + ['Tunai', 'Transfer', 'Tempo', 'Kombinasi'].map(p => '<option ' + (f.metode === p ? 'selected' : '') + '>' + p + '</option>').join('') + '</select>' +
      (+CFG('riwayat_hari') > 0 ? '<button class="btn" data-a="rwOlder">' + ic('clock-history') + ' Muat lebih lama</button>' : '') + '</div><div class="chips mb-12" id="rwChips"></div><div class="card flat" id="rwRes"></div><div class="card mt-16 row between wrap" id="rwRecap" style="gap:12px"></div>';
    PAGES.riwayat.update();
  },
  update() {
    if (!$('#rwRes')) return PAGES.riwayat.render();
    const f = S.ui.rw, all = rwFiltered(true), rows = rwFiltered(false), act = all.filter(trxAktif);
    const cnt = s => all.filter(t => t.Status === s).length;
    $('#rwKpi').innerHTML = '<div class="grid g3 mb-16"><div class="kpi" style="min-height:104px"><div class="lb">Total penjualan (rentang dipilih)</div><div class="ic">' + ic('cash-stack') + '</div><div class="v">' + rp(sum(act, t => t.Total)) + '</div></div><div class="kpi" style="min-height:104px"><div class="lb">Jumlah transaksi</div><div class="ic">' + ic('receipt') + '</div><div class="v">' + nf(act.length) + '<small>Nota</small></div><div class="ft">Rata-rata ' + rp(act.length ? sum(act, t => t.Total) / act.length : 0) + ' / nota</div></div><div class="kpi" style="min-height:104px"><div class="lb">Piutang belum lunas</div><div class="ic bad">' + ic('wallet2') + '</div><div class="v bad-t">' + rp(sum(D.piutang.filter(piutangOpen), p => p.Sisa)) + '</div><div class="ft">' + D.piutang.filter(piutangOpen).length + ' proyek / toko aktif</div></div></div>';
    $('#rwChips').innerHTML = [['', 'Semua', all.length], ['Selesai', 'Selesai', cnt('Selesai')], ['Piutang', 'Piutang / Tempo', cnt('Piutang')], ['Menunggu', 'Menunggu Acc', cnt('Menunggu')], ['Batal', 'Void', cnt('Batal')]].map(c => '<button class="fchip ' + (f.status === c[0] ? 'on' : '') + '" data-a="rwst" data-s="' + c[0] + '">' + c[1] + ' <span class="n">(' + c[2] + ')</span></button>').join('');
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages);
    const sl = rows.slice((f.page - 1) * f.per, f.page * f.per), adm = isAdmin();
    $('#rwRes').innerHTML = !rows.length ? emptyBox('receipt', 'Tidak ada transaksi pada filter ini.') :
      '<div class="tbl-wrap hide-m"><table class="tbl"><thead><tr><th>No. Transaksi</th><th>Tanggal &amp; Waktu</th><th>Pelanggan &amp; Item Singkat</th><th class="r">Total</th><th>Metode</th><th>Kasir</th><th>Status</th><th class="c">Aksi</th></tr></thead><tbody>' +
      sl.map(t => '<tr class="' + (t.Status === 'Menunggu' ? 'warnrow' : '') + '"><td style="font-size:12px;white-space:nowrap"><button class="lnk mono" data-a="trxview" data-no="' + esc(t.No) + '">#' + esc(t.No) + '</button></td><td class="num" style="white-space:nowrap">' + fmtD(t.Tanggal) + '<div class="sm muted">' + fmtHM(t.Tanggal) + ' WIB</div></td><td><div class="bold ' + (t.Status === 'Batal' ? 'strike' : '') + '">' + esc(t.PelangganNama) + '</div><div class="sm muted trunc" style="max-width:340px">' + esc((t.items || []).map(i => i.Nama + ' (' + qf(i.Qty) + ')').join(', ')) + (t.Status === 'Batal' ? ' — Dibatalkan' : '') + '</div></td><td class="r ' + (t.Status === 'Batal' ? 'strike' : t.Status === 'Piutang' ? 'primary-t' : '') + '">' + rp(t.Total) + '</td><td>' + (t.Metode === 'Tempo' ? pill('mute', 'Tempo ' + (t.TempoTanggal ? '→ ' + fmtD(t.TempoTanggal) : '')) : pill('mute', t.Metode)) + '</td><td>' + esc(t.Kasir) + '</td><td>' + trxPill(t) + '</td><td class="c" style="white-space:nowrap"><button class="iconbtn" style="display:inline-grid" data-a="trxview" data-no="' + esc(t.No) + '" aria-label="Lihat">' + ic('eye') + '</button>' + (t.Status !== 'Batal' && t.Status !== 'Menunggu' ? '<button class="iconbtn" style="display:inline-grid" data-a="trxchg" data-no="' + esc(t.No) + '" aria-label="Ubah">' + ic(adm ? 'pencil-square' : 'send') + '</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="show-m" style="padding:12px">' + sl.map(t => '<div class="lcard" data-a="trxview" data-no="' + esc(t.No) + '"><div class="row between"><span class="mono primary-t">#' + esc(t.No) + '</span>' + trxPill(t) + '</div><div class="row between top"><div class="grow"><div class="bold ' + (t.Status === 'Batal' ? 'strike' : '') + '">' + esc(t.PelangganNama) + '</div><div class="sm muted">' + fmtD(t.Tanggal) + ' ' + fmtHM(t.Tanggal) + ' • ' + esc(t.Kasir) + ' • ' + esc(t.Metode) + '</div><div class="sm muted trunc">' + esc((t.items || []).map(i => i.Nama).join(', ')) + '</div></div><div class="bold num ' + (t.Status === 'Batal' ? 'strike' : '') + '">' + rp(t.Total) + '</div></div></div>').join('') + '</div>' + pager(rows.length, f.page, f.per, 'rwPage');
    const sh = act.filter(t => t.Shift === curShift() && t.Tanggal.slice(0, 10) === todayStr());
    $('#rwRecap').innerHTML = '<div><div class="sm primary-t bold" style="letter-spacing:.04em">● REKAP OPERASIONAL ' + esc(shiftLabel().toUpperCase()) + '</div><div class="sm muted mt-8">Kas fisik laci: <b class="num" style="color:var(--ink)">' + rp(sum(sh.filter(t => t.Metode !== 'Transfer'), t => t._tunai != null ? t._tunai : t.Bayar - t.Kembalian)) + '</b> &nbsp; Non-tunai: <b class="num" style="color:var(--ink)">' + rp(sum(sh.filter(t => t.Metode === 'Transfer'), t => t.Total) + sum(sh, t => t._transfer || 0)) + '</b> &nbsp; Piutang tempo: <b class="num primary-t">' + rp(sum(sh.filter(t => t.Status === 'Piutang'), t => t.Total - t.Bayar)) + '</b> &nbsp; Total shift: <b class="num" style="color:var(--ink)">' + rp(sum(sh, t => t.Total)) + '</b></div></div><button class="btn primary" data-a="go" data-p="kasir">' + ic('calculator') + ' Buka Kasir Baru</button>';
  }
};
INP.rwq = debounce(v => { S.ui.rw.q = v; S.ui.rw.page = 1; PAGES.riwayat.update(); }, 120);
CHG.rwpre = v => { S.ui.rw.preset = v; S.ui.rw.page = 1; PAGES.riwayat.render(); };
CHG.rwfrom = v => { S.ui.rw.from = v; S.ui.rw.page = 1; PAGES.riwayat.update(); };
CHG.rwto = v => { S.ui.rw.to = v; S.ui.rw.page = 1; PAGES.riwayat.update(); };
CHG.rwpel = v => { S.ui.rw.pel = v; S.ui.rw.page = 1; PAGES.riwayat.update(); };
CHG.rwkas = v => { S.ui.rw.kasir = v; S.ui.rw.page = 1; PAGES.riwayat.update(); };
CHG.rwmet = v => { S.ui.rw.metode = v; S.ui.rw.page = 1; PAGES.riwayat.update(); };
ACT.rwst = d => { S.ui.rw.status = d.s; S.ui.rw.page = 1; PAGES.riwayat.update(); };
ACT.rwPage = d => { S.ui.rw.page = Math.max(1, +d.pg); PAGES.riwayat.update(); window.scrollTo(0, 0); };
ACT.rwExport = () => exportCSV('riwayat_transaksi_' + todayStr() + '.csv', [['No', 'Tanggal', 'Waktu', 'Pelanggan', 'Item', 'Subtotal', 'Diskon', 'Total', 'Bayar', 'Metode', 'Kasir', 'Status']].concat(rwFiltered(false).map(t => [t.No, t.Tanggal.slice(0, 10), fmtHM(t.Tanggal), t.PelangganNama, (t.items || []).map(i => i.Nama + ' x' + i.Qty).join(' | '), t.Subtotal, t.Diskon, t.Total, t.Bayar, t.Metode, t.Kasir, t.Status])));
ACT.rwOlder = async () => {
  const [a] = rwRange(), from = a === '0000-01-01' ? addDays(todayStr(), -120) : addDays(a, -45);
  toast('Memuat transaksi lama…', 'ok', 1200);
  try {
    const rows = await call('trx.range', { from: from < addDays(todayStr(), -400) ? addDays(todayStr(), -400) : from, to: todayStr() });
    const have = new Set(D.transaksi.map(t => t.No));
    let n = 0;
    rows.forEach(t => { if (!have.has(t.No)) { D.transaksi.push(t); n++; } });
    S.ui.rw.preset = 'all';
    PAGES.riwayat.render();
    toast(n + ' transaksi lama dimuat.');
  } catch (e) { toast(e.message, 'bad'); }
};
ACT.trxview = d => {
  const t = findTrx(d.no);
  if (!t) return;
  const pel = t.PelangganID ? IX.pel.get(t.PelangganID) : null;
  const items = '<div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Barang</th><th class="r">Qty</th><th class="r">Harga</th><th class="r">Subtotal</th></tr></thead><tbody>' + t.items.map(i => '<tr><td>' + esc(i.Nama) + (i.Diskon ? '<div class="sm bad-t">Diskon -' + rp(i.Diskon) + '</div>' : '') + '</td><td class="r">' + qf(i.Qty) + ' ' + esc(i.Satuan) + '</td><td class="r">' + nf(i.HargaSatuan) + '</td><td class="r">' + nf(i.Subtotal) + '</td></tr>').join('') + '</tbody></table></div>';
  const kv = (a, b) => '<div class="kv"><span>' + a + '</span><b class="num">' + b + '</b></div>';
  const canChg = t.Status !== 'Batal' && t.Status !== 'Menunggu';
  openModal({
    title: 'Detail ' + t.No, sub: fmtDL(t.Tanggal) + ' ' + fmtHM(t.Tanggal) + ' • ' + esc(t.Kasir), size: 'lg',
    body: '<div class="pay-grid" style="margin:-20px -24px"><div class="pay-l"><div class="row between wrap">' + trxPill(t) + '<span class="muted">' + esc(t.PelangganNama) + '</span></div>' + items + '<div class="col" style="gap:6px">' + kv('Subtotal', rp(t.Subtotal)) + (t.Diskon ? kv('Diskon', '-' + rp(t.Diskon)) : '') + (t.PPN ? kv('PPN ' + String(t.PPNPersen).replace('.', ',') + '%', rp(t.PPN)) : '') + (t.Ongkir ? kv('Biaya pengiriman', rp(t.Ongkir)) : '') + kv('Total', rp(t.Total)) + kv('Metode', esc(t.Metode)) + kv('Dibayar', rp(t.Bayar)) + (t.Kembalian ? kv('Kembalian', rp(t.Kembalian)) : '') + (t.Status === 'Piutang' ? kv('Sisa piutang', '<span class="bad-t">' + rp(t.Total - t.Bayar) + '</span>') : '') + (t.Catatan ? kv('Catatan', esc(t.Catatan)) : '') + '</div>' + shareRow(t, pel ? pel.WhatsApp : '') + '</div><div class="pay-r">' + receiptBlock(t, 'rcImg') + '</div></div>',
    footer: '<button class="btn" data-a="mclose">Tutup</button>' + (canChg ? '<button class="btn ' + (isAdmin() ? 'soft' : 'primary') + '" data-a="trxchg" data-no="' + esc(t.No) + '">' + ic(isAdmin() ? 'pencil-square' : 'send') + (isAdmin() ? ' Ubah / Batalkan' : ' Ajukan Perubahan') + '</button>' : '')
  });
};
ACT.trxchg = d => {
  const t = findTrx(d.no), adm = isAdmin();
  if (!t) return;
  const m = openModal({
    title: adm ? 'Ubah / Batalkan Transaksi' : 'Ajukan Perubahan Transaksi', sub: esc(t.No) + ' • ' + rp(t.Total),
    body: (adm ? '' : '<div class="banner warn" style="margin-bottom:12px;justify-content:flex-start">' + ic('info-circle') + ' <span>Permintaan akan dikirim ke Admin. Perubahan baru berlaku setelah disetujui.</span></div>') +
      '<div class="tabs mb-12"><button class="tab on" data-a="chgk" data-k="Batal">Batalkan (Void)</button><button class="tab" data-a="chgk" data-k="Edit">Edit di Kasir</button><button class="tab" data-a="chgk" data-k="Hapus">' + (adm ? 'Hapus Permanen' : 'Hapus') + '</button></div><input type="hidden" name="kind" value="Batal">' +
      '<p class="muted sm" id="chgHint">Transaksi ditandai batal dan stok barang dikembalikan.</p>' +
      '<div class="field mt-12" id="chgAlasan"><label>' + (adm ? 'Alasan (opsional)' : 'Alasan permintaan') + '</label><input class="input" name="alasan" placeholder="Mis. salah input barang"></div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="chgGo">' + (adm ? 'Terapkan' : 'Kirim ke Admin') + '</button>'
  });
  $('#chgGo', m.el).addEventListener('click', async () => {
    const kind = $('[name=kind]', m.el).value, alasan = val(m.el, 'alasan');
    if (kind === 'Edit') { closeModal(m.id); closeModal(); return ACT.trxedit({ no: t.No }); }
    if (!adm && !alasan) return toast('Isi alasan permintaan.', 'bad');
    if ((kind === 'Hapus' || (adm && kind === 'Batal')) && !(await confirmBox(kind === 'Hapus' ? 'Hapus transaksi <b>' + esc(t.No) + '</b>?' : 'Batalkan transaksi <b>' + esc(t.No) + '</b>? Stok dikembalikan.', adm ? 'Ya, lanjutkan' : 'Ya, ajukan', true))) return;
    closeModal(m.id); closeModal();
    if (adm) mutate('trx.apply', { kind, no: t.No, data: {} }, () => localApplyTrx(kind, t.No, {}));
    else {
      const rid = uid();
      mutate('trx.request', { id: rid, kind, no: t.No, data: {}, alasan }, () => {
        const before = { Status: t.Status, PelangganNama: t.PelangganNama, Metode: t.Metode, Catatan: t.Catatan, PelangganID: t.PelangganID };
        D.persetujuan.push({ ID: rid, Jenis: 'Transaksi:' + kind, Target: t.No, DataSebelum: JSON.stringify(before), DataSesudah: JSON.stringify({ _statusSebelum: t.Status }), Pengaju: D.user.nama, PengajuEmail: D.user.email, Tanggal: isoNow(), Status: 'Menunggu', Alasan: alasan, Diputuskan: '' });
        t.Status = 'Menunggu';
      });
    }
    toast(adm ? 'Perubahan diterapkan.' : 'Permintaan dikirim ke Admin.');
  });
};
ACT.chgk = (d, el) => {
  const m = el.closest('.modal');
  $$('.tab', m).forEach(x => x.classList.toggle('on', x === el));
  $('[name=kind]', m).value = d.k;
  $('#chgAlasan', m).classList.toggle('hide', d.k === 'Edit');
  $('#chgGo', m).textContent = d.k === 'Edit' ? 'Buka di Kasir' : (isAdmin() ? 'Terapkan' : 'Kirim ke Admin');
  $('#chgHint', m).textContent = d.k === 'Batal' ? 'Transaksi ditandai batal dan stok barang dikembalikan.' : d.k === 'Hapus' ? 'Transaksi dihapus dari catatan, stok dikembalikan.' : 'Transaksi dimuat ke menu Kasir untuk diedit penuh.';
};
function localApplyTrx(kind, no, data) {
  const t = D.transaksi.find(x => x.No === no);
  if (!t) return;
  const back = () => { if (t.Status !== 'Batal') t.items.forEach(i => { const b = IX.barang.get(i.BarangID); if (b) b.Stok = r4(b.Stok + i.Qty * (i.Isi || 1)); }); };
  if (kind === 'Batal') { back(); t.Status = 'Batal'; D.piutang.forEach(p => { if (p.No === no) { p.Status = 'Batal'; p.Sisa = 0; } }); }
  else if (kind === 'Hapus') { back(); D.transaksi = D.transaksi.filter(x => x.No !== no); D.piutang = D.piutang.filter(p => p.No !== no); D.titipan = D.titipan.filter(p => p.No !== no); }
  else if (kind === 'Edit' && data && Array.isArray(data.items)) localEditTrx(t, data);
  else if (kind === 'Edit') { ['PelangganID', 'PelangganNama', 'Metode', 'Catatan'].forEach(f => { if (data[f] !== undefined) t[f] = data[f]; }); if (t.Status === 'Menunggu') t.Status = data._statusSebelum || 'Selesai'; }
}
