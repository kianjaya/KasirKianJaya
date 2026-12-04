/* ============================================================================
   TB. KIAN JAYA — pages-ops.js
   Pelanggan (+CRM & Blast WA), Stok (Masuk/Keluar/Laporan/Opname/Hutang/Supplier),
   Pengeluaran, Piutang & Titipan, Kendaraan (+Servis/Oli), Absensi & Gaji,
   Persetujuan, Lainnya, Bill, Foto, Satuan Bertingkat, & Ubah Massal
   ============================================================================ */
'use strict';

// ───────────────────── Nama Kapital, Kode SKU & Pilihan Dinamis ─────────────────────
const titleCase = t => String(t || '').replace(/\s+/g, ' ').replace(/(^|[\s(\/-])([a-z])/g, (m, a, b) => a + b.toUpperCase());
function applyTitle(el) {
  const v = el.value, nv = titleCase(v);
  if (v === nv) return;
  const pos = el.selectionStart, pre = titleCase(v.slice(0, pos)).length;
  el.value = nv;
  try { el.setSelectionRange(pre, pre); } catch (e) { }
}
function kodePrefix(n) {
  const w = String(n || '').split(/\s+/).filter(x => /^[A-Za-z]/.test(x));
  let p = w.map(x => x[0].toUpperCase()).join('').slice(0, 5);
  if (p.length < 2) p = String(n || '').replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3);
  return p || 'BRG';
}
function genKode(n) {
  if (!String(n || '').trim()) return '';
  const p = kodePrefix(n), re = new RegExp('^' + p + '(\\d+)$');
  let mx = 0;
  D.barang.forEach(b => { const m = String(b.Kode || '').toUpperCase().match(re); if (m) mx = Math.max(mx, +m[1]); });
  const k = mx + 1;
  return p + (k < 1000 ? ('00' + k).slice(-3) : String(k));
}

const OPSI_LABEL = { kategori: 'Kategori', satuan: 'Satuan', lokasi: 'Lokasi Gudang / Rak', pengeluaran: 'Kategori Pengeluaran', alasan: 'Alasan Stok Keluar' };
function opsiList(j) { try { const a = JSON.parse(D.config['opsi_' + j]); if (Array.isArray(a)) return a; } catch (e) { } return []; }
function opsiOptions(j, cur, blank) {
  const l = opsiList(j).slice();
  if (cur && !l.some(x => x === cur)) l.push(cur);
  return (blank ? '<option value="">— pilih —</option>' : '') + l.map(x => '<option ' + (x === cur ? 'selected' : '') + '>' + esc(x) + '</option>').join('');
}
function opsiSelect(name, j, cur, blank) {
  return '<div class="row" style="gap:6px"><select class="select" name="' + name + '" data-opsi="' + j + '">' + opsiOptions(j, cur, blank) + '</select><button type="button" class="btn icon" data-a="opsiKelola" data-j="' + j + '" aria-label="Kelola ' + OPSI_LABEL[j] + '" title="Kelola pilihan">' + ic('gear') + '</button></div>';
}
function opsiRefresh(j) {
  $$('select[data-opsi="' + j + '"]').forEach(sel => { const cur = sel.value; sel.innerHTML = opsiOptions(j, cur, sel.options.length && sel.options[0].value === ''); sel.value = cur; });
}
function opsiSave(j, list, rename) {
  mutate('opsi.save', { jenis: j, list, rename: rename || null }, () => {
    D.config['opsi_' + j] = JSON.stringify(list);
    if (rename) {
      if (j === 'pengeluaran') D.pengeluaran.forEach(x => { if (x.Kategori === rename.from) x.Kategori = rename.to; });
      else if (j === 'alasan') D.stokKeluar.forEach(x => { if (x.Alasan === rename.from) x.Alasan = rename.to; });
      else { const f = { kategori: 'Kategori', satuan: 'Satuan', lokasi: 'Lokasi' }[j]; D.barang.forEach(b => { if (b[f] === rename.from) b[f] = rename.to; }); }
    }
  });
  opsiRender(j);
  opsiRefresh(j);
}
function opsiRender(j) {
  const el = $('#opsiBody');
  if (!el) return;
  const l = opsiList(j), adm = isAdmin();
  el.innerHTML = '<div class="row" style="gap:8px"><input class="input grow" id="opsiNew" data-enter="opsiAdd" data-j="' + j + '" placeholder="Tambah ' + esc(OPSI_LABEL[j].toLowerCase()) + ' baru…" autocomplete="off"><button class="btn primary" data-a="opsiAdd" data-j="' + j + '">' + ic('plus-lg') + ' Tambah</button></div>' +
    '<div class="mt-12" style="max-height:46vh;overflow:auto">' + (l.length ? l.map((x, i) => '<div class="row between" style="padding:8px 2px;border-bottom:1px solid var(--line-soft);gap:8px"><span>' + esc(x) + '</span>' + (adm ? '<span class="row" style="gap:2px"><button class="iconbtn" data-a="opsiEdit" data-j="' + j + '" data-i="' + i + '">' + ic('pencil') + '</button><button class="iconbtn" style="color:var(--bad)" data-a="opsiDel" data-j="' + j + '" data-i="' + i + '">' + ic('trash') + '</button></span>' : '') + '</div>').join('') : '<p class="muted">Belum ada pilihan.</p>') + '</div>';
}
ACT.opsiKelola = d => { openModal({ title: 'Kelola ' + OPSI_LABEL[d.j], size: 'sm', body: '<div id="opsiBody"></div>', footer: '<button class="btn primary" data-a="mclose">Selesai</button>' }); opsiRender(d.j); };
ACT.opsiAdd = d => { const i = $('#opsiNew'), v = titleCase(i ? i.value : '').trim(); if (!v) return toast('Isi nama pilihan.', 'warn'); const l = opsiList(d.j); if (l.some(x => x.toLowerCase() === v.toLowerCase())) return toast('Pilihan sudah ada.', 'warn'); opsiSave(d.j, l.concat([v])); toast('Pilihan ditambahkan.', 'ok', 1200); };
ACT.opsiEdit = async d => { const l = opsiList(d.j), old = l[+d.i], v = await promptBox('Ubah ' + OPSI_LABEL[d.j], 'Nama baru', { val: old, ok: 'Simpan' }); if (v === null) return; const nv = titleCase(v).trim(); if (!nv || nv === old) return; const nl = l.slice(); nl[+d.i] = nv; opsiSave(d.j, nl, { from: old, to: nv }); toast('Pilihan diubah.', 'ok', 1200); };
ACT.opsiDel = async d => { const l = opsiList(d.j), x = l[+d.i]; if (d.j !== 'lokasi' && l.length <= 1) return toast('Minimal harus ada satu pilihan.', 'warn'); if (!(await confirmBox('Hapus pilihan <b>' + esc(x) + '</b>?', 'Hapus', true))) return; opsiSave(d.j, l.filter((_, i) => i !== +d.i)); };

// ───────────────────── Multi-Bill Kasir ─────────────────────
function billFinish() {
  loadBills();
  if (BILLS.list.length > 1) {
    const i = BILLS.list.findIndex(b => b.id === BILLS.active);
    BILLS.list.splice(i, 1);
    BILLS.active = BILLS.list[Math.max(0, i - 1)].id;
    loadCart();
    CARTMEM[billsKey()] = BILLS;
    store.set(billsKey(), BILLS);
  } else { CART = emptyCart(); saveCart(); }
  if (S.page === 'kasir' && $('#ksTiles')) PAGES.kasir.update();
}
function billOpen(cart, label) {
  loadBills();
  saveCart();
  const cur = curBill();
  if (!cur.cart.items.length && !cur.cart.edit && !cur.cart.pel) { cur.cart = cart; if (label) cur.label = label; }
  else { BILLS.seq++; const nb = { id: 'b' + BILLS.seq, label: label || billLabel(), cart }; BILLS.list.push(nb); BILLS.active = nb.id; }
  loadCart();
  saveCart();
}
function billLabel() { let n = 1; while (BILLS.list.some(b => b.label === 'Bill ' + n)) n++; return 'Bill ' + n; }
function billTotal(c) {
  let sub = 0;
  c.items.forEach(ci => { const b = IX.barang.get(ci.id); if (b) { const g = Math.round(ci.qty * (ci.harga != null ? ci.harga : unitOf(b, ci.sat).h)); sub += g - Math.min(ci.diskon || 0, g); } });
  return sub - Math.min(sub, c.dt === '%' ? Math.round(sub * Math.min(100, c.dv || 0) / 100) : (c.dv || 0));
}
function renderBills() {
  const el = $('#billBar');
  if (!el || !D) return;
  loadBills();
  el.innerHTML = '<div class="billbar"><div class="bills" role="tablist">' + BILLS.list.map(bl => {
    const on = bl.id === BILLS.active, c = on ? CART : bl.cart, n = c.items.length, pel = c.pel && IX.pel.get(c.pel);
    return '<button class="bill ' + (on ? 'on' : '') + '" role="tab" aria-selected="' + on + '" data-a="billGo" data-b="' + bl.id + '"><b>' + esc(bl.label) + '</b><span>' + (pel ? esc(pel.Nama) + ' • ' : '') + (n ? n + ' item • ' + rp(billTotal(c)) : 'Kosong') + '</span></button>';
  }).join('') + '</div><button class="btn sm" data-a="billMenu" aria-label="Pengaturan bill">' + ic('three-dots') + '</button><button class="btn sm primary" data-a="billNew">' + ic('plus-lg') + ' Bill Baru</button></div>';
}
ACT.billGo = d => { if (d.b === BILLS.active) return; saveCart(); BILLS.active = d.b; loadCart(); saveCart(); if ($('#cartSheet')) closeModal(); PAGES.kasir.render(); };
ACT.billNew = () => {
  loadBills();
  saveCart();
  if (BILLS.list.length >= 8) return toast('Maksimal 8 bill sekaligus.', 'warn');
  BILLS.seq++;
  const nb = { id: 'b' + BILLS.seq, label: billLabel(), cart: emptyCart() };
  BILLS.list.push(nb);
  BILLS.active = nb.id;
  loadCart();
  saveCart();
  if ($('#cartSheet')) closeModal();
  PAGES.kasir.render();
  toast(nb.label + ' dibuka.', 'ok', 1500);
};
ACT.billMenu = () => {
  loadBills();
  const bl = curBill();
  const m = openModal({
    title: 'Pengaturan Bill', size: 'sm',
    body: '<div class="field"><label>Nama bill</label><input class="input" name="lbl" maxlength="24" value="' + esc(bl.label) + '" placeholder="Mis. Pak Budi"></div><p class="faint sm mt-8">Bill tersimpan di perangkat ini sampai dibayar atau dihapus.</p>',
    footer: '<button class="btn" style="color:var(--bad)" id="blDel">' + ic('trash') + ' Hapus Bill</button><span class="grow"></span><button class="btn primary" id="blSave">Simpan</button>'
  });
  $('#blSave', m.el).addEventListener('click', () => { const v = val(m.el, 'lbl').trim(); if (v) { bl.label = v.slice(0, 24); saveCart(); renderBills(); } closeModal(m.id); });
  $('#blDel', m.el).addEventListener('click', async () => { if (bl.cart.items.length && !(await confirmBox('Hapus <b>' + esc(bl.label) + '</b>?', 'Hapus Bill', true))) return; closeModal(m.id); billFinish(); PAGES.kasir.render(); });
};

// ───────────────────── Edit Transaksi di Kasir ─────────────────────
function editBanner() {
  if (!CART.edit) return '';
  return '<div class="banner warn" style="margin:0"><div>' + ic('pencil-square') + ' <b>Mengedit transaksi <span class="mono">' + esc(CART.edit.no) + '</span></b><div class="sm">Ubah barang, jumlah, diskon, pelanggan, lalu tekan Bayar.' + (isAdmin() ? '' : ' Perubahan perlu disetujui Admin.') + '</div></div><button class="btn sm" data-a="editCancel">Batal Edit</button></div>';
}
ACT.trxedit = async d => {
  const t = findTrx(d.no);
  if (!t) return;
  if (t.Status === 'Batal' || t.Status === 'Menunggu') return toast('Transaksi ini tidak dapat diedit.', 'warn');
  if (!(t.items || []).length) return toast('Detail barang transaksi belum termuat.', 'warn');
  const hilang = t.items.find(i => !IX.barang.get(i.BarangID));
  if (hilang) return toast('Barang "' + hilang.Nama + '" sudah dihapus dari katalog.', 'bad');
  while (MODALS.length) closeModal();
  const lama = {};
  t.items.forEach(i => { lama[i.BarangID] = r4((lama[i.BarangID] || 0) + i.Qty * (i.Isi || 1)); });
  const cart = { items: t.items.map(i => ({ id: i.BarangID, qty: i.Qty, diskon: i.Diskon || 0, harga: i.HargaSatuan, isi: i.Isi || 1, sat: (i.Isi || 1) !== 1 ? i.Satuan : '' })), pel: t.PelangganID || '', dt: 'Rp', dv: t.Diskon || 0, ppn: t.PPNPersen || 0, ongkir: t.Ongkir || 0, note: '', edit: { no: t.No, status: t.Status, lama, metode: t.Metode, bayar: t.Bayar, tempo: t.TempoTanggal, catatan: t.Catatan } };
  billOpen(cart, 'Edit ' + t.No.slice(-4));
  S.ui.ks.q = '';
  go('kasir');
  toast('Transaksi ' + t.No + ' dimuat di Kasir.', 'ok', 2200);
};
ACT.editCancel = () => { billFinish(); PAGES.kasir.render(); toast('Edit dibatalkan.', 'ok', 1500); };

function localEditTrx(t, d) {
  const lama = {};
  (t.items || []).forEach(i => { lama[i.BarangID] = r4((lama[i.BarangID] || 0) + i.Qty * (i.Isi || 1)); });
  const items = d.items.filter(i => i.qty > 0).map(it => {
    const b = IX.barang.get(it.id), nm = it.sat || b.Satuan, old = (t.items || []).find(x => x.BarangID === it.id && x.Satuan === nm);
    const u = old ? { n: old.Satuan, i: old.Isi || 1, h: old.HargaSatuan } : unitOf(b, it.sat);
    const g = Math.round(it.qty * u.h), dsc = Math.min(it.diskon || 0, g);
    return { BarangID: b.ID, Nama: b.Nama, Satuan: u.n, Qty: it.qty, HargaSatuan: u.h, Isi: u.i, Diskon: dsc, Subtotal: g - dsc };
  });
  const need = {};
  items.forEach(i => { need[i.BarangID] = r4((need[i.BarangID] || 0) + i.Qty * i.Isi); });
  new Set([...Object.keys(lama), ...Object.keys(need)]).forEach(id => { const b = IX.barang.get(id); if (b) b.Stok = r4(b.Stok + (lama[id] || 0) - (need[id] || 0)); });
  const sub = sum(items, i => i.Subtotal), dsc = Math.min(d.diskon || 0, sub);
  const ppnP = Math.min(100, Math.max(0, Number(d.ppnPersen) || 0)), ppn = Math.round((sub - dsc) * ppnP / 100), ong = Math.max(0, Math.round(Number(d.ongkir) || 0));
  const tot = sub - dsc + ppn + ong;
  const met = d.metode || t.Metode, pu = D.piutang.find(p => p.No === t.No);
  let bayar = d.bayar || 0, kemb = 0, st = 'Selesai';
  if (met === 'Tempo') {
    const paid = pu ? pu.SudahDibayar : Math.min(bayar, tot), sisa = Math.max(0, tot - paid);
    bayar = Math.min(paid, tot); st = sisa > 0 ? 'Piutang' : 'Selesai';
    const rec = { ID: pu ? pu.ID : 'pt-' + (t.ClientID || uid()), No: t.No, PelangganID: d.pelangganId || '', PelangganNama: d.pelangganNama || 'Umum (Walk-in)', Tanggal: pu ? pu.Tanggal : t.Tanggal.slice(0, 10), Jumlah: tot, SudahDibayar: paid, Sisa: sisa, JatuhTempo: d.tempoTanggal || t.TempoTanggal, Status: sisa <= 0 ? 'Lunas' : paid > 0 ? 'Sebagian' : 'Belum Lunas', Riwayat: pu ? pu.Riwayat : '[]', Catatan: pu ? pu.Catatan : '' };
    if (pu) Object.assign(pu, rec); else D.piutang.push(rec);
    t.TempoTanggal = rec.JatuhTempo;
  } else {
    kemb = met === 'Transfer' ? 0 : Math.max(0, bayar - tot);
    if (met === 'Transfer') bayar = tot;
    if (pu) D.piutang = D.piutang.filter(p => p.No !== t.No);
    t.TempoTanggal = '';
  }
  Object.assign(t, { items, PelangganID: d.pelangganId || '', PelangganNama: d.pelangganNama || 'Umum (Walk-in)', Subtotal: sub, Diskon: dsc, Ongkir: ong, PPNPersen: ppnP, PPN: ppn, Total: tot, Bayar: bayar, Kembalian: kemb, Metode: met, Status: st, Catatan: d.catatan || '' });
}

function payEditGo(c) {
  const ed = PAY.edit, t = findTrx(ed.no);
  if (!t) return;
  const adm = isAdmin();
  if (!adm && !PAY.alasan.trim()) return toast('Isi alasan perubahan untuk Admin.', 'bad');
  if (PAY.metode === 'Tempo' && !PAY.pel) return toast('Pilih pelanggan terdaftar untuk transaksi tempo.', 'bad');
  const bayar = PAY.metode === 'Tempo' ? c.bayar : (PAY.metode === 'Transfer' ? PAY.T.total : (PAY.metode === 'Kombinasi' ? PAY.tunai + PAY.transfer : PAY.tunai));
  const payload = { items: CART.items.map(ci => ({ id: ci.id, qty: ci.qty, diskon: ci.diskon || 0, sat: ci.sat || '' })), diskon: PAY.T.dsc, ongkir: PAY.T.ong, ppnPersen: PAY.T.ppnP, metode: PAY.metode, bayar, pelangganId: PAY.pel || '', pelangganNama: PAY.pel ? IX.pel.get(PAY.pel).Nama : 'Umum (Walk-in)', tempoTanggal: PAY.metode === 'Tempo' ? PAY.tempo : '', catatan: PAY.note || '' };
  if (adm) {
    mutate('trx.apply', { kind: 'Edit', no: t.No, data: payload }, () => localEditTrx(t, payload));
    billFinish();
    PAY.saved = t; S.tmpTrx = t; payRender(); payPreview();
    toast('Perubahan transaksi ' + t.No + ' disimpan.');
  } else {
    const rid = uid(), before = { Status: t.Status, PelangganNama: t.PelangganNama, Metode: t.Metode, Catatan: t.Catatan, PelangganID: t.PelangganID, Total: t.Total, Items: (t.items || []).map(d => ({ Nama: d.Nama, Qty: d.Qty, Satuan: d.Satuan })) };
    mutate('trx.request', { id: rid, kind: 'Edit', no: t.No, data: payload, alasan: PAY.alasan.trim() }, () => {
      D.persetujuan.push({ ID: rid, Jenis: 'Transaksi:Edit', Target: t.No, DataSebelum: JSON.stringify(before), DataSesudah: JSON.stringify(Object.assign({}, payload, { _statusSebelum: t.Status })), Pengaju: D.user.nama, PengajuEmail: D.user.email, Tanggal: isoNow(), Status: 'Menunggu', Alasan: PAY.alasan.trim(), Diputuskan: '' });
      t.Status = 'Menunggu';
    });
    billFinish();
    closeModal(PAY.m.id);
    go('riwayat');
    toast('Permintaan edit ' + t.No + ' dikirim ke Admin.');
  }
}

// ───────────────────── Foto Barang, Satuan Bertingkat & Ubah Massal ─────────────────────
const FOTOMEM = {};
const fotoSrc = b => FOTOMEM[b.ID] || (b.Foto ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(b.Foto) + '&sz=w400' : '');
const fotoThumb = (b, cls, sm) => { const s = fotoSrc(b); return s ? '<img class="photo' + (sm ? ' sm' : '') + '" loading="lazy" alt="" src="' + esc(s) + '">' : '<span class="item-ic ' + (cls || '') + '">' + ic('box-seam') + '</span>'; };
const fotoBtn = b => '<button type="button" class="photo-btn" data-a="brFoto" data-id="' + b.ID + '" title="Lihat / ubah foto">' + fotoThumb(b, '', true) + '<i class="cam">' + ic('camera-fill') + '</i></button>';
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('photo')) { const sp = document.createElement('span'); sp.className = 'item-ic'; sp.innerHTML = ic('box-seam'); t.replaceWith(sp); } }, true);

function shrinkImg(src, w, h) { const sc = Math.min(1, 800 / Math.max(w, h)), cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc)), c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.drawImage(src, 0, 0, cw, ch); return c.toDataURL('image/jpeg', 0.78); }
async function fotoFromFile(file) {
  if (!/^image\//.test(file.type)) throw new Error('File harus berupa gambar.');
  const url = URL.createObjectURL(file);
  try { const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Gambar tidak valid.')); i.src = url; }); return shrinkImg(img, img.naturalWidth, img.naturalHeight); }
  finally { URL.revokeObjectURL(url); }
}
function fotoField(b) {
  const s = fotoSrc(b);
  return '<div class="field full" data-foto><label>Foto barang <span class="faint" style="font-weight:400">(opsional)</span></label><div class="row" style="gap:14px;align-items:center"><div class="foto-prev" data-prev>' + (s ? '<img src="' + esc(s) + '" alt="Foto">' : ic('image')) + '</div><div class="col" style="gap:8px"><div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" class="btn sm" data-a="fotoFile">' + ic('folder2-open') + ' Pilih File</button><button type="button" class="btn sm" data-a="fotoCam">' + ic('camera') + ' Ambil Foto</button><button type="button" class="btn sm ghost ' + (s ? '' : 'hide') + '" style="color:var(--bad)" data-a="fotoDel" data-del>' + ic('trash') + ' Hapus</button></div><span class="faint sm">Dikompres otomatis &amp; disimpan ke Google Drive.</span></div></div><input type="file" accept="image/*" class="hide" data-c="fotoPick" data-foto-file><input type="file" accept="image/*" capture="environment" class="hide" data-c="fotoPick" data-foto-cam></div>';
}
const fotoBox = el => el.closest('[data-foto]');
const fotoState = root => { const box = $('[data-foto]', root); return box ? (box._st || (box._st = { data: '', hapus: false })) : { data: '', hapus: false }; };
function fotoSet(box, data) { const st = box._st || (box._st = {}); st.data = data; st.hapus = false; $('[data-prev]', box).innerHTML = '<img src="' + data + '" alt="Foto">'; $('[data-del]', box).classList.remove('hide'); }
ACT.fotoFile = (d, el) => fotoBox(el).querySelector('[data-foto-file]').click();
ACT.fotoCam = (d, el) => { const box = fotoBox(el); if (matchMedia('(pointer:coarse)').matches) box.querySelector('[data-foto-cam]').click(); else webcamModal(u => fotoSet(box, u), () => box.querySelector('[data-foto-file]').click()); };
CHG.fotoPick = async (v, el) => { const f = el.files && el.files[0]; if (!f) return; try { fotoSet(fotoBox(el), await fotoFromFile(f)); } catch (e) { toast(e.message, 'bad'); } el.value = ''; };
ACT.fotoDel = (d, el) => { const box = fotoBox(el), st = box._st || (box._st = {}); st.data = ''; st.hapus = true; $('[data-prev]', box).innerHTML = ic('image'); $('[data-del]', box).classList.add('hide'); };
async function webcamModal(onShot, onFail) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast('Kamera tidak tersedia.', 'warn'); return onFail && onFail(); }
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); } catch (e) { toast('Kamera tidak dapat diakses.', 'warn'); return onFail && onFail(); }
  const stop = () => stream.getTracks().forEach(t => t.stop());
  const m = openModal({ title: 'Ambil Foto Webcam', size: 'md', body: '<video id="camVid" autoplay playsinline muted style="width:100%;border-radius:12px;background:#000;max-height:60vh"></video>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="camShot">' + ic('camera') + ' Ambil Foto</button>' });
  const v = $('#camVid', m.el); v.srcObject = stream;
  const mo = new MutationObserver(() => { if (!document.contains(m.el)) { stop(); mo.disconnect(); } }); mo.observe(document.body, { childList: true, subtree: true });
  $('#camShot', m.el).addEventListener('click', () => { if (!v.videoWidth) return; const url = shrinkImg(v, v.videoWidth, v.videoHeight); stop(); closeModal(m.id); onShot(url); });
}
function fotoSave(id, data) { FOTOMEM[id] = data; mutate('barang.foto', { id, data }, null); }
function fotoHapus(id) { delete FOTOMEM[id]; mutate('barang.foto', { id, hapus: true }, () => { const b = IX.barang.get(id); if (b) b.Foto = ''; }); }
ACT.brFoto = d => {
  const b = IX.barang.get(d.id);
  if (!b) return;
  const m = openModal({ title: 'Foto Barang', sub: esc(b.Nama), size: 'sm', body: fotoField(b), footer: '<button class="btn" data-a="mclose">Tutup</button><button class="btn primary" id="fotoOk">Simpan Foto</button>' });
  $('#fotoOk', m.el).addEventListener('click', () => { const st = fotoState(m.el); closeModal(m.id); if (st.data) { fotoSave(b.ID, st.data); toast('Foto disimpan.'); } else if (st.hapus) { fotoHapus(b.ID); toast('Foto dihapus.'); } });
};

const konvRow = (u) => '<div class="konv-row"><input class="input" name="kn" placeholder="Nama satuan, mis. Kardus" value="' + esc(u.n || '') + '"><input class="input num" name="ki" inputmode="decimal" placeholder="Isi" value="' + (u.i || '') + '"><input class="input num" name="kh" inputmode="numeric" placeholder="Harga (ops.)" value="' + (u.h ? nf(u.h) : '') + '"><button type="button" class="iconbtn" style="color:var(--bad)" data-a="konvDel">' + ic('x-lg') + '</button></div>';
const konvField = b => '<div class="field full" data-konv><label>Satuan tambahan / konversi <span class="faint">(opsional)</span></label><div class="faint sm" style="margin-bottom:8px">Stok dihitung dalam satuan dasar. Contoh: Kardus isi 25, Ons isi 0,1.</div><div class="konv-head"><span>Nama satuan</span><span>Isi</span><span>Harga jual</span><span></span></div><div id="konvRows">' + konvOf(b).map(konvRow).join('') + '</div><button type="button" class="btn sm mt-8" data-a="konvAdd">' + ic('plus-lg') + ' Tambah Satuan</button></div>';
ACT.konvAdd = (d, el) => { const box = $('#konvRows', el.closest('[data-konv]')); if (box.children.length >= 8) return toast('Maksimal 8 satuan.', 'warn'); box.insertAdjacentHTML('beforeend', konvRow({})); };
ACT.konvDel = (d, el) => el.closest('.konv-row').remove();
function readKonv(root, base) {
  const out = [], seen = {};
  seen[String(base).toLowerCase()] = 1;
  for (const r of $$('.konv-row', root)) {
    const n = $('[name=kn]', r).value.trim(), iv = Number($('[name=ki]', r).value.replace(',', '.')) || 0, h = Number($('[name=kh]', r).value.replace(/\D/g, '')) || 0;
    if (!n && !iv) continue;
    if (!n) { toast('Nama satuan tambahan wajib diisi.', 'bad'); return false; }
    if (!(iv > 0)) { toast('Isi satuan "' + n + '" harus > 0.', 'bad'); return false; }
    if (r4(iv) === 1) { toast('Satuan "' + n + '" sama dengan satuan dasar.', 'bad'); return false; }
    if (seen[n.toLowerCase()]) { toast('Nama satuan "' + n + '" duplikat.', 'bad'); return false; }
    seen[n.toLowerCase()] = 1; out.push({ n, i: r4(iv), h });
  }
  return out;
}

const BRSEL = new Set();
function brSelBar(rows) {
  const n = BRSEL.size;
  if (!n) return rows.length > 1 ? '<div class="sm faint" style="padding:10px 16px 0">' + ic('check2-square') + ' Centang barang untuk mengubah nama / kategori / harga sekaligus.</div>' : '';
  const semua = rows.length > 0 && rows.every(b => BRSEL.has(b.ID));
  return '<div class="banner" style="margin:12px 16px 0;background:var(--primary-soft);color:var(--ink)"><div class="row between wrap" style="gap:10px;width:100%"><b>' + nf(n) + ' barang dipilih</b><div class="row wrap" style="gap:8px">' + (!semua && rows.length ? '<button class="btn sm" data-a="brSelFilter">Pilih semua (' + nf(rows.length) + ')</button>' : '') + '<button class="btn sm primary" data-a="brBulk">' + ic('pencil-square') + ' Ubah Massal</button><button class="btn sm" data-a="brSelClear">Batal pilih</button></div></div></div>';
}
function brFiltered() { const f = S.ui.br, q = f.q.toLowerCase().trim(); return D.barang.filter(b => (!q || (b.Nama + ' ' + b.Kode + ' ' + b.Barcode + ' ' + b.Kategori).toLowerCase().includes(q)) && (!f.kat || b.Kategori === f.kat) && (!f.status || (f.status === 'restok' ? b.Stok <= b.StokMin : barangStatus(b) === f.status))); }
CHG.brSel = (v, el) => { if (el.checked) BRSEL.add(el.dataset.id); else BRSEL.delete(el.dataset.id); PAGES.barang.update(); };
CHG.brSelAll = (v, el) => { brFiltered().forEach(b => { if (el.checked) BRSEL.add(b.ID); else BRSEL.delete(b.ID); }); PAGES.barang.update(); };
ACT.brSelFilter = () => { brFiltered().forEach(b => BRSEL.add(b.ID)); PAGES.barang.update(); };
ACT.brSelClear = () => { BRSEL.clear(); PAGES.barang.update(); };
function bulkCalc(b, o) {
  const r = { ID: b.ID }, out = { Nama: b.Nama, HargaJual: b.HargaJual, HargaBeli: b.HargaBeli, Kategori: b.Kategori, Lokasi: b.Lokasi, StokMin: b.StokMin };
  let nm = b.Nama;
  if (o.cari) nm = nm.replace(new RegExp(o.cari.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), o.ganti);
  if (o.awalan) nm = o.awalan.trim() + ' ' + nm;
  if (o.akhiran) nm = nm + ' ' + o.akhiran.trim();
  if (nm !== b.Nama) nm = titleCase(nm).trim();
  if (nm !== b.Nama) { r.Nama = nm; out.Nama = nm; }
  const adj = (v, pct) => { let x = v * (1 + pct / 100); if (o.bulat) x = Math.round(x / 100) * 100; return Math.max(0, Math.round(x)); };
  if (o.jualPct) { r.HargaJual = adj(b.HargaJual, o.jualPct); out.HargaJual = r.HargaJual; }
  if (o.beliPct) { r.HargaBeli = adj(b.HargaBeli || 0, o.beliPct); out.HargaBeli = r.HargaBeli; }
  if (o.kat && o.kat !== b.Kategori) { r.Kategori = o.kat; out.Kategori = o.kat; }
  if (o.lokasi !== '' && o.lokasi !== b.Lokasi) { r.Lokasi = o.lokasi; out.Lokasi = o.lokasi; }
  if (o.stokMin !== null && o.stokMin !== b.StokMin) { r.StokMin = o.stokMin; out.StokMin = o.stokMin; }
  return { r, out, changed: Object.keys(r).length > 1 };
}
ACT.brBulk = () => {
  const list = D.barang.filter(b => BRSEL.has(b.ID));
  if (!list.length) return;
  const kats = [...new Set(D.barang.map(b => b.Kategori).filter(Boolean))].sort();
  const m = openModal({
    title: 'Ubah Massal — ' + nf(list.length) + ' barang', size: 'lg',
    body: '<div class="form-grid"><div class="field"><label>Cari teks pada nama</label><input class="input" name="cari"></div><div class="field"><label>Ganti dengan</label><input class="input" name="ganti"></div><div class="field"><label>Awalan nama</label><input class="input" name="awalan"></div><div class="field"><label>Akhiran nama</label><input class="input" name="akhiran"></div><div class="field"><label>Kategori</label><select class="select" name="kat"><option value="">— tidak diubah —</option>' + kats.map(k => '<option>' + esc(k) + '</option>').join('') + '</select></div><div class="field"><label>Lokasi</label><input class="input" name="lokasi"></div><div class="field"><label>Stok minimum</label><input class="input num" name="stokMin" inputmode="decimal"></div><div class="field"><label>Harga jual naik/turun (%)</label><input class="input num" name="jualPct" inputmode="decimal"></div><div class="field"><label>Harga modal naik/turun (%)</label><input class="input num" name="beliPct" inputmode="decimal"></div><div class="field"><label>&nbsp;</label><label class="row" style="gap:8px;height:42px"><input type="checkbox" name="bulat" checked> Bulatkan harga ke Rp 100</label></div></div><div id="bkPrev" class="mt-16"></div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="bkSave">Terapkan</button>'
  });
  const pf = s => { const n = parseFloat(String(s).replace(',', '.')); return isFinite(n) ? n : 0; };
  const read = () => ({ cari: val(m.el, 'cari').trim(), ganti: val(m.el, 'ganti'), awalan: val(m.el, 'awalan'), akhiran: val(m.el, 'akhiran'), kat: val(m.el, 'kat'), lokasi: val(m.el, 'lokasi').trim(), stokMin: val(m.el, 'stokMin').trim() === '' ? null : Math.max(0, pf(val(m.el, 'stokMin'))), jualPct: pf(val(m.el, 'jualPct')), beliPct: pf(val(m.el, 'beliPct')), bulat: m.el.querySelector('[name=bulat]').checked });
  const prev = () => {
    const o = read(), ch = list.map(b => ({ b, c: bulkCalc(b, o) })).filter(x => x.c.changed);
    $('#bkPrev', m.el).innerHTML = '<div class="sm bold" style="margin-bottom:6px">' + (ch.length ? nf(ch.length) + ' barang akan berubah' : 'Belum ada perubahan') + '</div>' + (ch.length ? '<div class="tbl-wrap" style="max-height:220px;overflow:auto"><table class="tbl" style="min-width:0"><thead><tr><th>Sebelum</th><th>Sesudah</th><th class="r">Harga jual</th></tr></thead><tbody>' + ch.slice(0, 40).map(x => '<tr><td>' + esc(x.b.Nama) + '</td><td class="bold">' + esc(x.c.out.Nama) + '</td><td class="r num">' + rp(x.c.out.HargaJual) + '</td></tr>').join('') + '</tbody></table></div>' : '');
  };
  m.el.addEventListener('input', prev); m.el.addEventListener('change', prev); prev();
  $('#bkSave', m.el).addEventListener('click', () => {
    const ch = list.map(b => bulkCalc(b, read())).filter(x => x.changed);
    if (!ch.length) return toast('Belum ada perubahan.', 'warn');
    closeModal(m.id);
    const items = ch.map(x => x.r);
    mutate('barang.bulk', { items }, () => { items.forEach(it => { const b = IX.barang.get(it.ID); if (b) { Object.assign(b, it); b.Diubah = isoNow(); } }); });
    BRSEL.clear();
    toast(nf(items.length) + ' barang diperbarui.');
  });
};

// ═════════════════════════════════ PELANGGAN & CRM/BLAST WA ═════════════════════════════════
S.ui.pl = { q: '', tipe: '', page: 1, per: 12 };
const plHutang = id => sum(D.piutang.filter(p => p.PelangganID === id && piutangOpen(p)), p => p.Sisa);
PAGES.pelanggan = {
  render() {
    const f = S.ui.pl, tipe = [...new Set(D.pelanggan.map(p => p.Tipe).filter(Boolean))].sort(), adm = isAdmin();
    $('#pg-pelanggan').innerHTML = '<div class="page-head"><div><h1>Pelanggan &amp; CRM</h1><p>Kelola pelanggan walk-in, proyek, kontraktor, dan sinkronisasi kontak WhatsApp.</p></div><div class="row wrap" style="gap:8px">' + (adm ? '<button class="btn" data-a="crmModal">' + ic('broadcast') + ' CRM &amp; Blast WA</button>' : '') + '<button class="btn primary" data-a="plAdd">' + ic('plus-lg') + ' Tambah Pelanggan</button></div></div>' +
      '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="plq" placeholder="Cari nama, WhatsApp, alamat…" value="' + esc(f.q) + '"></div><select class="select" data-c="pltipe"><option value="">Semua Tipe</option>' + tipe.map(t => '<option ' + (f.tipe === t ? 'selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></div><div class="card flat" id="plRes"></div>';
    PAGES.pelanggan.update();
  },
  update() {
    if (!$('#plRes')) return PAGES.pelanggan.render();
    const f = S.ui.pl, q = f.q.toLowerCase().trim();
    const rows = by(D.pelanggan.filter(p => (!q || (p.Nama + ' ' + p.WhatsApp + ' ' + p.Alamat).toLowerCase().includes(q)) && (!f.tipe || p.Tipe === f.tipe)), p => p.Nama.toLowerCase());
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages);
    const sl = rows.slice((f.page - 1) * f.per, f.page * f.per);
    const acts = p => '<button class="iconbtn" style="display:inline-grid" data-a="plEdit" data-id="' + p.ID + '">' + ic('pencil') + '</button><button class="iconbtn" style="display:inline-grid;color:var(--bad)" data-a="plDel" data-id="' + p.ID + '">' + ic('trash') + '</button>';
    $('#plRes').innerHTML = !rows.length ? emptyBox('people', 'Tidak ada pelanggan.') :
      '<div class="tbl-wrap hide-m"><table class="tbl"><thead><tr><th>Nama</th><th>WhatsApp</th><th>Alamat</th><th>Tipe</th><th class="r">Piutang Aktif</th><th class="c">Aksi</th></tr></thead><tbody>' + sl.map(p => { const h = plHutang(p.ID); return '<tr><td class="bold">' + esc(p.Nama) + '</td><td class="mono">' + esc(p.WhatsApp || '—') + '</td><td>' + esc(p.Alamat || '—') + '</td><td>' + pill('info', p.Tipe || 'Eceran') + '</td><td class="r ' + (h ? 'bad-t bold' : 'muted') + '">' + (h ? rp(h) : '—') + '</td><td class="c" style="white-space:nowrap">' + acts(p) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="show-m" style="padding:12px">' + sl.map(p => { const h = plHutang(p.ID); return '<div class="lcard"><div class="row between top"><div class="grow"><div class="bold">' + esc(p.Nama) + '</div><div class="sm muted">' + esc(p.WhatsApp || 'Tanpa WA') + '</div></div>' + pill('info', p.Tipe || 'Eceran') + '</div><div class="row between"><span class="sm muted">Piutang aktif</span><b class="num ' + (h ? 'bad-t' : '') + '">' + (h ? rp(h) : '—') + '</b></div><div class="row" style="gap:6px;justify-content:flex-end">' + acts(p) + '</div></div>'; }).join('') + '</div>' + pager(rows.length, f.page, f.per, 'plPage');
  }
};
INP.plq = debounce(v => { S.ui.pl.q = v; S.ui.pl.page = 1; PAGES.pelanggan.update(); }, 120);
CHG.pltipe = v => { S.ui.pl.tipe = v; S.ui.pl.page = 1; PAGES.pelanggan.update(); };
ACT.plPage = d => { S.ui.pl.page = Math.max(1, +d.pg); PAGES.pelanggan.update(); };
ACT.plAdd = () => pelangganModal(null, () => toast('Pelanggan ditambahkan.'));
ACT.plEdit = d => { const p = IX.pel.get(d.id); if (p) pelangganModal(p, () => toast('Pelanggan diperbarui.')); };
ACT.plDel = async d => {
  const p = IX.pel.get(d.id); if (!p) return;
  if (plHutang(p.ID) > 0) return toast('Pelanggan masih punya piutang aktif.', 'bad');
  if (!(await confirmBox('Hapus pelanggan <b>' + esc(p.Nama) + '</b>?', 'Hapus', true))) return;
  mutate('pelanggan.delete', { id: p.ID }, () => { D.pelanggan = D.pelanggan.filter(x => x.ID !== p.ID); if (CART.pel === p.ID) { CART.pel = ''; saveCart(); } });
  toast('Pelanggan dihapus.');
};

// CRM & Blast WhatsApp (gas-notifikasi-wa-crm)
ACT.crmModal = async () => {
  const m = openModal({
    title: 'CRM Kontak & Blast WhatsApp (Fonnte)',
    sub: 'Sinkronkan Pelanggan & Supplier, validasi nomor WA, dan kirim broadcast ber-batch tanpa memblokir kasir',
    size: 'lg',
    body: '<div id="crmBox"><div class="empty">' + ic('hourglass-split') + ' Memuat data CRM…</div></div>',
    footer: '<button class="btn" data-a="mclose">Tutup</button>'
  });
  const load = async () => {
    try {
      const res = await call('crm.list');
      const kontak = res.kontak || [];
      const segs = [...new Set(kontak.map(k => k.Segmen).filter(Boolean))].sort();
      $('#crmBox', m.el).innerHTML =
        '<div class="row wrap mb-16" style="gap:8px"><button class="btn primary sm" id="crmSyncBtn">' + ic('arrow-repeat') + ' Sinkron dari Pelanggan &amp; Supplier</button><button class="btn sm" id="crmValBtn">' + ic('check2-circle') + ' Validasi WA (Fonnte)</button><button class="btn ok sm" id="crmBlastBtn">' + ic('whatsapp') + ' Buat Blast WA</button><button class="btn sm" id="crmDrainBtn">' + ic('send') + ' Proses Antrean Sekarang</button></div>' +
        '<div class="grid g3 mb-16"><div class="kpi" style="min-height:84px"><div class="lb">Total Kontak CRM</div><div class="v">' + kontak.length + '</div></div><div class="kpi" style="min-height:84px"><div class="lb">Nomor WA Valid</div><div class="v ok-t">' + kontak.filter(k => k.StatusWA === 'Terdaftar').length + '</div></div><div class="kpi" style="min-height:84px"><div class="lb">Opt-Out (Berhenti)</div><div class="v muted">' + kontak.filter(k => k.OptOut === 'YA').length + '</div></div></div>' +
        '<div class="tbl-wrap" style="max-height:300px;overflow:auto"><table class="tbl" style="min-width:560px"><thead><tr><th>Nama</th><th>No. WA</th><th>Segmen</th><th>Status WA</th><th>Opt-Out</th></tr></thead><tbody>' +
        (kontak.slice(0, 60).map(k => '<tr><td class="bold">' + esc(k.Nama) + '</td><td class="mono">' + esc(k.NoWA || '—') + '</td><td>' + pill('info', k.Segmen || 'Umum') + '</td><td>' + pill(k.StatusWA === 'Terdaftar' ? 'ok' : k.StatusWA === 'Tidak Terdaftar' ? 'bad' : 'mute', k.StatusWA || 'Belum Dicek') + '</td><td><button class="btn sm" data-crm-opt="' + k.KontakID + '">' + (k.OptOut === 'YA' ? 'YA (Aktifkan)' : 'TIDAK') + '</button></td></tr>').join('') || '<tr><td colspan="5" class="c muted">Klik "Sinkron" untuk menarik data Pelanggan &amp; Supplier.</td></tr>') +
        '</tbody></table></div>';

      $('#crmSyncBtn', m.el).onclick = async () => { const r = await call('crm.sync'); toast('Tersinkron: +' + r.tambah + ' baru, ' + r.perbarui + ' diperbarui.'); load(); };
      $('#crmValBtn', m.el).onclick = async () => { try { const r = await call('wa.validate', { hanyaBelum: false }); toast('Validasi ' + r.dicek + ' nomor: ' + r.terdaftar + ' terdaftar WA.'); load(); } catch (e) { toast(e.message, 'bad'); } };
      $('#crmDrainBtn', m.el).onclick = async () => { const r = await call('notif.drain'); toast('Antrean diproses: ' + (r.diproses || 0) + ' pesan.'); };
      $('#crmBlastBtn', m.el).onclick = () => {
        const mb = openModal({
          title: 'Blast WhatsApp Ber-Batch', size: 'md',
          body: '<div class="form-grid"><div class="field"><label>Judul Kampanye</label><input class="input" name="judul" value="Info Promo &amp; Material"></div><div class="field"><label>Segmen Sasaran</label><select class="select" name="segmen"><option value="">Semua Kontak (kecuali Opt-Out)</option>' + segs.map(s => '<option>' + esc(s) + '</option>').join('') + '</select></div><div class="field full"><label>Isi Pesan (gunakan {nama} dan {toko})</label><textarea class="textarea" name="pesan" rows="4" placeholder="Halo {nama}, stok semen &amp; besi di {toko} sudah ready kembali..."></textarea></div></div>',
          footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn ok" id="goBlast">' + ic('send') + ' Jadwalkan Blast</button>'
        });
        $('#goBlast', mb.el).onclick = async () => {
          try {
            const r = await call('notif.blast', { judul: val(mb.el, 'judul'), segmen: val(mb.el, 'segmen'), pesan: val(mb.el, 'pesan') });
            closeModal(mb.id);
            toast('Blast dijadwalkan untuk ' + r.dijadwalkan + ' kontak.');
          } catch (e) { toast(e.message, 'bad'); }
        };
      };
      $$('[data-crm-opt]', m.el).forEach(btn => {
        btn.onclick = async () => {
          const k = kontak.find(x => x.KontakID === btn.dataset.crmOpt);
          if (!k) return;
          k.OptOut = k.OptOut === 'YA' ? 'TIDAK' : 'YA';
          await call('crm.save', { kontak: k });
          load();
        };
      });
    } catch (e) { $('#crmBox', m.el).innerHTML = emptyBox('exclamation-triangle', e.message); }
  };
  load();
};

// ═════════════════════════════════ STOK TERPADU ═════════════════════════════════
S.ui.st = { tab: 'masuk' };
const ST_TABS = () => [['masuk', 'Stok Masuk'], ['keluar', 'Stok Keluar'], ['laporan', 'Laporan Stok'], ['opname', 'Stok Opname'], ['hutang', 'Hutang Supplier'], ['supplier', 'Supplier']].filter(t => (t[0] !== 'opname' || can('opname_input')) && (t[0] !== 'hutang' || isAdmin()));
const ST_PG = { masuk: 'stokmasuk', keluar: 'stokkeluar', laporan: 'stoklaporan', opname: 'opname', hutang: 'hutang', supplier: 'supplier' };
PAGES.stok = {
  render(opt) {
    const f = S.ui.st;
    if (opt && opt.tab) f.tab = opt.tab;
    const tabs = ST_TABS();
    if (!tabs.some(t => t[0] === f.tab)) f.tab = 'masuk';
    $('#pg-stok').innerHTML = '<div class="page-head"><div><h1>Stok</h1><p>Kelola barang masuk, barang keluar, laporan, opname, hutang supplier, dan data pemasok.</p></div><div class="tabs">' + tabs.map(t => '<button class="tab ' + (f.tab === t[0] ? 'on' : '') + '" data-a="sttab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div></div><div id="stokBody"></div>';
    PAGES[ST_PG[f.tab]].render();
  },
  update() { if (!$('#stokBody')) return PAGES.stok.render(); const p = PAGES[ST_PG[S.ui.st.tab]]; (p.update || p.render)(); }
};
ACT.sttab = d => { S.ui.st.tab = d.t; PAGES.stok.render(); };

const supNames = cur => { const l = by(D.supplier, s => s.Nama.toLowerCase()).map(s => s.Nama); if (cur && !l.includes(cur)) l.push(cur); return l; };
const supOptions = cur => '<option value="">— Tanpa supplier —</option>' + supNames(cur).map(n => '<option ' + (n === cur ? 'selected' : '') + '>' + esc(n) + '</option>').join('');
const supSelect = (chg, cur) => '<div class="row" style="gap:6px"><select class="select" data-c="' + chg + '">' + supOptions(cur) + '</select><button type="button" class="btn icon" data-a="supQuick" title="Tambah supplier">' + ic('plus-lg') + '</button></div>';
ACT.supQuick = () => supplierModal(null, s => { S.ui.sm.supplier = s.Nama; PAGES.stok.update(); });
function supplierModal(x, cb) {
  const e = x || { ID: '', Nama: '', Telepon: '', Alamat: '', Catatan: '' };
  const m = openModal({
    title: x ? 'Edit Supplier' : 'Tambah Supplier',
    body: '<div class="form-grid"><div class="field full"><label class="req">Nama supplier</label><input class="input" name="nama" value="' + esc(e.Nama) + '" autocomplete="off"></div><div class="field"><label>Telepon / WA</label><input class="input" name="telp" inputmode="tel" value="' + esc(e.Telepon) + '"></div><div class="field"><label>Alamat</label><input class="input" name="alamat" value="' + esc(e.Alamat) + '"></div><div class="field full"><label>Catatan</label><input class="input" name="cat" value="' + esc(e.Catatan) + '"></div></div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="supSave">Simpan</button>'
  });
  $('#supSave', m.el).addEventListener('click', () => {
    const nama = titleCase(val(m.el, 'nama')).trim();
    if (!nama) return toast('Nama supplier wajib diisi.', 'bad');
    const rec = { ID: e.ID || uid(), Nama: nama, Telepon: val(m.el, 'telp'), Alamat: val(m.el, 'alamat'), Catatan: val(m.el, 'cat') }, lama = e.Nama;
    closeModal(m.id);
    mutate('supplier.save', { supplier: rec }, () => { const i = D.supplier.findIndex(s => s.ID === rec.ID); if (i >= 0) D.supplier[i] = rec; else D.supplier.push(rec); if (lama && lama !== nama) D.stokMasuk.forEach(r => { if (r.Supplier === lama) r.Supplier = nama; }); });
    toast(x ? 'Supplier diperbarui.' : 'Supplier ditambahkan.');
    if (cb) cb(rec);
  });
}

S.ui.sm = { draft: [], tgl: todayStr(), supplier: '', catatan: '', page: 1, per: 10, q: '', hutang: { on: false, jt: '', dp: 0 } };
const hutangBlock = () => {
  if (!isAdmin()) return '';
  const h = S.ui.sm.hutang, tot = Math.round(sum(S.ui.sm.draft, d => d.qty * (d.beli || 0)));
  return '<div class="card flat mt-12" style="padding:12px 14px;background:var(--surface-2)"><label class="row" style="gap:10px;cursor:pointer;align-items:flex-start"><input type="checkbox" data-c="smHut" ' + (h.on ? 'checked' : '') + ' style="margin-top:4px"><span><b>Barang titipan / belum dibayar</b><span class="sm muted" style="display:block">Dicatat ke tab Hutang Supplier.</span></span></label>' +
    (h.on ? '<div class="form-grid mt-12" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr))"><div class="field"><label>Total hutang</label><div class="input" id="smHutTot" style="display:flex;align-items:center;font-weight:700">' + rp(tot) + '</div></div><div class="field"><label>Bayar DP (opsional)</label><input class="input num" inputmode="numeric" data-money data-i="smDp" value="' + (h.dp ? nf(h.dp) : '') + '" placeholder="0"></div><div class="field"><label>Jatuh tempo</label><input class="input" type="date" data-c="smJt" value="' + esc(h.jt) + '"></div></div>' : '') + '</div>';
};
PAGES.stokmasuk = {
  render() {
    const f = S.ui.sm;
    $('#stokBody').innerHTML = '<div class="card mb-16"><div class="card-h"><h3>' + ic('box-arrow-in-down') + ' Catat Barang Masuk</h3></div><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><div class="field"><label>Tanggal masuk</label><input class="input" type="date" data-c="smTgl" value="' + esc(f.tgl) + '"></div><div class="field"><label>Supplier (opsional)</label>' + supSelect('smSup', f.supplier) + '</div><div class="field"><label>Catatan (opsional)</label><input class="input" data-i="smCat" value="' + esc(f.catatan) + '" placeholder="Mis. No. surat jalan"></div></div>' +
      '<div class="field mt-12"><label>Tambah barang</label><datalist id="dlBrg">' + by(D.barang, b => b.Nama.toLowerCase()).map(b => '<option value="' + esc(b.Nama) + ' — ' + esc(b.Kode) + '">').join('') + '</datalist><input class="input" id="smPick" list="dlBrg" data-c="smPick" placeholder="Ketik nama / kode barang lalu pilih…" autocomplete="off"></div><div id="smDraft"></div></div>' +
      '<div class="card flat"><div class="card-h" style="padding:16px 18px 0"><h3>Riwayat Stok Masuk</h3></div><div class="toolbar" style="border:0;background:none"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="smq" placeholder="Cari barang atau supplier…" value="' + esc(f.q) + '"></div></div><div id="smHist"></div></div>';
    PAGES.stokmasuk.update();
  },
  update() {
    if (!$('#smDraft')) return PAGES.stokmasuk.render();
    const f = S.ui.sm, adm = isAdmin();
    $('#smDraft').innerHTML = f.draft.length ? '<div class="tbl-wrap mt-12"><table class="tbl" style="min-width:0"><thead><tr><th>Barang</th><th class="r">Stok kini</th><th class="r" style="width:130px">Jumlah masuk</th>' + (adm ? '<th class="r" style="width:150px">Harga beli / sat.</th>' : '') + '<th></th></tr></thead><tbody>' + f.draft.map((d, i) => { const b = IX.barang.get(d.id); return '<tr><td><div class="bold">' + esc(b.Nama) + '</div><div class="sm muted">' + esc(b.Kode) + '</div></td><td class="r">' + qf(b.Stok) + ' ' + esc(b.Satuan) + '</td><td class="r"><input class="input num" style="height:38px;text-align:right" inputmode="decimal" data-i="smQty" data-n="' + i + '" value="' + d.qty + '"></td>' + (adm ? '<td class="r"><input class="input num" style="height:38px;text-align:right" inputmode="numeric" data-money data-i="smBeli" data-n="' + i + '" value="' + (d.beli ? nf(d.beli) : '') + '" placeholder="0"></td>' : '') + '<td class="c"><button class="iconbtn" style="color:var(--bad)" data-a="smRm" data-n="' + i + '">' + ic('x-lg') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' + hutangBlock() + '<div class="row between wrap mt-12" style="gap:8px"><span class="muted">' + f.draft.length + ' barang</span><div class="row" style="gap:8px"><button class="btn" data-a="smClear">Kosongkan</button><button class="btn primary lg" data-a="smSave">' + ic('check2-circle') + ' Simpan Stok Masuk</button></div></div>' : '<p class="faint sm mt-8">Belum ada barang dipilih.</p>';
    const q = f.q.toLowerCase().trim(), rows = by(D.stokMasuk.filter(x => !q || (x.BarangNama + ' ' + x.Supplier + ' ' + x.Catatan).toLowerCase().includes(q)), x => x.Tanggal + x.ID, true);
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages); const sl = rows.slice((f.page - 1) * f.per, f.page * f.per);
    const acts = x => adm ? '<button class="iconbtn" style="display:inline-grid" data-a="smEdit" data-id="' + x.ID + '">' + ic('pencil') + '</button><button class="iconbtn" style="display:inline-grid;color:var(--bad)" data-a="smDel" data-id="' + x.ID + '">' + ic('trash') + '</button>' : '';
    $('#smHist').innerHTML = !rows.length ? emptyBox('box-arrow-in-down', 'Belum ada riwayat stok masuk.') :
      '<div class="tbl-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>Tanggal</th><th>Barang</th><th class="r">Jumlah</th>' + (adm ? '<th class="r">Harga Beli</th>' : '') + '<th>Supplier</th><th>Pencatat</th>' + (adm ? '<th class="c">Aksi</th>' : '') + '</tr></thead><tbody>' + sl.map(x => '<tr><td>' + fmtD(x.Tanggal) + '</td><td><div class="bold">' + esc(x.BarangNama) + '</div>' + (x.Catatan ? '<div class="sm muted">' + esc(x.Catatan) + '</div>' : '') + '</td><td class="r ok-t bold">+' + qf(x.Qty) + ' ' + esc(x.Satuan) + '</td>' + (adm ? '<td class="r">' + (x.HargaBeli ? rp(x.HargaBeli) : '—') + '</td>' : '') + '<td>' + esc(x.Supplier || '—') + '</td><td>' + esc(x.Pencatat) + '</td>' + (adm ? '<td class="c" style="white-space:nowrap">' + acts(x) + '</td>' : '') + '</tr>').join('') + '</tbody></table></div>' + pager(rows.length, f.page, f.per, 'smPage');
  }
};
INP.smq = debounce(v => { S.ui.sm.q = v; S.ui.sm.page = 1; PAGES.stokmasuk.update(); }, 120);
CHG.smSup = v => { S.ui.sm.supplier = v; }; INP.smCat = v => { S.ui.sm.catatan = v; };
CHG.smTgl = v => { if (/^\d{4}-\d{2}-\d{2}$/.test(v)) S.ui.sm.tgl = v; };
ACT.smPage = d => { S.ui.sm.page = Math.max(1, +d.pg); PAGES.stokmasuk.update(); };
CHG.smPick = (v, el) => {
  const kode = (v.split(' — ')[1] || '').trim().toLowerCase(), name = v.split(' — ')[0].trim().toLowerCase();
  const b = D.barang.find(x => kode && x.Kode.toLowerCase() === kode) || D.barang.find(x => x.Nama.toLowerCase() === name) || D.barang.find(x => x.Kode.toLowerCase() === name);
  if (!b) { if (v.trim()) toast('Barang tidak ditemukan.', 'warn'); return; }
  const f = S.ui.sm, ex = f.draft.find(d => d.id === b.ID);
  if (ex) ex.qty += 1; else f.draft.push({ id: b.ID, qty: 1, beli: isAdmin() ? (b.HargaBeli || 0) : 0, rid: uid() });
  el.value = ''; PAGES.stokmasuk.update(); el.focus();
};
INP.smQty = (v, el) => { const d = S.ui.sm.draft[+el.dataset.n]; if (d) d.qty = Number(String(v).replace(',', '.')) || 0; const t = $('#smHutTot'); if (t) t.textContent = rp(Math.round(sum(S.ui.sm.draft, d => d.qty * (d.beli || 0)))); };
INP.smBeli = (v, el) => { const d = S.ui.sm.draft[+el.dataset.n]; if (d) d.beli = Number(v.replace(/\D/g, '')) || 0; const t = $('#smHutTot'); if (t) t.textContent = rp(Math.round(sum(S.ui.sm.draft, d => d.qty * (d.beli || 0)))); };
CHG.smHut = (v, el) => { S.ui.sm.hutang.on = el.checked; PAGES.stokmasuk.update(); };
CHG.smJt = v => { S.ui.sm.hutang.jt = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };
INP.smDp = v => { S.ui.sm.hutang.dp = Number(String(v).replace(/\D/g, '')) || 0; };
ACT.smRm = d => { S.ui.sm.draft.splice(+d.n, 1); PAGES.stokmasuk.update(); };
ACT.smClear = () => { S.ui.sm.draft = []; PAGES.stokmasuk.update(); };
ACT.smSave = () => {
  const f = S.ui.sm;
  if (!f.draft.length) return;
  if (f.draft.some(d => !(d.qty > 0))) return toast('Jumlah masuk harus > 0.', 'bad');
  const adm = isAdmin(), tgl = f.tgl || todayStr(), items = f.draft.map(d => ({ id: d.id, qty: d.qty, hargaBeli: adm ? d.beli : 0, rid: d.rid })), sup = f.supplier.trim(), cat = f.catatan.trim();
  const H = adm && f.hutang.on ? f.hutang : null, tot = Math.round(sum(f.draft, d => d.qty * (d.beli || 0)));
  if (H && !sup) return toast('Pilih supplier.', 'bad');
  if (H && !(tot > 0)) return toast('Isi harga beli barang.', 'bad');
  const hid = H ? uid() : '', dp = H ? Math.min(H.dp || 0, tot) : 0;
  mutate('stokmasuk.add', { tanggal: tgl, supplier: sup, catatan: cat, items, hutang: H ? { aktif: true, id: hid, dp, jatuhTempo: H.jt } : undefined }, () => {
    if (H) D.hutang.push({ ID: hid, Tanggal: tgl, Supplier: sup, Referensi: cat, Total: tot, Dibayar: dp, Sisa: tot - dp, JatuhTempo: H.jt || '', Status: dp >= tot ? 'Lunas' : dp > 0 ? 'Sebagian' : 'Belum Lunas', Catatan: '', Riwayat: JSON.stringify(dp > 0 ? [{ t: tgl, n: dp, c: 'Uang muka', i: 'dp-' + hid, k: D.user.nama }] : []) });
    items.forEach(it => { const b = IX.barang.get(it.id); b.Stok += it.qty; b.Diubah = isoNow(); if (adm && it.hargaBeli > 0) b.HargaBeli = it.hargaBeli; D.stokMasuk.push({ ID: it.rid, Tanggal: tgl, BarangID: b.ID, BarangNama: b.Nama, Satuan: b.Satuan, Qty: it.qty, HargaBeli: adm ? it.hargaBeli : 0, Supplier: sup, Catatan: cat, Pencatat: D.user.nama, HutangID: hid }); });
  });
  S.ui.sm.draft = []; S.ui.sm.supplier = ''; S.ui.sm.catatan = ''; S.ui.sm.hutang = { on: false, jt: '', dp: 0 }; PAGES.stokmasuk.render(); toast('Stok masuk disimpan.');
};
ACT.smEdit = d => {
  const x = D.stokMasuk.find(r => r.ID === d.id); if (!x) return;
  const m = openModal({ title: 'Edit Stok Masuk', sub: esc(x.BarangNama), body: '<div class="form-grid"><div class="field"><label>Tanggal</label><input class="input" type="date" name="tgl" value="' + esc(x.Tanggal) + '"></div><div class="field"><label class="req">Jumlah</label><input class="input num" name="qty" inputmode="decimal" value="' + x.Qty + '"></div><div class="field"><label>Harga beli</label>' + moneyInput('beli', x.HargaBeli) + '</div><div class="field"><label>Supplier</label><select class="select" name="sup">' + supOptions(x.Supplier) + '</select></div><div class="field full"><label>Catatan</label><input class="input" name="cat" value="' + esc(x.Catatan) + '"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="smEs">Simpan</button>' });
  $('#smEs', m.el).addEventListener('click', () => {
    const qty = Number(val(m.el, 'qty').replace(',', '.')) || 0; if (!(qty > 0)) return toast('Jumlah harus > 0.', 'bad');
    const b = IX.barang.get(x.BarangID), delta = qty - x.Qty; if (b && b.Stok + delta < 0) return toast('Stok tidak cukup.', 'bad');
    const rec = { ID: x.ID, Qty: qty, HargaBeli: numv(m.el, 'beli'), Supplier: val(m.el, 'sup'), Catatan: val(m.el, 'cat'), Tanggal: val(m.el, 'tgl') || x.Tanggal };
    closeModal(m.id); mutate('stokmasuk.save', { masuk: rec }, () => { if (b) b.Stok += delta; Object.assign(x, rec); }); toast('Stok masuk diperbarui.');
  });
};
ACT.smDel = async d => {
  const x = D.stokMasuk.find(r => r.ID === d.id); if (!x) return; const b = IX.barang.get(x.BarangID);
  if (b && b.Stok - x.Qty < 0) return toast('Stok saat ini lebih kecil dari jumlah masuk ini.', 'bad');
  if (!(await confirmBox('Hapus catatan stok masuk ini?', 'Hapus', true))) return;
  mutate('stokmasuk.delete', { id: x.ID }, () => { if (b) b.Stok -= x.Qty; D.stokMasuk = D.stokMasuk.filter(r => r.ID !== x.ID); });
};

S.ui.sk = { draft: [], tgl: todayStr(), alasan: '', catatan: '', page: 1, per: 10, q: '', fa: '' };
const skAlasan = () => S.ui.sk.alasan && opsiList('alasan').includes(S.ui.sk.alasan) ? S.ui.sk.alasan : (opsiList('alasan')[0] || '');
PAGES.stokkeluar = {
  render() {
    const f = S.ui.sk; f.alasan = skAlasan();
    $('#stokBody').innerHTML = '<div class="card mb-16"><div class="card-h"><h3>' + ic('box-arrow-up') + ' Catat Barang Keluar</h3></div><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))"><div class="field"><label>Tanggal</label><input class="input" type="date" data-c="skTgl" value="' + esc(f.tgl) + '"></div><div class="field"><label class="req">Alasan</label><div class="row" style="gap:6px"><select class="select" data-c="skAlasan" data-opsi="alasan">' + opsiOptions('alasan', f.alasan) + '</select><button type="button" class="btn icon" data-a="opsiKelola" data-j="alasan">' + ic('gear') + '</button></div></div><div class="field"><label>Catatan</label><input class="input" data-i="skCat" value="' + esc(f.catatan) + '" placeholder="Mis. Pecah bongkar muat"></div></div>' +
      '<div class="field mt-12"><label>Tambah barang</label><datalist id="dlBrgK">' + by(D.barang, b => b.Nama.toLowerCase()).map(b => '<option value="' + esc(b.Nama) + ' — ' + esc(b.Kode) + '">').join('') + '</datalist><input class="input" id="skPick" list="dlBrgK" data-c="skPick" placeholder="Ketik nama / kode barang…" autocomplete="off"></div><div id="skDraft"></div></div>' +
      '<div class="card flat"><div class="card-h" style="padding:16px 18px 0"><h3>Riwayat Stok Keluar</h3></div><div class="toolbar" style="border:0;background:none"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="skq" placeholder="Cari barang…" value="' + esc(f.q) + '"></div></div><div id="skHist"></div></div>';
    PAGES.stokkeluar.update();
  },
  update() {
    if (!$('#skDraft')) return PAGES.stokkeluar.render();
    const f = S.ui.sk, adm = isAdmin();
    $('#skDraft').innerHTML = f.draft.length ? '<div class="tbl-wrap mt-12"><table class="tbl" style="min-width:0"><thead><tr><th>Barang</th><th class="r">Stok kini</th><th class="r" style="width:140px">Jumlah keluar</th><th></th></tr></thead><tbody>' + f.draft.map((d, i) => { const b = IX.barang.get(d.id); return '<tr><td class="bold">' + esc(b.Nama) + '</td><td class="r">' + qf(b.Stok) + '</td><td class="r"><input class="input num" style="height:38px;text-align:right" inputmode="decimal" data-i="skQty" data-n="' + i + '" value="' + d.qty + '"></td><td class="c"><button class="iconbtn" style="color:var(--bad)" data-a="skRm" data-n="' + i + '">' + ic('x-lg') + '</button></td></tr>'; }).join('') + '</tbody></table></div><div class="row mt-12" style="gap:8px;justify-content:flex-end"><button class="btn" data-a="skClear">Kosongkan</button><button class="btn primary" data-a="skSave">' + ic('check-lg') + ' Simpan Stok Keluar</button></div>' : '<p class="faint sm mt-8">Belum ada barang dipilih.</p>';
    const q = f.q.toLowerCase().trim(), rows = by(D.stokKeluar.filter(x => !q || (x.BarangNama + ' ' + x.Catatan + ' ' + x.Alasan).toLowerCase().includes(q)), x => x.Tanggal + x.ID, true);
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages); const sl = rows.slice((f.page - 1) * f.per, f.page * f.per);
    $('#skHist').innerHTML = !rows.length ? emptyBox('box-arrow-up', 'Belum ada riwayat stok keluar.') :
      '<div class="tbl-wrap"><table class="tbl" style="min-width:480px"><thead><tr><th>Tanggal</th><th>Barang</th><th class="r">Jumlah</th><th>Alasan</th><th>Pencatat</th>' + (adm ? '<th class="c">Aksi</th>' : '') + '</tr></thead><tbody>' + sl.map(x => '<tr><td>' + fmtD(x.Tanggal) + '</td><td><b>' + esc(x.BarangNama) + '</b></td><td class="r bad-t bold">−' + qf(x.Qty) + ' ' + esc(x.Satuan) + '</td><td>' + pill('warn', x.Alasan) + '</td><td>' + esc(x.Pencatat) + '</td>' + (adm ? '<td class="c"><button class="iconbtn" style="color:var(--bad)" data-a="skDel" data-id="' + x.ID + '">' + ic('trash') + '</button></td>' : '') + '</tr>').join('') + '</tbody></table></div>' + pager(rows.length, f.page, f.per, 'skPage');
  }
};
INP.skq = debounce(v => { S.ui.sk.q = v; S.ui.sk.page = 1; PAGES.stokkeluar.update(); }, 120);
INP.skCat = v => { S.ui.sk.catatan = v; }; CHG.skTgl = v => { S.ui.sk.tgl = v; }; CHG.skAlasan = v => { S.ui.sk.alasan = v; };
ACT.skPage = d => { S.ui.sk.page = Math.max(1, +d.pg); PAGES.stokkeluar.update(); };
CHG.skPick = (v, el) => {
  const kode = (v.split(' — ')[1] || '').trim().toLowerCase(), name = v.split(' — ')[0].trim().toLowerCase();
  const b = D.barang.find(x => kode && x.Kode.toLowerCase() === kode) || D.barang.find(x => x.Nama.toLowerCase() === name) || D.barang.find(x => x.Kode.toLowerCase() === name);
  if (!b) return;
  if (b.Stok <= 0) { el.value = ''; return toast('Stok kosong.', 'warn'); }
  const f = S.ui.sk, ex = f.draft.find(d => d.id === b.ID);
  if (ex) ex.qty += 1; else f.draft.push({ id: b.ID, qty: 1, rid: uid() });
  el.value = ''; PAGES.stokkeluar.update();
};
INP.skQty = (v, el) => { const d = S.ui.sk.draft[+el.dataset.n]; if (d) d.qty = Number(String(v).replace(',', '.')) || 0; };
ACT.skRm = d => { S.ui.sk.draft.splice(+d.n, 1); PAGES.stokkeluar.update(); };
ACT.skClear = () => { S.ui.sk.draft = []; PAGES.stokkeluar.update(); };
ACT.skSave = () => {
  const f = S.ui.sk; if (!f.draft.length) return;
  const alasan = skAlasan(); if (!alasan) return toast('Pilih alasan.', 'bad');
  for (const d of f.draft) { const b = IX.barang.get(d.id); if (!(d.qty > 0) || d.qty > b.Stok) return toast('Jumlah tidak valid / melebihi stok.', 'bad'); }
  const tgl = f.tgl || todayStr(), cat = f.catatan.trim(), items = f.draft.map(d => ({ id: d.id, qty: d.qty, rid: d.rid }));
  mutate('stokkeluar.add', { tanggal: tgl, alasan, catatan: cat, items }, () => { items.forEach(it => { const b = IX.barang.get(it.id); b.Stok -= it.qty; D.stokKeluar.push({ ID: it.rid, Tanggal: tgl, BarangID: b.ID, BarangNama: b.Nama, Satuan: b.Satuan, Qty: it.qty, Alasan: alasan, Catatan: cat, Pencatat: D.user.nama }); }); });
  f.draft = []; f.catatan = ''; PAGES.stokkeluar.render(); toast('Stok keluar disimpan.');
};
ACT.skDel = async d => { const x = D.stokKeluar.find(r => r.ID === d.id); if (!x) return; const b = IX.barang.get(x.BarangID); if (await confirmBox('Hapus stok keluar? Stok dikembalikan.', 'Hapus', true)) mutate('stokkeluar.delete', { id: x.ID }, () => { if (b) b.Stok += x.Qty; D.stokKeluar = D.stokKeluar.filter(r => r.ID !== x.ID); }); };

// Laporan Stok
const slMonthStart = () => todayStr().slice(0, 8) + '01';
S.ui.sl = { dari: slMonthStart(), sampai: todayStr(), data: null, key: '', loading: false, err: '', q: '', kat: '', moved: true, page: 1, per: 25 };
async function slLoad(force) {
  const f = S.ui.sl, key = f.dari + '|' + f.sampai;
  if (!force && f.data && f.key === key) return;
  f.loading = true; f.err = ''; PAGES.stoklaporan.update();
  for (let i = 0; i < 10 && Q.items.length; i++) await sleep(400);
  try { const r = await call('stok.laporan', { dari: f.dari, sampai: f.sampai }); if (key === f.dari + '|' + f.sampai) { f.data = r; f.key = key; } } catch (e) { f.err = e.message; }
  f.loading = false; if (S.page === 'stok' && S.ui.st.tab === 'laporan') PAGES.stoklaporan.update();
}
const slRows = () => { const f = S.ui.sl, q = f.q.toLowerCase().trim(); return f.data ? by(f.data.rows.filter(r => (!f.kat || r.kategori === f.kat) && (!q || (r.nama + ' ' + r.kode).toLowerCase().includes(q)) && (!f.moved || r.masuk || r.keluar || r.terjual || r.opname)), r => r.nama.toLowerCase()) : []; };
PAGES.stoklaporan = {
  render() {
    const f = S.ui.sl, kats = [...new Set(D.barang.map(b => b.Kategori))].sort();
    $('#stokBody').innerHTML = '<div class="row between wrap mb-12" style="gap:8px"><h3>Laporan Pergerakan Stok</h3><button class="btn" data-a="slExport">' + ic('download') + ' Ekspor CSV</button></div>' +
      '<div class="card mb-16"><div class="form-grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><div class="field"><label>Dari</label><input class="input" type="date" data-c="slDari" value="' + esc(f.dari) + '"></div><div class="field"><label>Sampai</label><input class="input" type="date" data-c="slSampai" value="' + esc(f.sampai) + '"></div></div></div>' +
      '<div id="slKpi"></div><div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="slq" placeholder="Cari barang…" value="' + esc(f.q) + '"></div><select class="select" data-c="slKat"><option value="">Semua Kategori</option>' + kats.map(k => '<option ' + (f.kat === k ? 'selected' : '') + '>' + esc(k) + '</option>').join('') + '</select><label class="row sm" style="gap:6px"><input type="checkbox" data-c="slMoved" ' + (f.moved ? 'checked' : '') + '> Hanya yang bergerak</label></div><div class="card flat" id="slRes"></div>';
    PAGES.stoklaporan.update(); slLoad();
  },
  update() {
    if (!$('#slRes')) return PAGES.stoklaporan.render();
    const f = S.ui.sl, adm = isAdmin();
    if (f.loading && !f.data) return void ($('#slRes').innerHTML = emptyBox('hourglass-split', 'Memuat laporan…'));
    if (f.err) return void ($('#slRes').innerHTML = emptyBox('exclamation-triangle', f.err));
    if (!f.data) return;
    const all = f.data.rows, rows = slRows(), T = k => sum(all, r => r[k]);
    $('#slKpi').innerHTML = '<div class="grid g3 mb-16"><div class="kpi" style="min-height:96px"><div class="lb">Barang masuk</div><div class="v ok-t">' + qf(T('masuk')) + '</div></div><div class="kpi" style="min-height:96px"><div class="lb">Terjual</div><div class="v">' + qf(T('terjual')) + '</div></div><div class="kpi" style="min-height:96px"><div class="lb">Nilai Persediaan</div><div class="v" style="font-size:20px">' + (adm ? rp(sum(all, r => Math.max(0, r.akhir) * (r.hargaBeli || 0))) : '—') + '</div></div></div>';
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages); const sl = rows.slice((f.page - 1) * f.per, f.page * f.per);
    $('#slRes').innerHTML = !rows.length ? emptyBox('file-earmark-bar-graph', 'Tidak ada pergerakan stok.') :
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Barang</th><th class="r">Awal</th><th class="r">Masuk</th><th class="r">Terjual</th><th class="r">Keluar</th><th class="r">Opname</th><th class="r">Akhir</th></tr></thead><tbody>' + sl.map(r => '<tr><td><b>' + esc(r.nama) + '</b><div class="sm muted">' + esc(r.kode) + '</div></td><td class="r num">' + qf(r.awal) + '</td><td class="r num ok-t">+' + qf(r.masuk) + '</td><td class="r num">' + qf(r.terjual) + '</td><td class="r num bad-t">−' + qf(r.keluar) + '</td><td class="r num">' + qf(r.opname) + '</td><td class="r num bold">' + qf(r.akhir) + '</td></tr>').join('') + '</tbody></table></div>' + pager(rows.length, f.page, f.per, 'slPage');
  }
};
CHG.slDari = v => { S.ui.sl.dari = v; slLoad(true); }; CHG.slSampai = v => { S.ui.sl.sampai = v; slLoad(true); };
INP.slq = debounce(v => { S.ui.sl.q = v; S.ui.sl.page = 1; PAGES.stoklaporan.update(); }, 120);
CHG.slKat = v => { S.ui.sl.kat = v; S.ui.sl.page = 1; PAGES.stoklaporan.update(); };
CHG.slMoved = (v, el) => { S.ui.sl.moved = el.checked; S.ui.sl.page = 1; PAGES.stoklaporan.update(); };
ACT.slPage = d => { S.ui.sl.page = Math.max(1, +d.pg); PAGES.stoklaporan.update(); };
ACT.slExport = () => { const f = S.ui.sl; if (!f.data) return; exportCSV('laporan_stok_' + f.dari + '.csv', [['Kode', 'Barang', 'Awal', 'Masuk', 'Terjual', 'Keluar', 'Opname', 'Akhir']].concat(slRows().map(r => [r.kode, r.nama, r.awal, r.masuk, r.terjual, r.keluar, r.opname, r.akhir]))); };

// Stok Opname
S.ui.op = { q: '', kat: '', vals: {} };
PAGES.opname = {
  render() {
    const f = S.ui.op, kats = [...new Set(D.barang.map(b => b.Kategori))].sort(), adm = isAdmin();
    $('#stokBody').innerHTML = '<div class="row between wrap mb-12" style="gap:8px"><div><h3>Stok Opname</h3><p class="sm muted">' + (adm ? 'Sebagai Admin, hasil langsung berlaku.' : 'Hasil dikirim ke Admin untuk disetujui.') + '</p></div><button class="btn primary" data-a="opSubmit">' + ic('send-check') + ' <span id="opSubT">Kirim Hasil Opname</span></button></div>' +
      '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="opq" placeholder="Cari barang…" value="' + esc(f.q) + '"></div><select class="select" data-c="opkat"><option value="">Semua Kategori</option>' + kats.map(k => '<option ' + (f.kat === k ? 'selected' : '') + '>' + esc(k) + '</option>').join('') + '</select></div><div class="card flat" id="opList"></div><div class="card mt-16"><div class="card-h"><h3>Riwayat Opname</h3></div><div id="opHist"></div></div>';
    PAGES.opname.update();
  },
  update() {
    if (!$('#opList')) return PAGES.opname.render();
    const f = S.ui.op, q = f.q.toLowerCase();
    const rows = by(D.barang.filter(b => (!f.kat || b.Kategori === f.kat) && (!q || (b.Nama + ' ' + b.Kode).toLowerCase().includes(q))), b => b.Nama.toLowerCase()).slice(0, 120);
    $('#opList').innerHTML = !rows.length ? emptyBox('search', 'Barang tidak ditemukan.') : '<div class="tbl-wrap"><table class="tbl" style="min-width:480px"><thead><tr><th>Barang</th><th class="r">Stok sistem</th><th class="r" style="width:150px">Stok fisik</th><th class="r">Selisih</th></tr></thead><tbody>' + rows.map(b => { const v = f.vals[b.ID], sel = v === undefined || v === '' ? null : Number(v) - b.Stok; return '<tr><td><b>' + esc(b.Nama) + '</b><div class="sm muted">' + esc(b.Kode) + '</div></td><td class="r">' + qf(b.Stok) + '</td><td class="r"><input class="input num" style="height:38px;text-align:right" inputmode="decimal" data-i="opv" data-id="' + b.ID + '" value="' + (v === undefined ? '' : v) + '" placeholder="—"></td><td class="r" id="opsel-' + b.ID + '">' + opSel(sel) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    const batches = {}; D.opname.forEach(o => { (batches[o.Batch] = batches[o.Batch] || []).push(o); });
    const bl = Object.values(batches).sort((a, b) => b[0].Tanggal.localeCompare(a[0].Tanggal)).slice(0, 8);
    $('#opHist').innerHTML = bl.length ? bl.map(b => '<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line-soft)"><div><b>' + fmtDT(b[0].Tanggal) + ' • ' + b.length + ' barang</b><div class="sm muted">Oleh ' + esc(b[0].Pengaju) + '</div></div>' + pill(b[0].Status === 'Disetujui' ? 'ok' : b[0].Status === 'Ditolak' ? 'bad' : 'warn', b[0].Status) + '</div>').join('') : emptyBox('clipboard-check', 'Belum ada riwayat opname.');
  }
};
const opSel = s => s === null ? '<span class="faint">—</span>' : s === 0 ? '<span class="ok-t bold">Sesuai</span>' : '<b class="' + (s < 0 ? 'bad-t' : 'warn-t') + '">' + (s > 0 ? '+' : '') + qf(s) + '</b>';
INP.opq = debounce(v => { S.ui.op.q = v; PAGES.opname.update(); }, 120); CHG.opkat = v => { S.ui.op.kat = v; PAGES.opname.update(); };
INP.opv = (v, el) => { const b = IX.barang.get(el.dataset.id); S.ui.op.vals[b.ID] = v.replace(',', '.'); const c = $('#opsel-' + b.ID); if (c) c.innerHTML = opSel(v === '' ? null : Number(v) - b.Stok); };
ACT.opSubmit = async () => {
  const f = S.ui.op, items = Object.keys(f.vals).filter(id => f.vals[id] !== '' && IX.barang.get(id) && Number(f.vals[id]) !== IX.barang.get(id).Stok).map(id => ({ id, fisik: Number(f.vals[id]) }));
  if (!items.length) return toast('Belum ada selisih stok.', 'warn');
  if (!(await confirmBox('Kirim hasil opname untuk <b>' + items.length + ' barang</b>?', 'Kirim'))) return;
  const batch = uid(), tgl = isoNow(), adm = isAdmin();
  mutate('opname.submit', { batch, items }, () => {
    const snapA = [];
    items.forEach(i => { const b = IX.barang.get(i.id); D.opname.push({ ID: uid(), Batch: batch, Tanggal: tgl, BarangID: b.ID, BarangNama: b.Nama, StokSistem: b.Stok, StokFisik: i.fisik, Selisih: i.fisik - b.Stok, Status: adm ? 'Disetujui' : 'Menunggu', Pengaju: D.user.nama }); snapA.push({ id: b.ID, nama: b.Nama, sistem: b.Stok, fisik: i.fisik }); if (adm) b.Stok = i.fisik; });
    if (!adm) D.persetujuan.push({ ID: 'op-' + batch, Jenis: 'Opname', Target: batch, DataSebelum: '', DataSesudah: JSON.stringify(snapA), Pengaju: D.user.nama, PengajuEmail: D.user.email, Tanggal: tgl, Status: 'Menunggu', Alasan: '', Diputuskan: '' });
  });
  f.vals = {}; PAGES.opname.render(); toast(adm ? 'Stok diperbarui.' : 'Hasil opname dikirim ke Admin.');
};

// Tab Hutang Supplier & Tab Supplier
S.ui.hu = { q: '', st: 'buka', page: 1, per: 10 };
const huOverdue = h => h.Sisa > 0 && h.JatuhTempo && h.JatuhTempo < todayStr();
PAGES.hutang = {
  render() {
    const f = S.ui.hu;
    $('#stokBody').innerHTML = '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="huq" placeholder="Cari supplier…" value="' + esc(f.q) + '"></div><select class="select" data-c="huSt"><option value="buka" ' + (f.st === 'buka' ? 'selected' : '') + '>Belum Lunas</option><option value="lunas" ' + (f.st === 'lunas' ? 'selected' : '') + '>Lunas</option><option value="" ' + (f.st === '' ? 'selected' : '') + '>Semua</option></select></div><div class="card flat" id="huRes"></div>';
    PAGES.hutang.update();
  },
  update() {
    if (!$('#huRes')) return PAGES.hutang.render();
    const f = S.ui.hu, q = f.q.toLowerCase().trim(), all = D.hutang || [];
    const rows = by(all.filter(h => (f.st === 'buka' ? h.Sisa > 0 : f.st === 'lunas' ? h.Sisa <= 0 : true) && (!q || (h.Supplier + ' ' + h.Referensi).toLowerCase().includes(q))), h => (h.JatuhTempo || '9999') + h.Tanggal);
    const pages = Math.max(1, Math.ceil(rows.length / f.per)); f.page = Math.min(f.page, pages); const sl = rows.slice((f.page - 1) * f.per, f.page * f.per);
    const stp = h => h.Sisa <= 0 ? pill('ok', 'Lunas') : huOverdue(h) ? pill('bad', 'Lewat tempo') : h.Dibayar > 0 ? pill('warn', 'Sebagian') : pill('mute', 'Belum Lunas');
    $('#huRes').innerHTML = !rows.length ? emptyBox('cash-stack', 'Belum ada hutang supplier.') :
      '<div class="tbl-wrap"><table class="tbl" style="min-width:540px"><thead><tr><th>Supplier</th><th>Tanggal</th><th>Jatuh Tempo</th><th class="r">Total</th><th class="r">Sisa</th><th>Status</th><th class="c">Aksi</th></tr></thead><tbody>' + sl.map(h => '<tr><td class="bold">' + esc(h.Supplier) + '</td><td>' + fmtD(h.Tanggal) + '</td><td>' + fmtD(h.JatuhTempo) + '</td><td class="r num">' + rp(h.Total) + '</td><td class="r num bold bad-t">' + rp(h.Sisa) + '</td><td>' + stp(h) + '</td><td class="c">' + (h.Sisa > 0 ? '<button class="btn sm primary" data-a="huPay" data-id="' + h.ID + '">Bayar</button>' : '') + ' <button class="iconbtn" style="display:inline-grid;color:var(--bad)" data-a="huDel" data-id="' + h.ID + '">' + ic('trash') + '</button></td></tr>').join('') + '</tbody></table></div>' + pager(rows.length, f.page, f.per, 'huPage');
  }
};
INP.huq = debounce(v => { S.ui.hu.q = v; PAGES.hutang.update(); }, 120); CHG.huSt = v => { S.ui.hu.st = v; PAGES.hutang.update(); }; ACT.huPage = d => { S.ui.hu.page = +d.pg; PAGES.hutang.update(); };
ACT.huPay = d => {
  const h = D.hutang.find(x => x.ID === d.id); if (!h || h.Sisa <= 0) return;
  const m = openModal({ title: 'Bayar Hutang Supplier', sub: esc(h.Supplier), size: 'sm', body: '<div class="field"><label class="req">Nominal</label>' + moneyInput('nom', h.Sisa) + '</div><div class="field mt-12"><label>Catatan</label><input class="input" name="cat"></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="huOk">Simpan</button>' });
  $('#huOk', m.el).addEventListener('click', () => {
    const n = numv(m.el, 'nom'); if (!(n > 0) || n > h.Sisa) return toast('Nominal tidak valid.', 'bad');
    const pid = uid(); closeModal(m.id);
    mutate('hutang.bayar', { id: h.ID, nominal: n, tanggal: todayStr(), catatan: val(m.el, 'cat'), payId: pid }, () => { h.Dibayar += n; h.Sisa -= n; h.Status = h.Sisa <= 0 ? 'Lunas' : 'Sebagian'; });
    toast('Pembayaran hutang dicatat.');
  });
};
ACT.huDel = async d => { if (await confirmBox('Hapus catatan hutang ini?', 'Hapus', true)) mutate('hutang.delete', { id: d.id }, () => { D.hutang = D.hutang.filter(x => x.ID !== d.id); }); };

S.ui.sp = { q: '' };
PAGES.supplier = {
  render() {
    $('#stokBody').innerHTML = '<div class="row between wrap mb-12"><h3>Supplier</h3><button class="btn primary" data-a="supEdit">' + ic('plus-lg') + ' Tambah Supplier</button></div><div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="spq" placeholder="Cari supplier…" value="' + esc(S.ui.sp.q) + '"></div></div><div class="card flat" id="spRes"></div>';
    PAGES.supplier.update();
  },
  update() {
    if (!$('#spRes')) return PAGES.supplier.render();
    const q = S.ui.sp.q.toLowerCase().trim(), adm = isAdmin(), rows = by(D.supplier.filter(s => !q || (s.Nama + ' ' + s.Telepon + ' ' + s.Alamat).toLowerCase().includes(q)), s => s.Nama.toLowerCase());
    $('#spRes').innerHTML = !rows.length ? emptyBox('truck', 'Belum ada supplier.') : '<div class="tbl-wrap"><table class="tbl" style="min-width:480px"><thead><tr><th>Nama</th><th>Telepon</th><th>Alamat</th><th>Catatan</th>' + (adm ? '<th class="c">Aksi</th>' : '') + '</tr></thead><tbody>' + rows.map(s => '<tr><td class="bold">' + esc(s.Nama) + '</td><td>' + esc(s.Telepon || '—') + '</td><td>' + esc(s.Alamat || '—') + '</td><td>' + esc(s.Catatan || '—') + '</td>' + (adm ? '<td class="c"><button class="iconbtn" data-a="supEdit" data-id="' + s.ID + '">' + ic('pencil') + '</button><button class="iconbtn" style="color:var(--bad)" data-a="supDel" data-id="' + s.ID + '">' + ic('trash') + '</button></td>' : '') + '</tr>').join('') + '</tbody></table></div>';
  }
};
INP.spq = debounce(v => { S.ui.sp.q = v; PAGES.supplier.update(); }, 120);
ACT.supEdit = d => supplierModal(d.id ? D.supplier.find(s => s.ID === d.id) : null);
ACT.supDel = async d => { if (await confirmBox('Hapus supplier ini?', 'Hapus', true)) mutate('supplier.delete', { id: d.id }, () => { D.supplier = D.supplier.filter(x => x.ID !== d.id); }); };

// ═════════════════════════════════ PENGELUARAN ═════════════════════════════════
S.ui.px = { month: todayStr().slice(0, 7), kat: '', q: '' };
const monthLabel = ym => { const [y, m] = ym.split('-').map(Number); return MONF[m - 1] + ' ' + y; };
PAGES.pengeluaran = {
  render() {
    const f = S.ui.px;
    $('#pg-pengeluaran').innerHTML = '<div class="page-head"><div><h1>Pengeluaran</h1><p>Catat biaya operasional toko.</p></div><button class="btn primary" data-a="pxEdit">' + ic('plus-lg') + ' Tambah Pengeluaran</button></div>' +
      '<div class="row between mb-16"><button class="btn icon" data-a="pxmon" data-n="-1">' + ic('chevron-left') + '</button><h3 id="pxMonth"></h3><button class="btn icon" data-a="pxmon" data-n="1">' + ic('chevron-right') + '</button></div><div id="pxKpi"></div>' +
      '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="pxq" placeholder="Cari keterangan…" value="' + esc(f.q) + '"></div><select class="select" data-c="pxkat" id="pxKatSel"></select><button class="btn" data-a="pxExport">' + ic('download') + ' Ekspor CSV</button></div><div class="card flat" id="pxRes"></div>';
    PAGES.pengeluaran.update();
  },
  update() {
    if (!$('#pxRes')) return PAGES.pengeluaran.render();
    const f = S.ui.px, q = f.q.toLowerCase().trim(), bulan = D.pengeluaran.filter(x => x.Tanggal.startsWith(f.month)), kats = [...new Set(bulan.map(x => x.Kategori))].sort();
    $('#pxMonth').textContent = monthLabel(f.month);
    $('#pxKatSel').innerHTML = '<option value="">Semua Kategori</option>' + kats.map(k => '<option ' + (f.kat === k ? 'selected' : '') + '>' + esc(k) + '</option>').join('');
    const rows = by(bulan.filter(x => (!f.kat || x.Kategori === f.kat) && (!q || (x.Keterangan + ' ' + x.Kategori).toLowerCase().includes(q))), x => x.Tanggal + x.ID, true);
    $('#pxKpi').innerHTML = '<div class="grid g2 mb-16"><div class="kpi" style="min-height:96px"><div class="lb">Total pengeluaran bulan ini</div><div class="ic bad">' + ic('cash-coin') + '</div><div class="v bad-t">' + rp(sum(bulan, x => x.Jumlah)) + '</div><div class="ft">' + bulan.length + ' catatan</div></div><div class="kpi" style="min-height:96px"><div class="lb">Filter tampil</div><div class="v">' + rp(sum(rows, x => x.Jumlah)) + '</div></div></div>';
    $('#pxRes').innerHTML = !rows.length ? emptyBox('cash-coin', 'Belum ada pengeluaran bulan ini.') :
      '<div class="tbl-wrap"><table class="tbl" style="min-width:480px"><thead><tr><th>Tanggal</th><th>Kategori</th><th>Keterangan</th><th class="r">Jumlah</th><th class="c">Aksi</th></tr></thead><tbody>' + rows.map(x => '<tr><td>' + fmtD(x.Tanggal) + '</td><td>' + pill('info', x.Kategori) + '</td><td>' + esc(x.Keterangan || '—') + '</td><td class="r bold num">' + rp(x.Jumlah) + '</td><td class="c"><button class="iconbtn" data-a="pxEdit" data-id="' + x.ID + '">' + ic('pencil') + '</button><button class="iconbtn" style="color:var(--bad)" data-a="pxDel" data-id="' + x.ID + '">' + ic('trash') + '</button></td></tr>').join('') + '</tbody></table></div>';
  }
};
ACT.pxmon = d => { const [y, m] = S.ui.px.month.split('-').map(Number), dt = new Date(y, m - 1 + (+d.n), 1); S.ui.px.month = dt.getFullYear() + '-' + pad(dt.getMonth() + 1); S.ui.px.kat = ''; PAGES.pengeluaran.update(); };
INP.pxq = debounce(v => { S.ui.px.q = v; PAGES.pengeluaran.update(); }, 120); CHG.pxkat = v => { S.ui.px.kat = v; PAGES.pengeluaran.update(); };
ACT.pxExport = () => exportCSV('pengeluaran_' + S.ui.px.month + '.csv', [['Tanggal', 'Kategori', 'Keterangan', 'Jumlah']].concat(D.pengeluaran.filter(x => x.Tanggal.startsWith(S.ui.px.month)).map(x => [x.Tanggal, x.Kategori, x.Keterangan, x.Jumlah])));
ACT.pxEdit = d => {
  const x = d.id ? D.pengeluaran.find(r => r.ID === d.id) : { ID: '', Tanggal: todayStr(), Kategori: opsiList('pengeluaran')[0] || 'Lainnya', Keterangan: '', Jumlah: 0 };
  const m = openModal({ title: d.id ? 'Edit Pengeluaran' : 'Tambah Pengeluaran', body: '<div class="form-grid"><div class="field"><label>Tanggal</label><input class="input" type="date" name="tgl" value="' + esc(x.Tanggal) + '"></div><div class="field"><label class="req">Kategori</label>' + opsiSelect('Kategori', 'pengeluaran', x.Kategori) + '</div><div class="field full"><label class="req">Jumlah (Rp)</label>' + moneyInput('jml', x.Jumlah) + '</div><div class="field full"><label>Keterangan</label><input class="input" name="ket" value="' + esc(x.Keterangan) + '"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="pxSave">Simpan</button>' });
  $('#pxSave', m.el).addEventListener('click', () => {
    const jml = numv(m.el, 'jml'), kat = val(m.el, 'Kategori'); if (!kat || !(jml > 0)) return toast('Lengkapi kategori dan jumlah.', 'bad');
    const rec = { ID: x.ID || uid(), Tanggal: val(m.el, 'tgl') || todayStr(), Kategori: kat, Keterangan: val(m.el, 'ket'), Jumlah: jml, Pencatat: D.user.nama };
    closeModal(m.id); mutate('pengeluaran.save', { pengeluaran: rec }, () => { const i = D.pengeluaran.findIndex(r => r.ID === rec.ID); if (i >= 0) D.pengeluaran[i] = rec; else D.pengeluaran.push(rec); });
    toast('Pengeluaran disimpan.');
  });
};
ACT.pxDel = async d => { if (await confirmBox('Hapus pengeluaran ini?', 'Hapus', true)) mutate('pengeluaran.delete', { id: d.id }, () => { D.pengeluaran = D.pengeluaran.filter(r => r.ID !== d.id); }); };

// ═════════════════════════════════ PIUTANG & TITIPAN ═════════════════════════════════
S.ui.pt = { tab: 'piutang', q: '', st: '' };
const ptStatus = p => p.Status === 'Lunas' ? pill('ok', 'Lunas', true) : p.Status === 'Batal' ? pill('bad', 'Batal') : piutangLate(p) ? pill('bad', 'Lewat jatuh tempo', true) : p.Status === 'Sebagian' ? pill('warn', 'Sebagian', true) : pill('info', 'Belum lunas', true);
PAGES.piutang = {
  render() {
    const f = S.ui.pt;
    $('#pg-piutang').innerHTML = '<div class="page-head"><div><h1>Piutang &amp; Titipan</h1><p>Catat piutang pelanggan, pembayaran cicilan, dan barang titipan.</p></div><div>' + (f.tab === 'piutang' ? (can('piutang_tambah') ? '<button class="btn primary" data-a="ptAdd">' + ic('plus-lg') + ' Tambah Piutang</button>' : '') : (can('titipan_tambah') ? '<button class="btn primary" data-a="ttAdd">' + ic('plus-lg') + ' Tambah Titipan</button>' : '')) + '</div></div>' +
      '<div class="tabs mb-16"><button class="tab ' + (f.tab === 'piutang' ? 'on' : '') + '" data-a="pttab" data-t="piutang">Piutang</button><button class="tab ' + (f.tab === 'titipan' ? 'on' : '') + '" data-a="pttab" data-t="titipan">Titipan Barang</button></div><div id="ptBody"></div>';
    PAGES.piutang.update();
  },
  update() {
    if (!$('#ptBody')) return PAGES.piutang.render();
    const f = S.ui.pt, adm = isAdmin(), q = f.q.toLowerCase();
    if (f.tab === 'piutang') {
      const open = D.piutang.filter(piutangOpen);
      let rows = by(D.piutang.filter(p => p.Status !== 'Batal' && (!q || (p.PelangganNama + ' ' + p.No).toLowerCase().includes(q)) && (!f.st || (f.st === 'late' ? piutangLate(p) : f.st === 'open' ? piutangOpen(p) : p.Status === 'Lunas'))), p => (piutangOpen(p) ? '0' : '1') + (p.JatuhTempo || '9999'));
      $('#ptBody').innerHTML = '<div class="grid g3 mb-16"><div class="kpi" style="min-height:96px"><div class="lb">Total sisa piutang</div><div class="v bad-t">' + rp(sum(open, p => p.Sisa)) + '</div><div class="ft">' + open.length + ' aktif</div></div><div class="kpi" style="min-height:96px"><div class="lb">Lewat jatuh tempo</div><div class="v">' + open.filter(piutangLate).length + '</div></div><div class="kpi" style="min-height:96px"><div class="lb">Pelanggan berhutang</div><div class="v">' + new Set(open.map(p => p.PelangganNama)).size + '</div></div></div>' +
        '<div class="toolbar"><div class="search"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="ptq" value="' + esc(f.q) + '" placeholder="Cari pelanggan…"></div><select class="select" data-c="ptst"><option value="">Semua</option><option value="open" ' + (f.st === 'open' ? 'selected' : '') + '>Belum lunas</option><option value="late" ' + (f.st === 'late' ? 'selected' : '') + '>Lewat jatuh tempo</option><option value="lunas" ' + (f.st === 'lunas' ? 'selected' : '') + '>Lunas</option></select></div>' +
        '<div class="card flat">' + (!rows.length ? emptyBox('wallet2', 'Tidak ada data piutang.') : '<div class="tbl-wrap"><table class="tbl" style="min-width:540px"><thead><tr><th>Pelanggan</th><th>Nota</th><th class="r">Jumlah</th><th class="r">Sisa</th><th>Jatuh tempo</th><th>Status</th><th class="c">Aksi</th></tr></thead><tbody>' + rows.map(p => '<tr class="' + (piutangLate(p) ? 'badrow' : '') + '"><td class="bold">' + esc(p.PelangganNama) + '</td><td class="mono">' + esc(p.No || '—') + '</td><td class="r">' + rp(p.Jumlah) + '</td><td class="r bad-t">' + rp(p.Sisa) + '</td><td>' + fmtD(p.JatuhTempo) + '</td><td>' + ptStatus(p) + '</td><td class="c" style="white-space:nowrap"><button class="iconbtn" style="display:inline-grid" data-a="ptHist" data-id="' + p.ID + '">' + ic('clock-history') + '</button>' + (piutangOpen(p) ? '<button class="btn sm primary" data-a="ptPay" data-id="' + p.ID + '">Bayar</button>' : '') + (adm ? '<button class="iconbtn" style="display:inline-grid;color:var(--bad)" data-a="ptDel" data-id="' + p.ID + '">' + ic('trash') + '</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>') + '</div>';
    } else {
      let rows = by(D.titipan.filter(t => !q || (t.PelangganNama + ' ' + t.Barang).toLowerCase().includes(q)), t => (t.Status === 'Belum Diambil' ? '0' : '1') + t.Tanggal, false);
      $('#ptBody').innerHTML = '<div class="card flat">' + (!rows.length ? emptyBox('box2', 'Belum ada barang titipan.') : rows.map(t => '<div class="row between top" style="padding:14px 18px;border-bottom:1px solid var(--line-soft);gap:12px;flex-wrap:wrap"><div><div class="bold">' + esc(t.Barang) + '</div><div class="sm muted">' + esc(t.PelangganNama || 'Umum') + ' • ' + fmtD(t.Tanggal) + '</div></div><div class="row" style="gap:6px">' + pill(t.Status === 'Sudah Diambil' ? 'ok' : 'warn', t.Status) + '<button class="btn sm soft" data-a="ttToggle" data-id="' + t.ID + '">' + (t.Status === 'Sudah Diambil' ? 'Batalkan' : 'Tandai Diambil') + '</button>' + (adm ? '<button class="iconbtn" data-a="ttDel" data-id="' + t.ID + '" style="color:var(--bad)">' + ic('trash') + '</button>' : '') + '</div></div>').join('')) + '</div>';
    }
  }
};
const pelOptions = sel => '<option value="">— pilih pelanggan —</option>' + by(D.pelanggan, p => p.Nama.toLowerCase()).map(p => '<option value="' + p.ID + '" ' + (sel === p.ID ? 'selected' : '') + '>' + esc(p.Nama) + '</option>').join('');
ACT.pttab = d => { S.ui.pt.tab = d.t; S.ui.pt.q = ''; PAGES.piutang.render(); };
INP.ptq = debounce(v => { S.ui.pt.q = v; PAGES.piutang.update(); }, 120); CHG.ptst = v => { S.ui.pt.st = v; PAGES.piutang.update(); };
ACT.ptAdd = () => {
  const m = openModal({ title: 'Tambah Piutang', body: '<div class="form-grid"><div class="field full"><label class="req">Pelanggan</label><select class="select" name="pel">' + pelOptions('') + '</select></div><div class="field"><label class="req">Jumlah</label>' + moneyInput('jml', 0) + '</div><div class="field"><label>Jatuh tempo</label><input class="input" type="date" name="tempo" value="' + addDays(todayStr(), 30) + '"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="ptSave">Simpan</button>' });
  $('#ptSave', m.el).addEventListener('click', () => { const pel = IX.pel.get(val(m.el, 'pel')), jml = numv(m.el, 'jml'); if (!pel || !(jml > 0)) return toast('Lengkapi data.', 'bad'); const rec = { ID: uid(), PelangganID: pel.ID, PelangganNama: pel.Nama, Jumlah: jml, JatuhTempo: val(m.el, 'tempo'), Catatan: '' }; closeModal(m.id); mutate('piutang.add', { piutang: rec }, () => D.piutang.push({ ID: rec.ID, No: '', PelangganID: pel.ID, PelangganNama: pel.Nama, Tanggal: todayStr(), Jumlah: jml, SudahDibayar: 0, Sisa: jml, JatuhTempo: rec.JatuhTempo, Status: 'Belum Lunas', Riwayat: '[]', Catatan: '' })); toast('Piutang dicatat.'); });
};
ACT.ptPay = d => {
  const p = D.piutang.find(x => x.ID === d.id);
  const m = openModal({ title: 'Catat Pembayaran', sub: esc(p.PelangganNama) + ' • sisa ' + rp(p.Sisa), body: '<div class="field"><label>Nominal</label>' + moneyInput('nom', p.Sisa) + '</div><div class="field mt-12"><label>Catatan</label><input class="input" name="cat"></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="ptPaySave">Simpan</button>' });
  $('#ptPaySave', m.el).addEventListener('click', () => { const n = numv(m.el, 'nom'); if (!(n > 0) || n > p.Sisa) return toast('Nominal tidak valid.', 'bad'); const payId = uid(); closeModal(m.id); mutate('piutang.pay', { id: p.ID, nominal: n, catatan: val(m.el, 'cat'), payId }, () => { p.SudahDibayar += n; p.Sisa -= n; p.Status = p.Sisa <= 0 ? 'Lunas' : 'Sebagian'; }); toast('Pembayaran dicatat.'); });
};
ACT.ptHist = d => { const p = D.piutang.find(x => x.ID === d.id); let h = []; try { h = JSON.parse(p.Riwayat || '[]'); } catch (e) { } openModal({ title: 'Riwayat Pembayaran', sub: esc(p.PelangganNama), body: h.length ? h.map(x => '<div class="kv" style="padding:8px 0;border-bottom:1px solid var(--line-soft)"><span>' + fmtD(x.t) + '</span><b class="num">' + rp(x.n) + '</b></div>').join('') : '<p class="muted">Belum ada cicilan.</p>' }); };
ACT.ptDel = async d => { if (await confirmBox('Hapus data piutang ini?', 'Hapus', true)) mutate('piutang.delete', { id: d.id }, () => { D.piutang = D.piutang.filter(x => x.ID !== d.id); }); };
ACT.ttAdd = () => {
  const m = openModal({ title: 'Tambah Barang Titipan', body: '<div class="form-grid"><div class="field full"><label class="req">Barang titipan</label><input class="input" name="brg"></div><div class="field full"><label>Pelanggan</label><select class="select" name="pel">' + pelOptions('') + '</select></div><div class="field"><label>Jumlah</label><input class="input num" name="jml" value="1"></div><div class="field"><label>Satuan</label><input class="input" name="sat" value="item"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="ttSave">Simpan</button>' });
  $('#ttSave', m.el).addEventListener('click', () => { if (!val(m.el, 'brg')) return toast('Isi nama barang.', 'bad'); const pel = IX.pel.get(val(m.el, 'pel')), rec = { ID: uid(), PelangganID: pel ? pel.ID : '', PelangganNama: pel ? pel.Nama : '', Barang: val(m.el, 'brg'), Jumlah: Number(val(m.el, 'jml')) || 1, Satuan: val(m.el, 'sat') || 'item', Tanggal: todayStr(), Status: 'Belum Diambil', Catatan: '', No: '' }; closeModal(m.id); mutate('titipan.save', { titipan: rec }, () => D.titipan.push(rec)); toast('Titipan disimpan.'); });
};
ACT.ttToggle = d => { const t = D.titipan.find(x => x.ID === d.id), st = t.Status === 'Sudah Diambil' ? 'Belum Diambil' : 'Sudah Diambil'; mutate('titipan.status', { id: t.ID, status: st }, () => { t.Status = st; }); };
ACT.ttDel = async d => { if (await confirmBox('Hapus titipan ini?', 'Hapus', true)) mutate('titipan.delete', { id: d.id }, () => { D.titipan = D.titipan.filter(x => x.ID !== d.id); }); };

// ═════════════════════════════════ KENDARAAN & SERVIS ═════════════════════════════════
S.ui.kd = { f: 'semua', q: '' };
const sisaPill = j => { const n = daysTo(j.JatuhTempo); return j.Status === 'Selesai' ? pill('ok', 'Selesai') : pill(n <= 14 ? 'solid-bad' : n <= 30 ? 'warn' : 'info', n < 0 ? 'Terlambat ' + (-n) + ' hari' : n + ' Hari Lagi'); };
PAGES.kendaraan = {
  render() {
    const adm = isAdmin();
    $('#pg-kendaraan').innerHTML = '<div class="page-head"><div><h1>Manajemen Kendaraan &amp; Pengingat</h1><p>Armada pengiriman, jatuh tempo pajak STNK, dan riwayat servis.</p></div><div class="row wrap" style="gap:8px"><button class="btn" data-a="kdExport">' + ic('download') + ' Ekspor</button>' + (adm ? '<button class="btn primary" data-a="kdEdit">' + ic('plus-lg') + ' Tambah Kendaraan</button>' : '') + '</div></div><div id="kdKpi"></div><div class="toolbar"><div class="chips grow" id="kdChips"></div><div class="search" style="flex:0 1 260px"><span class="ico-s">' + ic('search') + '</span><input class="input" data-i="kdq" placeholder="Cari No. Polisi…" value="' + esc(S.ui.kd.q) + '"></div>' + (adm ? '<button class="btn soft" data-a="jdEdit">' + ic('bell') + ' Buat Pengingat</button>' : '') + '</div><div class="vcards" id="kdList"></div>';
    PAGES.kendaraan.update();
  },
  update() {
    if (!$('#kdList')) return PAGES.kendaraan.render();
    const f = S.ui.kd, adm = isAdmin(), q = f.q.toLowerCase(), act = jadwalAktif();
    const crit = act.filter(j => daysTo(j.JatuhTempo) <= 14);
    $('#kdKpi').innerHTML = '<div class="grid g3 mb-16"><div class="kpi" style="min-height:96px"><div class="lb">Total armada</div><div class="v">' + D.kendaraan.length + ' <small>Unit</small></div></div><div class="kpi" style="min-height:96px"><div class="lb bad-t">Perlu tindakan (≤14 hari)</div><div class="v bad-t">' + crit.length + ' <small>Jadwal</small></div></div><div class="kpi" style="min-height:96px"><div class="lb">Estimasi anggaran (≤30 hari)</div><div class="v">' + rp(sum(act.filter(j => daysTo(j.JatuhTempo) <= 30), j => j.Estimasi)) + '</div></div></div>';
    $('#kdChips').innerHTML = [['semua', 'Semua', D.kendaraan.length], ['pajak', 'Pajak', act.filter(j => j.Jenis === 'pajak' && daysTo(j.JatuhTempo) <= 30).length], ['servis', 'Servis', act.filter(j => j.Jenis === 'servis' && daysTo(j.JatuhTempo) <= 30).length]].map(c => '<button class="fchip ' + (f.f === c[0] ? 'on' : '') + '" data-a="kdf" data-f="' + c[0] + '">' + c[1] + ' <span class="n">(' + c[2] + ')</span></button>').join('');
    let ks = D.kendaraan.filter(k => !q || (k.Nama + ' ' + k.NoPolisi + ' ' + k.Pengemudi).toLowerCase().includes(q)).map(k => ({ k, js: D.jadwal.filter(j => j.KendaraanID === k.ID) }));
    if (f.f !== 'semua') ks = ks.filter(x => x.js.some(j => j.Status !== 'Selesai' && j.Jenis === f.f && daysTo(j.JatuhTempo) <= 30));
    $('#kdList').innerHTML = !ks.length ? emptyBox('truck', 'Tidak ada kendaraan.') : ks.map(({ k, js }) => {
      const list = js.filter(j => j.Status !== 'Selesai').sort((a, b) => a.JatuhTempo.localeCompare(b.JatuhTempo)), first = list[0], mc = first && daysTo(first.JatuhTempo) <= 14;
      return '<div class="vcard ' + (mc ? 'crit' : '') + '"><div class="row between top"><div class="row top" style="gap:10px"><span class="item-ic">' + ic(k.Jenis === 'Motor' ? 'bicycle' : 'truck') + '</span><div><div class="bold">' + esc(k.Nama) + '</div><div class="sm muted">' + esc(k.Pengemudi || '—') + ' • ' + nf(k.Odometer || 0) + ' km</div></div></div><span class="plate">' + esc(k.NoPolisi) + '</span></div><button class="btn sm soft" data-a="svLog" data-id="' + k.ID + '">' + ic('clock-history') + ' Riwayat Servis &amp; Oli</button>' +
        list.map(j => '<div class="sched ' + (daysTo(j.JatuhTempo) <= 14 ? 'crit' : '') + '"><div><div class="bold sm">' + esc(j.Judul) + '</div><div class="sm muted">' + fmtD(j.JatuhTempo) + '</div></div>' + sisaPill(j) + '</div>').join('') +
        (adm ? '<div class="row" style="gap:8px">' + (first ? '<button class="btn primary sm grow" data-a="jdDone" data-id="' + first.ID + '">Tandai Selesai</button>' : '') + '<button class="btn sm icon" data-a="jdEdit" data-kid="' + k.ID + '">' + ic('bell') + '</button><button class="btn sm icon" data-a="kdEdit" data-id="' + k.ID + '">' + ic('pencil') + '</button><button class="btn sm icon" data-a="kdDel" data-id="' + k.ID + '" style="color:var(--bad)">' + ic('trash') + '</button></div>' : '') + '</div>';
    }).join('');
  }
};
ACT.kdf = d => { S.ui.kd.f = d.f; PAGES.kendaraan.update(); }; INP.kdq = debounce(v => { S.ui.kd.q = v; PAGES.kendaraan.update(); }, 120);
ACT.kdExport = () => exportCSV('jadwal_kendaraan.csv', [['Kendaraan', 'Plat', 'Jadwal', 'Jatuh Tempo', 'Status']].concat(D.jadwal.map(j => { const k = IX.kend.get(j.KendaraanID) || {}; return [k.Nama, k.NoPolisi, j.Judul, j.JatuhTempo, j.Status]; })));
ACT.kdEdit = d => {
  const k = d.id ? IX.kend.get(d.id) : { ID: '', Nama: '', NoPolisi: '', Jenis: 'Pick Up', Pengemudi: '', Kapasitas: '', Odometer: 0 };
  const m = openModal({ title: d.id ? 'Edit Kendaraan' : 'Tambah Kendaraan', body: '<div class="form-grid"><div class="field full"><label class="req">Nama / tipe</label><input class="input" name="Nama" value="' + esc(k.Nama) + '"></div><div class="field"><label class="req">No. polisi</label><input class="input" name="NoPolisi" value="' + esc(k.NoPolisi) + '" style="text-transform:uppercase"></div><div class="field"><label>Jenis</label><select class="select" name="Jenis">' + ['Truk Engkel', 'Pick Up', 'Motor', 'Dump Truck', 'Lainnya'].map(j => '<option ' + (k.Jenis === j ? 'selected' : '') + '>' + j + '</option>').join('') + '</select></div><div class="field"><label>Pengemudi</label><input class="input" name="Pengemudi" value="' + esc(k.Pengemudi) + '"></div><div class="field"><label>Odometer (km)</label><input class="input num" name="Odometer" value="' + (k.Odometer || '') + '"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="kdSave">Simpan</button>' });
  $('#kdSave', m.el).addEventListener('click', () => { if (!val(m.el, 'Nama') || !val(m.el, 'NoPolisi')) return toast('Wajib diisi.', 'bad'); const rec = { ID: k.ID || uid(), Nama: val(m.el, 'Nama'), NoPolisi: val(m.el, 'NoPolisi').toUpperCase(), Jenis: val(m.el, 'Jenis'), Pengemudi: val(m.el, 'Pengemudi'), Kapasitas: k.Kapasitas || '', Odometer: Number(val(m.el, 'Odometer').replace(/\D/g, '')) || 0 }; closeModal(m.id); mutate('kendaraan.save', { kendaraan: rec }, () => { const i = D.kendaraan.findIndex(x => x.ID === rec.ID); if (i >= 0) D.kendaraan[i] = rec; else D.kendaraan.push(rec); }); toast('Kendaraan disimpan.'); });
};
ACT.kdDel = async d => { if (await confirmBox('Hapus kendaraan ini?', 'Hapus', true)) mutate('kendaraan.delete', { id: d.id }, () => { D.kendaraan = D.kendaraan.filter(x => x.ID !== d.id); D.jadwal = D.jadwal.filter(j => j.KendaraanID !== d.id); }); };
ACT.jdEdit = d => {
  const j = d.id ? D.jadwal.find(x => x.ID === d.id) : { ID: '', KendaraanID: d.kid || '', Jenis: 'pajak', Judul: '', JatuhTempo: addDays(todayStr(), 30), Estimasi: 0, Catatan: '', Status: 'Aktif' };
  const m = openModal({ title: 'Buat / Edit Jadwal', body: '<div class="form-grid"><div class="field full"><label class="req">Kendaraan</label><select class="select" name="kid"><option value="">— pilih —</option>' + D.kendaraan.map(k => '<option value="' + k.ID + '" ' + (j.KendaraanID === k.ID ? 'selected' : '') + '>' + esc(k.Nama) + ' (' + esc(k.NoPolisi) + ')</option>').join('') + '</select></div><div class="field"><label>Jenis</label><select class="select" name="jenis"><option value="pajak">Pajak</option><option value="servis">Servis</option></select></div><div class="field"><label class="req">Jatuh tempo</label><input class="input" type="date" name="tempo" value="' + esc(j.JatuhTempo) + '"></div><div class="field full"><label>Judul</label><input class="input" name="judul" value="' + esc(j.Judul) + '" placeholder="Pajak Tahunan STNK"></div><div class="field"><label>Estimasi</label>' + moneyInput('est', j.Estimasi) + '</div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="jdSave">Simpan</button>' });
  $('#jdSave', m.el).addEventListener('click', () => { if (!val(m.el, 'kid') || !val(m.el, 'tempo')) return toast('Lengkapi form.', 'bad'); const jenis = val(m.el, 'jenis'), rec = { ID: j.ID || uid(), KendaraanID: val(m.el, 'kid'), Jenis: jenis, Judul: val(m.el, 'judul') || (jenis === 'pajak' ? 'Pajak Tahunan STNK' : 'Servis Berkala'), JatuhTempo: val(m.el, 'tempo'), TanggalPengingat: addDays(val(m.el, 'tempo'), -30), Estimasi: numv(m.el, 'est'), Status: 'Aktif', Catatan: '', SelesaiPada: '' }; closeModal(m.id); mutate('jadwal.save', { jadwal: rec }, () => { D.jadwal.push(rec); }); toast('Jadwal disimpan.'); });
};
ACT.jdDone = d => {
  const j = D.jadwal.find(x => x.ID === d.id), nxt = addDays(j.JatuhTempo, j.Jenis === 'pajak' ? 365 : 180);
  const m = openModal({ title: 'Tandai Selesai', body: '<div class="field"><label>Jadwal berikutnya</label><input class="input" type="date" name="next" value="' + nxt + '"></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="jdOk">Selesai</button>' });
  $('#jdOk', m.el).addEventListener('click', () => { const next = val(m.el, 'next'), nid = uid(); closeModal(m.id); mutate('jadwal.done', { id: j.ID, next: next ? { ID: nid, JatuhTempo: next, Estimasi: j.Estimasi, Judul: j.Judul } : null }, () => { j.Status = 'Selesai'; if (next) D.jadwal.push({ ID: nid, KendaraanID: j.KendaraanID, Jenis: j.Jenis, Judul: j.Judul, JatuhTempo: next, TanggalPengingat: addDays(next, -30), Estimasi: j.Estimasi, Status: 'Aktif', Catatan: '', SelesaiPada: '' }); }); });
};
ACT.svLog = d => {
  const k = IX.kend.get(d.id); if (!k) return;
  const list = D.servis.filter(x => x.KendaraanID === k.ID).sort((a, b) => b.Tanggal.localeCompare(a.Tanggal));
  const adm = isAdmin();
  openModal({
    title: 'Riwayat Servis — ' + esc(k.Nama), sub: esc(k.NoPolisi), size: 'lg',
    body: (adm ? '<button class="btn primary sm mb-12" data-a="svAdd" data-kid="' + k.ID + '">' + ic('plus-lg') + ' Catat Servis / Ganti Oli</button>' : '') + (list.length ? '<div class="tbl-wrap"><table class="tbl" style="min-width:480px"><thead><tr><th>Tanggal</th><th>Jenis</th><th class="r">Odometer</th><th class="r">Biaya</th><th>Bengkel</th></tr></thead><tbody>' + list.map(x => '<tr><td>' + fmtD(x.Tanggal) + '</td><td class="bold">' + esc(x.Jenis) + '</td><td class="r">' + nf(x.Odometer) + ' km</td><td class="r">' + rp(x.Biaya) + '</td><td>' + esc(x.Bengkel || '—') + '</td></tr>').join('') + '</tbody></table></div>' : emptyBox('droplet', 'Belum ada catatan servis.'))
  });
};
ACT.svAdd = d => {
  const k = IX.kend.get(d.kid); if (!k) return;
  const m = openModal({ title: 'Catat Servis / Ganti Oli', body: '<div class="form-grid"><div class="field"><label>Tanggal</label><input class="input" type="date" name="tgl" value="' + todayStr() + '"></div><div class="field"><label class="req">Jenis</label><input class="input" name="jenis" value="Ganti Oli Mesin"></div><div class="field"><label>Odometer (km)</label><input class="input num" name="odo" value="' + (k.Odometer || '') + '"></div><div class="field"><label>Biaya</label>' + moneyInput('biaya', 0) + '</div><div class="field full"><label>Bengkel</label><input class="input" name="bengkel"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="svS">Simpan</button>' });
  $('#svS', m.el).addEventListener('click', () => {
    const rec = { ID: uid(), KendaraanID: k.ID, Tanggal: val(m.el, 'tgl'), Jenis: val(m.el, 'jenis'), Odometer: Number(val(m.el, 'odo')) || 0, Biaya: numv(m.el, 'biaya'), Bengkel: val(m.el, 'bengkel'), Catatan: '', BerikutTanggal: '', BerikutKm: 0, Pencatat: D.user.nama };
    closeModal(m.id); closeModal(); mutate('servis.save', { servis: rec }, () => { D.servis.push(rec); if (rec.Odometer > k.Odometer) k.Odometer = rec.Odometer; }); toast('Servis disimpan.');
  });
};

// ═════════════════════════════════ ABSENSI & GAJI ═════════════════════════════════
S.ui.ab = { tab: 'absensi', month: todayStr().slice(0, 7) };
const KET = { Hadir: 'h', Izin: 'i', Sakit: 'i', Alpa: 'a' };
const gajiNow = kid => { const l = D.gaji.filter(g => g.KaryawanID === kid && g.BerlakuMulai <= todayStr()); return l.sort((a, b) => a.BerlakuMulai.localeCompare(b.BerlakuMulai))[l.length - 1] || null; };
const abCount = (kid, ym) => { const l = D.absensi.filter(a => a.KaryawanID === kid && a.Tanggal.startsWith(ym)); return { Hadir: l.filter(a => a.Keterangan === 'Hadir').length, Izin: l.filter(a => a.Keterangan === 'Izin').length, Sakit: l.filter(a => a.Keterangan === 'Sakit').length, Alpa: l.filter(a => a.Keterangan === 'Alpa').length }; };
function calHTML(kid, ym, adm) {
  const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate(), first = new Date(y, m - 1, 1).getDay(), abs = {};
  D.absensi.filter(a => a.KaryawanID === kid && a.Tanggal.startsWith(ym)).forEach(a => { abs[+a.Tanggal.slice(8)] = a; });
  let h = '<div class="cal">' + ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(x => '<div class="d hd">' + x + '</div>').join('') + '<div></div>'.repeat(first);
  for (let d = 1; d <= n; d++) { const a = abs[d], ds = ym + '-' + pad(d); h += '<' + (adm ? 'button data-a="abDay" data-k="' + kid + '" data-d="' + ds + '"' : 'div') + ' class="d ' + (a ? KET[a.Keterangan] : '') + '">' + d + '</' + (adm ? 'button' : 'div') + '>'; }
  return h + '</div>';
}
PAGES.absensi = {
  render() { PAGES.absensi.update(); },
  update() {
    const f = S.ui.ab, adm = isAdmin(), el = $('#pg-absensi');
    let h = '<div class="page-head"><div><h1>' + (adm ? 'Absensi &amp; Gaji Karyawan' : 'Absensi Saya') + '</h1></div>' + (adm ? '<div class="tabs"><button class="tab ' + (f.tab === 'absensi' ? 'on' : '') + '" data-a="abtab" data-t="absensi">Absensi</button><button class="tab ' + (f.tab === 'gaji' ? 'on' : '') + '" data-a="abtab" data-t="gaji">Gaji</button></div>' : '') + '</div>';
    const monthNav = '<div class="row between mb-16"><button class="btn icon" data-a="abmon" data-n="-1">' + ic('chevron-left') + '</button><h3>' + monthLabel(f.month) + '</h3><button class="btn icon" data-a="abmon" data-n="1">' + ic('chevron-right') + '</button></div>';
    if (!adm) {
      const me = D.user.id, t = D.absensi.find(a => a.KaryawanID === me && a.Tanggal === todayStr()), c = abCount(me, f.month);
      h += '<div class="grid g-split mb-16"><div class="card"><div class="card-h"><h3>Hari ini (' + fmtDL(todayStr()) + ')</h3>' + (t ? pill(t.Keterangan === 'Hadir' ? 'ok' : 'warn', t.Keterangan, true) : pill('mute', 'Belum absen')) + '</div>' +
        (!t ? '<div class="field mb-12"><label>Keterangan</label><select class="select" id="abKet"><option>Hadir</option><option>Izin</option><option>Sakit</option><option>Alpa</option></select></div><button class="btn primary lg block" data-a="abIn">' + ic('box-arrow-in-right') + ' Absen Masuk</button>' : '<div class="grid g2"><div class="kpi" style="min-height:84px"><div class="lb">Jam masuk</div><div class="v">' + (t.JamMasuk || '—') + '</div></div><div class="kpi" style="min-height:84px"><div class="lb">Jam pulang</div><div class="v">' + (t.JamPulang || '—') + '</div></div></div>' + (t.Keterangan === 'Hadir' && !t.JamPulang ? '<button class="btn primary lg block mt-16" data-a="abOut">' + ic('box-arrow-right') + ' Absen Pulang</button>' : '')) + '</div>' +
        '<div class="card">' + monthNav + '<div class="stat3 mb-12"><div><div class="v ok-t">' + c.Hadir + '</div><div class="sm muted">Hadir</div></div><div><div class="v warn-t">' + (c.Izin + c.Sakit) + '</div><div class="sm muted">Izin/Sakit</div></div><div><div class="v bad-t">' + c.Alpa + '</div><div class="sm muted">Alpa</div></div></div>' + calHTML(me, f.month, false) + '</div></div>';
    } else if (f.tab === 'absensi') {
      const kar = D.karyawan.filter(k => k.Aktif === '1');
      h += '<div class="card mb-16"><div class="row between wrap mb-12"><div class="muted sm">Ketuk tanggal pada kalender untuk mengoreksi.</div><button class="btn primary" data-a="abBulk">' + ic('people') + ' Catat Kehadiran Massal</button></div>' + monthNav + '</div><div class="grid g2">' + kar.map(k => { const c = abCount(k.ID, f.month); return '<div class="card"><div class="row between mb-12"><div class="row" style="gap:10px"><div class="avatar">' + initials(k.Nama) + '</div><div><div class="bold">' + esc(k.Nama) + '</div><div class="sm muted">' + k.Role + '</div></div></div></div><div class="stat3 mb-12"><div><div class="v ok-t">' + c.Hadir + '</div><div class="sm muted">Hadir</div></div><div><div class="v warn-t">' + (c.Izin + c.Sakit) + '</div><div class="sm muted">Izin</div></div><div><div class="v bad-t">' + c.Alpa + '</div><div class="sm muted">Alpa</div></div></div>' + calHTML(k.ID, f.month, true) + '</div>'; }).join('') + '</div>';
    } else {
      h += '<div class="card mb-16">' + monthNav + '</div><div class="card flat"><div class="tbl-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>Karyawan</th><th>Skema</th><th class="r">Nominal</th><th class="r">Hadir</th><th class="r">Estimasi bulan ini</th><th class="c">Aksi</th></tr></thead><tbody>' + D.karyawan.filter(k => k.Aktif === '1').map(k => { const g = gajiNow(k.ID), c = abCount(k.ID, f.month); return '<tr><td class="bold">' + esc(k.Nama) + '</td><td>' + (g ? pill('info', g.Jenis) : pill('mute', 'Belum diatur')) + '</td><td class="r">' + (g ? rp(g.Nominal) : '—') + '</td><td class="r">' + c.Hadir + ' hari</td><td class="r">' + (g ? rp(g.Jenis === 'Harian' ? g.Nominal * c.Hadir : g.Nominal) : '—') + '</td><td class="c"><button class="btn sm soft" data-a="gjEdit" data-k="' + k.ID + '">Atur</button></td></tr>'; }).join('') + '</tbody></table></div></div>';
    }
    el.innerHTML = h;
  }
};
ACT.abtab = d => { S.ui.ab.tab = d.t; PAGES.absensi.update(); };
ACT.abmon = d => { const [y, m] = S.ui.ab.month.split('-').map(Number), dt = new Date(y, m - 1 + (+d.n), 1); S.ui.ab.month = dt.getFullYear() + '-' + pad(dt.getMonth() + 1); PAGES.absensi.update(); };
ACT.abIn = () => { const ket = $('#abKet').value, id = uid(), jam = pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()); mutate('absen.masuk', { id, keterangan: ket }, () => D.absensi.push({ ID: id, Tanggal: todayStr(), KaryawanID: D.user.id, Nama: D.user.nama, JamMasuk: ket === 'Hadir' ? jam : '', JamPulang: '', Keterangan: ket })); toast('Absen tercatat.'); };
ACT.abOut = () => { const jam = pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()); mutate('absen.pulang', {}, () => { const a = D.absensi.find(x => x.KaryawanID === D.user.id && x.Tanggal === todayStr()); if (a) a.JamPulang = jam; }); toast('Jam pulang tercatat.'); };
ACT.abDay = d => {
  const k = IX.kar.get(d.k), a = D.absensi.find(x => x.KaryawanID === d.k && x.Tanggal === d.d) || { ID: '', JamMasuk: '', JamPulang: '', Keterangan: 'Hadir' };
  const m = openModal({ title: 'Absensi ' + esc(k.Nama), sub: fmtDL(d.d), body: '<div class="form-grid"><div class="field full"><label>Keterangan</label><select class="select" name="ket">' + ['Hadir', 'Izin', 'Sakit', 'Alpa'].map(x => '<option ' + (a.Keterangan === x ? 'selected' : '') + '>' + x + '</option>').join('') + '</select></div><div class="field"><label>Jam masuk</label><input class="input" type="time" name="in" value="' + esc(a.JamMasuk) + '"></div><div class="field"><label>Jam pulang</label><input class="input" type="time" name="out" value="' + esc(a.JamPulang) + '"></div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="abSave">Simpan</button>' });
  $('#abSave', m.el).addEventListener('click', () => { const rec = { ID: a.ID || uid(), KaryawanID: d.k, Tanggal: d.d, JamMasuk: val(m.el, 'in'), JamPulang: val(m.el, 'out'), Keterangan: val(m.el, 'ket') }; closeModal(m.id); mutate('absen.save', { absen: rec }, () => { const i = D.absensi.findIndex(x => x.ID === rec.ID); const row = Object.assign({ Nama: k.Nama }, rec); if (i >= 0) D.absensi[i] = row; else D.absensi.push(row); }); toast('Absensi disimpan.'); });
};
ACT.abBulk = () => {
  const kar = D.karyawan.filter(k => k.Aktif === '1');
  const m = openModal({ title: 'Absensi Massal', body: '<div class="form-grid"><div class="field"><label>Tanggal</label><input class="input" type="date" name="tgl" value="' + todayStr() + '"></div><div class="field"><label>Keterangan</label><select class="select" name="ket"><option>Hadir</option><option>Izin</option><option>Sakit</option></select></div></div><div class="mt-12 col">' + kar.map(k => '<label class="checkrow"><input type="checkbox" value="' + k.ID + '" checked> <span>' + esc(k.Nama) + '</span></label>').join('') + '</div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="abBkOk">Simpan</button>' });
  $('#abBkOk', m.el).addEventListener('click', () => {
    const ids = $$('input[type=checkbox]:checked', m.el).map(c => c.value); if (!ids.length) return;
    const tgl = val(m.el, 'tgl'), ket = val(m.el, 'ket'); closeModal(m.id);
    mutate('absen.bulk', { tanggal: tgl, keterangan: ket, ids, jamMasuk: '07:00' }, () => { ids.forEach(id => { const k = IX.kar.get(id); D.absensi.push({ ID: uid(), Tanggal: tgl, KaryawanID: id, Nama: k.Nama, JamMasuk: '07:00', JamPulang: '', Keterangan: ket }); }); });
    toast('Absensi massal disimpan.');
  });
};
ACT.gjEdit = d => {
  const k = IX.kar.get(d.k), g = gajiNow(d.k) || { Jenis: 'Harian', Nominal: 0 };
  const m = openModal({ title: 'Atur Gaji — ' + esc(k.Nama), body: '<div class="form-grid"><div class="field"><label>Skema</label><select class="select" name="jenis"><option ' + (g.Jenis === 'Harian' ? 'selected' : '') + '>Harian</option><option ' + (g.Jenis === 'Bulanan' ? 'selected' : '') + '>Bulanan</option></select></div><div class="field"><label>Nominal</label>' + moneyInput('nom', g.Nominal) + '</div></div>', footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="gjSave">Simpan</button>' });
  $('#gjSave', m.el).addEventListener('click', () => { const rec = { ID: uid(), KaryawanID: d.k, Jenis: val(m.el, 'jenis'), Nominal: numv(m.el, 'nom'), BerlakuMulai: todayStr(), DiubahOleh: D.user.nama }; closeModal(m.id); mutate('gaji.save', { gaji: rec }, () => D.gaji.push(rec)); toast('Gaji diperbarui.'); });
};

// ═════════════════════════════════ PERSETUJUAN & LAINNYA ═════════════════════════════════
const pj = s => { try { return JSON.parse(s || '{}'); } catch (e) { return {}; } };
PAGES.persetujuan = {
  render() { PAGES.persetujuan.update(); },
  update() {
    const pend = pendingApprovals().slice().reverse(), done = D.persetujuan.filter(p => p.Status !== 'Menunggu').slice().reverse().slice(0, 15);
    const body = p => {
      const b = pj(p.DataSebelum), a = pj(p.DataSesudah);
      if (p.Jenis === 'Opname') return '<div class="tbl-wrap"><table class="tbl" style="min-width:0"><thead><tr><th>Barang</th><th class="r">Sistem</th><th class="r">Fisik</th></tr></thead><tbody>' + (Array.isArray(a) ? a : []).map(x => '<tr><td>' + esc(x.nama) + '</td><td class="r">' + qf(x.sistem) + '</td><td class="r">' + qf(x.fisik) + '</td></tr>').join('') + '</tbody></table></div>';
      const kind = p.Jenis.split(':')[1];
      return '<div class="diff"><div><div class="h">Sebelum</div>Status: <b>' + esc(b.Status || '') + '</b><br>Pelanggan: ' + esc(b.PelangganNama || '') + '</div><div class="after"><div class="h">Sesudah</div>' + (kind === 'Batal' ? '<b class="bad-t">Batal (Void)</b>' : kind === 'Hapus' ? '<b class="bad-t">Hapus Transaksi</b>' : 'Perubahan item/nilai transaksi') + '</div></div>';
    };
    $('#pg-persetujuan').innerHTML = '<div class="page-head"><div><h1>Persetujuan</h1><p>Tinjau permintaan perubahan transaksi dan stok opname dari karyawan.</p></div></div>' +
      (pend.length ? pend.map(p => '<div class="card mb-16"><div class="row between top wrap mb-12"><div>' + pill('warn', 'Menunggu', true) + ' <b>' + esc(p.Jenis) + '</b> <span class="mono primary-t">' + esc(p.Target) + '</span><div class="sm muted mt-8">Oleh ' + esc(p.Pengaju) + ' • ' + fmtDT(p.Tanggal) + (p.Alasan ? ' • "' + esc(p.Alasan) + '"' : '') + '</div></div><div class="row" style="gap:8px"><button class="btn" data-a="apNo" data-id="' + p.ID + '">Tolak</button><button class="btn primary" data-a="apYes" data-id="' + p.ID + '">Setujui</button></div></div>' + body(p) + '</div>').join('') : '<div class="card mb-16">' + emptyBox('patch-check', 'Tidak ada permintaan menunggu.') + '</div>') +
      '<div class="card"><div class="card-h"><h3>Riwayat keputusan</h3></div>' + (done.length ? done.map(p => '<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line-soft)"><span><b>' + esc(p.Jenis) + '</b> ' + esc(p.Target) + '</span>' + pill(p.Status === 'Disetujui' ? 'ok' : 'bad', p.Status) + '</div>').join('') : '<p class="muted">Belum ada.</p>') + '</div>';
  }
};
function decide(id, setuju, alasan) {
  const p = D.persetujuan.find(x => x.ID === id); if (!p) return;
  mutate('approval.decide', { id, setuju, alasan }, () => {
    const a = pj(p.DataSesudah), b = pj(p.DataSebelum);
    if (p.Jenis.startsWith('Transaksi:')) { if (setuju) localApplyTrx(p.Jenis.split(':')[1], p.Target, a); else { const t = D.transaksi.find(x => x.No === p.Target); if (t) t.Status = b.Status || 'Selesai'; } }
    else if (p.Jenis === 'Opname') { D.opname.forEach(o => { if (o.Batch === p.Target) o.Status = setuju ? 'Disetujui' : 'Ditolak'; }); if (setuju && Array.isArray(a)) a.forEach(x => { const br = IX.barang.get(x.id); if (br) br.Stok = Math.max(0, br.Stok + (x.fisik - x.sistem)); }); }
    p.Status = setuju ? 'Disetujui' : 'Ditolak'; p.Alasan = alasan || p.Alasan; p.Diputuskan = isoNow().slice(0, 16) + ' oleh ' + D.user.nama;
  });
  toast(setuju ? 'Permintaan disetujui.' : 'Permintaan ditolak.');
}
ACT.apYes = d => decide(d.id, true, '');
ACT.apNo = async d => { const r = await promptBox('Tolak permintaan', 'Alasan penolakan', { ok: 'Tolak' }); if (r !== null) decide(d.id, false, r); };

PAGES.lainnya = {
  render() { PAGES.lainnya.update(); },
  update() {
    const u = D.user, td = todayStr(), tot = sum(D.transaksi.filter(t => t.Tanggal.slice(0, 10) === td && trxAktif(t)), t => t.Total), n = D.transaksi.filter(t => t.Tanggal.slice(0, 10) === td && trxAktif(t)).length;
    const mods = [
      { id: 'pelanggan', ic: 'people', t: 'Pelanggan & CRM', d: 'Data pelanggan & blast WA', go: D.pelanggan.length + ' Pelanggan', show: true },
      { id: 'stok', ic: 'boxes', t: 'Stok', d: 'Masuk, keluar, laporan, opname & supplier', go: 'Kelola Stok', show: true },
      { id: 'pengeluaran', ic: 'cash-coin', t: 'Pengeluaran', d: 'Biaya operasional toko', go: 'Catat Biaya', show: isAdmin() },
      { id: 'piutang', ic: 'wallet2', t: 'Piutang & Titipan', d: 'Buku piutang & barang titipan', go: 'Buka Buku', show: true },
      { id: 'kendaraan', ic: 'truck', t: 'Armada Toko', d: 'Pengingat STNK & servis', go: D.kendaraan.length + ' Unit', show: can('kendaraan_lihat') },
      { id: 'persetujuan', ic: 'patch-check', t: 'Persetujuan', d: 'Verifikasi void, edit & opname', go: pendingApprovals().length + ' Menunggu', show: isAdmin() },
      { id: 'absensi', ic: 'person-vcard', t: isAdmin() ? 'Absensi & Gaji' : 'Absensi', d: 'Presensi karyawan & gaji', go: 'Buka', show: true },
      { id: 'pengaturan', ic: 'gear', t: 'Pengaturan Toko', d: 'Rahasia, printer, akun & migrasi', go: 'Konfigurasi', show: isAdmin() }
    ].filter(m => m.show);
    $('#pg-lainnya').innerHTML = '<div class="page-head"><div><h1>Pusat Operasional</h1><p>' + esc(CFG('nama_toko')) + '</p></div></div>' +
      '<div class="card mb-16"><div class="row" style="gap:12px"><div class="avatar" style="width:48px;height:48px">' + initials(u.nama) + '</div><div class="grow"><div class="bold">' + esc(u.nama) + '</div><div class="sm muted">' + esc(u.email) + '</div></div><button class="btn sm" data-a="themeBtn">' + ic('circle-half') + ' Tema</button></div><div class="stat3 mt-12"><div><div class="sm muted">Omzet Hari Ini</div><div class="v">' + rp(tot) + '</div></div><div><div class="sm muted">Nota</div><div class="v">' + n + '</div></div><div><div class="sm muted">Piutang Aktif</div><div class="v bad-t">' + D.piutang.filter(piutangOpen).length + '</div></div></div></div>' +
      '<div class="modgrid">' + mods.map(m => '<button class="mod" data-a="go" data-p="' + m.id + '"><span class="item-ic">' + ic(m.ic) + '</span><span class="nm">' + esc(m.t) + '</span><span class="sm muted">' + esc(m.d) + '</span><span class="go">' + esc(m.go) + ' ' + ic('arrow-right-short') + '</span></button>').join('') + '</div>' +
      '<button class="btn danger block mt-16 lg" data-a="logout2">' + ic('box-arrow-right') + ' Keluar</button>';
  }
};
