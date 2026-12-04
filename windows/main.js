// MuseBox — Desktop (Windows) v0.3.5
// Satu jendela, satu tab per akun Muse. Tiap akun pakai partisi sesi sendiri
// Wrapper desktop untuk muse.ai.
//
// v0.3.5 (perbaikan VPN SAJA — BUKAN avatar):
//   - PERBAIKAN VPN OpenVPN (laporan Araz 2026-12-04: status mentok
//     "Menghubungkan VPN..." dan tidak pernah konek). Penyebab: sukses
//     konek dideteksi HANYA bila IP keluar terdeteksi di negara tujuan
//     via ipapi.co — ipapi.co paket gratisnya rate-limit (terbukti
//     membalas RateLimited), dan cadangan ipify.org hanya memberi IP
//     tanpa negara, jadi sukses TIDAK PERNAH terdeteksi; loop menunggu
//     60 detik lalu gagal terus. Plus fetch cadangan ipify tanpa
//     timeout — bisa beku selamanya. Perbaikan: (a) rantai cek-IP
//     ipapi.co -> ip-api.com (gratis, ada countryCode) -> ipify, semua
//     timeout 10 detik; (b) sukses = IP BERUBAH dari IP sebelum konek
//     (negara harus cocok bila diketahui; bila tidak diketahui,
//     perubahan IP saja cukup); (c) fail-fast bila openvpn.exe mati;
//     (d) otomatis coba server terbaik berikutnya (maks 3);
//     (e) indikator langkah di Settings + tombol Batalkan.
//   - CATATAN PENAMAAN: angka 0.3.5 sebelumnya dipakai pekerjaan avatar
//     yang DIHENTIKAN dan tidak pernah naik ke GitHub — v0.3.5 ini
//     HANYA perbaikan VPN, bukan avatar. Tidak ada rilis 0.3.5 yang
//     pernah terbit, jadi tidak ada konflik.
//   - Folder data portable (v0.3.4), updater, PIN, proxy, dan WARP
//     tidak berubah.
//
// v0.3.4:
//   - PERBAIKAN BUG SERIUS (laporan Araz 2026-12-04): folder data
//     tersimpan di folder Temp acak (C:\Users\...\AppData\Local\Temp\
//     <acak>\MuseBox-data) sehingga tiap buka aplikasi akun "hilang".
//     Penyebab: electron-builder portable (NSIS) mengekstrak aplikasi
//     ke folder Temp acak tiap run, dan tryPortableDir() memakai
//     path.dirname(app.getPath('exe')) — yaitu exe hasil ekstraksi di
//     Temp, bukan .exe asli yang di-double-click user. Perbaikan:
//     (a) pakai process.env.PORTABLE_EXECUTABLE_DIR dulu (di-set
//     electron-builder portable ke folder .exe asli); (b) folder exe
//     hanya dipakai bila TIDAK berada di dalam os.tmpdir(); (c) bila
//     keduanya tidak bisa dipakai, JANGAN set userData — biarkan
//     Electron memakai userData default (%APPDATA%), yang stabil antar
//     run. Migrasi, partisi persist:accN, kuota/badge/jobdesk/VPN, PIN,
//     dan updater v0.3.3 tidak berubah.
//   - PERBAIKAN LANJUTAN (tema sama — "jangan pakai path Temp"):
//     applyUpdate() v0.3.3 memakai path.dirname(app.getPath('exe'))
//     untuk download .new.exe, penulisan .bat, dan target MuseBox.exe —
//     saat aplikasi berjalan dari ekstraksi NSIS di Temp, updater
//     mengganti MuseBox.exe DI TEMP, bukan .exe asli di Desktop.
//     v0.3.4 memakai helper baru resolveExeDir() (PORTABLE_EXECUTABLE_DIR
//     dulu, fallback folder exe) untuk semua pemakaian folder exe di
//     applyUpdate(); gerbang data kini memeriksa folder data AKTIF
//     ATAU MuseBox-data di sebelah .exe yang benar.
//
// v0.3.3:
//   - PIN pengunci per akun (4-6 digit, opsional): dipasang pemilik akun
//     atau Araz (admin); buka tab terkunci minta PIN dulu, tutup tab =
//     terkunci lagi. PIN disimpan terenkripsi (safeStorage) per akun.
//   - Update in-place: cek versi dari GitHub Releases, download .exe
//     baru, ganti .exe di tempat yang sama (nama stabil MuseBox.exe),
//     restart — folder MuseBox-data + sesi login TIDAK disentuh.
//   - "Cari data lama": impor folder MuseBox-data lama (akun + sesi)
//     bila .exe dijalankan dari folder baru.
//
// DATA PORTABLE (v0.2.1): userData dipindah ke folder "MuseBox-data" di
// samping file .exe, BUKAN %APPDATA% lagi. Alasannya: ganti productName
// "Muse Multi-Account" -> "MuseBox" di v0.2.0 ikut mengganti folder
// %APPDATA% sehingga 10 akun lama Ferri tidak terbaca. Dengan folder
// portable, pindah PC sambil membawa exe + folder data = akun tetap login.
// Bila folder samping exe tidak bisa ditulis, jatuh kembali ke userData
// bawaan Electron (%APPDATA% di Windows).
//
// v0.3.4: folder exe TIDAK BOLEH dipakai bila exe berada di dalam folder
// Temp — electron-builder portable (NSIS) mengekstrak aplikasi ke folder
// Temp acak tiap run, jadi "samping exe" saat itu = Temp, bukan folder
// .exe asli. Kandidat yang dipakai: PORTABLE_EXECUTABLE_DIR dulu, lalu
// folder exe (bila di luar Temp); bila keduanya gagal, userData default
// (%APPDATA%) yang stabil antar run.
//
// v0.3.0 (aplikasi sendiri — gabungan kelebihan MuseBox + Muse Multi):
//   - Kuota token per akun: observer JS (renderer/musebox_observer.js)
//     disuntikkan ke tiap WebContentsView, hasilnya di-poll tiap 20 detik
//     dan disimpan (quota.json) supaya tetap tampil sebelum tab dibuka.
//   - Badge + notifikasi pesan masuk: sinyal dari observer
//     (MutationObserver + hook window.Notification). Notifikasi sistem
//     Electron hanya bila tab akun itu TIDAK sedang aktif. Badge tampil
//     di kartu (home) dan tab (toolbar). Push saat app tertutup TETAP
//     mustahil (tanpa server push resmi) — batas ini didokumentasikan.
//   - Badge Approval + status sesi/VM: dari observer yang sama
//     (panel status + /api/session).
//   - Jobdesk per akun: field teks bebas di accounts.json, diisi saat
//     tambah akun atau diedit dari kartu.
//   - VPN (lihat bagian "VPN" di bawah): mode OpenVPN+VPN Gate (exit
//     USA), WARP (tanpa pilih negara), dan proxy manual per aplikasi.

const { app, BrowserWindow, WebContentsView, ipcMain, session, dialog, Notification, shell, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');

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

// Apakah `child` berada di dalam `parent` (atau sama dengan parent)?
// path.relative('..') / path absolut = beda cabang/drive -> false.
// Windows tidak peka huruf besar-kecil, jadi bandingkan huruf kecil.
function isPathInsideDir(child, parent) {
  const norm = (p) => process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p);
  const rel = path.relative(norm(parent), norm(child));
  return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel));
}

function isWritableDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, '.write-test');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch { return false; }
}

// v0.3.4 — urutan kandidat folder data portable:
//   (a) process.env.PORTABLE_EXECUTABLE_DIR (di-set electron-builder
//       portable ke folder .exe asli yang di-double-click user);
//   (b) folder exe — HANYA bila tidak berada di dalam os.tmpdir()
//       (exe di Temp = hasil ekstraksi NSIS, bukan lokasi permanen).
// Mengembalikan { dir, source } bila ada kandidat yang bisa ditulis,
// atau { dir: null, reason } bila tidak ada — pemanggil JANGAN memanggil
// app.setPath('userData') dalam kasus ini (biarkan userData default).
function tryPortableDir() {
  const candidates = [];
  const envDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (envDir) candidates.push({ dir: path.join(envDir, PORTABLE_DIR_NAME), source: 'PORTABLE_EXECUTABLE_DIR' });
  const exeDir = path.dirname(app.getPath('exe'));
  if (!isPathInsideDir(exeDir, os.tmpdir())) {
    candidates.push({ dir: path.join(exeDir, PORTABLE_DIR_NAME), source: 'exe-dir' });
  }
  for (const c of candidates) {
    if (isWritableDir(c.dir)) return c;
  }
  const reason = candidates.length === 0
    ? 'tidak ada kandidat folder portable (exe di dalam folder Temp dan PORTABLE_EXECUTABLE_DIR tidak ter-set)'
    : 'kandidat folder portable tidak bisa ditulis: ' + candidates.map((c) => c.dir).join(', ');
  return { dir: null, source: null, reason };
}

// v0.3.4 — folder .exe YANG BENAR untuk updater:
//   electron-builder portable (NSIS) mengekstrak aplikasi ke folder Temp
//   acak tiap run, jadi path.dirname(app.getPath('exe')) menunjuk ke Temp,
//   bukan ke .exe asli yang di-double-click user. Launcher portable
//   men-set process.env.PORTABLE_EXECUTABLE_DIR ke folder .exe asli.
//   Bila env tidak ter-set / bukan folder yang ada dan bisa ditulis,
//   jatuh kembali ke folder exe (perilaku v0.3.3 — saat exe di Temp,
//   hasil update tetap tidak sampai ke .exe asli, tapi updater tidak
//   merusak apa pun: tidak ada file yang tertimpa di luar Temp).
function resolveExeDir() {
  const envDir = process.env.PORTABLE_EXECUTABLE_DIR;
  if (envDir) {
    try {
      if (fs.existsSync(envDir) && fs.statSync(envDir).isDirectory() && isWritableDir(envDir)) return envDir;
    } catch {}
  }
  return path.dirname(app.getPath('exe'));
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
  if (portable.dir) {
    app.setPath('userData', portable.dir);
    const migration = migrateLegacyData(portable.dir);
    console.log('[muse] portable data dir:', portable.dir, '| source:', portable.source, '| migration:', JSON.stringify(migration));
    return { dataDir: portable.dir, portable: true, migration };
  }
  // v0.3.4: JANGAN set userData ke Temp — biarkan Electron memakai
  // userData default (%APPDATA%), yang stabil antar run.
  console.log('[muse] portable data dir: TIDAK DIPAKAI —', portable.reason, '| fallback ke userData bawaan:', app.getPath('userData'));
  return { dataDir: app.getPath('userData'), portable: false, migration: { migrated: false, reason: 'portable-unavailable' } };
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

// ---------- Pengaturan (bahasa + VPN), tersimpan di settings.json ----------
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

function loadSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    const vpnDefaults = defaultVpnSettings();
    return {
      language: s.language === 'en' ? 'en' : 'id',
      vpn: {
        ...vpnDefaults,
        ...(s.vpn || {}),
        proxy: { ...vpnDefaults.proxy, ...((s.vpn && s.vpn.proxy) || {}) },
      },
    };
  } catch { return { language: 'id', vpn: defaultVpnSettings() }; }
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

// v0.3.3: slot yang PIN-nya sudah diverifikasi di sesi ini (tidak
// persisten — tutup tab / tutup aplikasi = terkunci lagi).
const unlockedSlots = new Set();

// v0.3.3: hasil cek update terakhir (dibagikan ke renderer via state()).
// updateInfo = detail asset rilis (dipakai applyUpdate); updateState =
// ringkasan untuk tampilan.
let updateInfo = null; // { version, url, size, name, htmlUrl }
let updateState = { checked: false, hasUpdate: false, latest: null, current: null, size: 0, htmlUrl: null };

// ---------- v0.3.0: data live dari observer (kuota, badge, sesi) ----------
// liveData: slot -> { quota, quotaAt, unread, unreadPreview, unreadAt,
//   identity, approvals, session }. Kuota ikut disimpan ke quota.json
// supaya daftar akun menampilkan kuota terakhir walau tab belum dibuka.
const liveData = new Map();

const quotaCachePath = () => path.join(app.getPath('userData'), 'quota.json');

function loadQuotaCache() {
  try {
    const j = JSON.parse(fs.readFileSync(quotaCachePath(), 'utf8'));
    if (j && typeof j === 'object') {
      for (const k of Object.keys(j)) {
        const slot = parseInt(k, 10);
        if (!Number.isNaN(slot) && j[k] && j[k].quota) {
          liveData.set(slot, { ...(liveData.get(slot) || {}), quota: j[k].quota, quotaAt: j[k].quotaAt || null });
        }
      }
    }
  } catch (e) {}
}

function saveQuotaCache() {
  try {
    const out = {};
    for (const [slot, v] of liveData) {
      if (v.quota) out[slot] = { quota: v.quota, quotaAt: v.quotaAt || null };
    }
    fs.writeFileSync(quotaCachePath(), JSON.stringify(out), 'utf8');
  } catch (e) {}
}

// Observer JS (renderer/musebox_observer.js) — dibaca sekali saat start.
// Bila file tidak ada (mis. build lama), fitur kuota/badge diam-diam nonaktif.
let OBSERVER_JS = null;
try {
  OBSERVER_JS = fs.readFileSync(path.join(__dirname, 'renderer', 'musebox_observer.js'), 'utf8');
} catch (e) {
  OBSERVER_JS = null;
}

// v0.3.3: salinan akun yang AMAN dikirim ke renderer — PIN (pinEnc /
// pinPlain) TIDAK PERNAH keluar dari main; renderer hanya menerima
// penanda pinLocked (bool) + pinBy (siapa yang memasang, untuk tampilan).
function pinPublic(acc) {
  if (!acc) return acc;
  const out = { ...acc };
  delete out.pinEnc;
  delete out.pinPlain;
  out.pinLocked = pinHas(acc);
  return out;
}

function withLiveData(acc) {
  const live = liveData.get(acc.slot) || {};
  const out = pinPublic(acc);
  if (live.quota) {
    out.quota = live.quota;
    out.quotaAt = live.quotaAt || null;
  }
  out.unread = !!live.unread;
  if (live.unreadPreview) out.unreadPreview = live.unreadPreview;
  if (live.identity) out.identity = live.identity;
  if (typeof live.approvals === 'number') out.approvals = live.approvals;
  if (live.session) out.session = live.session;
  return out;
}

function state() {
  return {
    accounts: accounts.map(a => ({ ...withLiveData(a) })),
    openSlots: [...accountViews.keys()],
    active,
    settings: { language: settings.language },
    vpn: vpnPublicState(),
    version: app.getVersion(),
    dataDir: dataDirInfo.dataDir,
    portable: dataDirInfo.portable,
    migration: dataDirInfo.migration,
    update: { ...updateState }, // v0.3.3: hasil cek update terakhir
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
  // v0.3.0: suntikkan observer ke halaman muse.ai setiap kali selesai load.
  // Guard di dalam JS mencegah instalasi ganda.
  view.webContents.on('did-finish-load', () => {
    try {
      const url = view.webContents.getURL();
      if (OBSERVER_JS && url && url.startsWith('https://muse.ai')) {
        view.webContents.executeJavaScript(OBSERVER_JS).catch(() => {});
      }
    } catch (e) {}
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
  // v0.3.3: akun terkunci PIN tidak boleh dibuka sebelum PIN diverifikasi
  // (kecuali tab-nya sudah terbuka — berarti sudah dibuka di sesi ini).
  if (pinHas(acc) && !unlockedSlots.has(slot) && !accountViews.has(slot)) {
    return { ok: false, errorKey: 'pinRequired' };
  }
  if (!accountViews.has(slot)) createAccountView(slot);
  // v0.3.0: akun dibuka = pesannya sudah dibaca. Bersihkan flag di
  // liveData DAN di halaman (supaya polling tidak menghidupkannya lagi).
  const live = liveData.get(slot);
  if (live && live.unread) {
    live.unread = false;
    live.unreadPreview = '';
    liveData.set(slot, live);
  }
  const view = accountViews.get(slot);
  if (view && !view.webContents.isDestroyed()) {
    view.webContents.executeJavaScript('window.__museboxUnread=null;').catch(() => {});
  }
  acc.lastOpened = Date.now();
  saveAccounts(accounts);
  active = slot;
  layout();
  broadcast();
  return { ok: true };
}

function openAll() {
  // v0.3.3: akun terkunci PIN DILEWATI (jangan minta PIN massal).
  // Yang dilewati dihitung dan dilaporkan ke renderer.
  let skipped = 0;
  let firstOpened = null;
  for (const acc of accounts) {
    if (pinHas(acc) && !unlockedSlots.has(acc.slot) && !accountViews.has(acc.slot)) { skipped++; continue; }
    if (!accountViews.has(acc.slot)) createAccountView(acc.slot);
    if (firstOpened === null) firstOpened = acc.slot;
  }
  if (firstOpened !== null) {
    const first = accounts.find(a => a.slot === firstOpened);
    if (first) first.lastOpened = Date.now();
    saveAccounts(accounts);
    active = firstOpened;
  }
  layout();
  broadcast();
  return { ok: true, skipped };
}

function closeTab(slot) {
  const view = accountViews.get(slot);
  if (view) {
    win.contentView.removeChildView(view);
    view.webContents.close();
    accountViews.delete(slot);
  }
  // v0.3.3: tutup tab = terkunci lagi (buka berikutnya minta PIN lagi).
  unlockedSlots.delete(slot);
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
  try { await session.fromPartition(partitionFor(slot)).clearStorageData(); } catch {}
  accounts = accounts.filter(a => a.slot !== slot);
  saveAccounts(accounts);
  // v0.3.0: hapus juga data live (kuota/badge) milik slot ini.
  liveData.delete(slot);
  saveQuotaCache();
  unlockedSlots.delete(slot); // v0.3.3: bersihkan status buka PIN slot ini
  if (active === slot) active = 'home';
  layout();
  broadcast();
  return { ok: true };
}

function addAccount(name, jobdesk) {
  if (accounts.length >= MAX_ACCOUNTS) return { ok: false, errorKey: 'maxAccounts' };
  const usedSlots = new Set(accounts.map(a => a.slot));
  let slot = 0;
  while (usedSlots.has(slot)) slot++;
  const clean = (name || '').trim().slice(0, 24) || `Akun ${slot + 1}`;
  const acc = {
    slot,
    name: clean,
    jobdesk: (jobdesk || '').trim().slice(0, 120),
    color: colorForName(clean),
    createdAt: Date.now(),
    lastOpened: null,
  };
  accounts.push(acc);
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// v0.3.0: ubah jobdesk satu akun (dari kartu, tekan ikon ✎).
function setJobdesk(slot, jobdesk) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  acc.jobdesk = (jobdesk || '').trim().slice(0, 120);
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// ---------- v0.3.3: PIN pengunci per akun ----------
// Tiap akun boleh punya PIN numerik 4-6 digit. Tiga mode:
//   (a) tanpa PIN — buka bebas (default);
//   (b) PIN dipasang pemilik akun (pinBy 'self');
//   (c) PIN dipasang Araz/admin (pinBy 'admin').
// pinBy hanya penanda siapa yang memasang, ditampilkan di kartu akun.
// Disimpan di accounts.json per akun: pinEnc (safeStorage, pola sama
// seperti password proxy VPN) + pinBy; fallback pinPlain bila enkripsi
// tidak tersedia di mesin itu.
// CATATAN: safeStorage terikat user + mesin Windows — PIN yang
// dienkripsi di satu PC tidak bisa didekripsi di PC lain (sama seperti
// password proxy VPN). Bila pindah PC, pasang ulang PIN-nya.
const PIN_RE = /^\d{4,6}$/;

function pinHas(acc) { return !!(acc && (acc.pinEnc || acc.pinPlain)); }

function pinEncrypt(pin) {
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable()) {
      return { pinEnc: safeStorage.encryptString(pin).toString('base64'), pinPlain: '' };
    }
  } catch (e) {}
  return { pinEnc: '', pinPlain: pin }; // fallback: plaintext di accounts.json (file lokal milik user)
}

function pinDecrypt(acc) {
  if (!acc) return null;
  if (acc.pinEnc) {
    try {
      if (safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(acc.pinEnc, 'base64'));
      }
    } catch (e) { return null; }
    return null; // pinEnc ada tapi tidak bisa didekripsi di mesin ini
  }
  return acc.pinPlain || null;
}

// Verifikasi PIN — HANYA di main. Renderer tidak pernah menerima PIN
// asli; ia hanya mengirim tebakan user ke sini.
function pinCheck(acc, pin) {
  if (!pinHas(acc)) return true; // tanpa PIN = bebas
  const real = pinDecrypt(acc);
  return real !== null && real !== '' && real === String(pin || '');
}

// Pasang PIN pertama kali (tidak perlu PIN lama — belum ada PIN).
function setPin(slot, pin, pinBy) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (!PIN_RE.test(String(pin || ''))) return { ok: false, errorKey: 'pinInvalid' };
  if (pinHas(acc)) return { ok: false, errorKey: 'pinAlreadySet' };
  const enc = pinEncrypt(String(pin));
  acc.pinEnc = enc.pinEnc;
  acc.pinPlain = enc.pinPlain;
  acc.pinBy = pinBy === 'admin' ? 'admin' : 'self';
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// Ganti PIN — wajib PIN lama dulu bila sudah ada PIN. Bila belum ada
// PIN, changePin bertindak seperti setPin (tidak perlu PIN lama).
function changePin(slot, oldPin, newPin, pinBy) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (pinHas(acc) && !pinCheck(acc, oldPin)) return { ok: false, errorKey: 'pinWrong' };
  if (!PIN_RE.test(String(newPin || ''))) return { ok: false, errorKey: 'pinInvalid' };
  const enc = pinEncrypt(String(newPin));
  acc.pinEnc = enc.pinEnc;
  acc.pinPlain = enc.pinPlain;
  acc.pinBy = pinBy === 'admin' ? 'admin' : 'self';
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// Hapus PIN — wajib PIN lama dulu bila sudah ada PIN.
function removePin(slot, pin) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (pinHas(acc)) {
    if (!pinCheck(acc, pin)) return { ok: false, errorKey: 'pinWrong' };
    delete acc.pinEnc;
    delete acc.pinPlain;
    delete acc.pinBy;
    unlockedSlots.delete(slot);
    saveAccounts(accounts);
    broadcast();
  }
  return { ok: true, account: pinPublic(acc) };
}

// Verifikasi PIN untuk membuka tab. Bila cocok, slot ditandai terbuka
// di sesi ini (unlockedSlots) supaya openAccount berikutnya lolos.
function verifyPin(slot, pin) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (!pinCheck(acc, pin)) return { ok: false, errorKey: 'pinWrong' };
  unlockedSlots.add(slot);
  return { ok: true };
}

// ---------- v0.3.0: polling data live dari observer ----------
function notifyUnread(slot, preview) {
  try {
    const acc = accounts.find(a => a.slot === slot);
    const n = new Notification({
      title: acc ? acc.name : 'MuseBox',
      body: (preview || '').slice(0, 200) || 'Pesan baru dari Muse',
    });
    n.on('click', () => {
      if (win) {
        if (win.isMinimized()) win.restore();
        win.focus();
      }
      openAccount(slot);
    });
    n.show();
  } catch (e) {}
}

// Baca window.__musebox* dari tiap view yang terbuka. Dijalankan tiap
// 20 detik + sekali saat start. Notifikasi sistem hanya bila tab akun
// itu TIDAK sedang aktif (kalau sedang dilihat, badge saja cukup).
async function pollLiveData() {
  let changed = false;
  for (const [slot, view] of accountViews) {
    if (!view || view.webContents.isDestroyed()) continue;
    let raw = null;
    try {
      raw = await view.webContents.executeJavaScript(
        '(function(){try{return JSON.stringify({q:window.__museboxQuota||null,u:window.__museboxUnread||null,i:window.__museboxIdentity||null,a:(typeof window.__museboxApprovals==="number"?window.__museboxApprovals:null),s:window.__museboxSession||null});}catch(e){return null;}})();'
      );
    } catch (e) { continue; }
    if (!raw) continue;
    let data = null;
    try { data = JSON.parse(raw); } catch (e) { continue; }
    const prev = liveData.get(slot) || {};
    const next = { ...prev };
    if (data.q) {
      if (JSON.stringify(data.q) !== JSON.stringify(prev.quota)) {
        next.quota = data.q;
        next.quotaAt = Date.now();
        changed = true;
        saveQuotaCache();
      }
    }
    if (data.u && typeof data.u.preview === 'string') {
      const at = data.u.at || 0;
      if (!prev.unread || (prev.unreadAt || 0) !== at) {
        const wasUnread = !!prev.unread;
        next.unread = true;
        next.unreadPreview = data.u.preview || '';
        next.unreadAt = at;
        changed = true;
        if (!wasUnread && active !== slot) notifyUnread(slot, next.unreadPreview);
      }
    }
    if (data.i && data.i !== prev.identity) {
      next.identity = data.i;
      changed = true;
    }
    if (typeof data.a === 'number' && data.a !== prev.approvals) {
      next.approvals = data.a;
      changed = true;
    }
    if (data.s) {
      if (JSON.stringify(data.s) !== JSON.stringify(prev.session)) {
        next.session = data.s;
        changed = true;
      }
    }
    liveData.set(slot, next);
  }
  if (changed) broadcast();
}

// Minta observer menjalankan sinkron kuota sekarang (tombol refresh manual).
function refreshQuota(slot) {
  const view = accountViews.get(slot);
  if (!view || view.webContents.isDestroyed()) return { ok: false, errorKey: 'accountNotFound' };
  view.webContents.executeJavaScript('if(window.__museboxSyncQuota){window.__museboxSyncQuota();}').catch(() => {});
  return { ok: true };
}

// ---------- v0.3.0: VPN ----------
// Electron TIDAK punya VPN bawaan. Tiga jalur yang disediakan:
//   1. openvpn (UTAMA, exit USA): OpenVPN + daftar server publik VPN Gate
//      (https://www.vpngate.net/api/iphone/ — CSV berisi config .ovpn
//      base64 per server). Dipilih server US dengan skor terbaik,
//      config dibersihkan (tanpa skrip eksternal), lalu OpenVPN
//      dijalankan elevated (UAC). System-wide, bukan cuma MuseBox.
//      Servernya relawan — kepercayaan/keandalan bervariasi.
//   2. warp (SEKUNDER): Cloudflare WARP via warp-cli (gratis, tanpa
//      akun). TIDAK bisa pilih negara — exit = edge Cloudflare terdekat
//      (dari Indonesia biasanya Singapura). System-wide.
//   3. proxy (ISI SENDIRI): proxy manual (host/port + auth opsional)
//      via session.setProxy() — hanya traffic MuseBox, BUKAN VPN penuh
//      (DNS bisa bocor, hanya HTTP(S) aplikasi ini).
//   + Pintasan ProtonVPN Free (server US ada di paket gratis, tapi
//     dipilih acak oleh Proton — TIDAK bisa dipaksa USA; hanya pintasan
//     buka aplikasi, bukan toggle).
// Verifikasi: setiap kali status berubah / diminta, IP publik + negara
// dicek via rantai penyedia (v0.3.5): ipapi.co/json/ -> ip-api.com/json/
// (gratis, ada countryCode) -> api.ipify.org (IP saja, tanpa negara).
// ipapi.co paket gratisnya rate-limit, jadi JANGAN jadikan ia satu-satunya
// penentu sukses — sukses = IP BERUBAH dari sebelum konek.

const VPN_CSV_URL = 'https://www.vpngate.net/api/iphone/';
const IP_CHECK_URL = 'https://ipapi.co/json/';
const IP_CHECK_URL_2 = 'http://ip-api.com/json/?fields=status,country,countryCode,query';
const IP_CHECK_FALLBACK_URL = 'https://api.ipify.org?format=json';
// v0.3.5: timeout per penyedia cek-IP — tanpa ini satu fetch yang macet
// bisa membekukan loop tunggu OpenVPN di status "connecting" selamanya.
const IP_CHECK_TIMEOUT_MS = 10000;

let vpnState = {
  mode: 'off', status: 'off', // status: off | connecting | connected | error
  ip: null, country: null, countryCode: null, detail: null, serverHost: null,
  step: null, // v0.3.5: langkah saat connecting — 'fetching-servers' | 'launching' | 'waiting-ip'
};

// v0.3.0 multi-negara: daftar negara VPN Gate terakhir (dinamis — hanya
// negara yang sedang punya >=1 server online yang tampil di dropdown).
let vpnCountries = [];

function defaultVpnSettings() {
  return { mode: 'off', country: 'US', proxy: { host: '', port: '', username: '', passwordEnc: '', passwordPlain: '' } };
}

function vpnPublicState() {
  const p = (settings.vpn && settings.vpn.proxy) || {};
  return {
    mode: vpnState.mode,
    status: vpnState.status,
    ip: vpnState.ip,
    country: vpnState.country,
    countryCode: vpnState.countryCode,
    detail: vpnState.detail,
    serverHost: vpnState.serverHost,
    // v0.3.5: langkah hanya bermakna saat connecting; di luar itu null
    // supaya nilai basi dari percobaan sebelumnya tidak bocor ke UI.
    step: vpnState.status === 'connecting' ? (vpnState.step || null) : null,
    selectedCountry: (settings.vpn && settings.vpn.country) || 'US',
    countries: vpnCountries,
    proxyHost: p.host || '',
    proxyPort: p.port || '',
    proxyUsername: p.username || '',
    proxyHasPassword: !!(p.passwordEnc || p.passwordPlain),
  };
}

function vpnProxyPassword() {
  const p = (settings.vpn && settings.vpn.proxy) || {};
  if (p.passwordEnc) {
    try {
      if (safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable()) {
        return safeStorage.decryptString(Buffer.from(p.passwordEnc, 'base64'));
      }
    } catch (e) {}
  }
  return p.passwordPlain || '';
}

function vpnSetProxyPassword(pw) {
  const p = settings.vpn.proxy;
  p.passwordEnc = '';
  p.passwordPlain = '';
  if (!pw) return;
  try {
    if (safeStorage && safeStorage.isEncryptionAvailable && safeStorage.isEncryptionAvailable()) {
      p.passwordEnc = safeStorage.encryptString(pw).toString('base64');
      return;
    }
  } catch (e) {}
  p.passwordPlain = pw; // fallback: plaintext di settings.json (file lokal milik user)
}

function runCmd(cmd, args, opts) {
  return new Promise((resolve) => {
    execFile(cmd, args, { windowsHide: true, timeout: 20000, ...(opts || {}) }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? err.code : 0, stdout: String(stdout || ''), stderr: String(stderr || '') });
    });
  });
}

// v0.3.5: satu percobaan fetch cek-IP dengan timeout sendiri.
// Mengembalikan hasil parse, atau null bila gagal/timeout/rate-limit
// (429 dari ipapi.co masuk sini karena !r.ok). Tidak pernah melempar.
async function fetchIpJson(url, parse) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), IP_CHECK_TIMEOUT_MS);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    return parse(j) || null;
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

// v0.3.5: rantai penyedia cek-IP — satu gagal lanjut ke berikutnya.
// (a) ipapi.co: IP + negara (sering rate-limit di paket gratis).
// (b) ip-api.com: IP + negara (endpoint gratis via HTTP, tanpa key).
// (c) ipify: IP saja, tanpa negara — cukup sebagai penanda perubahan IP.
// Kasus terburuk: 3 x 10 detik = ~30 detik. Tidak pernah menggantung.
async function checkPublicIp() {
  let r = await fetchIpJson(IP_CHECK_URL, (j) => ({
    ip: j.ip || null, country: j.country_name || null, countryCode: j.country_code || null,
  }));
  if (r && r.ip) return r;
  r = await fetchIpJson(IP_CHECK_URL_2, (j) => {
    if (j.status !== 'success') return null;
    return { ip: j.query || null, country: j.country || null, countryCode: j.countryCode || null };
  });
  if (r && r.ip) return r;
  r = await fetchIpJson(IP_CHECK_FALLBACK_URL, (j) => ({ ip: j.ip || null, country: null, countryCode: null }));
  if (r && r.ip) return r;
  return { ip: null, country: null, countryCode: null };
}

// --- WARP ---
async function warpInstalled() {
  const r = await runCmd('where.exe', ['warp-cli']);
  return r.ok && !!r.stdout.trim();
}

async function warpIsConnected() {
  const r = await runCmd('warp-cli', ['status']);
  return /Status update:\s*Connected/i.test(r.stdout);
}

async function connectWarp() {
  if (!(await warpInstalled())) return { ok: false, errorKey: 'warpMissing' };
  if (await warpIsConnected()) {
    const ip = await checkPublicIp();
    vpnState = { mode: 'warp', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode, detail: null, serverHost: null };
    broadcast();
    return { ok: true, vpn: vpnPublicState() };
  }
  vpnState = { mode: 'warp', status: 'connecting', ip: null, country: null, countryCode: null, detail: null, serverHost: null };
  broadcast();
  await runCmd('warp-cli', ['connect']);
  await new Promise((r) => setTimeout(r, 4000));
  if (await warpIsConnected()) {
    const ip = await checkPublicIp();
    vpnState = { mode: 'warp', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode, detail: null, serverHost: null };
    broadcast();
    return { ok: true, vpn: vpnPublicState() };
  }
  vpnState = { mode: 'off', status: 'error', ip: null, country: null, countryCode: null, detail: 'warp-failed', serverHost: null };
  broadcast();
  return { ok: false, errorKey: 'warpFailed' };
}

async function disconnectWarp() {
  await runCmd('warp-cli', ['disconnect']);
  vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null };
  broadcast();
  return { ok: true };
}

// --- OpenVPN + VPN Gate (USA) ---
async function findOpenVpn() {
  const r = await runCmd('where.exe', ['openvpn']);
  if (r.ok && r.stdout.trim()) return r.stdout.trim().split(/\r?\n/)[0].trim();
  const candidates = [
    'C:\\Program Files\\OpenVPN\\bin\\openvpn.exe',
    'C:\\Program Files (x86)\\OpenVPN\\bin\\openvpn.exe',
  ];
  for (const p of candidates) {
    try { if (fs.existsSync(p)) return p; } catch (e) {}
  }
  return null;
}

// Ambil + parse daftar server VPN Gate (CSV publik), cache 5 menit.
// Kolom: 0 HostName, 1 IP, 2 Score, 3 Ping, 4 Speed, 5 CountryLong,
// 6 CountryShort, ..., terakhir OpenVPN_ConfigData_Base64.
let vpnGateCache = { rows: [], fetchedAt: 0 };

async function fetchVpnGateRows() {
  const now = Date.now();
  if (vpnGateCache.rows.length && now - vpnGateCache.fetchedAt < 5 * 60 * 1000) {
    return vpnGateCache.rows;
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  let text = '';
  try {
    const r = await fetch(VPN_CSV_URL, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) throw new Error('csv-fetch-failed');
    text = await r.text();
  } catch (e) {
    clearTimeout(t);
    throw new Error('csv-fetch-failed');
  }
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line || line[0] === '*' || line[0] === '#') continue;
    const cols = line.split(',');
    if (cols.length < 8) continue;
    const b64 = cols[cols.length - 1].trim();
    if (!b64) continue;
    rows.push({
      host: (cols[0] || '').trim(),
      ip: (cols[1] || '').trim(),
      ping: parseFloat(cols[3]) || 999999,
      speed: parseFloat(cols[4]) || 0,
      countryLong: (cols[5] || '').trim(),
      countryShort: (cols[6] || '').trim().toUpperCase(),
      configB64: b64,
    });
  }
  if (!rows.length) throw new Error('csv-fetch-failed');
  vpnGateCache = { rows, fetchedAt: now };
  return rows;
}

// Daftar negara yang SEDANG punya server online (USA dipin paling atas,
// sisanya urut jumlah server terbanyak). Dipakai dropdown di Pengaturan.
// Negara yang tidak ada servernya tidak muncul — jadi tidak ada pilihan mati.
async function vpnGateCountries() {
  const rows = await fetchVpnGateRows();
  const byCode = new Map();
  for (const r of rows) {
    if (!r.countryShort || !r.countryLong) continue;
    const cur = byCode.get(r.countryShort) || { code: r.countryShort, name: r.countryLong, servers: 0 };
    cur.servers += 1;
    byCode.set(r.countryShort, cur);
  }
  const list = [...byCode.values()];
  list.sort((a, b) => (a.code === 'US' ? -1 : b.code === 'US' ? 1 : b.servers - a.servers));
  vpnCountries = list;
  return list;
}

// v0.3.5: daftar server di satu negara, urut skor terbaik dulu
// (dipakai retry — bila server pertama gagal, coba berikutnya).
// Memakai fetchVpnGateRows() yang sama (cache 5 menit), jadi tidak ada
// fetch ulang CSV per percobaan selama cache masih segar.
async function vpnGateServers(countryCode) {
  const code = (countryCode || 'US').toUpperCase();
  const rows = await fetchVpnGateRows();
  const list = [];
  for (const r of rows) {
    if (r.countryShort !== code) continue;
    let config = '';
    try { config = Buffer.from(r.configB64, 'base64').toString('utf8'); } catch (e) { continue; }
    if (!/^\s*(client|remote\s)/m.test(config)) continue;
    list.push({ host: r.host, ip: r.ip, ping: r.ping, speed: r.speed, config, countryShort: code, score: r.speed / (r.ping + 10) });
  }
  list.sort((a, b) => b.score - a.score);
  return list;
}

// Server terbaik di satu negara (skor speed / (ping + 10)), config ter-decode.
async function vpnGateBestServer(countryCode) {
  const list = await vpnGateServers(countryCode);
  if (!list.length) throw new Error('no-server-in-country');
  return list[0];
}

// Buang baris yang bisa menjalankan program/credential dari config
// unduhan (jangan pernah jalankan skrip dari server relawan).
function sanitizeOpenVpnConfig(config) {
  const drop = /^\s*(auth-user-pass|up\b|down\b|plugin\b|script-security)\b/i;
  return config.split(/\r?\n/).filter((l) => !drop.test(l)).join('\n');
}

// v0.3.5: langkah connecting saat ini (di-broadcast ke renderer).
function setVpnStep(step) {
  vpnState.step = step;
  broadcast();
}

// v0.3.5: apakah proses openvpn.exe masih hidup (fail-fast di loop tunggu).
async function isOpenVpnAlive() {
  const t = await runCmd('tasklist.exe', ['/FI', 'IMAGENAME eq openvpn.exe', '/NH']);
  return t.ok && /openvpn\.exe/i.test(t.stdout);
}

// v0.3.5: matikan proses openvpn.exe SAJA (tanpa mengubah vpnState) —
// dipakai antar percobaan server supaya proses server lama tidak tertinggal.
async function killOpenVpnProcess() {
  await runCmd('taskkill.exe', ['/IM', 'openvpn.exe', '/F']);
}

async function connectOpenVpn(countryCode) {
  const code = (countryCode || (settings.vpn && settings.vpn.country) || 'US').toUpperCase();
  const exe = await findOpenVpn();
  if (!exe) return { ok: false, errorKey: 'openvpnMissing' };
  // v0.3.5: tandai connecting dulu supaya UI langsung menunjukkan langkah.
  vpnState = { mode: 'openvpn', status: 'connecting', ip: null, country: null, countryCode: null, detail: null, serverHost: null, step: 'fetching-servers' };
  broadcast();
  // v0.3.5: IP awal — sukses = IP BERUBAH dari IP ini (bukan cuma cocok
  // negara). Bila IP awal tidak bisa diperiksa, lanjut saja (IP apa pun
  // yang muncul setelah konek dianggap perubahan).
  const before = await checkPublicIp();
  const beforeIp = before.ip || null;
  // Langkah 1: ambil daftar server terbaik di negara ini (maks 3 dicoba).
  let servers;
  try {
    servers = await vpnGateServers(code);
  } catch (e) {
    return { ok: false, errorKey: e.message === 'no-server-in-country' ? 'vpnNoCountry' : 'vpnListFailed' };
  }
  if (!servers.length) return { ok: false, errorKey: 'vpnNoCountry' };
  const attempts = servers.slice(0, 3);
  if (!settings.vpn) settings.vpn = defaultVpnSettings();
  settings.vpn.country = code; // pilihan negara tersimpan (dipakai restore + default berikutnya)
  let lastError = 'vpnTimeout';
  for (let attempt = 0; attempt < attempts.length; attempt++) {
    const server = attempts[attempt];
    const clean = sanitizeOpenVpnConfig(server.config);
    const ovpnPath = path.join(app.getPath('userData'), 'vpngate-' + code.toLowerCase() + '.ovpn');
    try {
      fs.writeFileSync(ovpnPath, clean, 'utf8');
    } catch (e) {
      return { ok: false, errorKey: 'vpnWriteFailed' };
    }
    vpnState = { mode: 'openvpn', status: 'connecting', ip: null, country: null, countryCode: null, detail: null, serverHost: server.host || server.ip, step: 'launching' };
    broadcast();
    // OpenVPN butuh admin (TAP adapter) -> jalankan elevated via PowerShell.
    // Muncul prompt UAC setiap kali connect; itu wajar.
    const psQuote = (s) => "'" + String(s).replace(/'/g, "''") + "'";
    const ps = `Start-Process -FilePath ${psQuote(exe)} -ArgumentList '--config',${psQuote(ovpnPath)},'--script-security','0' -Verb RunAs -WindowStyle Hidden`;
    spawn('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true });
    setVpnStep('waiting-ip');
    // Tunggu sampai IP keluar BERUBAH (maks ~60 detik per server; satu
    // pemeriksaan IP terakhir bisa sedikit melewati batas bila ketiga
    // penyedia cek-IP sama-sama lambat — total tetap di bawah ~90 detik).
    const started = Date.now();
    let outcome = 'timeout';
    while (Date.now() - started < 60000) {
      await new Promise((r) => setTimeout(r, 5000));
      if (vpnState.mode !== 'openvpn' || vpnState.status !== 'connecting') {
        outcome = 'cancelled';
        break;
      }
      // v0.3.5 fail-fast: openvpn.exe mati = server/config bermasalah —
      // jangan tunggu 60 detik, langsung coba server berikutnya.
      if (!(await isOpenVpnAlive())) {
        outcome = 'died';
        break;
      }
      if (Date.now() - started >= 60000) break;
      const ip = await checkPublicIp();
      if (ip.ip && ip.ip !== beforeIp) {
        // IP berubah = tunnel aktif. Bila negaranya diketahui harus cocok
        // dengan yang dipilih; bila tidak diketahui (penyedia hanya kasih
        // IP), perubahan IP saja sudah cukup = sukses.
        if (!ip.countryCode || ip.countryCode === code) {
          vpnState = { mode: 'openvpn', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode || null, detail: null, serverHost: server.host || server.ip, step: null };
          broadcast();
          return { ok: true, vpn: vpnPublicState() };
        }
        // IP berubah tapi negara salah (data negara server bisa basi) —
        // tunggu sebentar lagi, routing bisa berubah saat tunnel stabil.
      }
    }
    if (outcome === 'cancelled') return { ok: false, errorKey: 'vpnCancelled' };
    // Matikan proses server ini sebelum mencoba server berikutnya.
    await killOpenVpnProcess();
    lastError = outcome === 'died' ? 'vpnProcessDied' : 'vpnTimeout';
  }
  return { ok: false, errorKey: lastError };
}

async function disconnectOpenVpn() {
  // Matikan SEMUA proses openvpn.exe (MuseBox satu-satunya pemakai di
  // praktiknya; ini batas yang didokumentasikan).
  await killOpenVpnProcess();
  vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, step: null };
  broadcast();
  return { ok: true };
}

// --- Proxy manual (per aplikasi, bukan VPN penuh) ---
function proxyPartitions() {
  const parts = ['persist:home', 'persist:toolbar'];
  for (let i = 0; i < MAX_ACCOUNTS; i++) parts.push('persist:acc' + i);
  return parts;
}

async function applyProxy() {
  const p = (settings.vpn && settings.vpn.proxy) || {};
  if (!p.host || !p.port) return { ok: false, errorKey: 'proxyIncomplete' };
  const rules = `${p.host}:${p.port}`;
  for (const part of proxyPartitions()) {
    try {
      await session.fromPartition(part).setProxy({ proxyRules: rules, proxyBypassRules: '<local>' });
    } catch (e) {}
  }
  vpnState = { mode: 'proxy', status: 'connected', ip: null, country: null, countryCode: null, detail: null, serverHost: `${p.host}:${p.port}` };
  broadcast();
  return { ok: true, vpn: vpnPublicState() };
}

async function clearProxy() {
  for (const part of proxyPartitions()) {
    try { await session.fromPartition(part).setProxy({ mode: 'system' }); } catch (e) {}
  }
  vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null };
  broadcast();
  return { ok: true };
}

function setVpnProxy(proxy) {
  const p = settings.vpn.proxy;
  p.host = (proxy.host || '').trim();
  p.port = String(proxy.port || '').trim();
  p.username = (proxy.username || '').trim();
  if (typeof proxy.password === 'string') vpnSetProxyPassword(proxy.password);
  saveSettings(settings);
  if (settings.vpn.mode === 'proxy') return applyProxy();
  return { ok: true, vpn: vpnPublicState() };
}

// --- Orkestrasi mode VPN ---
async function setVpnMode(mode, countryCode) {
  if (mode === 'off') {
    if (vpnState.mode === 'openvpn') await disconnectOpenVpn();
    else if (vpnState.mode === 'warp') await disconnectWarp();
    else if (vpnState.mode === 'proxy') await clearProxy();
    settings.vpn.mode = 'off';
    saveSettings(settings);
    vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null };
    broadcast();
    return { ok: true, vpn: vpnPublicState() };
  }
  if (mode === 'openvpn') {
    const r = await connectOpenVpn(countryCode);
    if (r.ok) {
      settings.vpn.mode = 'openvpn';
      saveSettings(settings);
    } else {
      vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null };
      broadcast();
    }
    return r;
  }
  if (mode === 'warp') {
    const r = await connectWarp();
    if (r.ok) {
      settings.vpn.mode = 'warp';
      saveSettings(settings);
    } else {
      vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null };
      broadcast();
    }
    return r;
  }
  if (mode === 'proxy') {
    const r = await applyProxy();
    if (r.ok) {
      settings.vpn.mode = 'proxy';
      saveSettings(settings);
    }
    return r;
  }
  return { ok: false, errorKey: 'vpnBadMode' };
}

// Pintasan ProtonVPN Free: buka aplikasinya bila terinstall (server US
// ada di paket gratis, tapi Proton memilih acak — TIDAK bisa dipaksa USA).
function openProtonApp() {
  const candidates = [
    'C:\\Program Files\\Proton\\VPN\\ProtonVPN.exe',
    'C:\\Program Files (x86)\\Proton\\VPN\\ProtonVPN.exe',
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        shell.openPath(p);
        return { ok: true, opened: true };
      }
    } catch (e) {}
  }
  return { ok: false, errorKey: 'protonMissing' };
}

// Saat aplikasi start: pulihkan mode VPN terakhir bila masih hidup
// (proxy wajib dipasang ulang karena sesi Electron baru).
async function refreshVpnStatusAtStartup() {
  try {
    const mode = settings.vpn && settings.vpn.mode;
    if (mode === 'proxy') {
      await applyProxy();
      return;
    }
    if (mode === 'warp') {
      if (await warpIsConnected()) {
        const ip = await checkPublicIp();
        vpnState = { mode: 'warp', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode, detail: null, serverHost: null };
      } else {
        settings.vpn.mode = 'off';
        saveSettings(settings);
      }
      broadcast();
      return;
    }
    if (mode === 'openvpn') {
      const want = ((settings.vpn && settings.vpn.country) || 'US').toUpperCase();
      const t = await runCmd('tasklist.exe', ['/FI', 'IMAGENAME eq openvpn.exe', '/NH']);
      if (t.ok && /openvpn\.exe/i.test(t.stdout)) {
        const ip = await checkPublicIp();
        // v0.3.5: proses hidup = terhubung (IP tidak selalu bisa dicek
        // saat startup). Negara yang tidak diketahui (penyedia hanya
        // kasih IP) BUKAN error — hanya negara yang diketahui dan
        // salah yang ditandai 'vpn-wrong-country'.
        const wrongCountry = !!(ip.countryCode && ip.countryCode !== want);
        vpnState = {
          mode: 'openvpn',
          status: wrongCountry ? 'error' : 'connected',
          ip: ip.ip,
          country: ip.country,
          countryCode: ip.countryCode,
          detail: wrongCountry ? 'vpn-wrong-country' : null,
          serverHost: null,
        };
      } else {
        settings.vpn.mode = 'off';
        saveSettings(settings);
      }
      broadcast();
      return;
    }
  } catch (e) {}
}

// Auth proxy: bila proxy manual butuh username/password, jawab dari
// setelan (bukan dari popup browser).
app.on('login', (event, _webContents, _details, authInfo, callback) => {
  try {
    if (settings.vpn && settings.vpn.mode === 'proxy' && authInfo && authInfo.isProxy) {
      const p = settings.vpn.proxy || {};
      if (p.username) {
        event.preventDefault();
        callback(p.username, vpnProxyPassword());
      }
    }
  } catch (e) {}
});

// ---------- v0.3.3: Update in-place (tanpa logout, tanpa uninstall) ----------
// Alur: cek daftar rilis GitHub → cari asset Windows terbaru →
// download ke MuseBox.new.exe di folder exe → tulis updater batch →
// jalankan batch lepas → app.quit(). Batch menunggu proses mati,
// memindahkan file baru menjadi MuseBox.exe (nama stabil, supaya
// shortcut tetap jalan), menghapus exe lama + dirinya sendiri, lalu
// menjalankan MuseBox.exe. Folder MuseBox-data + sesi login TIDAK
// disentuh sama sekali — akun yang sudah login tetap login.
// Repo ini merilis Windows dan Android bergantian di tag build-N yang
// sama, jadi cek memakai daftar rilis (bukan /latest) dan mengambil
// rilis terbaru yang BERISI asset Windows.
// Tanpa dependensi baru (tanpa electron-updater).

const UPDATE_REPO = 'arazkahfi14/musebox';
const UPDATE_RELEASES_URL = 'https://api.github.com/repos/' + UPDATE_REPO + '/releases?per_page=10';
const UPDATE_ASSET_RE = /^MuseBox-(\d+\.\d+\.\d+)-Windows-Portable\.exe$/i;
const UPDATE_NEW_NAME = 'MuseBox.new.exe';
const UPDATE_TARGET_NAME = 'MuseBox.exe'; // nama stabil hasil update
const UPDATE_BATCH_NAME = 'update-musebox.bat';

// Bandingkan semver "x.y.z" (tanpa awalan v). >0 bila a lebih baru.
function cmpSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

// True bila aplikasi jalan dari .exe MuseBox (bukan mode developer
// electron.exe) — updater hanya boleh jalan dari .exe asli.
function isPortableExe() {
  try { return /^MuseBox/i.test(path.basename(app.getPath('exe'))); } catch (e) { return false; }
}

// Cek update: daftar rilis GitHub → rilis terbaru yang berisi asset
// Windows → bandingkan versinya dengan app.getVersion().
async function checkUpdate() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    let r;
    try {
      r = await fetch(UPDATE_RELEASES_URL, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'MuseBox' }, signal: ctrl.signal });
    } finally { clearTimeout(t); }
    if (!r.ok) return { ok: false, errorKey: 'updCheckFailed' };
    const releases = await r.json();
    let found = null;
    for (const rel of (Array.isArray(releases) ? releases : [])) {
      if (!rel || rel.draft) continue;
      for (const a of (rel.assets || [])) {
        const m = UPDATE_ASSET_RE.exec(a.name || '');
        if (m) {
          found = { version: m[1], url: a.browser_download_url, size: a.size || 0, name: a.name, htmlUrl: rel.html_url || ('https://github.com/' + UPDATE_REPO + '/releases') };
          break;
        }
      }
      if (found) break;
    }
    if (!found) return { ok: false, errorKey: 'updNoAsset' };
    const current = app.getVersion();
    updateInfo = found;
    updateState = { checked: true, hasUpdate: cmpSemver(found.version, current) > 0, latest: found.version, current, size: found.size, htmlUrl: found.htmlUrl };
    broadcast();
    return { ok: true, ...updateState };
  } catch (e) {
    return { ok: false, errorKey: 'updCheckFailed' };
  }
}

// Cek diam-diam sekali saat aplikasi dibuka: hanya beri tahu (event +
// state) bila ADA versi baru; gagal cek / sudah terbaru = diam saja.
async function checkUpdateSilent() {
  try {
    if (!isPortableExe()) return;
    const r = await checkUpdate();
    if (r && r.ok && r.hasUpdate && homeView && !homeView.webContents.isDestroyed()) {
      homeView.webContents.send('muse:update-available', { ...updateState });
    }
  } catch (e) {}
}

// Batch updater (ditulis ke folder exe, dijalankan lepas lalu app.quit):
// tunggu PID aplikasi mati → pindahkan .new.exe menjadi MuseBox.exe →
// hapus exe lama (bila namanya beda dengan target) → hapus batch
// sendiri → jalankan MuseBox.exe.
function buildUpdaterBatch({ oldExePath, newExePath, targetPath, pid }) {
  const q = (s) => '"' + String(s).replace(/"/g, '') + '"';
  const lines = [
    '@echo off',
    'setlocal',
    'set "PID=' + pid + '"',
    ':waitloop',
    'tasklist /FI "PID eq %PID%" 2>nul | find /I "%PID%" >nul',
    'if %ERRORLEVEL%==0 ( timeout /t 1 /nobreak >nul & goto waitloop )',
    'if exist ' + q(newExePath) + ' move /Y ' + q(newExePath) + ' ' + q(targetPath),
  ];
  if (oldExePath.toLowerCase() !== targetPath.toLowerCase()) {
    lines.push('if exist ' + q(oldExePath) + ' del /F /Q ' + q(oldExePath));
  }
  lines.push('if exist ' + q(targetPath) + ' start "" ' + q(targetPath));
  lines.push('del "%~f0"');
  return lines.join('\r\n') + '\r\n';
}

async function applyUpdate() {
  if (!isPortableExe()) return { ok: false, errorKey: 'updNotPortable' };
  let info = updateInfo;
  if (!info) {
    const c = await checkUpdate();
    if (!c.ok) return c;
    if (!c.hasUpdate) return { ok: false, errorKey: 'updNoUpdate' };
    info = updateInfo;
  }
  const exeDir = resolveExeDir();
  const dataDir = app.getPath('userData');
  // Verifikasi data sesi ADA sebelum replace — jangan lanjutkan membabi
  // buta bila folder data tidak ditemukan. accounts.json tidak ada bila
  // belum ada akun sama sekali; dalam hal itu folder Partitions (bila
  // ada) tetap bukti ada data sesi. Diperiksa DUA lokasi: folder data
  // AKTIF (sumber kebenaran aplikasi yang sedang jalan) ATAU folder
  // MuseBox-data di sebelah .exe yang benar — setelah perbaikan
  // data-dir v0.3.4 keduanya bisa berbeda (fallback %APPDATA%),
  // sementara folder portable lama tetap bukti data sesi itu ada.
  // Update tetap batal bila TIDAK ADA data di kedua lokasi.
  const hasSessionData = (d) => fs.existsSync(d)
    && (fs.existsSync(path.join(d, 'accounts.json')) || fs.existsSync(path.join(d, 'Partitions')));
  const dataOk = hasSessionData(dataDir) || hasSessionData(path.join(exeDir, PORTABLE_DIR_NAME));
  if (!dataOk) return { ok: false, errorKey: 'updNoData', htmlUrl: info.htmlUrl };
  const newPath = path.join(exeDir, UPDATE_NEW_NAME);
  try { if (fs.existsSync(newPath)) fs.unlinkSync(newPath); } catch (e) {}
  // Download asset ke .new.exe; verifikasi ukuran (>0 dan cocok dengan
  // size dari API bila tersedia). Gagal = batal aman, exe lama tetap jalan.
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 180000);
    let r;
    try {
      r = await fetch(info.url, { headers: { Accept: 'application/octet-stream', 'User-Agent': 'MuseBox' }, signal: ctrl.signal });
    } finally { clearTimeout(t); }
    if (!r.ok) throw new Error('download-failed');
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || (info.size && buf.length !== info.size)) throw new Error('size-mismatch');
    fs.writeFileSync(newPath, buf);
  } catch (e) {
    try { if (fs.existsSync(newPath)) fs.unlinkSync(newPath); } catch (e2) {}
    return { ok: false, errorKey: 'updDownloadBad', htmlUrl: info.htmlUrl };
  }
  // Tulis updater batch di folder yang sama (folder .exe YANG BENAR —
  // resolveExeDir, bukan Temp hasil ekstraksi NSIS).
  // oldExe sengaja tetap app.getPath('exe') (exe hasil ekstraksi di
  // Temp yang sedang jalan): batch menunggu proses ini mati, lalu
  // menghapus salinan Temp itu — tidak berbahaya, folder Temp memang
  // dibersihkan tiap run. Catatan: file .exe lama berversi di Desktop
  // (mis. MuseBox-0.3.3-...exe) TIDAK ikut terhapus otomatis — namanya
  // tidak diketahui aplikasi (env hanya memberi folder, bukan nama
  // file); user boleh menghapusnya manual. Update berikutnya sudah
  // mengganti MuseBox.exe di tempat yang sama.
  const oldExe = app.getPath('exe');
  const target = path.join(exeDir, UPDATE_TARGET_NAME);
  const batPath = path.join(exeDir, UPDATE_BATCH_NAME);
  try {
    fs.writeFileSync(batPath, buildUpdaterBatch({ oldExePath: oldExe, newExePath: newPath, targetPath: target, pid: process.pid }), 'utf8');
  } catch (e) {
    try { if (fs.existsSync(newPath)) fs.unlinkSync(newPath); } catch (e2) {}
    return { ok: false, errorKey: 'updWriteFailed', htmlUrl: info.htmlUrl };
  }
  // Jalankan updater lepas dari aplikasi, lalu keluar (batch menunggu
  // proses ini mati sebelum memindahkan file).
  try {
    const child = spawn('cmd.exe', ['/c', batPath], { detached: true, stdio: 'ignore', windowsHide: true });
    child.unref();
  } catch (e) {
    return { ok: false, errorKey: 'updLaunchFailed', htmlUrl: info.htmlUrl };
  }
  setTimeout(() => app.quit(), 800);
  return { ok: true, updating: true, version: info.version };
}

// Penyelamat bila .exe sudah terlanjur dijalankan dari folder baru
// (akun yang sudah login "tidak ada"): user memilih folder
// MuseBox-data lama → salin accounts.json + settings.json + quota.json
// + folder Partitions ke data dir aktif. Perlu restart sesudahnya
// (akun di memori masih yang lama).
async function importOldData() {
  if (!win) return { ok: false, errorKey: 'updImportFailed' };
  const r = await dialog.showOpenDialog(win, {
    title: 'Pilih folder MuseBox-data lama',
    properties: ['openDirectory'],
  });
  if (r.canceled || !r.filePaths.length) return { ok: false, errorKey: 'cancelled' };
  const src = r.filePaths[0];
  if (!fs.existsSync(path.join(src, 'accounts.json'))) {
    return { ok: false, errorKey: 'updImportNoData' };
  }
  const dest = app.getPath('userData');
  try {
    for (const f of ['accounts.json', 'settings.json', 'quota.json']) {
      const s = path.join(src, f);
      if (fs.existsSync(s)) fs.copyFileSync(s, path.join(dest, f));
    }
    const srcParts = path.join(src, 'Partitions');
    if (fs.existsSync(srcParts)) copyDirRecursive(srcParts, path.join(dest, 'Partitions'));
  } catch (e) {
    return { ok: false, errorKey: 'updImportFailed' };
  }
  let count = 0;
  try {
    const l = JSON.parse(fs.readFileSync(path.join(src, 'accounts.json'), 'utf8'));
    count = Array.isArray(l) ? l.length : 0;
  } catch (e) {}
  return { ok: true, imported: count, needsRestart: true };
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

  toolbarView = new WebContentsView({
    webPreferences: {
      partition: 'persist:toolbar',
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  toolbarView.webContents.loadFile(path.join(__dirname, 'renderer', 'toolbar.html'));
  win.contentView.addChildView(toolbarView);

  // Beranda (daftar akun).
  wireSession('persist:home');
  homeView = new WebContentsView({
    webPreferences: {
      partition: 'persist:home',
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  homeView.webContents.loadFile(path.join(__dirname, 'renderer', 'home.html'));
  win.contentView.addChildView(homeView);

  win.on('resize', layout);
  win.on('closed', () => { win = null; });

  layout();
}

// Aksi navigasi pada view akun aktif (back/forward/reload/home).
// Dipulihkan v0.3.0-fix: tombol nav di toolbar + handler IPC 'muse:nav'
// sempat terbuang saat penulisan ulang; fungsi aslinya bernama nav.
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
  loadQuotaCache();
  broadcast();
  pollLiveData();
  setInterval(pollLiveData, 20000);
  refreshVpnStatusAtStartup();
  // v0.3.3: cek update diam-diam sekali saat dibuka (hanya beri tahu
  // bila ada versi baru).
  setTimeout(checkUpdateSilent, 10000);
  console.log('[muse] ready, accounts:', accounts.length, '| dataDir:', dataDirInfo.dataDir);
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

ipcMain.handle('muse:get-state', () => state());
ipcMain.handle('muse:add-account', (_e, name, jobdesk) => addAccount(name, jobdesk));
ipcMain.handle('muse:open-account', (_e, slot) => openAccount(slot));
ipcMain.handle('muse:open-all', () => openAll());
ipcMain.handle('muse:close-tab', (_e, slot) => closeTab(slot));
ipcMain.handle('muse:remove-account', (_e, slot) => removeAccount(slot));
ipcMain.handle('muse:set-jobdesk', (_e, slot, jobdesk) => setJobdesk(slot, jobdesk));
ipcMain.handle('muse:refresh-quota', (_e, slot) => refreshQuota(slot));
ipcMain.handle('muse:go-home', () => { showHome(); return { ok: true }; });
ipcMain.handle('muse:nav', (_e, action) => nav(action));
ipcMain.handle('muse:set-language', (_e, lang) => {
  settings.language = lang === 'en' ? 'en' : 'id';
  saveSettings(settings);
  broadcast();
  return { ok: true, settings: { language: settings.language } };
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

// v0.3.0: VPN.
ipcMain.handle('muse:vpn-get-status', () => ({ ok: true, vpn: vpnPublicState() }));
ipcMain.handle('muse:vpn-connect', (_e, mode, countryCode) => setVpnMode(mode, countryCode));
ipcMain.handle('muse:vpn-disconnect', () => setVpnMode('off'));
ipcMain.handle('muse:vpn-get-countries', async () => {
  try {
    const countries = await vpnGateCountries();
    return { ok: true, countries };
  } catch (e) {
    // Daftar lama masih bisa dipakai bila fetch gagal.
    if (vpnCountries.length) return { ok: true, countries: vpnCountries, stale: true };
    return { ok: false, errorKey: 'vpnListFailed' };
  }
});
ipcMain.handle('muse:vpn-set-proxy', (_e, proxy) => setVpnProxy(proxy));
ipcMain.handle('muse:vpn-check-ip', async () => {
  const ip = await checkPublicIp();
  return { ok: true, ...ip };
});
ipcMain.handle('muse:vpn-open-proton', () => openProtonApp());

// v0.3.3: PIN pengunci per akun (verifikasi HANYA di main).
ipcMain.handle('muse:set-pin', (_e, slot, pin, pinBy) => setPin(slot, pin, pinBy));
ipcMain.handle('muse:change-pin', (_e, slot, oldPin, newPin, pinBy) => changePin(slot, oldPin, newPin, pinBy));
ipcMain.handle('muse:remove-pin', (_e, slot, pin) => removePin(slot, pin));
ipcMain.handle('muse:verify-pin', (_e, slot, pin) => verifyPin(slot, pin));

// v0.3.3: update in-place + impor data lama + restart.
ipcMain.handle('muse:check-update', () => checkUpdate());
ipcMain.handle('muse:apply-update', () => applyUpdate());
ipcMain.handle('muse:import-old-data', () => importOldData());
ipcMain.handle('muse:restart', () => { app.relaunch(); app.quit(); return { ok: true }; });
