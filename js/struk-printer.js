/* ============================================================================
   TB. KIAN JAYA — struk-printer.js (gas-struk-resi-printer)
   Menangani 3 jalur cetak:
    1. Web Bluetooth ESC/POS langsung (Chrome/Edge Android & Desktop)
    2. RawBT Android intent fallback
    3. Dialog Cetak Browser (@page 58/80 mm presisi 1 piksel = 1 titik printer)
   ============================================================================ */
'use strict';

window.StrukPrinter = (function () {
  let _serverCfg = { lebar: '80', fontPct: 100, mode: 'dialog', rangkap: 1, cut: true, beep: false, hemat: false, tampilQR: true };
  let _templates = [];
  let _bleChar = null;
  let _bleDevice = null;

  function pasang(opts) {
    if (opts && Array.isArray(opts.templates)) _templates = opts.templates;
    if (opts && opts.server) _serverCfg = Object.assign({}, _serverCfg, opts.server);
  }

  function getTemplates() { return _templates; }
  function getActiveTemplate(jenis) {
    return _templates.find(t => t.Jenis === (jenis || 'STRUK')) || _templates[0] || null;
  }

  function prefs() {
    return {
      lebar: store.get('kb_kertas', _serverCfg.lebar || '80') === '58' ? '58' : '80',
      fontPct: Math.min(200, Math.max(50, Number(store.get('kb_fontpct', _serverCfg.fontPct || 100)) || 100)),
      mode: store.get('kb_print_mode', _serverCfg.mode || 'dialog'),
      rangkap: Math.min(3, Math.max(1, Number(store.get('kb_print_rangkap', _serverCfg.rangkap || 1)) || 1)),
      cut: _serverCfg.cut !== false,
      beep: !!_serverCfg.beep,
      tampilQR: _serverCfg.tampilQR !== false
    };
  }

  const BLE_SERVICES = [
    '000018f0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
    '49535343-fe7d-4ae5-8fa9-9fafd205e455'
  ];

  async function connectBLE() {
    if (!navigator.bluetooth) {
      throw new Error('Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome/Edge atau pilih RawBT / Dialog Browser.');
    }
    if (_bleChar && _bleDevice && _bleDevice.gatt && _bleDevice.gatt.connected) {
      return _bleChar;
    }
    const dev = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: BLE_SERVICES
    });
    _bleDevice = dev;
    const server = await dev.gatt.connect();
    const services = await server.getPrimaryServices();
    for (const svc of services) {
      const chars = await svc.getCharacteristics();
      const writable = chars.find(c => c.properties.writeWithoutResponse || c.properties.write);
      if (writable) {
        _bleChar = writable;
        return writable;
      }
    }
    throw new Error('Karakteristik tulis printer Bluetooth tidak ditemukan.');
  }

  async function printBLE(bytes, rangkap) {
    const ch = await connectBLE();
    const n = Math.min(3, Math.max(1, rangkap || 1));
    const CHUNK = 100;
    for (let copy = 0; copy < n; copy++) {
      for (let i = 0; i < bytes.length; i += CHUNK) {
        const slice = bytes.slice(i, i + CHUNK);
        if (ch.properties.writeWithoutResponse) await ch.writeValueWithoutResponse(slice);
        else await ch.writeValue(slice);
        await sleep(25);
      }
    }
  }

  function printRawBT(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin);
    const a = document.createElement('a');
    a.href = 'rawbt:base64,' + b64;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return { pasang, getTemplates, getActiveTemplate, prefs, connectBLE, printBLE, printRawBT };
})();
