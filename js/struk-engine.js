/* ============================================================================
   TB. KIAN JAYA — struk-engine.js (gas-struk-resi-printer)
   Satu mesin render untuk:
    - Pratinjau Canvas (PNG tajam 1:1 58/80 mm & mode hitam-putih printer termal)
    - Pratinjau HTML direktif (untuk Editor Template Owner)
    - Byte ESC/POS (untuk Web Bluetooth & RawBT Android)
    - Teks pesan WhatsApp terformat
   ============================================================================ */
'use strict';

window.StrukEngine = (function () {
  function terbilang(n) {
    n = Math.floor(Math.abs(Number(n) || 0));
    if (n === 0) return 'nol';
    const satu = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    const rec = x => {
      if (x < 12) return satu[x];
      if (x < 20) return rec(x - 10) + ' belas';
      if (x < 100) return rec(Math.floor(x / 10)) + ' puluh' + (x % 10 ? ' ' + rec(x % 10) : '');
      if (x < 200) return 'seratus' + (x % 100 ? ' ' + rec(x % 100) : '');
      if (x < 1000) return rec(Math.floor(x / 100)) + ' ratus' + (x % 100 ? ' ' + rec(x % 100) : '');
      if (x < 2000) return 'seribu' + (x % 1000 ? ' ' + rec(x % 1000) : '');
      if (x < 1000000) return rec(Math.floor(x / 1000)) + ' ribu' + (x % 1000 ? ' ' + rec(x % 1000) : '');
      if (x < 1000000000) return rec(Math.floor(x / 1000000)) + ' juta' + (x % 1000000 ? ' ' + rec(x % 1000000) : '');
      return rec(Math.floor(x / 1000000000)) + ' miliar' + (x % 1000000000 ? ' ' + rec(x % 1000000000) : '');
    };
    return rec(n).replace(/\s+/g, ' ').trim();
  }

  function applyModifiers(val, mods) {
    let hide = false;
    let out = val;
    mods.forEach(m => {
      const [fn, arg] = m.split(':');
      if (fn === 'kosong0' && (Number(out) === 0 || out === '' || out == null)) hide = true;
      else if (fn === 'rp') out = rp(Number(out) || 0);
      else if (fn === 'angka') out = qf(Number(out) || 0);
      else if (fn === 'kapital') out = String(out || '').toUpperCase();
      else if (fn === 'kecil') out = String(out || '').toLowerCase();
      else if (fn === 'tgl') out = fmtD(String(out || ''));
      else if (fn === 'terbilang') out = terbilang(Number(out) || 0) + (arg ? ' ' + arg : '');
    });
    return { out: out == null ? '' : String(out), hide };
  }

  function expandTemplate(tpl, data) {
    let text = String(tpl || '');
    // Blok loop {{#ITEM}}...{{/ITEM}}
    text = text.replace(/\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, key, inner) => {
      const arr = Array.isArray(data[key]) ? data[key] : [];
      return arr.map(row => expandTemplate(inner, Object.assign({}, data, row))).join('\n');
    });
    // Blok kondisional {{?KEY}}...{{/KEY}}
    for (let pass = 0; pass < 3; pass++) {
      text = text.replace(/\{\{\?(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g, (_, key, inner) => {
        const v = data[key];
        const truthy = Array.isArray(v) ? v.length > 0 : (v !== undefined && v !== null && v !== '' && v !== 0 && v !== '0' && v !== false);
        return truthy ? inner : '';
      });
    }
    // Variabel & modifier {{KEY|mod1|mod2}}
    const lines = text.split(/\r?\n/);
    const outLines = [];
    lines.forEach(ln => {
      if (/^\s*\/\//.test(ln) || !ln.trim()) return;
      let skipLine = false;
      const replaced = ln.replace(/\{\{([\w|:-]+)\}\}/g, (_, expr) => {
        const parts = expr.split('|');
        const key = parts[0];
        const mods = parts.slice(1);
        const r = applyModifiers(data[key], mods);
        if (r.hide) skipLine = true;
        return r.out;
      });
      if (!skipLine) outLines.push(replaced);
    });
    return outLines;
  }

  function parseLine(raw) {
    let s = String(raw || '');
    const d = { align: 'L', bold: false, size: 1, high: false, type: 'text', left: '', right: '', text: '' };
    let matched = true;
    while (matched) {
      matched = false;
      const m = s.match(/^\[(C|L|R|B|2|H|LR|BOX|QR|BAR|FEED|CUT|LOGO|-|=)\]/i);
      if (m) {
        matched = true;
        const tag = m[1].toUpperCase();
        s = s.slice(m[0].length);
        if (tag === 'C' || tag === 'L' || tag === 'R') d.align = tag;
        else if (tag === 'B') d.bold = true;
        else if (tag === '2') d.size = 2;
        else if (tag === 'H') d.high = true;
        else if (tag === 'LR') { d.type = 'lr'; }
        else if (tag === 'BOX') { d.type = 'box'; }
        else if (tag === 'QR') { d.type = 'qr'; }
        else if (tag === 'BAR') { d.type = 'bar'; }
        else if (tag === 'FEED') { d.type = 'feed'; }
        else if (tag === 'CUT') { d.type = 'cut'; }
        else if (tag === 'LOGO') { d.type = 'logo'; }
        else if (tag === '-' || tag === '=') { d.type = 'rule'; d.char = tag; }
      }
    }
    if (d.type === 'lr') {
      const idx = s.indexOf('||');
      d.left = idx >= 0 ? s.slice(0, idx) : s;
      d.right = idx >= 0 ? s.slice(idx + 2) : '';
    } else {
      d.text = s;
    }
    return d;
  }

  function dataStruk(t, cfg) {
    const tempo = t.Status === 'Piutang' || t.Metode === 'Tempo';
    const batal = t.Status === 'Batal';
    const verifyBase = window.location.origin + window.location.pathname;
    const qrUrl = t.qrSig ? (verifyBase + '#verifikasi=' + encodeURIComponent(t.No + '.' + t.qrSig)) : '';
    return {
      TOKO_NAMA: (cfg && cfg.nama_toko) || 'TB. KIAN JAYA',
      TOKO_ALAMAT: (cfg && cfg.alamat_toko) || '',
      TOKO_WA: (cfg && cfg.wa_toko) || '',
      FOOTER: (cfg && cfg.footer_struk) || 'Terima kasih atas kunjungan Anda!',
      NOTA: t.No,
      TANGGAL: t.Tanggal,
      JAM: fmtHM(t.Tanggal),
      KASIR: t.Kasir || 'Kasir',
      PELANGGAN: t.PelangganNama || 'Umum (Walk-in)',
      ITEM: (t.items || []).map(i => ({
        NAMA: i.Nama,
        QTY: i.Qty,
        SATUAN: i.Satuan || 'pcs',
        HARGA: i.HargaSatuan,
        SUB_KOTOR: Math.round(i.Qty * i.HargaSatuan),
        DISKON_ITEM: i.Diskon || 0,
        SUB: i.Subtotal
      })),
      JUMLAH_ITEM: (t.items || []).length,
      SUBTOTAL: t.Subtotal || sum(t.items || [], i => i.Subtotal),
      DISKON: t.Diskon || 0,
      PPN_PERSEN: String(t.PPNPersen || 0).replace('.', ','),
      PAJAK: t.PPN || 0,
      ONGKIR: t.Ongkir || 0,
      TOTAL: t.Total || 0,
      METODE: t.Metode || 'Tunai',
      DITERIMA: t.Bayar || 0,
      KEMBALI: t.Kembalian || 0,
      SISA: Math.max(0, (t.Total || 0) - (t.Bayar || 0)),
      TEMPO_TANGGAL: t.TempoTanggal || '',
      STATUS: batal ? 'BATAL' : tempo ? 'TEMPO' : 'LUNAS',
      LUNAS: !tempo && !batal ? 'YA' : '',
      TEMPO: tempo && !batal ? 'YA' : '',
      TUNAI: !tempo && !batal && (t.Kembalian > 0 || t.Metode === 'Tunai') ? 'YA' : '',
      BATAL: batal ? 'YA' : '',
      URL_VERIFIKASI: qrUrl,
      CATATAN: t.Catatan || ''
    };
  }

  function renderHTML(tpl, data, paperMm) {
    const lines = expandTemplate(tpl, data).map(parseLine);
    const cols = paperMm === '58' ? 32 : 48;
    const html = lines.map(l => {
      if (l.type === 'cut') return '<div class="thermal-line c muted" style="font-size:10px;border-top:1px dashed #999;margin-top:6px;padding-top:3px">[POTONG KERTAS]</div>';
      if (l.type === 'feed') return '<div style="height:10px"></div>';
      if (l.type === 'rule') return '<div class="thermal-line">' + (l.char || '-').repeat(cols) + '</div>';
      if (l.type === 'box') return '<div class="thermal-line box">' + esc(l.text) + '</div>';
      if (l.type === 'qr') {
        const val = l.text || data.URL_VERIFIKASI || data.NOTA;
        if (!val) return '';
        let qrHtml = '';
        if (typeof window.qrcode === 'function') {
          try {
            const qr = window.qrcode(0, 'M');
            qr.addData(val);
            qr.make();
            qrHtml = qr.createSvgTag(3, 2);
          } catch (e) { }
        }
        return '<div class="thermal-qr">' + (qrHtml || '<span style="font-size:10px;border:1px solid #000;padding:4px 8px">QR: ' + esc(data.NOTA) + '</span>') + '</div>';
      }
      const cls = ['thermal-line'];
      if (l.bold) cls.push('b');
      if (l.size === 2) cls.push('s2');
      if (l.high) cls.push('sh');
      if (l.type === 'lr') return '<div class="' + cls.join(' ') + ' lr"><span>' + esc(l.left) + '</span><span>' + esc(l.right) + '</span></div>';
      if (l.align === 'C') cls.push('c');
      if (l.align === 'R') cls.push('r');
      return '<div class="' + cls.join(' ') + '">' + esc(l.text) + '</div>';
    }).join('');
    return '<div class="thermal-paper ' + (paperMm === '58' ? 'w58' : '') + '">' + html + '</div>';
  }

  /** Konversi hasil template direktif ke byte array ESC/POS siap kirim ke Web Bluetooth / RawBT. */
  function toEscPos(tpl, data, opts) {
    opts = opts || {};
    const paperMm = opts.lebar === '58' ? '58' : '80';
    const cols = paperMm === '58' ? 32 : 48;
    const lines = expandTemplate(tpl, data).map(parseLine);
    const bytes = [0x1B, 0x40]; // ESC @ initialize

    const pushText = str => {
      const s = String(str || '').replace(/[^\x20-\x7E\n]/g, '?');
      for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
    };
    const wrapStr = (str, w) => {
      const words = String(str || '').split(' '), res = [];
      let cur = '';
      words.forEach(wd => {
        const tst = cur ? cur + ' ' + wd : wd;
        if (tst.length > w && cur) { res.push(cur); cur = wd; } else cur = tst;
      });
      if (cur || !res.length) res.push(cur);
      return res;
    };

    lines.forEach(l => {
      if (l.type === 'feed') { bytes.push(0x0A); return; }
      if (l.type === 'cut') {
        if (opts.cut !== false) bytes.push(0x0A, 0x0A, 0x0A, 0x1D, 0x56, 0x00);
        return;
      }
      if (l.type === 'rule') {
        bytes.push(0x1B, 0x61, 0x00, 0x1B, 0x45, 0x00, 0x1D, 0x21, 0x00);
        pushText((l.char || '-').repeat(cols) + '\n');
        return;
      }
      if (l.type === 'qr') {
        const val = l.text || data.URL_VERIFIKASI || '';
        if (!val || opts.tampilQR === false) return;
        const len = val.length + 3;
        bytes.push(0x1B, 0x61, 0x01); // Center
        bytes.push(0x1D, 0x28, 0x6B, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00); // Model 2
        bytes.push(0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x43, 0x05);       // Size 5
        bytes.push(0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x45, 0x31);       // Error corr M
        bytes.push(0x1D, 0x28, 0x6B, len & 0xff, (len >> 8) & 0xff, 0x31, 0x50, 0x30);
        pushText(val);
        bytes.push(0x1D, 0x28, 0x6B, 0x03, 0x00, 0x31, 0x51, 0x30, 0x0A); // Print QR
        bytes.push(0x1B, 0x61, 0x00);
        return;
      }

      const alignByte = l.align === 'C' ? 1 : l.align === 'R' ? 2 : 0;
      const sizeByte = l.size === 2 ? 0x11 : (l.high ? 0x01 : 0x00);
      bytes.push(0x1B, 0x61, alignByte);
      bytes.push(0x1B, 0x45, l.bold ? 1 : 0);
      bytes.push(0x1D, 0x21, sizeByte);

      const effCols = l.size === 2 ? Math.floor(cols / 2) : cols;
      if (l.type === 'lr') {
        const rStr = String(l.right || '');
        const lMax = Math.max(4, effCols - rStr.length - 1);
        const lLines = wrapStr(l.left, lMax);
        lLines.forEach((ln, idx) => {
          if (idx === 0) {
            const gap = Math.max(1, effCols - ln.length - rStr.length);
            pushText(ln + ' '.repeat(gap) + rStr + '\n');
          } else {
            pushText(ln + '\n');
          }
        });
      } else if (l.type === 'box') {
        bytes.push(0x1D, 0x42, 0x01); // Reverse print
        pushText(' ' + l.text + ' \n');
        bytes.push(0x1D, 0x42, 0x00);
      } else {
        wrapStr(l.text, effCols).forEach(ln => pushText(ln + '\n'));
      }
    });

    if (opts.beep) bytes.push(0x1B, 0x42, 0x02, 0x02);
    bytes.push(0x1B, 0x45, 0x00, 0x1D, 0x21, 0x00, 0x1B, 0x61, 0x00);
    return new Uint8Array(bytes);
  }

  return { expandTemplate, parseLine, dataStruk, renderHTML, toEscPos };
})();
