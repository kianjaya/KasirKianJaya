/* ============================================================================
   TB. KIAN JAYA — struk-ui.js (Canvas PNG, Print Dialog, Web Bluetooth, WA, Editor)
   ============================================================================ */
'use strict';

let RCP = null;
const rcPaper = () => (RCP || store.get('kb_kertas', (StrukPrinter.prefs().lebar || '80'))) === '58' ? '58' : '80';
let RCF = null;
const clampPct = v => Math.min(200, Math.max(50, Math.round(Number(v) || 100)));
const rcFont = () => {
  if (RCF) return RCF;
  const t = store.get('kb_fontpct', null);
  return t ? clampPct(t) : StrukPrinter.prefs().fontPct;
};

const RC = {
  get W() { return rcPaper() === '58' ? 256 : 384; },
  SC: 2,
  FONT: 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Courier New", monospace'
};

function drawReceipt(t, o) {
  o = o || {};
  const SC = o.sc || RC.SC, BW = !!o.bw;
  const FS = rcFont() / 100, W = RC.W / FS, P = 6;
  const mk = h => {
    const c = document.createElement('canvas');
    c.width = Math.round(RC.W * SC);
    c.height = Math.max(10, Math.ceil(h * SC * FS));
    const x = c.getContext('2d');
    x.scale(SC * FS, SC * FS);
    return [c, x];
  };
  const paint = (x, H) => {
    let y = 0;
    x.fillStyle = '#fff';
    x.fillRect(0, 0, W, H);
    x.fillStyle = '#000';
    x.textBaseline = 'top';
    const F = (sz, b) => x.font = (b || BW ? '700 ' : '400 ') + sz + 'px ' + RC.FONT;
    const wrap = (s, max) => {
      const out = [];
      String(s).split('\n').forEach(par => {
        let line = '';
        par.split(' ').forEach(w => {
          const test = line ? line + ' ' + w : w;
          if (x.measureText(test).width > max && line) { out.push(line); line = w; }
          else line = test;
        });
        out.push(line);
      });
      return out;
    };
    const center = (s, sz, b, lh) => {
      F(sz, b);
      wrap(s, W - 2 * P).forEach(l => { x.textAlign = 'center'; x.fillText(l, W / 2, y); y += lh || sz + 4; });
      x.textAlign = 'left';
    };
    const lr = (l, r, sz, b, col) => {
      F(sz, b);
      if (col) x.fillStyle = col;
      const rw = x.measureText(r).width, ls = wrap(l, W - 2 * P - rw - 8);
      ls.forEach((ln, i) => {
        x.textAlign = 'left';
        x.fillText(ln, P, y);
        if (i === 0) { x.textAlign = 'right'; x.fillText(r, W - P, y); }
        y += sz + 4;
      });
      x.textAlign = 'left';
      x.fillStyle = '#111';
    };
    const dash = () => {
      x.fillStyle = '#222';
      F(11);
      x.textAlign = 'center';
      x.fillText('-'.repeat(Math.floor((W - 2 * P) / 6.6)), W / 2, y);
      x.textAlign = 'left';
      y += 13;
      x.fillStyle = '#000';
    };

    y = 18;
    center((CFG('nama_toko') || 'TB. KIAN JAYA').toUpperCase(), 17, true, 22);
    if (CFG('alamat_toko')) { x.fillStyle = '#222'; center(CFG('alamat_toko'), 10.5, false, 14); }
    if (CFG('wa_toko')) { x.fillStyle = '#222'; center('Telp/WA: ' + CFG('wa_toko'), 10.5, false, 14); }
    x.fillStyle = '#000'; y += 6; dash();
    lr('No:', t.No, 11, true);
    lr('Waktu:', fmtD(t.Tanggal) + ' ' + fmtHM(t.Tanggal) + ' WIB', 11);
    lr('Kasir:', t.Kasir, 11);
    lr('Pelanggan:', t.PelangganNama || 'Umum (Walk-in)', 11, true);
    dash();
    (t.items || []).forEach(i => {
      F(12, true);
      wrap(i.Nama, W - 2 * P).forEach(l => { x.fillText(l, P, y); y += 15; });
      lr(qf(i.Qty) + ' ' + i.Satuan + ' x ' + nf(i.HargaSatuan), 'Rp ' + nf(i.Qty * i.HargaSatuan), 11);
      if (i.Diskon > 0) lr('  Diskon item', '-Rp ' + nf(i.Diskon), 11, false, '#c00');
      y += 3;
    });
    dash();
    const sub = t.Subtotal || sum(t.items, i => i.Subtotal);
    lr('Subtotal (' + (t.items || []).length + ' item):', 'Rp ' + nf(sub), 11);
    if (t.Diskon > 0) lr('Diskon:', '-Rp ' + nf(t.Diskon), 11, false, '#c00');
    if (t.PPN > 0) lr('PPN ' + String(t.PPNPersen).replace('.', ',') + '%:', 'Rp ' + nf(t.PPN), 11);
    if (t.Ongkir > 0) lr('Biaya pengiriman:', 'Rp ' + nf(t.Ongkir), 11);
    y += 2;
    lr('TOTAL AKHIR:', 'Rp ' + nf(t.Total), 14, true);
    y += 2;
    if (t.Metode === 'Tempo') {
      lr('Dibayar (DP):', 'Rp ' + nf(t.Bayar), 11);
      lr('SISA PIUTANG:', 'Rp ' + nf(t.Total - t.Bayar), 12, true, '#c00');
      lr('Jatuh tempo:', fmtD(t.TempoTanggal), 11);
    } else {
      if (t.Metode === 'Kombinasi' && t._tunai != null) {
        lr('Tunai:', 'Rp ' + nf(t._tunai), 11);
        lr('Transfer:', 'Rp ' + nf(t._transfer), 11);
      } else if (t.Metode === 'Tunai') {
        lr('Tunai diterima:', 'Rp ' + nf(t.Bayar), 11);
      }
      if (t.Kembalian > 0) lr('Kembalian:', 'Rp ' + nf(t.Kembalian), 11, true, '#0a7a32');
    }
    lr('Metode:', (t.Metode === 'Tempo' ? 'TEMPO / PIUTANG' : t.Metode.toUpperCase()) + (t.Status === 'Batal' ? ' (BATAL)' : t.Metode === 'Tempo' ? '' : ' (LUNAS)'), 11);
    if (t.Catatan) { F(10.5); wrap('Catatan: ' + t.Catatan, W - 2 * P).forEach(l => { x.fillText(l, P, y); y += 13; }); }
    y += 4; dash();
    x.fillStyle = '#222';
    center(CFG('footer_struk') || 'Terima kasih atas kunjungan Anda!', 10, false, 13);

    // QR Code verifikasi keaslian nota jika tersedia
    if (t.qrSig && typeof window.qrcode === 'function' && StrukPrinter.prefs().tampilQR) {
      try {
        const verifyUrl = window.location.origin + window.location.pathname + '#verifikasi=' + encodeURIComponent(t.No + '.' + t.qrSig);
        const qr = window.qrcode(0, 'M');
        qr.addData(verifyUrl);
        qr.make();
        const cnt = qr.getModuleCount(), sz = Math.min(84, W - 24), cell = sz / cnt;
        const ox = (W - sz) / 2;
        y += 6;
        x.fillStyle = '#000';
        for (let r = 0; r < cnt; r++) {
          for (let col = 0; col < cnt; col++) {
            if (qr.isDark(r, col)) x.fillRect(ox + col * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
          }
        }
        y += sz + 4;
        x.fillStyle = '#444';
        center('Pindai QR untuk cek keaslian nota', 9, false, 12);
      } catch (e) { }
    }

    y += 6;
    x.fillStyle = '#666';
    center('— ' + (t.Status === 'Batal' ? 'TRANSAKSI DIBATALKAN' : 'Terima kasih') + ' —', 10, false, 13);
    return y + 14;
  };
  let [c, x] = mk(2400);
  const H = paint(x, 2400);
  [c, x] = mk(H);
  paint(x, H);
  if (BW) {
    const id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) < 185 ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    x.putImageData(id, 0, 0);
  }
  return c;
}

const rcCache = new Map();
function receiptURL(t, type) {
  const key = rcPaper() + rcFont() + [CFG('footer_struk'), CFG('alamat_toko'), CFG('nama_toko'), CFG('wa_toko')].join('~') + '|' + t.No + '|' + (t.qrSig || '') + '|' + (t.PPN || 0) + '|' + (t.Ongkir || 0) + '|' + t.Total + '|' + t.Status + '|' + (t.PelangganNama || '') + '|' + type;
  if (rcCache.has(key)) return rcCache.get(key);
  const u = drawReceipt(t).toDataURL(type === 'jpg' ? 'image/jpeg' : 'image/png', .92);
  rcCache.set(key, u);
  if (rcCache.size > 30) rcCache.delete(rcCache.keys().next().value);
  return u;
}

const rcPrintCache = new Map();
function printURL(t) {
  const key = rcPaper() + rcFont() + [CFG('footer_struk'), CFG('alamat_toko'), CFG('nama_toko'), CFG('wa_toko')].join('~') + '|' + t.No + '|' + (t.qrSig || '') + '|' + (t.PPN || 0) + '|' + (t.Ongkir || 0) + '|' + t.Total + '|' + t.Status + '|' + (t.PelangganNama || '');
  if (rcPrintCache.has(key)) return rcPrintCache.get(key);
  const u = drawReceipt(t, { sc: 1.5, bw: true }).toDataURL('image/png');
  rcPrintCache.set(key, u);
  if (rcPrintCache.size > 10) rcPrintCache.delete(rcPrintCache.keys().next().value);
  return u;
}

function dlReceipt(t, type) {
  const u = receiptURL(t, type);
  fetch(u).then(r => r.blob()).then(b => downloadBlob(t.No + '.' + type, b)).catch(() => toast('Gagal mengunduh struk.', 'bad'));
}

function waText(t) {
  const lines = [
    '*' + (CFG('nama_toko') || 'TB. Kian Jaya') + '*',
    'Struk ' + t.No,
    fmtD(t.Tanggal) + ' ' + fmtHM(t.Tanggal),
    '',
    ...(t.items || []).map(i => '• ' + i.Nama + ' ' + qf(i.Qty) + ' ' + i.Satuan + ' = ' + rp(i.Subtotal)),
    ...(t.Diskon > 0 ? ['Diskon: -' + rp(t.Diskon)] : []),
    ...(t.PPN > 0 ? ['PPN ' + String(t.PPNPersen).replace('.', ',') + '%: ' + rp(t.PPN)] : []),
    ...(t.Ongkir > 0 ? ['Biaya pengiriman: ' + rp(t.Ongkir)] : []),
    '',
    '*Total: ' + rp(t.Total) + '*'
  ];
  if (t.Metode === 'Tempo') {
    lines.push('Dibayar: ' + rp(t.Bayar), 'Sisa tagihan: ' + rp(t.Total - t.Bayar) + ' (jatuh tempo ' + fmtD(t.TempoTanggal) + ')');
  }
  lines.push('', 'Terima kasih sudah berbelanja. Gambar struk kami lampirkan.');
  return lines.join('\n');
}

function receiptBlock(t, id) {
  return '<div class="receipt-wrap"><img class="receipt-img" data-no="' + esc(t.No) + '" style="max-width:' + (rcPaper() === '58' ? 236 : 340) + 'px" id="' + (id || 'rcImg') + '" alt="Pratinjau struk ' + esc(t.No) + '" src="' + receiptURL(t, 'png') + '"></div>';
}

function shareRow(t, phone) {
  S.waPrefill = phone || '';
  setTimeout(() => { try { rcFile(t); } catch (e) { } }, 0);
  const pr = StrukPrinter.prefs();
  const bleBtn = navigator.bluetooth ? '<button class="btn iconb" data-a="printble" data-no="' + esc(t.No) + '" title="Cetak Bluetooth ESC/POS" aria-label="Cetak Bluetooth ESC/POS">' + ic('bluetooth') + '</button>' : '';
  return '<div class="rc-actions">' +
    '<button class="btn primary grow" data-a="printrc" data-no="' + esc(t.No) + '">' + ic('printer') + ' Cetak Struk</button>' +
    bleBtn +
    '<button class="btn iconb" data-a="shrc" data-no="' + esc(t.No) + '" title="Bagikan gambar struk" aria-label="Bagikan gambar struk">' + ic('share') + '</button>' +
    '<button class="btn iconb" data-a="dlrc" data-no="' + esc(t.No) + '" title="Unduh gambar struk" aria-label="Unduh gambar struk">' + ic('download') + '</button>' +
    '<button class="btn iconb wa" data-a="sendwa" data-no="' + esc(t.No) + '" title="Kirim ke WhatsApp" aria-label="Kirim ke WhatsApp">' + ic('whatsapp') + '</button>' +
    '</div>' +
    (CFG('fonnte_ada') === '1' ? '<button class="btn sm block" style="margin-top:8px" data-a="sendwaAuto" data-no="' + esc(t.No) + '">' + ic('send') + ' Kirim otomatis lewat Fonnte…</button>' : '') +
    '<p class="faint sm" style="margin-top:8px">Mode cetak: <b>' + esc(pr.mode.toUpperCase()) + '</b> (' + rcPaper() + ' mm). Diubah di Pengaturan → Printer &amp; Nota.</p>';
}

const findTrx = no => (D && D.transaksi ? D.transaksi.find(t => t.No === no) : null) || (S.tmpTrx && S.tmpTrx.No === no ? S.tmpTrx : null);

function printReceiptBrowser(t) {
  const pp = rcPaper();
  let host = $('#rcPrint');
  if (!host) { host = document.createElement('div'); host.id = 'rcPrint'; document.body.appendChild(host); }
  const img = new Image();
  img.alt = 'Struk ' + t.No;
  img.style.width = '100%';
  img.src = printURL(t);
  host.innerHTML = '';
  host.appendChild(img);
  let st = $('#rcPageStyle');
  if (!st) { st = document.createElement('style'); st.id = 'rcPageStyle'; document.head.appendChild(st); }
  st.textContent = '@page{size:' + pp + 'mm auto;margin:0}';
  const done = () => {
    document.body.classList.remove('printing-rc');
    host.innerHTML = '';
    st.textContent = '';
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  (img.decode ? img.decode() : Promise.resolve()).catch(() => { }).then(() => {
    document.body.classList.add('printing-rc');
    try { window.print(); }
    catch (e) { done(); toast('Dialog cetak diblokir. Unduh PNG lalu cetak dari galeri.', 'warn', 4000); }
  });
}

async function printReceipt(t) {
  const pr = StrukPrinter.prefs();
  if (pr.mode === 'bluetooth') {
    try {
      const tpl = StrukPrinter.getActiveTemplate('STRUK');
      const data = StrukEngine.dataStruk(t, D ? D.config : {});
      const bytes = StrukEngine.toEscPos(tpl ? tpl.Isi : '', data, pr);
      await StrukPrinter.printBLE(bytes, pr.rangkap);
      toast('Struk dicetak ke printer Bluetooth.', 'ok', 2000);
      return;
    } catch (e) {
      toast('Bluetooth gagal (' + e.message + '), beralih ke dialog browser.', 'warn', 3500);
    }
  } else if (pr.mode === 'rawbt') {
    try {
      const tpl = StrukPrinter.getActiveTemplate('STRUK');
      const data = StrukEngine.dataStruk(t, D ? D.config : {});
      const bytes = StrukEngine.toEscPos(tpl ? tpl.Isi : '', data, pr);
      StrukPrinter.printRawBT(bytes);
      return;
    } catch (e) {
      toast('RawBT gagal, beralih ke dialog browser.', 'warn');
    }
  }
  printReceiptBrowser(t);
}

ACT.printrc = d => { const t = findTrx(d.no); if (t) printReceipt(t); };
ACT.printble = async d => {
  const t = findTrx(d.no);
  if (!t) return;
  try {
    const pr = StrukPrinter.prefs();
    const tpl = StrukPrinter.getActiveTemplate('STRUK');
    const data = StrukEngine.dataStruk(t, D ? D.config : {});
    const bytes = StrukEngine.toEscPos(tpl ? tpl.Isi : '', data, pr);
    await StrukPrinter.printBLE(bytes, pr.rangkap);
    toast('Struk dicetak ke printer Bluetooth ESC/POS.');
  } catch (e) {
    toast('Bluetooth ESC/POS: ' + e.message, 'bad', 4000);
  }
};

CHG.rcPaper = v => {
  RCP = v === '58' ? '58' : '80';
  store.set('kb_kertas', RCP);
  const m = $('#rcMm');
  if (m) m.textContent = '(' + RCP + ' MM)';
  $$('select[data-c=rcPaper]').forEach(e => { e.value = rcPaper(); });
  $$('img.receipt-img').forEach(im => {
    const t = findTrx(im.dataset.no);
    if (t) { im.src = receiptURL(t, 'png'); im.style.maxWidth = (rcPaper() === '58' ? 236 : 340) + 'px'; }
  });
  if (typeof rcSetRefresh === 'function') rcSetRefresh();
  toast('Ukuran kertas struk: ' + rcPaper() + ' mm', 'ok', 1400);
};

const rcFileCache = new Map();
function rcFile(t) {
  const key = receiptURL(t, 'png').length + '|' + rcPaper() + rcFont() + '|' + t.No + '|' + t.Total;
  if (!rcFileCache.has(key)) {
    rcFileCache.set(key, fetch(receiptURL(t, 'png')).then(r => r.blob()).then(b => new File([b], t.No + '.png', { type: 'image/png' })));
    if (rcFileCache.size > 8) rcFileCache.delete(rcFileCache.keys().next().value);
  }
  return rcFileCache.get(key);
}
const waCaption = t => (CFG('nama_toko') || 'TB. Kian Jaya') + ' — Struk ' + t.No + ' — Total ' + rp(t.Total);
function openLink(u) { const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.appendChild(a); a.click(); a.remove(); }

async function shareReceipt(t, mode) {
  let file = null;
  try { file = await rcFile(t); } catch (e) { }
  if (!file) return toast('Gagal membuat gambar struk.', 'bad');
  if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Struk ' + t.No, text: waCaption(t) }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  if (mode === 'wa' || mode === 'share') {
    let copied = false;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
        copied = true;
      }
    } catch (e) { }
    if (copied) {
      openLink('https://wa.me/?text=' + encodeURIComponent(waCaption(t)));
      toast('Gambar struk disalin ke clipboard. Pilih kontak di WhatsApp lalu tempel (Ctrl+V).', 'ok', 6500);
      return;
    }
    downloadBlob(t.No + '.png', file);
    openLink('https://wa.me/?text=' + encodeURIComponent(waText(t)));
    toast('Gambar struk diunduh & teks struk disiapkan di WhatsApp.', 'warn', 6500);
  }
}

ACT.shrc = d => { const t = findTrx(d.no); if (t) shareReceipt(t, 'share'); };
ACT.dlrc = d => { const t = findTrx(d.no); if (t) dlReceipt(t, 'png'); };
ACT.sendwa = d => { const t = findTrx(d.no); if (t) shareReceipt(t, 'wa'); };
ACT.sendwaAuto = d => {
  const t = findTrx(d.no);
  if (!t) return;
  const pel = t.PelangganID ? IX.pel.get(t.PelangganID) : null;
  const m = openModal({
    title: 'Kirim otomatis via Fonnte',
    sub: 'Terkirim langsung ke WhatsApp pelanggan tanpa membuka aplikasi WA',
    size: 'sm',
    body: '<div class="field"><label>Nomor WhatsApp pelanggan</label><input class="input num" id="waAutoNo" inputmode="tel" placeholder="08xxxxxxxxxx" value="' + esc((pel && pel.WhatsApp) || S.waPrefill || '') + '"></div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="waAutoGo">' + ic('send') + ' Kirim</button>'
  });
  $('#waAutoGo', m.el).onclick = async () => {
    const ph = $('#waAutoNo', m.el).value;
    if (!normPhone(ph)) return toast('Nomor WhatsApp tidak valid.', 'warn');
    try {
      toast('Mengirim…', 'ok', 1200);
      await call('wa.kirim', { nomor: ph, pesan: waText(t).replace('Gambar struk kami lampirkan.', '') });
      closeModal(m.id);
      toast('Struk terkirim ke WhatsApp pelanggan.', 'ok', 2500);
    } catch (e) { toast(e.message, 'bad', 4500); }
  };
};

function uploadStruk(t) { try { call('struk.upload', { no: t.No, dataUrl: receiptURL(t, 'png') }).catch(() => { }); } catch (e) { } }

// ── Editor Template Struk Direktif (Owner Only) ──
ACT.tplEditor = async () => {
  if (!isAdmin()) return;
  let tpl = StrukPrinter.getActiveTemplate('STRUK');
  try {
    const all = await call('struk.semua');
    if (all && all.length) tpl = all[0];
  } catch (e) { }
  if (!tpl) return toast('Template struk belum tersedia.', 'bad');

  let hist = [];
  try { hist = JSON.parse(tpl.Riwayat || '[]'); } catch (e) { hist = []; }
  const sample = StrukEngine.dataStruk(rcSample(), D ? D.config : {});
  const m = openModal({
    title: 'Editor Template Struk Termal',
    sub: esc(tpl.Nama) + ' • Versi ' + (tpl.Versi || 1) + ' • Mendukung direktif [C], [LR], [B], [QR], {{#ITEM}}',
    size: 'lg',
    body: '<div class="pay-grid" style="margin:-20px -24px"><div class="pay-l">' +
      '<div class="field"><label>Direktif Template (' + esc(tpl.Lebar || '80') + ' mm)</label><textarea class="textarea mono" id="tplTxt" rows="16" style="font-size:12px;line-height:1.45">' + esc(tpl.Isi) + '</textarea></div>' +
      (hist.length ? '<div class="field"><label>Riwayat 10 Versi Sebelumnya</label><div class="row" style="gap:8px"><select class="select" id="tplHistSel">' + hist.map(h => '<option value="' + h.versi + '">Versi ' + h.versi + ' • ' + esc(h.oleh || '') + ' (' + fmtDT(h.pada || '') + ')</option>').join('') + '</select><button class="btn sm" id="tplRestore">Pulihkan</button></div></div>' : '') +
      '<div class="row wrap" style="gap:8px"><button class="btn sm" id="tplReset">Reset Standar</button><span class="grow"></span><button class="btn primary" id="tplSave">' + ic('check2-circle') + ' Simpan Template</button></div>' +
      '</div><div class="pay-r"><div class="muted sm bold">PRATINJAU DIREKTIF (' + rcPaper() + ' MM)</div><div id="tplPrev" style="overflow-y:auto;max-height:58vh">' + StrukEngine.renderHTML(tpl.Isi, sample, rcPaper()) + '</div></div></div>',
    focus: false
  });
  $('#tplTxt', m.el).addEventListener('input', e => {
    $('#tplPrev', m.el).innerHTML = StrukEngine.renderHTML(e.target.value, sample, rcPaper());
  });
  $('#tplSave', m.el).onclick = async () => {
    try {
      const updated = await call('struk.simpan', { ID: tpl.ID, Nama: tpl.Nama, Jenis: tpl.Jenis, Lebar: rcPaper(), Isi: $('#tplTxt', m.el).value });
      if (D && D.struk && D.struk.templates) {
        const idx = D.struk.templates.findIndex(x => x.ID === updated.ID);
        if (idx >= 0) D.struk.templates[idx] = updated;
        StrukPrinter.pasang({ templates: D.struk.templates });
      }
      toast('Template struk disimpan (Versi ' + updated.Versi + ').');
      closeModal(m.id);
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#tplReset', m.el).onclick = async () => {
    if (!(await confirmBox('Kembalikan template struk ke format bawaan?', 'Reset', true))) return;
    try {
      const updated = await call('struk.reset', { id: tpl.ID });
      $('#tplTxt', m.el).value = updated.Isi;
      $('#tplPrev', m.el).innerHTML = StrukEngine.renderHTML(updated.Isi, sample, rcPaper());
      toast('Template dikembalikan ke versi standar.');
    } catch (e) { toast(e.message, 'bad'); }
  };
  const rst = $('#tplRestore', m.el);
  if (rst) rst.onclick = async () => {
    const v = $('#tplHistSel', m.el).value;
    try {
      const updated = await call('struk.pulihkan', { id: tpl.ID, versi: v });
      $('#tplTxt', m.el).value = updated.Isi;
      $('#tplPrev', m.el).innerHTML = StrukEngine.renderHTML(updated.Isi, sample, rcPaper());
      toast('Versi ' + v + ' dipulihkan.');
    } catch (e) { toast(e.message, 'bad'); }
  };
};
