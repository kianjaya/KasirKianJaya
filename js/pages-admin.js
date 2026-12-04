/* ============================================================================
   TB. KIAN JAYA — pages-admin.js
   Pengaturan Toko & Printer, Rahasia API (Script Properties), Akun Karyawan,
   Migrasi Database (Dry-Run & Delta Sync), Notifikasi WA Banner,
   Verifikasi QR Publik, Service Worker PWA, & Inisialisasi Boot
   ============================================================================ */
'use strict';

// ───────────────────── Reminder Banner & WhatsApp Harian ─────────────────────
const waDue = () => {
  if (!D || CFG('pengingat_wa') !== '1' || !jadwalAktif().length) return [];
  return jadwalAktif().filter(j => daysTo(j.JatuhTempo) <= (Number(CFG('pengingat_hari')) || 14));
};

function waRemindText() {
  const due = waDue();
  return [
    '*Pengingat Kendaraan — ' + (CFG('nama_toko') || 'TB. Kian Jaya') + '*',
    fmtDL(todayStr()),
    '',
    ...due.map(j => {
      const k = IX.kend.get(j.KendaraanID);
      const d = daysTo(j.JatuhTempo);
      return '• *' + j.Judul + '* — ' + (k ? k.Nama + ' (' + k.NoPolisi + ')' : '') +
        ' (' + (d < 0 ? 'TERLAMBAT ' + (-d) + ' hari' : d === 0 ? 'hari ini' : d + ' hari lagi') + ')';
    })
  ].join('\n');
}

function waBanner() {
  if (!D || !isAdmin()) return '';
  const due = waDue();
  if (!due.length || store.sget('kb_wa_dis', '') === todayStr()) return '';
  return '<div class="banner warn mb-16">' + ic('whatsapp') +
    '<div class="grow"><b>' + due.length + ' pengingat kendaraan</b> jatuh tempo dalam waktu dekat.' +
    (CFG('fonnte_ada') === '1' ? ' Otomatis dikirim Fonnte jam ' + (CFG('pengingat_jam') || 7) + ':00.' : '') + '</div>' +
    '<button class="btn sm wa" style="background:#16a34a;color:#fff;border-color:#16a34a" data-a="waRemind">' + ic('whatsapp') + ' Kirim Sekarang</button>' +
    '<button class="btn sm ghost" data-a="waDismiss">Nanti</button></div>';
}

function waRemindBtn(root) {
  if (!isAdmin() || !waDue().length) return;
  const mb = $('.modal-b', root);
  if (!mb) return;
  const d = document.createElement('div');
  d.className = 'mt-12';
  d.innerHTML = '<button class="btn block" style="background:#16a34a;color:#fff" data-a="waRemind">' + ic('whatsapp') + ' Kirim Pengingat Kendaraan ke WA (' + waDue().length + ')</button>';
  mb.appendChild(d);
}

ACT.waRemind = async () => {
  if (!waDue().length) return;
  if (CFG('fonnte_ada') === '1') {
    toast('Mengirim lewat Fonnte…', 'ok', 1500);
    try {
      const r = await call('reminder.test');
      const w = r && r.wa;
      toast(w && w.ok ? 'Pengingat WA terkirim ke ' + w.target.join(', ') : ((w && w.reason) || 'Belum terkirim.'), w && w.ok ? 'ok' : 'warn', 4000);
      return;
    } catch (e) { toast(e.message, 'bad'); }
  }
  const ph = String(CFG('pengingat_wa_nomor') || '').split(',')[0] || '';
  if (!ph) return openLink('https://wa.me/?text=' + encodeURIComponent(waRemindText()));
  openWA(ph, waRemindText());
};

ACT.waDismiss = () => {
  store.sset('kb_wa_dis', todayStr());
  PAGES.beranda.update();
};

// ───────────────────── Helper Sampel & Pratinjau Struk ─────────────────────
function rcSample() {
  const s = (D && D.transaksi ? D.transaksi : []).find(t => t.Status !== 'Batal' && t.items && t.items.length);
  if (s) return s;
  return {
    No: 'TRX-CONTOH-001',
    Tanggal: isoNow(),
    Kasir: (D && D.user && D.user.nama) || 'Admin Toko',
    PelangganNama: 'Bapak Hasan (Contoh)',
    Metode: 'Tunai',
    Total: 390000,
    Subtotal: 390000,
    Bayar: 400000,
    Kembalian: 10000,
    Status: 'Selesai',
    Diskon: 0,
    PPN: 0,
    PPNPersen: 0,
    Ongkir: 0,
    items: [
      { Nama: 'Semen Gresik 50kg', Qty: 5, Satuan: 'Zak', HargaSatuan: 65000, Diskon: 0, Subtotal: 325000 },
      { Nama: 'Semen Bosuwa 50kg', Qty: 1, Satuan: 'Zak', HargaSatuan: 65000, Diskon: 0, Subtotal: 65000 }
    ]
  };
}

function rcSetRefresh() {
  const img = $('#rcSetImg');
  if (img) {
    img.src = receiptURL(rcSample(), 'png');
    img.style.maxWidth = (rcPaper() === '58' ? 236 : 340) + 'px';
  }
  const sel = $('select[data-c=rcPaper]');
  if (sel) sel.value = rcPaper();
  const rng = $('[data-c=rcFontPct]');
  if (rng) {
    rng.value = rcFont();
    const lv = $('#rcFontVal');
    if (lv) lv.textContent = rcFont() + '%';
  }
}

INP.rcFontPct = CHG.rcFontPct = v => {
  RCF = clampPct(v);
  store.set('kb_fontpct', RCF);
  rcSetRefresh();
};

// ───────────────────── Daftar Sheet Migrasi (21 Sheet Inti) ─────────────────────
const MIGRASI_SHEETS_LIST = [
  'Barang', 'Pelanggan', 'Supplier', 'Kendaraan', 'Catatan_Servis', 'Jadwal_Pengingat',
  'Karyawan', 'Gaji', 'Absensi', 'Pengaturan',
  'Transaksi', 'Detail_Transaksi', 'Piutang', 'Titipan',
  'Stok_Masuk', 'Hutang_Supplier', 'Stok_Keluar', 'Stok_Opname',
  'Pengeluaran', 'Persetujuan', 'Log_Aktivitas'
];

// ───────────────────── Halaman Pengaturan (Admin Only) ─────────────────────
S.ui.setTab = 'toko';
S.ui.rahasia = null;
S.ui.migrasi = null;

PAGES.pengaturan = {
  render() {
    if (!isAdmin()) return go('beranda');
    const tab = S.ui.setTab || 'toko';
    const tabs = [
      ['toko', 'Toko & Nota'],
      ['akses', 'Hak Akses & Shift'],
      ['notif', 'Pengingat & API Rahasia'],
      ['karyawan', 'Akun Karyawan'],
      ['migrasi', 'Migrasi Database'],
      ['sistem', 'Cadangan & Log']
    ];
    $('#pg-pengaturan').innerHTML =
      '<div class="page-head"><div><h1>Pengaturan Aplikasi</h1><p>Konfigurasi toko, printer termal, rahasia API, karyawan, serta migrasi database v1 → v2.</p></div></div>' +
      '<div class="tabs mb-16">' + tabs.map(t => '<button class="tab ' + (tab === t[0] ? 'on' : '') + '" data-a="settab" data-t="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      '<div id="setBody"></div>';
    PAGES.pengaturan.update();
  },
  update() {
    if (!$('#setBody')) return PAGES.pengaturan.render();
    const tab = S.ui.setTab || 'toko';
    if (tab === 'toko') renderSetToko();
    else if (tab === 'akses') renderSetAkses();
    else if (tab === 'notif') renderSetNotif();
    else if (tab === 'karyawan') renderSetKaryawan();
    else if (tab === 'migrasi') renderSetMigrasi();
    else renderSetSistem();
  }
};

ACT.settab = d => { S.ui.setTab = d.t; PAGES.pengaturan.render(); };

function renderSetToko() {
  const pr = StrukPrinter.prefs();
  const bleOn = typeof navigator !== 'undefined' && !!navigator.bluetooth;
  $('#setBody').innerHTML =
    '<div class="grid g2 gset" style="grid-template-columns:1.1fr .9fr;align-items:start">' +
      '<div class="col gap-16">' +
        '<div class="card"><div class="card-h"><h2>Informasi Toko &amp; Nota</h2></div><div class="col" style="gap:12px" id="setTokoForm">' +
          '<div class="field"><label>Nama toko</label><input class="input" name="nama_toko" value="' + esc(CFG('nama_toko')) + '"></div>' +
          '<div class="field"><label>Alamat toko</label><input class="input" name="alamat_toko" value="' + esc(CFG('alamat_toko')) + '"></div>' +
          '<div class="field"><label>Nomor WhatsApp / Telepon</label><input class="input" name="wa_toko" value="' + esc(CFG('wa_toko')) + '"></div>' +
          '<div class="field"><label>Catatan kaki struk (footer)</label><input class="input" name="footer_struk" value="' + esc(CFG('footer_struk')) + '"></div>' +
          '<div class="field"><label>Riwayat transaksi dimuat awal (hari)</label><input class="input num" type="number" min="0" max="3650" name="riwayat_hari" value="' + esc(CFG('riwayat_hari') || 90) + '"><small class="muted">Disarankan 60–180 hari agar loading cepat; data lama tetap tersimpan.</small></div>' +
          '<button class="btn primary" id="setTokoSave">' + ic('check2-circle') + ' Simpan Informasi Toko</button>' +
        '</div></div>' +

        '<div class="card"><div class="card-h"><h2>Pengaturan Printer &amp; Cetak Struk</h2>' +
          '<button class="btn sm soft" data-a="tplEditor">' + ic('pencil-square') + ' Editor Template Struk</button></div>' +
          '<div class="form-grid" id="setPrinterForm">' +
            '<div class="field"><label>Lebar kertas termal</label><select class="select" data-c="rcPaper" name="lebar"><option value="58" ' + (rcPaper() === '58' ? 'selected' : '') + '>58 mm (Kecil)</option><option value="80" ' + (rcPaper() === '80' ? 'selected' : '') + '>80 mm (Lebar)</option></select></div>' +
            '<div class="field"><label>Mode cetak default</label><select class="select" name="mode"><option value="dialog" ' + (pr.mode === 'dialog' ? 'selected' : '') + '>Dialog Browser (USB / OS)</option><option value="bluetooth" ' + (pr.mode === 'bluetooth' ? 'selected' : '') + '>Web Bluetooth (ESC/POS)</option><option value="rawbt" ' + (pr.mode === 'rawbt' ? 'selected' : '') + '>RawBT Android</option></select></div>' +
            '<div class="field full"><label>Ukuran huruf pratinjau PNG: <b id="rcFontVal">' + rcFont() + '%</b></label><input type="range" min="70" max="150" step="5" data-i="rcFontPct" data-c="rcFontPct" name="fontPct" value="' + rcFont() + '" style="width:100%"></div>' +
            '<div class="field"><label>Jumlah rangkap (1–3)</label><input class="input num" type="number" min="1" max="3" name="rangkap" value="' + esc(pr.rangkap || 1) + '"></div>' +
            '<div class="field"><label>Potong kertas otomatis (ESC/POS)</label><label class="switch"><input type="checkbox" name="cut" ' + (pr.cut ? 'checked' : '') + '><i></i></label></div>' +
            '<div class="field"><label>Bunyi buzzer saat cetak</label><label class="switch"><input type="checkbox" name="beep" ' + (pr.beep ? 'checked' : '') + '><i></i></label></div>' +
            '<div class="field"><label>Tampilkan QR Verifikasi Struk</label><label class="switch"><input type="checkbox" name="tampilQR" ' + (pr.tampilQR !== false ? 'checked' : '') + '><i></i></label></div>' +
          '</div>' +
          '<div class="row wrap mt-12" style="gap:8px">' +
            '<button class="btn primary" id="setPrinterSave">' + ic('check2-circle') + ' Simpan Default Printer</button>' +
            (bleOn ? '<button class="btn soft" id="setBlePair">' + ic('bluetooth') + ' Hubungkan Bluetooth</button>' : '') +
            '<button class="btn" id="setPrintTest">' + ic('printer') + ' Tes Cetak</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card"><div class="card-h"><h2>Pratinjau Struk (' + rcPaper() + ' mm)</h2></div>' +
        '<div style="background:var(--surface-2);padding:16px;border-radius:var(--r-lg)">' +
          '<img class="receipt-img" id="rcSetImg" style="max-width:' + (rcPaper() === '58' ? 236 : 340) + 'px" alt="Pratinjau struk" src="' + receiptURL(rcSample(), 'png') + '">' +
        '</div>' +
        '<p class="muted sm mt-12">QR di bagian bawah struk terhubung ke URL verifikasi publik dengan tanda tangan HMAC-SHA256.</p>' +
      '</div>' +
    '</div>';

  $('#setTokoSave').onclick = async () => {
    const f = $('#setTokoForm');
    const cfg = {
      nama_toko: val(f, 'nama_toko') || 'TB. Kian Jaya',
      alamat_toko: val(f, 'alamat_toko'),
      wa_toko: val(f, 'wa_toko'),
      footer_struk: val(f, 'footer_struk'),
      riwayat_hari: Number(val(f, 'riwayat_hari')) || 90
    };
    try {
      const r = await call('config.save', { config: cfg });
      D.config = r.config;
      buildShell();
      refreshChrome();
      rcSetRefresh();
      snap();
      toast('Informasi toko disimpan.');
    } catch (e) { toast(e.message, 'bad'); }
  };

  $('#setPrinterSave').onclick = async () => {
    const f = $('#setPrinterForm');
    const payload = {
      lebar: val(f, 'lebar') === '58' ? '58' : '80',
      mode: val(f, 'mode'),
      fontPct: Number(val(f, 'fontPct')) || 100,
      rangkap: Number(val(f, 'rangkap')) || 1,
      cut: $('[name=cut]', f).checked,
      beep: $('[name=beep]', f).checked,
      tampilQR: $('[name=tampilQR]', f).checked
    };
    try {
      const saved = await call('printer.simpan', payload);
      if (D && D.struk) D.struk.printer = saved;
      StrukPrinter.pasang({ printer: saved });
      store.set('kb_kertas', saved.lebar);
      store.set('kb_fontpct', saved.fontPct);
      RCP = saved.lebar;
      RCF = saved.fontPct;
      rcSetRefresh();
      snap();
      toast('Pengaturan printer disimpan.');
    } catch (e) { toast(e.message, 'bad'); }
  };

  const bp = $('#setBlePair');
  if (bp) bp.onclick = async () => {
    try {
      const name = await StrukPrinter.connectBLE();
      toast('Terhubung ke printer: ' + name);
    } catch (e) { toast('Bluetooth: ' + e.message, 'bad'); }
  };
  $('#setPrintTest').onclick = () => printReceipt(rcSample());
}

function renderSetAkses() {
  const perms = [
    ['perm_riwayat_lihat', 'Lihat Riwayat Penjualan', 'Kasir dapat membuka daftar nota dan mencari transaksi sebelumnya.'],
    ['perm_piutang_tambah', 'Tambah Piutang Manual', 'Kasir dapat mencatat piutang pelanggan baru di luar kasir.'],
    ['perm_titipan_tambah', 'Kelola Titipan Barang', 'Kasir dapat menambah titipan dan mengubah status pengambilan.'],
    ['perm_opname_input', 'Input Stok Opname', 'Kasir dapat memasukkan hasil hitung fisik stok (tetap butuh ACC Admin).'],
    ['perm_kendaraan_lihat', 'Lihat Kendaraan & Pajak', 'Kasir dapat melihat jadwal pajak STNK & servis armada.']
  ];
  const opsiListJenis = [
    ['kategori', 'Kategori Barang'],
    ['satuan', 'Satuan'],
    ['lokasi', 'Lokasi Rak / Gudang'],
    ['pengeluaran', 'Kategori Pengeluaran'],
    ['alasan', 'Alasan Stok Keluar']
  ];
  $('#setBody').innerHTML =
    '<div class="grid g2 gset" style="align-items:start">' +
      '<div class="card"><div class="card-h"><h2>Hak Akses Kasir &amp; Jam Shift</h2></div>' +
        '<div class="col" style="gap:12px" id="setAksesForm">' +
          perms.map(p => '<div class="row between" style="padding:10px 0;border-bottom:1px solid var(--line-soft);gap:12px"><div><div class="bold">' + p[1] + '</div><div class="sm muted">' + p[2] + '</div></div><label class="switch"><input type="checkbox" name="' + p[0] + '" ' + (CFG(p[0]) === '1' ? 'checked' : '') + '><i></i></label></div>').join('') +
          '<h3 class="mt-8">Jam Shift Operasional</h3>' +
          '<div class="form-grid">' +
            '<div class="field"><label>Shift Pagi mulai</label><input class="input" type="time" name="shift_pagi_mulai" value="' + esc(CFG('shift_pagi_mulai') || '07:00') + '"></div>' +
            '<div class="field"><label>Shift Sore mulai</label><input class="input" type="time" name="shift_sore_mulai" value="' + esc(CFG('shift_sore_mulai') || '16:00') + '"></div>' +
            '<div class="field"><label>Tutup Toko / Shift selesai</label><input class="input" type="time" name="shift_selesai" value="' + esc(CFG('shift_selesai') || '22:00') + '"></div>' +
          '</div>' +
          '<button class="btn primary mt-8" id="setAksesSave">' + ic('check2-circle') + ' Simpan Hak Akses &amp; Shift</button>' +
        '</div></div>' +

      '<div class="card"><div class="card-h"><h2>Kelola Pilihan Dropdown</h2></div>' +
        '<p class="muted sm mb-12">Tambah, ganti nama (otomatis memperbarui seluruh barang/catatan terkait), atau hapus opsi dropdown aplikasi.</p>' +
        '<div class="col" style="gap:8px">' +
          opsiListJenis.map(o => '<button class="btn block" style="justify-content:space-between" data-a="opsiKelola" data-j="' + o[0] + '"><span>' + o[1] + '</span><span class="muted sm">' + opsiList(o[0]).length + ' opsi ' + ic('chevron-right') + '</span></button>').join('') +
        '</div>' +
      '</div>' +
    '</div>';

  $('#setAksesSave').onclick = async () => {
    const f = $('#setAksesForm');
    const cfg = {
      shift_pagi_mulai: val(f, 'shift_pagi_mulai') || '07:00',
      shift_sore_mulai: val(f, 'shift_sore_mulai') || '16:00',
      shift_selesai: val(f, 'shift_selesai') || '22:00'
    };
    perms.forEach(p => { cfg[p[0]] = $('[name=' + p[0] + ']', f).checked ? '1' : '0'; });
    try {
      const r = await call('config.save', { config: cfg });
      D.config = r.config;
      refreshChrome();
      snap();
      toast('Hak akses & jam shift disimpan.');
    } catch (e) { toast(e.message, 'bad'); }
  };
}

async function loadRahasiaStatus() {
  try {
    S.ui.rahasia = await call('rahasia.status');
  } catch (e) {
    S.ui.rahasia = {};
  }
}

function renderSetNotif() {
  const rs = S.ui.rahasia;
  if (rs === null) {
    S.ui.rahasia = {};
    loadRahasiaStatus().then(() => { if (S.ui.setTab === 'notif') renderSetNotif(); });
  }
  const fnt = (rs && rs.FONNTE_TOKEN) || { ada: CFG('fonnte_ada') === '1', samar: '' };
  const gid = (rs && rs.GOOGLE_CLIENT_ID) || { ada: false, samar: '' };

  $('#setBody').innerHTML =
    '<div class="grid g2 gset" style="align-items:start">' +
      '<div class="card"><div class="card-h"><h2>Pengingat Jadwal (Email &amp; WhatsApp)</h2></div>' +
        '<div class="col" style="gap:12px" id="setNotifForm">' +
          '<div class="field"><label>Peringatkan H-berapa hari sebelum jatuh tempo</label><input class="input num" type="number" min="1" max="90" name="pengingat_hari" value="' + esc(CFG('pengingat_hari') || 14) + '"></div>' +
          '<div class="field"><label>Jam kirim otomatis harian (0–23 WIB)</label><input class="input num" type="number" min="0" max="23" name="pengingat_jam" value="' + esc(CFG('pengingat_jam') || 7) + '"></div>' +
          '<div class="row between" style="padding:8px 0"><span>Aktifkan pengingat Email</span><label class="switch"><input type="checkbox" name="pengingat_email" ' + (CFG('pengingat_email') === '1' ? 'checked' : '') + '><i></i></label></div>' +
          '<div class="field"><label>Email penerima pengingat (pisahkan koma)</label><input class="input" name="pengingat_penerima" value="' + esc(CFG('pengingat_penerima')) + '" placeholder="admin@gmail.com"></div>' +
          '<div class="row between" style="padding:8px 0"><span>Aktifkan pengingat WhatsApp</span><label class="switch"><input type="checkbox" name="pengingat_wa" ' + (CFG('pengingat_wa') === '1' ? 'checked' : '') + '><i></i></label></div>' +
          '<div class="field"><label>Nomor WhatsApp Admin penerima</label><input class="input" name="pengingat_wa_nomor" value="' + esc(CFG('pengingat_wa_nomor')) + '" placeholder="0812xxxxxxxx"></div>' +
          '<div class="row between" style="padding:8px 0"><span>Izinkan kirim otomatis WA pelanggan (antrean Fonnte)</span><label class="switch"><input type="checkbox" name="wa_otomatis" ' + (CFG('wa_otomatis') === '1' ? 'checked' : '') + '><i></i></label></div>' +
          '<div class="row wrap" style="gap:8px">' +
            '<button class="btn primary" id="setNotifSave">' + ic('check2-circle') + ' Simpan Pengingat</button>' +
            '<button class="btn soft" id="setWaTest">' + ic('whatsapp') + ' Tes WA Fonnte</button>' +
            '<button class="btn" id="setRemNow">Kirim Pengingat Sekarang</button>' +
            '<button class="btn" id="setTrigInstall">Pasang Pemicu Harian</button>' +
          '</div>' +
        '</div></div>' +

      '<div class="col gap-16">' +
        '<div class="card"><div class="card-h"><h2>Kredensial &amp; Token API (Script Properties)</h2></div>' +
          '<p class="muted sm mb-12">Rahasia disimpan terisolasi di <b>Script Properties</b> Google Apps Script (tidak pernah masuk ke spreadsheet atau kode frontend GitHub).</p>' +
          '<div class="col" style="gap:12px" id="setRahasiaForm">' +
            '<div class="field"><label>Token API Fonnte ' + (fnt.ada ? pill('ok', 'Tersimpan: ' + (fnt.samar || '••••')) : pill('mute', 'Belum disetel')) + '</label>' +
              '<div class="row" style="gap:8px"><input class="input" name="FONNTE_TOKEN" type="password" autocomplete="off" placeholder="' + (fnt.ada ? 'Isi hanya jika ingin mengganti token' : 'Tempel token Fonnte') + '">' +
              (fnt.ada ? '<button type="button" class="btn sm danger" data-a="delSecret" data-k="FONNTE_TOKEN">Hapus</button>' : '') + '</div></div>' +
            '<div class="field"><label>Google OAuth Client ID (Opsional) ' + (gid.ada ? pill('ok', 'Tersimpan: ' + (gid.samar || '••••')) : pill('mute', 'Belum disetel')) + '</label>' +
              '<div class="row" style="gap:8px"><input class="input" name="GOOGLE_CLIENT_ID" autocomplete="off" placeholder="' + (gid.ada ? 'Isi hanya jika ingin mengganti Client ID' : 'xxxx.apps.googleusercontent.com') + '">' +
              (gid.ada ? '<button type="button" class="btn sm danger" data-a="delSecret" data-k="GOOGLE_CLIENT_ID">Hapus</button>' : '') + '</div></div>' +
            '<button class="btn primary" id="setRahasiaSave">' + ic('shield-check') + ' Simpan Rahasia API</button>' +
          '</div>' +
        '</div>' +

        '<div class="card"><div class="card-h"><h2>Keamanan Sesi &amp; Antrean WA</h2></div>' +
          '<p class="muted sm mb-12">Merotasi <code>SESSION_SECRET</code> akan memutus seluruh token sesi aktif (semua kasir &amp; admin harus masuk ulang).</p>' +
          '<div class="row wrap" style="gap:8px">' +
            '<button class="btn danger" id="setRotasi">' + ic('key') + ' Rotasi Secret Sesi</button>' +
            '<button class="btn soft" id="setDrainWa">' + ic('send') + ' Proses Antrean Notif WA Sekarang</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';

  $('#setNotifSave').onclick = async () => {
    const f = $('#setNotifForm');
    const cfg = {
      pengingat_hari: Number(val(f, 'pengingat_hari')) || 14,
      pengingat_jam: Math.min(23, Math.max(0, Number(val(f, 'pengingat_jam')) || 7)),
      pengingat_email: $('[name=pengingat_email]', f).checked ? '1' : '0',
      pengingat_penerima: val(f, 'pengingat_penerima'),
      pengingat_wa: $('[name=pengingat_wa]', f).checked ? '1' : '0',
      pengingat_wa_nomor: val(f, 'pengingat_wa_nomor'),
      wa_otomatis: $('[name=wa_otomatis]', f).checked ? '1' : '0'
    };
    try {
      const r = await call('config.save', { config: cfg });
      D.config = r.config;
      snap();
      toast('Pengaturan pengingat disimpan.');
    } catch (e) { toast(e.message, 'bad'); }
  };

  $('#setRahasiaSave').onclick = async () => {
    const f = $('#setRahasiaForm');
    const patch = {};
    const ft = val(f, 'FONNTE_TOKEN'), gi = val(f, 'GOOGLE_CLIENT_ID');
    if (ft) patch.FONNTE_TOKEN = ft;
    if (gi) patch.GOOGLE_CLIENT_ID = gi;
    if (!Object.keys(patch).length) return toast('Isi minimal satu kolom token baru.', 'warn');
    try {
      const r = await call('rahasia.simpan', { rahasia: patch });
      S.ui.rahasia = r.status;
      if (r.config) D.config = r.config;
      snap();
      renderSetNotif();
      toast('Rahasia disimpan aman di Script Properties.');
    } catch (e) { toast(e.message, 'bad'); }
  };

  $('#setWaTest').onclick = async () => {
    try {
      const r = await call('wa.tes', {});
      toast(r && r.ok ? 'Pesan tes Fonnte berhasil dikirim.' : ((r && r.reason) || 'Gagal mengirim tes.'), r && r.ok ? 'ok' : 'warn', 4000);
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#setRemNow').onclick = async () => {
    try {
      const r = await call('reminder.test', {});
      toast('Pengingat selesai diproses (' + (r.terkirim || 0) + ' jadwal).', 'ok', 3500);
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#setTrigInstall').onclick = async () => {
    try {
      await call('reminder.install', {});
      toast('Pemicu otomatis harian & antrean WA 1-menitan terpasang.');
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#setRotasi').onclick = async () => {
    if (!(await confirmBox('Rotasi secret sesi akan mengeluarkan semua pengguna yang sedang login. Lanjutkan?', 'Ya, Rotasi', true))) return;
    try {
      await call('rahasia.rotasi', {});
      toast('Secret sesi dirotasi. Silakan masuk kembali.');
      sessionExpired();
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#setDrainWa').onclick = async () => {
    try {
      const r = await call('notif.drain', {});
      toast('Antrean diproses: ' + (r.sent || 0) + ' terkirim, ' + (r.failed || 0) + ' gagal.');
    } catch (e) { toast(e.message, 'bad'); }
  };
}

ACT.delSecret = async d => {
  if (!(await confirmBox('Hapus rahasia <b>' + esc(d.k) + '</b> dari Script Properties?', 'Hapus', true))) return;
  try {
    const r = await call('rahasia.simpan', { rahasia: { [d.k]: '__HAPUS__' } });
    S.ui.rahasia = r.status;
    if (r.config) D.config = r.config;
    snap();
    renderSetNotif();
    toast(d.k + ' dihapus.');
  } catch (e) { toast(e.message, 'bad'); }
};

function renderSetKaryawan() {
  const rows = by(D.karyawan || [], k => k.Nama.toLowerCase());
  $('#setBody').innerHTML =
    '<div class="card"><div class="card-h"><h2>Akun Karyawan &amp; Kasir</h2><button class="btn primary" data-a="karEdit">' + ic('plus-lg') + ' Tambah Karyawan</button></div>' +
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Email Google</th><th>Peran</th><th>Status</th><th class="c">Aksi</th></tr></thead><tbody>' +
    rows.map(k => '<tr><td class="bold">' + esc(k.Nama) + '</td><td>' + esc(k.Email) + '</td><td>' + pill(k.Role === 'Admin' ? 'info' : 'mute', k.Role) + '</td><td>' + pill(k.Aktif === '1' ? 'ok' : 'bad', k.Aktif === '1' ? 'Aktif' : 'Nonaktif') + '</td><td class="c" style="white-space:nowrap">' +
      '<button class="iconbtn" style="display:inline-grid" data-a="karEdit" data-id="' + k.ID + '" aria-label="Edit">' + ic('pencil') + '</button>' +
      (k.ID !== D.user.id ? '<button class="iconbtn" style="display:inline-grid;color:var(--bad)" data-a="karDel" data-id="' + k.ID + '" aria-label="Hapus">' + ic('trash') + '</button>' : '') +
    '</td></tr>').join('') + '</tbody></table></div></div>';
}

ACT.karEdit = d => {
  const k = d.id ? D.karyawan.find(x => x.ID === d.id) : { ID: '', Nama: '', Email: '', Role: 'Kasir', Aktif: '1' };
  const m = openModal({
    title: d.id ? 'Edit Karyawan' : 'Tambah Karyawan',
    body: '<div class="form-grid">' +
      '<div class="field full"><label class="req">Nama Lengkap</label><input class="input" name="Nama" value="' + esc(k.Nama) + '"></div>' +
      '<div class="field full"><label class="req">Email Login</label><input class="input" type="email" name="Email" value="' + esc(k.Email) + '"></div>' +
      '<div class="field"><label>Peran</label><select class="select" name="Role"><option value="Kasir" ' + (k.Role === 'Kasir' ? 'selected' : '') + '>Kasir</option><option value="Admin" ' + (k.Role === 'Admin' ? 'selected' : '') + '>Admin</option></select></div>' +
      '<div class="field"><label>Status Akun</label><select class="select" name="Aktif"><option value="1" ' + (k.Aktif !== '0' ? 'selected' : '') + '>Aktif</option><option value="0" ' + (k.Aktif === '0' ? 'selected' : '') + '>Nonaktif</option></select></div>' +
      '<div class="field full"><label>' + (d.id ? 'Reset PIN Baru (kosongkan jika tidak diubah)' : 'PIN Awal (4–8 angka, default 123456)') + '</label><input class="input" type="password" inputmode="numeric" maxlength="8" name="PIN" placeholder="••••••"></div>' +
      '</div>',
    footer: '<button class="btn" data-a="mclose">Batal</button><button class="btn primary" id="karSave">Simpan</button>'
  });
  $('#karSave', m.el).onclick = async () => {
    const v = formVals(m.el);
    if (!v.Nama.trim() || !/^\S+@\S+\.\S+$/.test(v.Email.trim())) return toast('Nama dan email wajib valid.', 'bad');
    if (v.PIN && !/^\d{4,8}$/.test(v.PIN.trim())) return toast('PIN harus 4–8 angka.', 'bad');
    const rec = { ID: k.ID || uid(), Nama: v.Nama.trim(), Email: v.Email.trim().toLowerCase(), Role: v.Role, Aktif: v.Aktif, PIN: v.PIN.trim() };
    closeModal(m.id);
    mutate('karyawan.save', { karyawan: rec }, () => {
      const i = D.karyawan.findIndex(x => x.ID === rec.ID);
      if (i >= 0) Object.assign(D.karyawan[i], { Nama: rec.Nama, Email: rec.Email, Role: rec.Role, Aktif: rec.Aktif });
      else D.karyawan.push({ ID: rec.ID, Nama: rec.Nama, Email: rec.Email, Role: rec.Role, Aktif: rec.Aktif });
    });
    toast('Data karyawan disimpan.');
  };
};

ACT.karDel = async d => {
  if (await confirmBox('Hapus akun karyawan ini? Aksesnya akan segera dicabut.', 'Hapus', true)) {
    mutate('karyawan.delete', { id: d.id }, () => { D.karyawan = D.karyawan.filter(x => x.ID !== d.id); });
  }
};

// ───────────────────── Tab Migrasi Database (gas-migrasi-database) ─────────────────────
function renderSetMigrasi() {
  const res = S.ui.migrasi;
  $('#setBody').innerHTML =
    '<div class="grid g2 gset" style="grid-template-columns:1fr 1.1fr;align-items:start">' +
      '<div class="card"><div class="card-h"><h2>Migrasi dari Spreadsheet Lama</h2></div>' +
        '<div class="banner ok mb-12">' + ic('shield-check') + ' <span>Spreadsheet lama hanya dibuka <b>Read-Only</b> dan tidak akan pernah diubah. Jalankan <b>Pindai (Dry-Run)</b> terlebih dahulu.</span></div>' +
        '<div class="col" style="gap:12px" id="migForm">' +
          '<div class="field"><label class="req">ID atau URL Spreadsheet Aplikasi Lama</label><input class="input" name="sourceUrl" placeholder="https://docs.google.com/spreadsheets/d/1abc.../edit" value="' + esc(store.get('kb_v2_mig_src', '')) + '"></div>' +
          '<div class="field"><label>APP_SALT Lama (opsional, agar PIN karyawan lama tetap bisa login)</label><input class="input" name="oldSalt" placeholder="Jika tidak tahu, kosongkan — PIN direset ke 123456"></div>' +
          '<div class="field"><div class="row between"><label>Pilih Sheet yang Dimigrasi (' + MIGRASI_SHEETS_LIST.length + ')</label><span class="row" style="gap:8px"><button type="button" class="lnk sm" id="migAll">Pilih Semua</button><button type="button" class="lnk sm" id="migNone">Kosongkan</button></span></div>' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:6px;padding:10px;background:var(--surface-2);border-radius:var(--r-md);max-height:220px;overflow-y:auto">' +
              MIGRASI_SHEETS_LIST.map(s => '<label class="row sm" style="gap:6px;cursor:pointer"><input type="checkbox" class="mig-sh" value="' + s + '" checked><span>' + esc(s) + '</span></label>').join('') +
            '</div>' +
          '</div>' +
          '<div class="row wrap" style="gap:8px">' +
            '<button class="btn soft" id="migScan">' + ic('search') + ' 1. Pindai (Dry-Run)</button>' +
            '<button class="btn primary" id="migRun">' + ic('arrow-repeat') + ' 2. Eksekusi / Delta Sync</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card"><div class="card-h"><h2>Hasil Pemindaian &amp; Migrasi</h2>' + (res ? pill(res.dryRun ? 'warn' : 'ok', res.dryRun ? 'Mode Dry-Run' : 'Migrasi Selesai') : '') + '</div>' +
        (!res ? emptyBox('arrow-repeat', 'Tempel URL atau ID spreadsheet lama lalu klik "Pindai (Dry-Run)" untuk meninjau data tanpa menulis ke database.') :
          '<div class="col" style="gap:10px">' +
            '<div class="kv"><span>Sumber</span><b>' + esc(res.sumberNama || '-') + '</b></div>' +
            '<div class="stat3">' +
              '<div><div class="sm muted">Ditambah</div><div class="v ok-t">+' + nf(res.totalTambah) + '</div></div>' +
              '<div><div class="sm muted">Diperbarui</div><div class="v primary-t">~' + nf(res.totalPerbarui) + '</div></div>' +
              '<div><div class="sm muted">Dilewati</div><div class="v muted">' + nf(res.totalLewati) + '</div></div>' +
            '</div>' +
            '<div class="tbl-wrap" style="max-height:380px"><table class="tbl" style="min-width:420px"><thead><tr><th>Sheet</th><th class="r">Sumber</th><th class="r">Tambah</th><th class="r">Perbarui</th><th class="r">Lewati</th></tr></thead><tbody>' +
              (res.hasil || []).map(r => '<tr><td class="bold">' + esc(r.sheet) + (r.tidakAda ? ' <span class="faint">(tidak ada)</span>' : '') + '</td><td class="r">' + nf(r.totalSumber) + '</td><td class="r ok-t">+' + nf(r.inserted) + '</td><td class="r primary-t">~' + nf(r.updated) + '</td><td class="r muted">' + nf(r.skipped) + '</td></tr>').join('') +
            '</tbody></table></div>' +
          '</div>') +
      '</div>' +
    '</div>';

  $('#migAll').onclick = () => $$('.mig-sh').forEach(c => { c.checked = true; });
  $('#migNone').onclick = () => $$('.mig-sh').forEach(c => { c.checked = false; });

  const collect = () => {
    const f = $('#migForm');
    const sourceUrl = val(f, 'sourceUrl');
    const oldSalt = val(f, 'oldSalt');
    const sheets = $$('.mig-sh:checked').map(c => c.value);
    if (!sourceUrl) throw new Error('Masukkan ID atau URL spreadsheet lama.');
    if (!sheets.length) throw new Error('Pilih minimal satu sheet.');
    store.set('kb_v2_mig_src', sourceUrl);
    return { sourceUrl, oldSalt, sheets };
  };

  $('#migScan').onclick = async () => {
    try {
      const payload = collect();
      const b = $('#migScan');
      b.disabled = true; b.innerHTML = '<span class="spinner sm"></span> Memindai…';
      const r = await call('migrasi.pindai', payload);
      S.ui.migrasi = r;
      renderSetMigrasi();
      toast('Dry-run selesai: +' + r.totalTambah + ' baru, ~' + r.totalPerbarui + ' pembaruan.');
    } catch (e) { toast(e.message, 'bad'); renderSetMigrasi(); }
  };

  $('#migRun').onclick = async () => {
    try {
      const payload = collect();
      if (!(await confirmBox('Jalankan migrasi / delta-sync ke database v2 sekarang? Operasi bersifat idempoten (aman diulang sebelum cutover).', 'Jalankan Migrasi', false))) return;
      const b = $('#migRun');
      b.disabled = true; b.innerHTML = '<span class="spinner sm w"></span> Memigrasikan…';
      const r = await call('migrasi.eksekusi', payload);
      S.ui.migrasi = r;
      renderSetMigrasi();
      toast('Migrasi selesai! Memuat ulang data terbaru…');
      await syncPaksa();
    } catch (e) { toast(e.message, 'bad'); renderSetMigrasi(); }
  };
}

function renderSetSistem() {
  const logs = (D.log || []).slice(0, 40);
  $('#setBody').innerHTML =
    '<div class="grid g2 gset" style="align-items:start">' +
      '<div class="col gap-16">' +
        '<div class="card"><div class="card-h"><h2>Cadangan (Backup) Database</h2></div>' +
          '<div class="col" style="gap:12px">' +
            '<div class="field"><label>Mode cadangan otomatis harian (jam 02:00 WIB)</label><select class="select" id="setBkMode"><option value="satu" ' + (CFG('backup_mode') === 'satu' ? 'selected' : '') + '>Timpa 1 File Terbaru (Backup_Kasir_Terbaru)</option><option value="harian" ' + (CFG('backup_mode') === 'harian' ? 'selected' : '') + '>Salinan Harian (Simpan 14 hari terakhir)</option><option value="mati" ' + (CFG('backup_mode') === 'mati' ? 'selected' : '') + '>Nonaktif</option></select></div>' +
            '<div class="row wrap" style="gap:8px">' +
              '<button class="btn primary" id="setBkSave">Simpan Mode</button>' +
              '<button class="btn soft" id="setBkNow">' + ic('download') + ' Cadangkan Sekarang</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="card"><div class="card-h"><h2>Telemetri Performa API</h2></div>' +
          '<div class="col" style="gap:6px">' +
            '<div class="kv"><span>Aksi terakhir</span><b class="mono">' + esc(Perf.last.action) + '</b></div>' +
            '<div class="kv"><span>Total waktu respon (RTT)</span><b class="num">' + nf(Perf.last.total) + ' ms</b></div>' +
            '<div class="kv"><span>Eksekusi server GAS</span><b class="num">' + nf(Perf.last.server) + ' ms</b></div>' +
            '<div class="kv"><span>Overhead jaringan</span><b class="num">' + nf(Perf.last.net) + ' ms</b></div>' +
            '<div class="kv"><span>Antrean lokal belum terkirim</span><b class="num">' + nf(Q.items.length) + ' item</b></div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card"><div class="card-h"><h2>Log Aktivitas Terredaksi</h2><button class="btn sm soft" id="setLogSync">' + ic('arrow-repeat') + ' Segarkan</button></div>' +
        (!logs.length ? emptyBox('clock-history', 'Belum ada catatan aktivitas.') :
          '<div class="tbl-wrap" style="max-height:420px"><table class="tbl" style="min-width:420px"><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Ringkasan</th></tr></thead><tbody>' +
          logs.map(l => '<tr><td class="mono" style="white-space:nowrap">' + fmtDT(l.Waktu) + '</td><td>' + esc(l.Pengguna) + '</td><td>' + pill('mute', l.Aksi) + '</td><td class="sm muted">' + esc(l.Detail) + '</td></tr>').join('') +
          '</tbody></table></div>') +
      '</div>' +
    '</div>';

  $('#setBkSave').onclick = async () => {
    try {
      const r = await call('config.save', { config: { backup_mode: $('#setBkMode').value } });
      D.config = r.config;
      snap();
      toast('Mode cadangan disimpan.');
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#setBkNow').onclick = async () => {
    toast('Membuat cadangan ke Drive…', 'ok', 1500);
    try {
      const r = await call('backup.now', {});
      toast('Cadangan selesai: ' + r.nama, 'ok', 4000);
    } catch (e) { toast(e.message, 'bad'); }
  };
  $('#setLogSync').onclick = () => syncPaksa();
}

// ───────────────────── Verifikasi Struk Publik (#verifikasi=NO.SIG) ─────────────────────
async function showPublicVerify(no, sig) {
  const vv = $('#verifyView');
  $('#boot').classList.add('off');
  $('#login').classList.add('hide');
  $('#app').classList.remove('on');
  vv.classList.remove('hide');
  vv.innerHTML = '<div class="login-card"><div class="row gap-12"><div class="logo-tile">' + ic('tools') + '</div><div><h2>Memverifikasi Struk…</h2><p class="muted sm">No. ' + esc(no || '-') + '</p></div></div><div class="mt-16"><div class="spinner"></div></div></div>';

  try {
    const res = await callGetPublic('verifikasi', { no: no || '', sig: sig || '' });
    const ok = res && res.success && res.data && res.data.valid;
    const d = (res && res.data) || {};
    vv.innerHTML =
      '<div class="login-card">' +
        '<div class="row between mb-12">' +
          '<div class="row gap-12"><div class="logo-tile">' + ic(ok ? 'check-circle-fill' : 'x-octagon-fill') + '</div><div><h2>' + (ok ? 'Struk Asli Terverifikasi' : 'Verifikasi Gagal') + '</h2><div class="muted sm">' + esc(d.toko || 'TB. Kian Jaya') + '</div></div></div>' +
          pill(ok ? 'ok' : 'bad', ok ? 'SAH' : 'TIDAK SAH') +
        '</div>' +
        '<div class="banner ' + (ok ? 'ok' : 'bad') + ' mb-12"><span>' + esc(d.message || (res && res.message) || 'Tidak dapat memverifikasi.') + '</span></div>' +
        (ok ? '<div class="col" style="gap:8px;padding:12px;background:var(--surface-2);border-radius:var(--r-md)">' +
          '<div class="kv"><span>No. Nota</span><b class="mono">' + esc(d.no) + '</b></div>' +
          '<div class="kv"><span>Tanggal</span><b>' + fmtDT(d.tanggal) + ' WIB</b></div>' +
          '<div class="kv"><span>Pelanggan</span><b>' + esc(d.pelanggan || 'Umum') + '</b></div>' +
          '<div class="kv"><span>Metode</span><b>' + esc(d.metode) + '</b></div>' +
          '<div class="kv"><span>Status</span><b>' + esc(d.status) + '</b></div>' +
          '<div class="kv"><span>Total Tagihan</span><b class="num primary-t">' + rp(d.total) + '</b></div>' +
        '</div>' : '') +
        '<button class="btn primary block mt-16" id="verBackBtn">Masuk ke Aplikasi Kasir</button>' +
      '</div>';
  } catch (e) {
    vv.innerHTML =
      '<div class="login-card">' +
        '<h2>Tidak Dapat Terhubung</h2>' +
        '<p class="muted mt-8">' + esc(e.message || 'Pastikan URL backend GAS sudah dikonfigurasi di config.js.') + '</p>' +
        '<button class="btn primary block mt-16" id="verBackBtn">Masuk ke Aplikasi Kasir</button>' +
      '</div>';
  }
  const b = $('#verBackBtn');
  if (b) b.onclick = () => {
    try { history.replaceState(null, '', '#/'); } catch (e) { window.location.hash = ''; }
    vv.classList.add('hide');
    boot();
  };
}

// ───────────────────── UX Tab Scroll, PWA SW & Boot Global ─────────────────────
document.addEventListener('click', e => {
  const t = e.target.closest('.tab, .fchip');
  if (t && t.parentElement) {
    try { t.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch (x) { }
  }
});

window.addEventListener('beforeunload', e => {
  if (Q.items.length > 0) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// PWA Service Worker & Tombol Pasang Aplikasi (gas-pwa-github)
let _deferredInstall = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  _deferredInstall = e;
  const b = $('#btnInstallPwa');
  if (b) {
    b.style.display = 'inline-flex';
    b.onclick = async () => {
      if (!_deferredInstall) return;
      _deferredInstall.prompt();
      try { await _deferredInstall.userChoice; } catch (x) { }
      _deferredInstall = null;
      b.style.display = 'none';
    };
  }
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { });
  });
}

// Inisialisasi Aplikasi dengan Proteksi Stuck-Splash (20 detik)
(function startApp() {
  const watchdog = setTimeout(() => {
    const bt = $('#boot');
    if (bt && !bt.classList.contains('off')) {
      showLogin('Koneksi lambat atau terputus. Silakan periksa jaringan Anda lalu coba masuk.');
    }
  }, 20000);

  Promise.resolve(boot())
    .catch(err => {
      console.error('Boot error:', err);
      showLogin((err && err.message) || 'Terjadi kesalahan saat memulai aplikasi.');
    })
    .finally(() => clearTimeout(watchdog));
})();
