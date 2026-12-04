/* ============================================================================
   TB. KIAN JAYA — api.js (Pure REST Fetch + Scale Turbo + SWR + Offline Queue)
   Aturan CORS Wajib (gas-pro-api):
   - POST SELALU memakai Content-Type: text/plain;charset=utf-8 (tanpa preflight)
   - Deduplikasi request read in-flight + _writeEpoch
   - AbortController timeout + retry read otomatis + reqId idempoten untuk write
   ============================================================================ */
'use strict';

function gasUrl() {
  const override = store.get('kb_v2_gas_url_override', '');
  if (override && /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(override)) return override;
  return (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) || '';
}

function isGasConfigured() {
  const u = gasUrl();
  return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u) && !u.includes('MASUKKAN_DEPLOYMENT_ID');
}

const _inflight = {};
let _writeEpoch = 0;

function isReadAction(aksi) {
  return /^(bootstrap|sync\.|trx\.range|stok\.laporan|notif\.list|crm\.list|struk\.list|struk\.semua|struk\.detail|printer\.get|rahasia\.status|migrasi\.pindai|auth\.config|batch)/i.test(aksi);
}

async function rawFetchPost(action, data, opts) {
  opts = opts || {};
  const url = gasUrl();
  if (!isGasConfigured()) {
    throw Object.assign(new Error('GAS_URL belum diisi di js/config.js.'), { net: true, noUrl: true });
  }
  const timeoutMs = opts.timeout || (isReadAction(action) ? 25000 : 90000);
  const reqId = opts.reqId || (!isReadAction(action) ? uid() : '');

  const ctrl = new AbortController();
  const tm = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    const res = await fetch(url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB text/plain agar bebas CORS preflight
      body: JSON.stringify({
        action: action,
        token: getToken() || '',
        reqId: reqId,
        data: data || {}
      }),
      signal: ctrl.signal
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch (e) { throw Object.assign(new Error('Respons server bukan JSON yang valid.'), { net: true }); }
    Perf.record(action, performance.now() - t0, json.ms);
    if (!json.success) {
      throw Object.assign(new Error(json.message || 'Terjadi kesalahan server.'), { code: json.code || 'ERR' });
    }
    return json.data;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw Object.assign(new Error('Koneksi timeout (' + Math.round(timeoutMs / 1000) + ' dtk).'), { net: true });
    }
    if (!err.code && !err.net) err.net = true;
    throw err;
  } finally {
    clearTimeout(tm);
  }
}

async function call(aksi, payload, opts) {
  opts = opts || {};
  if (!isReadAction(aksi)) {
    _writeEpoch++;
    const reqId = opts.reqId || uid();
    let lastErr;
    const maxTry = opts.retry === false ? 1 : 2;
    for (let i = 0; i < maxTry; i++) {
      try {
        return await rawFetchPost(aksi, payload, Object.assign({}, opts, { reqId }));
      } catch (err) {
        lastErr = err;
        if (!err.net || i === maxTry - 1) throw err;
        await sleep(800 * (i + 1));
      }
    }
    throw lastErr;
  }

  const key = _writeEpoch + '|' + aksi + '|' + JSON.stringify(payload || {});
  if (_inflight[key]) return _inflight[key];

  const p = (async () => {
    let lastErr;
    for (let i = 0; i < 3; i++) {
      try {
        return await rawFetchPost(aksi, payload, opts);
      } catch (err) {
        lastErr = err;
        if (!err.net || err.noUrl || i === 2) throw err;
        await sleep(600 * Math.pow(2, i));
      }
    }
    throw lastErr;
  })();

  _inflight[key] = p;
  p.then(() => delete _inflight[key], () => delete _inflight[key]);
  return p;
}

async function callGetPublic(action, params) {
  if (!isGasConfigured()) throw new Error('GAS_URL belum diatur.');
  const qs = new URLSearchParams(Object.assign({ action: action }, params || {}));
  const res = await fetch(gasUrl() + '?' + qs.toString(), { method: 'GET', redirect: 'follow' });
  return await res.json();
}

// ───────────────────── Antrean Offline & Sinkronisasi Optimistik ─────────────────────
const Q = { items: store.get(STORE_VER + 'q', []), busy: false, fails: 0 };
let NET_OFF = false;
function setOffline(v) { if (NET_OFF !== v) { NET_OFF = v; setSync(); } }
function isOffline() { return NET_OFF || Q.fails > 0 || (typeof navigator !== 'undefined' && navigator.onLine === false); }
const saveQ = () => store.set(STORE_VER + 'q', Q.items);

function setSync() {
  const n = Q.items.length, err = Q.fails > 2, cls = err ? 'err' : n ? 'pend' : '';
  const txt = err ? 'Offline • ' + n + ' antre' : n ? 'Menyinkronkan (' + n + ')' : 'Tersinkron';
  ['syncD', 'syncM'].forEach(id => { const el = $('#' + id); if (el) el.className = 'sync ' + cls; });
  let bn = document.getElementById('offBanner');
  if (!bn) {
    bn = document.createElement('div');
    bn.id = 'offBanner';
    bn.setAttribute('role', 'status');
    document.body.appendChild(bn);
  }
  const off = isOffline() && !!getToken();
  bn.classList.toggle('on', off);
  if (off) {
    bn.innerHTML = '<b>Mode offline</b> — aplikasi tetap bisa dipakai. ' +
      (n ? '<b>' + n + ' perubahan</b> menunggu dikirim' : 'Perubahan lokal') +
      ' otomatis tersinkron saat internet kembali.';
  }
  const st = $('#syncT'), smt = $('#syncMT');
  if (st) st.textContent = txt + (Perf.last.total && !n && !err ? ' • ' + Perf.last.total + ' ms' : '');
  if (smt) smt.textContent = n || err ? txt : 'POS Aktif';
}

function mutate(aksi, payload, localFn) {
  if (localFn) localFn();
  reindex();
  snap();
  Q.items.push({ id: uid(), reqId: uid(), aksi, payload, user: D.user.email, t: Date.now() });
  saveQ();
  setSync();
  if (typeof refreshView === 'function') refreshView();
  pump();
}

async function pump() {
  if (Q.busy || !getToken() || !Q.items.length) return;
  Q.busy = true;
  setSync();
  let resync = false;
  while (Q.items.length) {
    const it = Q.items[0];
    if (D && D.user && it.user !== D.user.email) { Q.items.shift(); saveQ(); continue; }
    try {
      if (it.aksi === 'trx.save' && it.payload && !it.payload.offline && (Q.fails > 0 || NET_OFF || Date.now() - it.t > 20000)) {
        it.payload.offline = true;
        saveQ();
      }
      const data = await call(it.aksi, it.payload, { reqId: it.reqId });
      Q.items.shift();
      saveQ();
      Q.fails = 0;
      setOffline(false);
      if (typeof onSynced === 'function') {
        try { onSynced(it, data); } catch (e) { console.warn(e); }
      }
    } catch (e) {
      if (e.code === 'AUTH') {
        Q.busy = false;
        if (typeof sessionExpired === 'function') sessionExpired();
        return;
      }
      if (e.net) {
        Q.fails++;
        setSync();
        if (Q.fails > 4) {
          Q.busy = false;
          setTimeout(pump, 15000);
          return;
        }
        await sleep(Math.min(1000 * Math.pow(2, Q.fails), 10000));
        continue;
      }
      Q.items.shift();
      saveQ();
      if (typeof toast === 'function') toast(e.message, 'bad');
      resync = true;
    }
  }
  Q.busy = false;
  setSync();
  if (resync && typeof refresh === 'function') refresh();
  else if (typeof softRefresh === 'function') softRefresh();
}

window.addEventListener('online', () => {
  Q.fails = 0;
  setOffline(false);
  pump();
  setTimeout(() => { if (typeof refresh === 'function') refresh(true); }, 1200);
});
window.addEventListener('offline', () => setSync());
const softRefresh = debounce(() => { if (!Q.items.length && typeof refresh === 'function') refresh(true); }, 1500);

// Polling adaptif sesuai aktivitas & visibilitas tab (gas-scale-turbo 4.3 & gas-instant-ux-pro Prinsip 10)
let _lastActivity = Date.now();
['click', 'keydown', 'touchstart'].forEach(ev => {
  window.addEventListener(ev, () => { _lastActivity = Date.now(); }, { passive: true });
});

setInterval(() => {
  if (document.visibilityState !== 'visible' || !getToken() || Q.items.length) return;
  const idleMs = Date.now() - _lastActivity;
  const ttl = isAdmin() ? (idleMs < 60000 ? 15000 : idleMs < 180000 ? 30000 : 60000) : 60000;
  if (Date.now() - S.lastRefresh > ttl && typeof refresh === 'function') refresh(true);
}, 15000);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && getToken() && Date.now() - S.lastRefresh > 20000 && typeof refresh === 'function') {
    refresh(true);
  }
});
