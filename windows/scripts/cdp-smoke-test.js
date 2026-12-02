// CDP smoke test MuseBox v0.2.1 (dev run Linux, BUKAN exe Windows).
// Menjalankan app via xvfb-run, lalu menguji lewat Chrome DevTools Protocol:
// migrasi data lama, wordmark teks utuh, lebar 900px, tombol Pengaturan,
// toggle bahasa ID/EN + persistensinya, tambah akun dummy + persistensi
// close-open, dan menyimpan screenshot gabungan toolbar+home.
// Jalankan: node scripts/cdp-smoke-test.js
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PORT = 9222;
const OUT = path.join(ROOT, 'smoke-v021');
const PORTABLE_DIR = path.join(ROOT, 'node_modules', 'electron', 'dist', 'MuseBox-data');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

async function getTargets() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
      const home = list.find((t) => t.url.includes('home.html'));
      const toolbar = list.find((t) => t.url.includes('toolbar.html'));
      if (home && toolbar) return { home, toolbar };
    } catch {}
    await sleep(500);
  }
  throw new Error('CDP targets tidak muncul');
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.exceptions = [];
    this.ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) { this.pending.get(m.id)(m); this.pending.delete(m.id); }
      if (m.method === 'Runtime.exceptionThrown') this.exceptions.push(m.params.exceptionDetails);
    };
  }
  open() { return new Promise((res, rej) => { this.ws.onopen = res; this.ws.onerror = rej; }); }
  send(method, params = {}) {
    return new Promise((resolve) => {
      const id = ++this.id;
      this.pending.set(id, resolve);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) throw new Error('eval error: ' + JSON.stringify(r.result.exceptionDetails).slice(0, 500));
    return r.result && r.result.result ? r.result.result.value : undefined;
  }
  async shot(file) {
    const r = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  }
  close() { try { this.ws.close(); } catch {} }
}

function combineShots(top, bottom, out) {
  execSync(`python3 -c "from PIL import Image; a=Image.open('${top}'); b=Image.open('${bottom}'); c=Image.new('RGB',(max(a.width,b.width),a.height+b.height),(15,17,21)); c.paste(a,(0,0)); c.paste(b,(0,a.height)); c.save('${out}')"`, { stdio: 'pipe' });
}

let child = null;
function launchApp() {
  const log = fs.openSync(path.join(OUT, 'app.log'), 'a');
  child = spawn('xvfb-run', ['-a', './node_modules/.bin/electron', '.', `--remote-debugging-port=${PORT}`, '--no-sandbox'],
    { cwd: ROOT, stdio: ['ignore', log, log], detached: true });
  return child;
}
async function killApp() {
  if (!child) return;
  try { process.kill(-child.pid, 'SIGTERM'); } catch { try { child.kill('SIGTERM'); } catch {} }
  await sleep(1500);
  try { execSync(`pkill -f "remote-debugging-port=${PORT}"`); } catch {}
  await sleep(800);
  child = null;
}

async function connectAll() {
  const { home, toolbar } = await getTargets();
  const h = new CDP(home.webSocketDebuggerUrl);
  const t = new CDP(toolbar.webSocketDebuggerUrl);
  await h.open(); await t.open();
  await h.send('Page.enable'); await h.send('Runtime.enable');
  await t.send('Page.enable'); await t.send('Runtime.enable');
  await sleep(1200);
  return { h, t };
}

async function shotCombined(h, t, name) {
  const a = path.join(OUT, name + '-toolbar.png');
  const b = path.join(OUT, name + '-home.png');
  await t.shot(a); await h.shot(b);
  const out = path.join(OUT, name + '.png');
  combineShots(a, b, out);
  return out;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  try { execSync(`pkill -f "remote-debugging-port=${PORT}"`); } catch {}
  await sleep(500);

  // ---------- FASE 1: launch pertama (migrasi + UI) ----------
  launchApp();
  let { h, t } = await connectAll();

  const wm = await h.eval(`(() => { const el = document.querySelector('.wordmark-text'); const r = el.getBoundingClientRect(); return { text: el.textContent, right: Math.round(r.right), vw: innerWidth, overflowX: document.documentElement.scrollWidth > innerWidth }; })()`);
  check('wordmark teks utuh 1280px', wm.text === 'MuseBox' && wm.right <= wm.vw && !wm.overflowX, JSON.stringify(wm));

  const grid1 = await h.eval(`document.getElementById('grid').innerText`);
  check('migrasi: 2 akun lama tampil', grid1.includes('Tes Migrasi 1') && grid1.includes('Tes Migrasi 2'), grid1.replace(/\n/g, ' | ').slice(0, 160));
  const migFile = path.join(PORTABLE_DIR, 'migration.json');
  const mig = fs.existsSync(migFile) ? JSON.parse(fs.readFileSync(migFile, 'utf8')) : null;
  check('migration.json tercatat', !!mig && mig.accounts === 2 && String(mig.from).includes('Muse Multi-Account'), JSON.stringify(mig));
  check('partisi lama ikut tersalin', fs.existsSync(path.join(PORTABLE_DIR, 'Partitions', 'persist_acc0', 'marker.txt')));
  check('folder lama TIDAK dihapus', fs.existsSync(path.join(process.env.HOME, '.config', 'Muse Multi-Account', 'accounts.json')));

  // Pengaturan: buka dari toolbar, modal muncul di home
  await t.eval(`document.querySelector('#settings-btn').click()`);
  await sleep(600);
  const modalOpen = await h.eval(`!document.getElementById('settings-modal').hidden`);
  const dataFolderTxt = await h.eval(`document.getElementById('data-folder').textContent`);
  check('tombol Pengaturan berteks membuka modal', modalOpen, 'label toolbar: ' + await t.eval(`document.querySelector('#settings-btn').textContent`));
  check('modal menampilkan folder data portable', dataFolderTxt.includes('MuseBox-data'), dataFolderTxt);

  // Bahasa EN
  await h.eval(`document.querySelector('#lang-en').click()`);
  await sleep(600);
  const enOpenAll = await h.eval(`document.querySelector('#open-all').textContent`);
  const enSection = await h.eval(`document.querySelector('#section-title').textContent`);
  const enSettings = await t.eval(`document.querySelector('#settings-btn').textContent`);
  const settingsJson = JSON.parse(fs.readFileSync(path.join(PORTABLE_DIR, 'settings.json'), 'utf8'));
  check('toggle EN mengganti semua teks', enOpenAll === 'Open All' && enSection === 'CHOOSE ACCOUNT' && enSettings.includes('Settings'), `${enOpenAll} / ${enSection} / ${enSettings}`);
  check('settings.json menyimpan en', settingsJson.language === 'en', JSON.stringify(settingsJson));
  await shotCombined(h, t, 'en-1280');

  // Lebar 900px (override metrik), tetap EN
  await h.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 800, deviceScaleFactor: 1, mobile: false });
  await t.send('Emulation.setDeviceMetricsOverride', { width: 900, height: 52, deviceScaleFactor: 1, mobile: false });
  await sleep(600);
  const wm900 = await h.eval(`(() => { const el = document.querySelector('.wordmark-text'); const r = el.getBoundingClientRect(); return { text: el.textContent, right: Math.round(r.right), vw: innerWidth, overflowX: document.documentElement.scrollWidth > innerWidth }; })()`);
  check('wordmark teks utuh 900px', wm900.text === 'MuseBox' && wm900.right <= wm900.vw && !wm900.overflowX, JSON.stringify(wm900));
  await shotCombined(h, t, 'en-900');

  // Kembali ke ID, screenshot 900
  await h.eval(`document.querySelector('#lang-id').click()`);
  await sleep(600);
  const idOpenAll = await h.eval(`document.querySelector('#open-all').textContent`);
  const idSection = await h.eval(`document.querySelector('#section-title').textContent`);
  const idSettings = await t.eval(`document.querySelector('#settings-btn').textContent`);
  check('toggle ID mengembalikan semua teks', idOpenAll === 'Buka Semua' && idSection === 'PILIH AKUN' && idSettings.includes('Pengaturan'), `${idOpenAll} / ${idSection} / ${idSettings}`);
  await shotCombined(h, t, 'id-900');

  // Tambah akun dummy lewat UI
  await h.eval(`document.querySelector('#settings-close').click()`);
  await sleep(300);
  await h.eval(`document.querySelector('.card.add').click()`);
  await sleep(400);
  await h.eval(`(() => { const i = document.querySelector('#add-name'); i.value = 'Akun Tes Dummy'; document.querySelector('#add-submit').click(); })()`);
  await sleep(800);
  const grid2 = await h.eval(`document.getElementById('grid').innerText`);
  const accJson = JSON.parse(fs.readFileSync(path.join(PORTABLE_DIR, 'accounts.json'), 'utf8'));
  check('akun dummy tampil di grid', grid2.includes('Akun Tes Dummy'));
  check('accounts.json berisi 3 akun', accJson.length === 3, accJson.map((a) => a.name).join(', '));
  const countTxt = await h.eval(`document.getElementById('count').textContent`);
  check('jumlah akun tampil "3 akun (maks 10)"', countTxt === '3 akun (maks 10)', countTxt);
  await shotCombined(h, t, 'id-1280-3akun');
  check('tanpa exception JS di home', h.exceptions.length === 0, JSON.stringify(h.exceptions).slice(0, 300));
  check('tanpa exception JS di toolbar', t.exceptions.length === 0, JSON.stringify(t.exceptions).slice(0, 300));
  h.close(); t.close();
  await killApp();

  // ---------- FASE 2: relaunch (persistensi) ----------
  launchApp();
  ({ h, t } = await connectAll());
  const grid3 = await h.eval(`document.getElementById('grid').innerText`);
  check('PERSISTENSI: akun dummy masih ada setelah close-open', grid3.includes('Akun Tes Dummy'));
  check('PERSISTENSI: akun migrasi masih ada', grid3.includes('Tes Migrasi 1') && grid3.includes('Tes Migrasi 2'));
  const langAfter = await h.eval(`document.querySelector('#open-all').textContent`);
  const settingsJson2 = JSON.parse(fs.readFileSync(path.join(PORTABLE_DIR, 'settings.json'), 'utf8'));
  check('PERSISTENSI: bahasa tersimpan (terakhir ID)', langAfter === 'Buka Semua' && settingsJson2.language === 'id', `${langAfter} / ${JSON.stringify(settingsJson2)}`);
  await shotCombined(h, t, 'id-1280-relaunch');
  h.close(); t.close();
  await killApp();

  const fails = results.filter((r) => !r.ok);
  console.log(`\nRINGKASAN: ${results.length - fails.length}/${results.length} PASS`);
  if (fails.length) { console.log('GAGAL: ' + fails.map((f) => f.name).join(' | ')); process.exit(1); }
})().catch(async (e) => {
  console.error('SMOKE ERROR:', e);
  await killApp();
  process.exit(2);
});
