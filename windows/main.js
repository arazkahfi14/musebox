// MuseBox — Desktop (Windows) v0.2.1
// Satu jendela, satu tab per akun Muse. Tiap akun pakai partisi sesi sendiri
// (persist:accN) sehingga cookie/storage tidak bercampur antar akun.
// Wrapper desktop untuk muse.ai.
//
// DATA PORTABLE (v0.2.1): userData dipindah ke folder "MuseBox-data" di
// samping file .exe, BUKAN %APPDATA% lagi. Alasannya: ganti productName
// "Muse Multi-Account" -> "MuseBox" di v0.2.0 ikut mengganti folder
// %APPDATA% sehingga 10 akun lama Ferri tidak terbaca. Dengan folder
// portable, pindah PC sambil membawa exe + folder data = akun tetap login.
// Bila folder samping exe tidak bisa ditulis, jatuh kembali ke userData
// bawaan Electron (%APPDATA% di Windows).
const { app, BrowserWindow, WebContentsView, ipcMain, session, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const MUSE_URL = 'https://muse.ai';
const MAX_ACCOUNTS = 10;
const TOOLBAR_H = 52;
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const PORTABLE_DIR_NAME = 'MuseBox-data';
// Nama folder data lama yang mungkin menyimpan accounts.json + partisi:
// Windows %APPDATA% memakai productName ("Muse Multi-Account" v0.1.0,
// "MuseBox" v0.2.0); Linux memakai package.json name
// ("muse-multi-account-desktop" lama, "musebox-desktop" sekarang).
const LEGACY_DATA_DIR_NAMES = ['Muse Multi-Account', 'MuseBox', 'musebox-desktop', 'muse-multi-account-desktop'];
// Warna avatar ditentukan huruf awal nama akun (bukan nomor slot), supaya
// akun baru langsung dapat warna yang bisa ditebak dari hurufnya.
// Daftar ini WAJIB sama dengan LETTER_COLORS di scripts/gen-voxel-avatars.py
// (warna PNG voxel di renderer/voxels/) dan warna dot tab mengikuti ini.
const LETTER_COLORS = {
  K: '#22C55E', // Koncoku — hijau
  P: '#EC4899', // Paijo — pink
  L: '#F97316', // Lotus — oranye
  B: '#8B5CF6', // Bio / Boz Midzign — ungu
  F: '#06B6D4', // Fuji — cyan
  J: '#EF4444', // JM / Jos Group — merah
  T: '#14B8A6', // Tempe / Tia — teal
};
const FALLBACK_COLORS = ['#EF4444', '#F59E0B', '#3B82F6', '#22C55E', '#8B5CF6', '#EC4899', '#F97316', '#06B6D4', '#84CC16', '#14B8A6'];
function colorForName(name) {
  const ch = (name || '').trim()[0];
  if (!ch) return '#3B82F6';
  const up = ch.toUpperCase();
  if (LETTER_COLORS[up]) return LETTER_COLORS[up];
  if (up >= 'A' && up <= 'Z') return FALLBACK_COLORS[(up.charCodeAt(0) - 65) % FALLBACK_COLORS.length];
  return '#3B82F6';
}

// ---------- Folder data portable + migrasi sekali jalan ----------

function legacyDataRoots() {
  const roots = [];
  if (process.env.APPDATA) roots.push(process.env.APPDATA);
  roots.push(path.join(os.homedir(), '.config'));
  return [...new Set(roots)];
}

function tryPortableDir() {
  try {
    const dir = path.join(path.dirname(app.getPath('exe')), PORTABLE_DIR_NAME);
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return dir;
  } catch { return null; }
}

function copyDirRecursive(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else if (entry.isFile()) fs.copyFileSync(s, d);
  }
}

// Migrasi sekali jalan: hanya bila accounts.json BELUM ada di lokasi baru.
// Menyalin accounts.json + settings.json + folder Partitions (sesi login
// persist:accN). Folder lama TIDAK dihapus.
function migrateLegacyData(newDir) {
  const target = path.join(newDir, 'accounts.json');
  if (fs.existsSync(target)) return { migrated: false, reason: 'target-exists' };
  for (const root of legacyDataRoots()) {
    for (const name of LEGACY_DATA_DIR_NAMES) {
      const legacy = path.join(root, name);
      const legacyAccounts = path.join(legacy, 'accounts.json');
      if (!fs.existsSync(legacyAccounts)) continue;
      let count = 0;
      try {
        const list = JSON.parse(fs.readFileSync(legacyAccounts, 'utf8'));
        count = Array.isArray(list) ? list.length : 0;
      } catch {}
      try {
        fs.copyFileSync(legacyAccounts, target);
        const legacySettings = path.join(legacy, 'settings.json');
        if (fs.existsSync(legacySettings)) fs.copyFileSync(legacySettings, path.join(newDir, 'settings.json'));
        const legacyPartitions = path.join(legacy, 'Partitions');
        if (fs.existsSync(legacyPartitions)) copyDirRecursive(legacyPartitions, path.join(newDir, 'Partitions'));
        const info = { from: legacy, accounts: count, at: new Date().toISOString() };
        fs.writeFileSync(path.join(newDir, 'migration.json'), JSON.stringify(info, null, 2));
        return { migrated: true, ...info };
      } catch (e) {
        return { migrated: false, reason: 'copy-failed', error: String((e && e.message) || e) };
      }
    }
  }
  return { migrated: false, reason: 'no-legacy-data' };
}

// WAJIB dipanggil sebelum app ready dan sebelum accounts.json dibaca.
function setupDataDir() {
  const portable = tryPortableDir();
  if (portable) {
    app.setPath('userData', portable);
    const migration = migrateLegacyData(portable);
    console.log('[muse] portable data dir:', portable, '| migration:', JSON.stringify(migration));
    return { dataDir: portable, portable: true, migration };
  }
  console.log('[muse] folder portable tidak bisa ditulis, fallback ke userData bawaan:', app.getPath('userData'));
  return { dataDir: app.getPath('userData'), portable: false, migration: { migrated: false, reason: 'portable-unwritable' } };
}
const dataDirInfo = setupDataDir();

const storePath = () => path.join(app.getPath('userData'), 'accounts.json');

function loadAccounts() {
  try {
    const list = JSON.parse(fs.readFileSync(storePath(), 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
function saveAccounts(list) {
  fs.mkdirSync(path.dirname(storePath()), { recursive: true });
  fs.writeFileSync(storePath(), JSON.stringify(list, null, 2));
}

// ---------- Pengaturan (bahasa), tersimpan di settings.json ----------

const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
function loadSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    return { language: s.language === 'en' ? 'en' : 'id' };
  } catch { return { language: 'id' }; }
}
function saveSettings(s) {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(s, null, 2));
}
let settings = loadSettings();

let win = null;
let toolbarView = null;
let homeView = null;
const accountViews = new Map(); // slot -> WebContentsView
let accounts = loadAccounts();
let active = 'home'; // 'home' atau nomor slot

function state() {
  return {
    accounts: accounts.map(a => ({ ...a })),
    openSlots: [...accountViews.keys()],
    active,
    settings: { ...settings },
    version: app.getVersion(),
    dataDir: dataDirInfo.dataDir,
    portable: dataDirInfo.portable,
    migration: dataDirInfo.migration,
  };
}
function broadcast() {
  const s = state();
  for (const v of [toolbarView, homeView]) {
    if (v && !v.webContents.isDestroyed()) v.webContents.send('muse:state', s);
  }
}
function layout() {
  if (!win) return;
  const [w, h] = win.getContentSize();
  if (toolbarView) toolbarView.setBounds({ x: 0, y: 0, width: w, height: TOOLBAR_H });
  const content = { x: 0, y: TOOLBAR_H, width: w, height: Math.max(0, h - TOOLBAR_H) };
  const hidden = { x: 0, y: 0, width: 0, height: 0 };
  if (homeView) homeView.setBounds(active === 'home' ? content : hidden);
  for (const [slot, view] of accountViews) view.setBounds(slot === active ? content : hidden);
}
function partitionFor(slot) { return `persist:acc${slot}`; }

function wireSession(partition) {
  const ses = session.fromPartition(partition);
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    // Izin mikrofon/kamera (mode suara) + notifikasi diizinkan; sisanya ditolak.
    callback(permission === 'media' || permission === 'notifications');
  });
  ses.on('will-download', (_e, item) => {
    item.setSavePath(path.join(app.getPath('downloads'), item.getFilename()));
  });
  return ses;
}

function createAccountView(slot) {
  const partition = partitionFor(slot);
  wireSession(partition);
  const view = new WebContentsView({
    webPreferences: {
      partition,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  view.webContents.setUserAgent(CHROME_UA);
  view.webContents.setWindowOpenHandler(({ url }) => {
    view.webContents.loadURL(url); // tautan _blank tetap di dalam tab yang sama
    return { action: 'deny' };
  });
  view.webContents.loadURL(MUSE_URL);
  win.contentView.addChildView(view);
  accountViews.set(slot, view);
  return view;
}

function showHome() {
  active = 'home';
  layout();
  broadcast();
}
function openAccount(slot) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (!accountViews.has(slot)) createAccountView(slot);
  acc.lastOpened = Date.now();
  saveAccounts(accounts);
  active = slot;
  layout();
  broadcast();
  return { ok: true };
}
function openAll() {
  for (const acc of accounts) if (!accountViews.has(acc.slot)) createAccountView(acc.slot);
  if (accounts.length) {
    accounts[0].lastOpened = Date.now();
    saveAccounts(accounts);
    active = accounts[0].slot;
  }
  layout();
  broadcast();
  return { ok: true };
}
function closeTab(slot) {
  const view = accountViews.get(slot);
  if (view) {
    win.contentView.removeChildView(view);
    view.webContents.close();
    accountViews.delete(slot);
  }
  // Pindah ke tab lain yang masih terbuka, kalau tidak ada kembali ke Beranda.
  const remaining = [...accountViews.keys()];
  active = remaining.length ? remaining[remaining.length - 1] : 'home';
  layout();
  broadcast();
  return { ok: true };
}
async function removeAccount(slot) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (accountViews.has(slot)) {
    const view = accountViews.get(slot);
    win.contentView.removeChildView(view);
    view.webContents.close();
    accountViews.delete(slot);
  }
  // Hapus sesi login akun itu dari PC.
  try { await session.fromPartition(partitionFor(slot)).clearStorageData(); } catch {}
  accounts = accounts.filter(a => a.slot !== slot);
  saveAccounts(accounts);
  if (active === slot) active = 'home';
  layout();
  broadcast();
  return { ok: true };
}
function addAccount(name) {
  if (accounts.length >= MAX_ACCOUNTS) return { ok: false, errorKey: 'maxAccounts' };
  const usedSlots = new Set(accounts.map(a => a.slot));
  let slot = 0;
  while (usedSlots.has(slot)) slot++;
  const clean = (name || '').trim().slice(0, 24) || `Akun ${slot + 1}`;
  const acc = { slot, name: clean, color: colorForName(clean), createdAt: Date.now(), lastOpened: null };
  accounts.push(acc);
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: acc };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0F1115',
    title: 'MuseBox',
    autoHideMenuBar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
  });
  app.setAppUserModelId('id.koncoku.musemultiaccount.desktop');

  // Toolbar (tab + navigasi) — selalu di atas.
  toolbarView = new WebContentsView({
    webPreferences: { partition: 'persist:toolbar', preload: path.join(__dirname, 'preload.js'), nodeIntegration: false, contextIsolation: true, sandbox: true },
  });
  toolbarView.webContents.loadFile(path.join(__dirname, 'renderer', 'toolbar.html'));
  win.contentView.addChildView(toolbarView);

  // Beranda (daftar akun).
  wireSession('persist:home');
  homeView = new WebContentsView({
    webPreferences: { partition: 'persist:home', preload: path.join(__dirname, 'preload.js'), nodeIntegration: false, contextIsolation: true, sandbox: true },
  });
  homeView.webContents.loadFile(path.join(__dirname, 'renderer', 'home.html'));
  win.contentView.addChildView(homeView);

  win.on('resize', layout);
  win.on('closed', () => { win = null; });
  layout();
}

function nav(action) {
  const view = active === 'home' ? null : accountViews.get(active);
  if (!view) return { ok: false };
  const wc = view.webContents;
  if (action === 'back' && wc.canGoBack()) wc.goBack();
  else if (action === 'forward' && wc.canGoForward()) wc.goForward();
  else if (action === 'reload') wc.reload();
  else if (action === 'home') wc.loadURL(MUSE_URL);
  return { ok: true };
}

app.whenReady().then(() => {
  const gotLock = app.requestSingleInstanceLock();
  if (!gotLock) { app.quit(); return; }
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  createWindow();
  broadcast();
  console.log('[muse] ready, accounts:', accounts.length, '| dataDir:', dataDirInfo.dataDir);
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('muse:get-state', () => state());
ipcMain.handle('muse:add-account', (_e, name) => addAccount(name));
ipcMain.handle('muse:open-account', (_e, slot) => openAccount(slot));
ipcMain.handle('muse:open-all', () => openAll());
ipcMain.handle('muse:close-tab', (_e, slot) => closeTab(slot));
ipcMain.handle('muse:remove-account', (_e, slot) => removeAccount(slot));
ipcMain.handle('muse:go-home', () => { showHome(); return { ok: true }; });
ipcMain.handle('muse:nav', (_e, action) => nav(action));
ipcMain.handle('muse:set-language', (_e, lang) => {
  settings.language = lang === 'en' ? 'en' : 'id';
  saveSettings(settings);
  broadcast();
  return { ok: true, settings: { ...settings } };
});
ipcMain.handle('muse:open-settings', () => {
  showHome();
  if (homeView && !homeView.webContents.isDestroyed()) homeView.webContents.send('muse:open-settings');
  return { ok: true };
});
ipcMain.handle('muse:confirm', async (_e, message, buttons) => {
  const labels = Array.isArray(buttons) && buttons.length === 2 ? buttons : ['Batal', 'Ya, hapus'];
  const r = await dialog.showMessageBox(win, { type: 'question', buttons: labels, defaultId: 0, cancelId: 0, title: 'MuseBox', message });
  return r.response === 1;
});
