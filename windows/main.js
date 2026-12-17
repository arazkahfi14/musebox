// MuseCrew — Desktop (Windows) v1.0.3
//
// v1.0.3:
//   - Urban/Proxy SATU akun: migrasi sekali jalan (flag
//     settings.v103SingleProxyMigrated) mematikan SEMUA vpnProxy +
//     chatgptVpn saat pertama jalan v1.0.3 (akun lama dulu default
//     vpnProxy=true semua — risiko semua akun ikut satu proxy).
//     Sesudahnya menyalakan satu akun (atau tab ChatGPT) otomatis
//     mematikan yang lain; akun baru default vpnProxy=false; slot
//     tanpa akun = direct.
//   - Kuota manual per akun (acc.quotaManual) + notebook bersama
//     (notebook.md di folder data) + backup konfigurasi terenkripsi
//     berpassword (AES-256-GCM + scrypt; TANPA cookie/sesi/PIN/
//     password proxy). UI kuota ringkas/smart switch/sortir/shortcut
//     ada di renderer/home.js.
//   - Ruang Kru @mention/mode review DITUNDA ke v1.0.4; relay yang
//     sudah jalan tidak disentuh.
// Satu jendela, satu tab per akun Muse + satu tab khusus ChatGPT.
// Tiap akun Muse dan tab ChatGPT memakai partisi sesi sendiri.
// Wrapper desktop untuk muse.ai dan chatgpt.com.
//
// v1.0.0 rebrand — BEGIN (area REBRAND + LIGHT THEME + ICON + UPDATER +
// DATA-DIR MIGRATION; nomor versi kini 1.0.0 — dinaikkan koordinator saat
// integrasi dari 0.3.5):
//   - Nama aplikasi MuseBox -> MuseCrew (package.json name,
//     productName, artifactName, judul jendela, ikon, tema krem terang
//     Neo-Bento). appId TIDAK berubah (lihat CHANGELOG.md).
//   - Folder data TETAP "MuseBox-data" (tidak pernah diganti nama).
//     Ganti package.json "name" mengubah userData default Electron
//     (%APPDATA%\MuseBox -> %APPDATA%\MuseCrew di Windows), jadi
//     migrateLegacyData() kini juga dipakai di jalur fallback %APPDATA%
//     dan ikut menyalin quota.json.
//   - Updater menerima asset MuseCrew-* DAN MuseBox-* (MuseCrew
//     diutamakan); nama stabil hasil update jadi MuseCrew.exe, dan
//     bila exe lama masih bernama MuseBox.exe ia dihapus oleh batch.
//     PENTING: updater 0.3.5 lama HANYA mencari asset MuseBox-* —
//     rilis 1.0.0 di GitHub WAJIB juga mempublikasikan biner yang sama
//     dengan nama MuseBox-1.0.0-Windows-Portable.exe, kalau tidak user
//     0.3.5 tidak akan pernah menemukan update ini.
// v1.0.0 rebrand — END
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
//   - v1.0.0 avatar (pekerjaan terpisah, basis file ini): avatar chibi
//     Mugiwara + upload gambar sendiri per akun diport dari patch avatar
//     v035 yang diparkir — lihat blok "v1.0.0 avatar" di bawah. Nomor
//     versi kini 1.0.0 (dinaikkan koordinator saat integrasi).
//
// Ruang Kru (patch berikut — kini bagian dari v1.0.0):
//   - Tab "Ruang Kru" di toolbar: pesan antar akun Muse (room.json di
//     folder data, lokal saja). Pengirim = akun terhubung, tujuan =
//     semua akun atau satu akun; status kirim per target
//     (antre/terkirim/gagal) + balasan relay.
//   - v1.0.0 room — BEGIN: UI Room = satu seksi di home.html/home.js
//     (BUKAN file room.html terpisah — view roomView lama dihapus,
//     karena room.html tidak pernah dibuat); tab "Ruang Kru" ada di
//     toolbar + tombol di Beranda; showRoom() menampilkan homeView
//     dengan active='room', home.js yang mengganti seksinya.
//     v1.0.0 room — END
//   - Relay MANUAL: tombol Salin di tab Room (Miss/Araz menempelkan
//     pesan ke chat tujuan dengan tangan).
//   - Relay OTOMATIS tiap 15 menit (main): antar pesan 'queued' ke
//     webview akun tujuan sebagai pesan user ber-tag "[Room — dari X]".
//     Otomasi DOM (fragile — muse.ai tidak punya API kirim pesan);
//     gagal = 'failed', tidak pernah crash aplikasi. Toggle global di
//     Pengaturan (settings.json) + per-akun di tab Room; default aktif.
//     Logika murni di room-store.js (bisa diuji tanpa Electron).
//   - Folder data portable (v0.3.4), updater, PIN, proxy, dan WARP
//     tidak berubah.
//
// v1.0.0 accounts — BEGIN (area AKUN: limit 25 + login Gmail di tab + notif OTP + VPN per-akun)
//   - Limit akun 10 -> 25 (MAX_ACCOUNTS; slot 0-24; partisi persist:acc0..acc24).
//   - Tambah akun (v1.0.1, koreksi Araz 2026-12-04): LOGIN GMAIL LANGSUNG
//     DI TAB — user membuka tab akun dan sign-in dengan akun Google-nya
//     (seperti MuseBox 0.3.x). TIDAK ADA form isi email dan TIDAK ADA
//     alur email -> OTP di aplikasi. Record akun TIDAK menyimpan email;
//     field `email` di data lama (v1.0.0) ditoleransi saat dibaca tapi
//     tidak pernah ditampilkan dan tidak pernah diminta lagi. Aplikasi
//     TIDAK PERNAH mengisi halaman login muse.ai dan TIDAK PERNAH
//     membaca kode OTP; user login + ketik kode sendiri di tab akun.
//     Hint ini tampil di kartu bila sesi akun berakhir (home.js: loginHint).
//   - Notifikasi OTP (best-effort): main memantau judul halaman + URL tiap
//     tab akun (page-title-updated / did-navigate / did-navigate-in-page)
//     terhadap kata kunci login/OTP. Bila cocok: Notification sistem +
//     flag otpWaiting di liveData -> badge di kartu (home.js). Ini
//     HEURISTIK judul/URL saja — bisa false-positive (judul chat berisi
//     kata "code"/"login") dan bisa MISS bila prompt kode tampil tanpa
//     ganti judul/URL. File observer musebox_observer.js TIDAK ada di
//     basis ini (milik repo, bukan patch set) dan TIDAK diubah.
//   - VPN per-akun (JUJUR): OpenVPN/WARP itu saklar GLOBAL sistem —
//     semua akun kena, tidak bisa dipilih per akun. Yang BISA dipilih
//     per akun hanya mode PROXY/Urban (session.setProxy per partisi).
//     Sejak v1.0.3 hanya SATU pemilik proxy (satu akun vpnProxy=true
//     ATAU tab ChatGPT); sisanya direct. Toggle di kartu di-disable
//     di luar mode proxy/urban (lihat home.js + i18n).
//   - Nomor versi kini 1.0.0 (dinaikkan koordinator saat integrasi).
// v1.0.0 accounts — END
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

const { app, BrowserWindow, WebContentsView, ipcMain, session, dialog, Notification, shell, safeStorage, clipboard, net: electronNet } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, spawn } = require('child_process');
const crypto = require('crypto'); // v1.0.3: backup terenkripsi (AES-256-GCM + scrypt, bawaan Node).
const net = require('net'); // v1.0.0 vpn — BEGIN: dipakai health-check TCP server VPN Gate (lihat checkServerHealth). // v1.0.0 vpn — END
const roomStore = require('./room-store'); // Ruang Kru: logika murni (tanpa Electron)

const MUSE_URL = 'https://muse.ai';
const CHATGPT_URL = 'https://chatgpt.com';
const CHATGPT_PARTITION = 'persist:chatgpt';
const MAX_ACCOUNTS = 25; // v1.0.0 accounts — limit naik dari 10 ke 25 (slot 0-24).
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

// v1.0.0 avatar — BEGIN
// ---------- Avatar per akun: chibi Mugiwara (Topi Jerami) + upload sendiri ----------
// Diport dari patch avatar v035 yang diparkir (basis v034) ke basis v0.3.5
// (perbaikan VPN) — hanya perubahan avatar yang dibawa; logika folder data
// portable, updater, PIN, VPN, kuota/badge/jobdesk TIDAK disentuh.
// File gambar Mugiwara: renderer/mugiwara/<nama>.png (256x256).
// Nilai field `avatar` di accounts.json: salah satu nama di
// MUGIWARA_AVATARS, atau '' = pakai voxel huruf seperti sebelumnya. Bukan
// URL/path bebas — setAvatar menolak nilai di luar daftar (avatarInvalid).
// Field `avatarCustom` (v1.0.0, BARU): path relatif 'avatars/custom-<slot>.<ext>'
// di dalam folder data, atau '' = tidak ada gambar sendiri. Prioritas tampil
// di kartu: custom -> mugiwara -> voxel huruf -> kotak warna huruf.
// CATATAN ejaan: kunci avatar memakai 'jinbe'; personaHint di i18n
// menulis 'Jinbei' (ejaan lama) — auto-match menerima keduanya.
const MUGIWARA_AVATARS = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook', 'jinbe'];
const MUGIWARA_NAMES = { luffy: 'Luffy', zoro: 'Zoro', nami: 'Nami', usopp: 'Usopp', sanji: 'Sanji', chopper: 'Chopper', robin: 'Robin', franky: 'Franky', brook: 'Brook', jinbe: 'Jinbe' };
const MUGIWARA_MATCH = { luffy: /\bluffy\b/i, zoro: /\bzoro\b/i, nami: /\bnami\b/i, usopp: /\busopp\b/i, sanji: /\bsanji\b/i, chopper: /\bchopper\b/i, robin: /\brobin\b/i, franky: /\bfranky\b/i, brook: /\bbrook\b/i, jinbe: /\bjinbei?\b/i };

// Tebak avatar dari nama akun (case-insensitive, cocok kata utuh).
// 'Luffy' -> 'luffy', 'ZORO' -> 'zoro', 'Luffy - araazkahfi' -> 'luffy',
// nama yang tidak mengandung nama anggota -> '' (voxel huruf).
function avatarForName(name) {
  const text = String(name || '');
  for (const key of MUGIWARA_AVATARS) {
    if (MUGIWARA_MATCH[key].test(text)) return key;
  }
  return '';
}

// Pola nilai avatarCustom yang sah: 'avatars/custom-<slot>.<ext>'.
// Hanya basename pola ini yang pernah ditulis main — renderer tidak pernah
// mengirim path, jadi nilai di luar pola selalu dianggap rusak.
const CUSTOM_AVATAR_RE = /^avatars\/custom-(\d+)\.(png|jpg|jpeg|webp)$/i;
const CUSTOM_AVATAR_EXTS = ['.png', '.jpg', '.jpeg', '.webp'];
const CUSTOM_AVATAR_MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const CUSTOM_AVATAR_MAX_BYTES = 2 * 1024 * 1024; // ~2 MB

function avatarsDir() {
  return path.join(app.getPath('userData'), 'avatars');
}

function customAvatarFileName(slot, ext) {
  return `custom-${slot}${ext}`;
}

// Path absolut file custom milik satu slot, atau null bila nilai
// avatarCustom akun itu tidak cocok pola (rusak / diedit tangan).
function customAvatarAbsPath(acc) {
  if (!acc || typeof acc.avatarCustom !== 'string') return null;
  const m = CUSTOM_AVATAR_RE.exec(acc.avatarCustom);
  if (!m) return null;
  if (Number(m[1]) !== acc.slot) return null; // file slot lain bukan milik akun ini
  return path.join(avatarsDir(), customAvatarFileName(acc.slot, '.' + m[2].toLowerCase()));
}

// Hapus file custom milik satu slot (bila ada). Dipakai saat avatar diganti
// ke Mugiwara/Huruf, saat custom dihapus, dan saat akun dihapus.
function deleteCustomAvatarFile(slot) {
  for (const ext of CUSTOM_AVATAR_EXTS) {
    try { fs.unlinkSync(path.join(avatarsDir(), customAvatarFileName(slot, ext))); } catch {}
  }
}

// Normalisasi SATU record akun: isi/perbaiki field avatar dan avatarCustom
// bila belum valid. Dipakai saat akun ditambah dan saat akun lama pertama
// dibaca. Mengembalikan true bila record berubah (panggil saveAccounts
// sesudahnya). Pilihan eksplisit '' (user sengaja kembali ke Huruf) TIDAK
// ditimpa — normalisasi hanya jalan bila field belum ada / tidak valid.
function normalizeAvatar(acc) {
  if (!acc) return false;
  let changed = false;
  if (typeof acc.avatar === 'string' && (acc.avatar === '' || MUGIWARA_AVATARS.includes(acc.avatar))) {
    // valid — biarkan apa adanya
  } else {
    const next = avatarForName(acc.name);
    if (acc.avatar !== next) { acc.avatar = next; changed = true; }
  }
  if (typeof acc.avatarCustom !== 'string') {
    acc.avatarCustom = '';
    changed = true;
  } else if (acc.avatarCustom !== '') {
    // Nilai ada tapi pola salah, slot tidak cocok, atau filenya hilang
    // (mis. folder data dipindah tanpa folder avatars/) -> bersihkan.
    const abs = customAvatarAbsPath(acc);
    if (!abs || !fs.existsSync(abs)) { acc.avatarCustom = ''; changed = true; }
  }
  return changed;
}

// Ganti avatar satu akun (dari modal pemilih di kartu akun).
// Nilai '' = kembali ke voxel huruf. Nama di luar daftar ditolak.
// Memilih Mugiwara/Huruf JUGA menghapus gambar custom akun itu (beserta
// filenya) — custom hanya hidup bila avatarCustom yang aktif.
function setAvatar(slot, avatar) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  const clean = (avatar === '' || avatar === null || avatar === undefined) ? '' : String(avatar).toLowerCase();
  if (clean !== '' && !MUGIWARA_AVATARS.includes(clean)) return { ok: false, errorKey: 'avatarInvalid' };
  acc.avatar = clean;
  if (acc.avatarCustom) { deleteCustomAvatarFile(slot); acc.avatarCustom = ''; }
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// Validasi file sumber SEBELUM disalin ke folder data. Dipakai setCustomAvatar
// dan dites langsung (tanpa dialog). Mengembalikan { ok: true, ext } atau
// { ok: false, errorKey }.
function validateCustomAvatarFile(sourcePath) {
  let st;
  try { st = fs.statSync(sourcePath); } catch { return { ok: false, errorKey: 'customAvatarNotFound' }; }
  if (!st.isFile()) return { ok: false, errorKey: 'customAvatarNotFound' };
  const ext = path.extname(sourcePath).toLowerCase();
  if (!CUSTOM_AVATAR_EXTS.includes(ext)) return { ok: false, errorKey: 'customAvatarType' };
  if (st.size > CUSTOM_AVATAR_MAX_BYTES) return { ok: false, errorKey: 'customAvatarTooBig' };
  return { ok: true, ext };
}

// Upload gambar sendiri untuk satu akun. Dialog file DIBUKA DI MAIN (bukan
// renderer) — renderer hanya mengirim slot. File disalin ke
// <dataDir>/avatars/custom-<slot>.<ext>, path relatifnya disimpan di
// acc.avatarCustom. Batal di dialog -> { ok: false, cancelled: true }
// (renderer diam saja, bukan error).
async function setCustomAvatar(slot) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  const opts = {
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
  };
  let picked;
  try {
    picked = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
  } catch { return { ok: false, errorKey: 'customAvatarFailed' }; }
  if (!picked || picked.canceled || !picked.filePaths || !picked.filePaths.length) {
    return { ok: false, cancelled: true };
  }
  const src = picked.filePaths[0];
  const v = validateCustomAvatarFile(src);
  if (!v.ok) return v;
  try {
    fs.mkdirSync(avatarsDir(), { recursive: true });
    const dest = path.join(avatarsDir(), customAvatarFileName(slot, v.ext));
    fs.copyFileSync(src, dest);
    // Bersihkan file custom lama berekstensi lain (ganti png -> jpg dsb).
    for (const ext of CUSTOM_AVATAR_EXTS) {
      if (ext !== v.ext) { try { fs.unlinkSync(path.join(avatarsDir(), customAvatarFileName(slot, ext))); } catch {} }
    }
    acc.avatarCustom = `avatars/${customAvatarFileName(slot, v.ext)}`;
    saveAccounts(accounts);
    broadcast();
    return { ok: true, account: pinPublic(acc) };
  } catch { return { ok: false, errorKey: 'customAvatarFailed' }; }
}

// Hapus gambar sendiri satu akun (kembali ke avatar Mugiwara / voxel huruf
// yang sedang ter-set di field avatar).
function removeCustomAvatar(slot) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  deleteCustomAvatarFile(slot);
  acc.avatarCustom = '';
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// Gambar custom sebagai data URL untuk renderer. Renderer (file://) tidak
// boleh membaca file userData langsung — main yang membacakan, dan hanya
// file yang cocok pola custom-<slot>.<ext> milik slot itu.
function customAvatarDataUrl(slot) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  const abs = customAvatarAbsPath(acc);
  if (!abs) return { ok: false, errorKey: 'customAvatarNotFound' };
  try {
    const buf = fs.readFileSync(abs);
    const ext = path.extname(abs).toLowerCase();
    return { ok: true, dataUrl: `data:${CUSTOM_AVATAR_MIME[ext] || 'image/png'};base64,${buf.toString('base64')}` };
  } catch { return { ok: false, errorKey: 'customAvatarNotFound' }; }
}
// v1.0.0 avatar — END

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
// Menyalin accounts.json + settings.json + quota.json + folder Partitions
// (sesi login persist:accN). Folder lama TIDAK dihapus.
// v1.0.0 rebrand — BEGIN: quota.json ikut disalin (v0.3.5 melewatkannya,
// padahal kuota terakhir tampil di kartu sebelum tab dibuka), dan folder
// target dibuat dulu bila belum ada — migrasi ini kini juga dipanggil
// dari jalur fallback %APPDATA% di setupDataDir(), di mana folder
// userData baru (%APPDATA%\MuseCrew) belum tentu sudah ada.
// v1.0.0 rebrand — END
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
        // v1.0.0 rebrand — BEGIN
        fs.mkdirSync(newDir, { recursive: true });
        // v1.0.0 rebrand — END
        fs.copyFileSync(legacyAccounts, target);
        const legacySettings = path.join(legacy, 'settings.json');
        if (fs.existsSync(legacySettings)) fs.copyFileSync(legacySettings, path.join(newDir, 'settings.json'));
        // v1.0.0 rebrand — BEGIN
        const legacyQuota = path.join(legacy, 'quota.json');
        if (fs.existsSync(legacyQuota)) fs.copyFileSync(legacyQuota, path.join(newDir, 'quota.json'));
        // v1.0.0 rebrand — END
        const legacyPartitions = path.join(legacy, 'Partitions');
        if (fs.existsSync(legacyPartitions)) copyDirRecursive(legacyPartitions, path.join(newDir, 'Partitions'));
        // v1.0.0 (integrasi): ikut salin gambar avatar custom + riwayat
        // Ruang Kru, supaya tidak hilang saat migrasi folder data lama.
        const legacyAvatars = path.join(legacy, 'avatars');
        if (fs.existsSync(legacyAvatars)) copyDirRecursive(legacyAvatars, path.join(newDir, 'avatars'));
        const legacyRoom = path.join(legacy, 'room.json');
        if (fs.existsSync(legacyRoom)) fs.copyFileSync(legacyRoom, path.join(newDir, 'room.json'));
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
  // v1.0.0 rebrand — BEGIN: userData default ikut berganti nama karena
  // package.json "name"/productName berubah (Windows: %APPDATA%\MuseBox
  // -> %APPDATA%\MuseCrew; Linux: musebox-desktop -> musecrew-desktop).
  // Bila folder baru masih kosong, migrasikan data lama dari folder
  // userData lama (pola yang sama seperti jalur portable di atas) —
  // tanpa ini, akun yang datanya tersimpan di %APPDATA% akan "hilang"
  // setelah rebrand. Hasil migrasi masuk state() supaya tampil di
  // Pengaturan (migration-note) dan tercatat di log.
  const fallbackDir = app.getPath('userData');
  const fallbackMigration = migrateLegacyData(fallbackDir);
  console.log('[muse] portable data dir: TIDAK DIPAKAI —', portable.reason, '| fallback ke userData bawaan:', fallbackDir, '| migration:', JSON.stringify(fallbackMigration));
  return { dataDir: fallbackDir, portable: false, migration: fallbackMigration };
  // v1.0.0 rebrand — END
}

const dataDirInfo = setupDataDir();

const storePath = () => path.join(app.getPath('userData'), 'accounts.json');

function loadAccounts() {
  try {
    const list = JSON.parse(fs.readFileSync(storePath(), 'utf8'));
    if (!Array.isArray(list)) return [];
    // v1.0.3: vpnProxy hanya true bila TERSIMPAN true — akun lama
    // tanpa field ini TIDAK lagi dianggap ikut proxy (dulu default
    // true untuk semua = risiko utama yang diperbaiki v1.0.3).
    // Migrasi sekali jalan di bawah (setelah accounts+settings
    // dimuat) mematikan semua toggle pada jalan pertama v1.0.3.
    // Field `email` lama (v1.0.0) tetap ditoleransi apa adanya
    // (tidak dihapus, tidak dipakai/ditampilkan).
    for (const a of list) {
      if (a && typeof a === 'object') {
        a.vpnProxy = a.vpnProxy === true;
      }
    }
    return list;
  } catch { return []; }
}

function saveAccounts(list) {
  fs.mkdirSync(path.dirname(storePath()), { recursive: true });
  fs.writeFileSync(storePath(), JSON.stringify(list, null, 2));
}

// ---------- Pengaturan (bahasa + VPN), tersimpan di settings.json ----------
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');

// Ruang Kru: relay otomatis aktif secara default (keputusan Araz
// 2026-12-04: dua mode — manual + otomatis); per-akun default aktif
// (tidak ada di map perAccount = aktif).
function defaultRoomSettings() {
  // v1.0.4: maxRounds = berapa kali balasan diteruskan sebagai rangkuman
  // ke akun lain (0 = tidak diteruskan, 1 = default, maks 2).
  return { relayEnabled: true, perAccount: {}, maxRounds: 1 };
}

function loadSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    const vpnDefaults = defaultVpnSettings();
    return {
      language: s.language === 'en' ? 'en' : 'id',
      chatgptVpn: s.chatgptVpn === true,
      // v1.0.3: flag migrasi single-proxy (lihat blok migrasi di bawah).
      v103SingleProxyMigrated: s.v103SingleProxyMigrated === true,
      vpn: {
        ...vpnDefaults,
        ...(s.vpn || {}),
        proxy: { ...vpnDefaults.proxy, ...((s.vpn && s.vpn.proxy) || {}) },
      },
      room: {
        ...defaultRoomSettings(),
        ...(s.room || {}),
        perAccount: { ...((s.room && s.room.perAccount) || {}) },
      },
    };
  } catch { return { language: 'id', chatgptVpn: false, v103SingleProxyMigrated: false, vpn: defaultVpnSettings(), room: defaultRoomSettings() }; }
}

function saveSettings(s) {
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify(s, null, 2));
}

let settings = loadSettings();

// ---------- Ruang Kru: penyimpanan pesan (room.json di folder data) ----------
// room.json: { version: 1, messages: [...] } — lokal saja, tidak ke cloud.
// Logika murni (buat pesan, target, seleksi jatuh tempo, anti-duplikat)
// ada di room-store.js supaya bisa diuji tanpa Electron.
const roomPath = () => path.join(app.getPath('userData'), 'room.json');

function loadRoom() {
  try {
    const j = JSON.parse(fs.readFileSync(roomPath(), 'utf8'));
    if (j && Array.isArray(j.messages)) return { version: 1, messages: j.messages };
  } catch (e) {}
  return { version: 1, messages: [] };
}

function saveRoom() {
  try {
    fs.mkdirSync(path.dirname(roomPath()), { recursive: true });
    fs.writeFileSync(roomPath(), JSON.stringify(room, null, 2));
  } catch (e) {}
}

let room = loadRoom();

// Apakah relay otomatis aktif untuk satu akun: global harus aktif DAN
// akun itu tidak dimatikan secara per-akun (tidak ada di map = aktif).
function roomRelayEnabledFor(slot) {
  const r = settings.room || {};
  if (r.relayEnabled === false) return false;
  const per = r.perAccount || {};
  return per[String(slot)] !== false;
}

let win = null;
let toolbarView = null;
let homeView = null;
let chatgptView = null; // tab khusus ChatGPT (partisi sendiri, bukan akun Muse)
// v1.0.0 room — BEGIN: view Room terpisah DIHAPUS — Room adalah satu
// seksi di home.html/home.js (room.html tidak pernah dibuat oleh agen
// sebelumnya, jadi loadFile-nya akan gagal). showRoom() kini
// menampilkan homeView + active='room'; home.js mengganti seksi
// berdasarkan state.active.
// v1.0.0 room — END
const accountViews = new Map(); // slot -> WebContentsView
let accounts = loadAccounts();
// v1.0.0 avatar — BEGIN: akun lama tanpa field avatar (atau bernilai tidak
// valid) ikut auto-match nama saat pertama dibaca — sekali saja, lalu
// disimpan. avatarCustom yang filenya hilang ikut dibersihkan.
let avatarNormalized = false;
for (const a of accounts) { if (normalizeAvatar(a)) avatarNormalized = true; }
if (avatarNormalized) saveAccounts(accounts);
// v1.0.0 avatar — END

// v1.0.3 single-proxy — BEGIN (logika murni, dites di test-v103.js):
// Tepat SATU pemilik proxy Urban/manual pada satu waktu: satu akun
// Muse ATAU tab ChatGPT, tidak pernah lebih. keepSlot = slot akun
// yang boleh menyala; null = semua akun mati (ChatGPT yang menyala,
// atau migrasi). Mengembalikan true bila ada akun yang berubah.
function applySingleProxyChoice(list, keepSlot) {
  let changed = false;
  for (const a of list || []) {
    if (!a || typeof a !== 'object') continue;
    const want = keepSlot !== null && keepSlot !== undefined && a.slot === keepSlot;
    if ((a.vpnProxy === true) !== want) changed = true;
    a.vpnProxy = want;
  }
  return changed;
}
// v1.0.3 single-proxy — END

// v1.0.3: migrasi sekali jalan — jalan pertama v1.0.3 mematikan
// SEMUA vpnProxy + chatgptVpn lalu menyimpan flag-nya, supaya tidak
// ada akun yang diam-diam ikut proxy warisan default lama. Data
// akun/sesi lain tidak disentuh. User menyalakan ulang SATU akun
// yang memang diinginkan lewat toggle di kartu.
if (!settings.v103SingleProxyMigrated) {
  applySingleProxyChoice(accounts, null);
  settings.chatgptVpn = false;
  settings.v103SingleProxyMigrated = true;
  saveAccounts(accounts);
  saveSettings(settings);
  console.log('[muse] v1.0.3 migrasi single-proxy: semua toggle Urban/Proxy dimatikan (nyalakan satu akun yang diinginkan).');
}
let active = 'home'; // 'home' | 'room' | 'chatgpt' | nomor slot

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
  // v1.0.0 accounts — BEGIN: flag OTP menunggu (badge di kartu home.js).
  out.otpWaiting = !!live.otpWaiting;
  // v1.0.0 accounts — END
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
    settings: { language: settings.language, chatgptVpn: settings.chatgptVpn === true },
    vpn: vpnPublicState(),
    version: app.getVersion(),
    dataDir: dataDirInfo.dataDir,
    portable: dataDirInfo.portable,
    migration: dataDirInfo.migration,
    update: { ...updateState }, // v0.3.3: hasil cek update terakhir
    room: roomStore.roomSummary(room, settings.room && settings.room.relayEnabled), // Ruang Kru
  };
}

function broadcast() {
  const s = state();
  // v1.0.0 room — BEGIN: roomView dihapus; Room ikut homeView.
  for (const v of [toolbarView, homeView]) {
  // v1.0.0 room — END
    if (v && !v.webContents.isDestroyed()) v.webContents.send('muse:state', s);
  }
}

function layout() {
  if (!win) return;
  const [w, h] = win.getContentSize();
  if (toolbarView) toolbarView.setBounds({ x: 0, y: 0, width: w, height: TOOLBAR_H });
  const content = { x: 0, y: TOOLBAR_H, width: w, height: Math.max(0, h - TOOLBAR_H) };
  const hidden = { x: 0, y: 0, width: 0, height: 0 };
  // v1.0.0 room — BEGIN: Room adalah seksi di homeView (active 'room'
  // tetap menampilkan homeView; home.js yang mengganti seksinya).
  if (homeView) homeView.setBounds((active === 'home' || active === 'room') ? content : hidden);
  // v1.0.0 room — END
  if (chatgptView) chatgptView.setBounds(active === 'chatgpt' ? content : hidden);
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
  // v1.0.0 accounts — BEGIN: (a) bila mode VPN = proxy, pasang proxy
  // partisi akun ini sesuai toggle per-akun — akun yang dibuat SETELAH
  // applyProxy() tetap dapat proxy-nya di sini; (b) pantau judul + URL
  // untuk deteksi OTP (lihat checkOtpSignal di bawah).
  if (settings.vpn && settings.vpn.mode === 'proxy') applyProxyToPartition(slot);
  else if (settings.vpn && settings.vpn.mode === 'urban') applyUrbanToPartition(slot);
  view.webContents.on('page-title-updated', (_e, title) => {
    let url = '';
    try { url = view.webContents.getURL() || ''; } catch (e) {}
    checkOtpSignal(slot, title, url);
  });
  view.webContents.on('did-navigate', (_e, url) => {
    let title = '';
    try { title = view.webContents.getTitle() || ''; } catch (e) {}
    checkOtpSignal(slot, title, url);
  });
  view.webContents.on('did-navigate-in-page', (_e, url) => {
    let title = '';
    try { title = view.webContents.getTitle() || ''; } catch (e) {}
    checkOtpSignal(slot, title, url);
  });
  // v1.0.0 accounts — END
  return view;
}

function showHome() {
  active = 'home';
  layout();
  broadcast();
}

// v1.0.0 room — BEGIN: tampilkan tab Room (seksi di homeView).
// Ruang Kru: tampilkan tab Room.
function showRoom() {
  active = 'room';
  layout();
  broadcast();
  return { ok: true };
}
// v1.0.0 room — END

// Tab khusus ChatGPT: satu view tetap di toolbar, sesi login tersimpan di
// partisi persist:chatgpt dan terpisah dari semua akun Muse. Kuota/reset
// dan relay Ruang Kru tetap khusus Muse; tab ini hanya untuk chatgpt.com.
function createChatgptView() {
  wireSession(CHATGPT_PARTITION);
  const view = new WebContentsView({
    webPreferences: {
      partition: CHATGPT_PARTITION,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  view.webContents.setUserAgent(CHROME_UA);
  view.webContents.setWindowOpenHandler(({ url }) => {
    view.webContents.loadURL(url); // tautan _blank tetap di tab ChatGPT
    return { action: 'deny' };
  });
  if (settings.vpn && settings.vpn.mode === 'proxy') applyProxyToChatgpt();
  else if (settings.vpn && settings.vpn.mode === 'urban') applyUrbanToChatgpt();
  view.webContents.loadURL(CHATGPT_URL);
  win.contentView.addChildView(view);
  chatgptView = view;
  return view;
}

function showChatgpt() {
  if (!chatgptView || chatgptView.webContents.isDestroyed()) createChatgptView();
  active = 'chatgpt';
  layout();
  broadcast();
  return { ok: true };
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
  // v1.0.0 accounts — BEGIN: akun dibuka = user melihat tabnya sendiri —
  // bersihkan juga flag OTP menunggu (badge hilang).
  if (live && live.otpWaiting) {
    live.otpWaiting = false;
    live.otpNotified = false;
    liveData.set(slot, live);
  }
  // v1.0.0 accounts — END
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
  // v1.0.0 accounts — BEGIN: tab ditutup = tidak ada lagi yang menunggu
  // kode di tab itu — bersihkan flag OTP (notifikasi tidak diulang).
  const live = liveData.get(slot);
  if (live && live.otpWaiting) {
    live.otpWaiting = false;
    live.otpNotified = false;
    liveData.set(slot, live);
  }
  // v1.0.0 accounts — END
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
  deleteCustomAvatarFile(slot); // v1.0.0 avatar: hapus gambar custom milik akun ini
  // v0.3.0: hapus juga data live (kuota/badge) milik slot ini.
  liveData.delete(slot);
  saveQuotaCache();
  unlockedSlots.delete(slot); // v0.3.3: bersihkan status buka PIN slot ini
  if (active === slot) active = 'home';
  layout();
  broadcast();
  return { ok: true };
}

// v1.0.1 accounts — tambah akun TANPA email: login Gmail langsung di
// tab (Google sign-in). Tidak ada validasi/penyimpanan email.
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
    // v1.0.3: akun baru default TIDAK ikut Urban/Proxy (single-proxy:
    // hanya satu akun yang boleh menyala, dipilih manual oleh user).
    vpnProxy: false,
    color: colorForName(clean),
    avatar: avatarForName(clean), // v1.0.0 avatar: auto-match nama -> chibi Mugiwara
    avatarCustom: '', // v1.0.0 avatar: gambar upload sendiri ('' = tidak ada)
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
// ---------- v1.0.0 accounts — BEGIN: deteksi OTP (best-effort) ----------
// BATAS JUJUR: deteksi ini HANYA membaca judul halaman + URL tab akun.
// - Bisa FALSE-POSITIVE: judul chat biasa yang kebetulan berisi kata
//   "code", "login", "masuk" (mis. chat soal kode program) ikut memicu.
// - Bisa MISS: halaman login/OTP muse.ai yang tidak mengganti judul/URL
//   saat prompt kode muncul tidak terdeteksi.
// - Aplikasi TIDAK PERNAH membaca isi halaman, TIDAK PERNAH membaca
//   email, dan TIDAK PERNAH mengisi kode OTP — user mengambil kode dari
//   emailnya dan mengetik sendiri di tab akun.
// Kata kunci dicocokkan case-insensitive pada judul ATAU URL.
const OTP_KEYWORDS = ['verify', 'verification', 'otp', 'code', 'kode', 'login', 'masuk', 'sign in'];

function looksLikeOtpPrompt(title, url) {
  const hay = ((title || '') + ' ' + (url || '')).toLowerCase();
  return OTP_KEYWORDS.some((k) => hay.includes(k));
}

// Dipanggil tiap judul/URL tab akun berubah. Bila cocok: set flag
// otpWaiting (badge di kartu via state) + satu Notification sistem
// (sekali per episode menunggu; tidak diulang selama flag masih nyala).
// Bila judul/URL sudah tidak cocok lagi: flag dibersihkan. Notifikasi
// hanya bila tab akun itu TIDAK sedang aktif (kalau sedang dilihat,
// badge di kartu saja cukup — user sudah melihat promptnya sendiri).
function checkOtpSignal(slot, title, url) {
  const live = liveData.get(slot) || {};
  if (looksLikeOtpPrompt(title, url)) {
    if (!live.otpWaiting) {
      live.otpWaiting = true;
      liveData.set(slot, live);
      if (active !== slot && !live.otpNotified) {
        live.otpNotified = true;
        notifyOtp(slot);
      }
      broadcast();
    }
  } else if (live.otpWaiting) {
    live.otpWaiting = false;
    live.otpNotified = false;
    liveData.set(slot, live);
    broadcast();
  }
}

function notifyOtp(slot) {
  try {
    const acc = accounts.find(a => a.slot === slot);
    const name = acc ? acc.name : 'MuseBox';
    // v1.0.1 accounts — notifikasi menyebut NAMA akun saja (tidak ada
    // lagi alamat email tersimpan); kode tetap user yang ambil dari
    // Gmail dan ketik sendiri di tab akun.
    const body = `${name} minta kode OTP — cek Gmail-nya`;
    const n = new Notification({ title: 'MuseBox', body });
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
// ---------- v1.0.0 accounts — END: deteksi OTP ----------

function notifyUnread(slot, preview) {
  try {
    const acc = accounts.find(a => a.slot === slot);
    const n = new Notification({
      title: acc ? acc.name : 'MuseCrew',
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
//      dijalankan elevated (UAC). System-wide, bukan cuma MuseCrew.
//      Servernya relawan — kepercayaan/keandalan bervariasi.
//   2. warp (SEKUNDER): Cloudflare WARP via warp-cli (gratis, tanpa
//      akun). TIDAK bisa pilih negara — exit = edge Cloudflare terdekat
//      (dari Indonesia biasanya Singapura). System-wide.
//   3. proxy (ISI SENDIRI): proxy manual (host/port + auth opsional)
//      via session.setProxy() — hanya traffic MuseCrew, BUKAN VPN penuh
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

// v1.0.0 vpn — BEGIN: perbaikan server VPN + retensi error (laporan Araz
// 2026-12-04 13:40 — pool US VPNGate nyaris mati, hanya ~3 server online
// vs ~55 server Jepang; user membuktikan mesinnya beres karena Jepang
// bisa konek; plus bug tampilan: saat konek gagal, status direset ke
// 'off' sehingga teks error dihapus renderVpn dan user tidak pernah tahu
// penyebabnya). Perbaikan: (a) health-check TCP tiap kandidat sebelum
// diluncurkan (host:port dari config .ovpn, timeout ~5 dtk); server yang
// gagal cek dilewati; (b) bila semua server negara pilihan gagal,
// otomatis coba SATU negara fallback — negara yang server terbaiknya
// punya skor tertinggi (daftar CSV yang sudah di-fetch, tanpa fetch
// ulang); (c) saat konek gagal, status dipertahankan 'error' + detail =
// errorKey, bukan direset ke 'off' — error dibersihkan saat percobaan
// berikutnya atau saat Mati. Rantai cek-IP v0.3.5 (ipapi.co -> ip-api.com
// -> ipify, timeout 10 dtk), sukses = IP berubah, fail-fast bila
// openvpn.exe mati, dan maks 3 server per negara TIDAK berubah.
const VPN_HEALTH_TIMEOUT_MS = 5000;
const VPN_MAX_SERVERS_PER_COUNTRY = 3;
// Batas probe health-check per negara (bukan batas percobaan konek):
// daftar server satu negara bisa puluhan — tanpa batas, negara yang
// pool-nya mati total bisa menghabiskan puluhan x 5 dtk hanya untuk
// probing sebelum fallback. 6 probe = maks ~30 dtk per negara.
const VPN_HEALTH_PROBES_PER_COUNTRY = 6;
// v1.0.0 vpn — END

let vpnState = {
  mode: 'off', status: 'off', // status: off | connecting | connected | error
  ip: null, country: null, countryCode: null, detail: null, serverHost: null,
  step: null, // v0.3.5: langkah saat connecting — 'fetching-servers' | 'launching' | 'waiting-ip'
  // v1.0.0 vpn — BEGIN: negara fallback yang sedang/sudah dipakai koneksi
  // ini ('JP' dst) — null bila konek langsung ke negara pilihan user.
  // Dipakai renderVpn untuk menampilkan pemberitahuan pengalihan.
  fallbackCountry: null,
  // v1.0.0 vpn — END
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
    // v1.0.0 vpn — BEGIN: negara fallback koneksi ini (null bila tidak ada).
    fallbackCountry: vpnState.fallbackCountry || null,
    // v1.0.0 vpn — END
    // v0.3.5: langkah hanya bermakna saat connecting; di luar itu null
    // supaya nilai basi dari percobaan sebelumnya tidak bocor ke UI.
    step: vpnState.status === 'connecting' ? (vpnState.step || null) : null,
    selectedCountry: (settings.vpn && settings.vpn.country) || 'US',
    countries: vpnCountries,
    proxyHost: p.host || '',
    proxyPort: p.port || '',
    proxyUsername: p.username || '',
    proxyHasPassword: !!(p.passwordEnc || p.passwordPlain),
    urbanInstalled: !!urbanProxyState.installed,
    urbanConnected: !!urbanProxyState.connected,
    urbanBrowser: urbanProxyState.browser || null,
    urbanEndpoint: urbanProxyState.endpoint || null,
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
    vpnState = { mode: 'warp', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode, detail: null, serverHost: null, fallbackCountry: null };
    broadcast();
    return { ok: true, vpn: vpnPublicState() };
  }
  vpnState = { mode: 'warp', status: 'connecting', ip: null, country: null, countryCode: null, detail: null, serverHost: null, fallbackCountry: null };
  broadcast();
  await runCmd('warp-cli', ['connect']);
  await new Promise((r) => setTimeout(r, 4000));
  if (await warpIsConnected()) {
    const ip = await checkPublicIp();
    vpnState = { mode: 'warp', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode, detail: null, serverHost: null, fallbackCountry: null };
    broadcast();
    return { ok: true, vpn: vpnPublicState() };
  }
  vpnState = { mode: 'off', status: 'error', ip: null, country: null, countryCode: null, detail: 'warp-failed', serverHost: null, fallbackCountry: null };
  broadcast();
  return { ok: false, errorKey: 'warpFailed' };
}

async function disconnectWarp() {
  await runCmd('warp-cli', ['disconnect']);
  vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, fallbackCountry: null };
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

// v1.0.0 vpn — BEGIN: daftar server di satu negara dari baris CSV yang
// SUDAH di-fetch (sinkron — tidak melempar, tidak fetch ulang). Dipakai
// vpnGateServers() dan pickFallbackCountry() supaya pemilihan fallback
// memakai daftar yang sama persis dengan percobaan negara pilihan.
// Logika filter/sort sama dengan v0.3.5 (skor = speed / (ping + 10)).
// v1.0.0 vpn — END
function vpnGateServersFromRows(rows, countryCode) {
  const code = (countryCode || 'US').toUpperCase();
  const list = [];
  for (const r of rows) {
    if (r.countryShort !== code) continue;
    let config = '';
    try { config = Buffer.from(r.configB64, 'base64').toString('utf8'); } catch (e) { continue; }
    if (!/^\s*(client|remote\s)/m.test(config)) continue;
    list.push({ host: r.host, ip: r.ip, ping: r.ping, speed: r.speed, config, countryShort: code, countryLong: r.countryLong, score: r.speed / (r.ping + 10) });
  }
  list.sort((a, b) => b.score - a.score);
  return list;
}

// v0.3.5: daftar server di satu negara, urut skor terbaik dulu
// (dipakai retry — bila server pertama gagal, coba berikutnya).
// Memakai fetchVpnGateRows() yang sama (cache 5 menit), jadi tidak ada
// fetch ulang CSV per percobaan selama cache masih segar.
async function vpnGateServers(countryCode) {
  const rows = await fetchVpnGateRows();
  // v1.0.0 vpn — BEGIN: filter/sort dipindah ke vpnGateServersFromRows
  // (dipakai juga pickFallbackCountry). Perilaku tidak berubah.
  return vpnGateServersFromRows(rows, countryCode);
  // v1.0.0 vpn — END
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

// v1.0.0 vpn — BEGIN: health-check server + pemilihan negara fallback.
// Alasan: pool US VPNGate nyaris mati (2026-12-04: hanya 3 server online
// vs 55 server Jepang) — aplikasi retry server yang sama berulang kali
// lalu gagal tanpa pernah mencoba negara lain. Health-check memakai
// TCP-connect ke host:port dari baris `remote` di config .ovpn
// (timeout ~5 dtk). CATATAN PROTO (dicek dari CSV live 2026-12-04:
// config VPNGate umumnya `proto tcp`, port 443 — tapi sebagian server
// memakai `proto udp`): server UDP TIDAK mendengarkan TCP, jadi
// ECONNREFUSED dari host yang hidup BUKAN bukti server mati —
// yang dilewati hanya (a) timeout / host tak terjangkau / DNS gagal
// (host-nya mati), dan (b) refused pada server `proto tcp` (listener
// OpenVPN-nya mati). Server tanpa baris remote tidak bisa dicek —
// jangan dilewati buta, biarkan percobaan konek yang membuktikan.
// v1.0.0 vpn — END
function parseRemoteFromConfig(config) {
  if (!config) return null;
  let proto = null;
  let remote = null;
  for (const line of String(config).split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#') || t.startsWith(';')) continue;
    const pm = /^proto\s+(\S+)/i.exec(t);
    if (pm && !proto) proto = pm[1].toLowerCase();
    const rm = /^remote\s+(\S+)\s+(\d+)/i.exec(t);
    if (rm && !remote) remote = { host: rm[1], port: parseInt(rm[2], 10) };
    if (proto && remote) break;
  }
  if (!remote || !remote.port) return null;
  return { host: remote.host, port: remote.port, proto };
}

// v1.0.0 vpn — BEGIN
// Satu percobaan TCP-connect: 'open' (tersambung), 'refused' (host hidup,
// port TCP tertutup), 'timeout' (tidak ada jawaban), 'unreachable'
// (DNS gagal / jaringan tak terjangkau). Tidak pernah melempar.
function tcpProbe(host, port, timeoutMs) {
  return new Promise((resolve) => {
    let done = false;
    let sock = null;
    const finish = (r) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { if (sock) sock.destroy(); } catch (e) {}
      resolve(r);
    };
    const timer = setTimeout(() => finish('timeout'), timeoutMs);
    try {
      sock = net.connect({ host, port });
    } catch (e) {
      finish('unreachable');
      return;
    }
    try { sock.setTimeout(timeoutMs); } catch (e) {}
    sock.once('connect', () => finish('open'));
    sock.once('timeout', () => finish('timeout'));
    sock.once('error', (err) => {
      if (err && err.code === 'ECONNREFUSED') finish('refused');
      else finish('unreachable'); // ENOTFOUND, ENETUNREACH, EHOSTUNREACH, dst.
    });
  });
}

// v1.0.0 vpn — BEGIN
// Sehat = boleh dicoba konek. Lihat catatan proto di atas: refused hanya
// menggugurkan server TCP; server UDP (atau proto tak diketahui) yang
// refused tetap dicoba karena host-nya terbukti hidup.
async function checkServerHealth(server) {
  const remote = parseRemoteFromConfig(server && server.config);
  if (!remote) return true; // tidak bisa diperiksa — jangan lewati buta.
  const outcome = await tcpProbe(remote.host, remote.port, VPN_HEALTH_TIMEOUT_MS);
  if (outcome === 'open') return true;
  if (outcome === 'refused') {
    const isUdp = !remote.proto || /^udp/i.test(remote.proto);
    if (isUdp) return true;
    console.log('[vpn] health-check: lewati ' + (server.host || server.ip) + ' (' + remote.host + ':' + remote.port + ', tcp refused)');
    return false;
  }
  // timeout / unreachable / DNS gagal = host tidak bisa dihubungi sama sekali.
  console.log('[vpn] health-check: lewati ' + (server.host || server.ip) + ' (' + remote.host + ':' + remote.port + ', ' + outcome + ')');
  return false;
}

// v1.0.0 vpn — BEGIN
// Negara fallback = negara LAIN yang server terbaiknya punya skor
// tertinggi (skor sama dengan urutan vpnGateServers: speed/(ping+10)).
// Memakai baris CSV yang sudah di-fetch (parameter rows) — TIDAK fetch
// ulang. Mengembalikan { code, name, bestScore } atau null bila tidak
// ada negara lain yang punya server.
function pickFallbackCountry(rows, excludeCode) {
  const exclude = (excludeCode || '').toUpperCase();
  const codes = new Set();
  for (const r of rows) {
    if (r.countryShort && r.countryShort !== exclude) codes.add(r.countryShort);
  }
  let best = null;
  for (const code of codes) {
    const servers = vpnGateServersFromRows(rows, code);
    if (!servers.length) continue;
    const top = servers[0];
    if (!best || top.score > best.bestScore) {
      best = { code, name: top.countryLong || code, bestScore: top.score };
    }
  }
  return best;
}
// v1.0.0 vpn — END

async function connectOpenVpn(countryCode) {
  const code = (countryCode || (settings.vpn && settings.vpn.country) || 'US').toUpperCase();
  const exe = await findOpenVpn();
  if (!exe) return { ok: false, errorKey: 'openvpnMissing' };
  // v0.3.5: tandai connecting dulu supaya UI langsung menunjukkan langkah.
  // v1.0.0 vpn — BEGIN: fallbackCountry direset tiap percobaan baru.
  vpnState = { mode: 'openvpn', status: 'connecting', ip: null, country: null, countryCode: null, detail: null, serverHost: null, step: 'fetching-servers', fallbackCountry: null };
  // v1.0.0 vpn — END
  broadcast();
  // v0.3.5: IP awal — sukses = IP BERUBAH dari IP ini (bukan cuma cocok
  // negara). Bila IP awal tidak bisa diperiksa, lanjut saja (IP apa pun
  // yang muncul setelah konek dianggap perubahan).
  const before = await checkPublicIp();
  const beforeIp = before.ip || null;
  if (!settings.vpn) settings.vpn = defaultVpnSettings();
  settings.vpn.country = code; // pilihan negara tersimpan (dipakai restore + default berikutnya)
  // v1.0.0 vpn — BEGIN: satu percobaan negara — health-check kandidat
  // (urut skor) sampai dapat maks VPN_MAX_SERVERS_PER_COUNTRY server
  // sehat, lalu luncurkan satu per satu seperti v0.3.5 (sukses = IP
  // berubah; fail-fast bila openvpn.exe mati; maks 60 dtk per server).
  // fallbackValue = kode negara fallback koneksi ini (null untuk negara
  // pilihan) — diteruskan ke vpnState supaya UI tahu koneksi ini dialihkan.
  // Mengembalikan { ok:true, vpn } bila sukses, atau { ok:false,
  // errorKey, fatal? } — fatal (tulis config gagal / dibatalkan user)
  // berarti fallback tidak ada gunanya, langsung kembalikan.
  async function attemptCountry(attemptCode, fallbackValue) {
    let servers;
    try {
      servers = await vpnGateServers(attemptCode);
    } catch (e) {
      return { ok: false, errorKey: e.message === 'no-server-in-country' ? 'vpnNoCountry' : 'vpnListFailed' };
    }
    if (!servers.length) return { ok: false, errorKey: 'vpnNoCountry' };
    const healthy = [];
    let probed = 0;
    for (const server of servers) {
      if (healthy.length >= VPN_MAX_SERVERS_PER_COUNTRY) break;
      if (probed >= VPN_HEALTH_PROBES_PER_COUNTRY) break;
      probed++;
      if (await checkServerHealth(server)) healthy.push(server);
    }
    if (!healthy.length) return { ok: false, errorKey: 'vpnServersUnreachable' };
    let lastError = 'vpnTimeout';
    for (let attempt = 0; attempt < healthy.length; attempt++) {
      const server = healthy[attempt];
      const clean = sanitizeOpenVpnConfig(server.config);
      const ovpnPath = path.join(app.getPath('userData'), 'vpngate-' + attemptCode.toLowerCase() + '.ovpn');
      try {
        fs.writeFileSync(ovpnPath, clean, 'utf8');
      } catch (e) {
        return { ok: false, errorKey: 'vpnWriteFailed', fatal: true };
      }
      vpnState = { mode: 'openvpn', status: 'connecting', ip: null, country: null, countryCode: null, detail: null, serverHost: server.host || server.ip, step: 'launching', fallbackCountry: fallbackValue };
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
          // dengan yang dicoba; bila tidak diketahui (penyedia hanya kasih
          // IP), perubahan IP saja sudah cukup = sukses.
          if (!ip.countryCode || ip.countryCode === attemptCode) {
            vpnState = { mode: 'openvpn', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode || null, detail: null, serverHost: server.host || server.ip, step: null, fallbackCountry: fallbackValue };
            broadcast();
            return { ok: true, vpn: vpnPublicState() };
          }
          // IP berubah tapi negara salah (data negara server bisa basi) —
          // tunggu sebentar lagi, routing bisa berubah saat tunnel stabil.
        }
      }
      if (outcome === 'cancelled') return { ok: false, errorKey: 'vpnCancelled', fatal: true };
      // Matikan proses server ini sebelum mencoba server berikutnya.
      await killOpenVpnProcess();
      lastError = outcome === 'died' ? 'vpnProcessDied' : 'vpnTimeout';
    }
    return { ok: false, errorKey: lastError };
  }
  // v1.0.0 vpn — END

  // Percobaan 1: negara pilihan user.
  const first = await attemptCountry(code, null);
  if (first.ok || first.fatal) return first;
  // v1.0.0 vpn — BEGIN: fallback SATU negara — negara lain yang server
  // terbaiknya punya skor tertinggi (dari daftar CSV yang sudah di-fetch,
  // tanpa fetch ulang). Fallback hanya SEKALI per percobaan konek.
  let rows = [];
  try {
    rows = await fetchVpnGateRows();
  } catch (e) {
    return { ok: false, errorKey: first.errorKey };
  }
  const fallback = pickFallbackCountry(rows, code);
  if (!fallback) return { ok: false, errorKey: first.errorKey };
  // Tandai pengalihan di state (langkah + negara) supaya UI menampilkan
  // pemberitahuan "Server US tidak bisa dihubungi — dialihkan ke Jepang".
  vpnState = { ...vpnState, fallbackCountry: fallback.code };
  setVpnStep('trying-fallback');
  const second = await attemptCountry(fallback.code, fallback.code);
  if (second.ok || second.fatal) return second;
  // Fallback ikut gagal: kembalikan error ASLI (negara pilihan), bukan
  // error fallback — supaya user tahu penyebab di negara yang dipilihnya.
  return { ok: false, errorKey: first.errorKey };
  // v1.0.0 vpn — END
}

async function disconnectOpenVpn() {
  // Matikan SEMUA proses openvpn.exe (MuseCrew satu-satunya pemakai di
  // praktiknya; ini batas yang didokumentasikan).
  await killOpenVpnProcess();
  vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, step: null, fallbackCountry: null };
  broadcast();
  return { ok: true };
}


// --- Urban VPN per akun (model ekstensi browser) ---
// Urban VPN Windows adalah VPN global dan tidak punya API/split tunneling
// Windows untuk memilih akun MuseCrew. Mode Urban karena itu menyinkronkan
// konfigurasi proxy yang sedang aktif dari ekstensi Urban VPN Proxy di
// Chrome/Edge, lalu menerapkannya HANYA ke partisi akun yang toggle-nya
// aktif. Ekstensi Urban tidak dimuat/ditanam ke MuseCrew (content script
// ekstensi itu pernah ditemukan mengumpulkan percakapan AI); yang dibaca
// hanya preferences.proxy milik ekstensi di profil browser. Negara/connect
// tetap dipilih user di ekstensi Chrome/Edge. Mode OpenVPN/WARP/Proxy lama
// tidak dihapus. Bila ekstensi belum terhubung, akun Urban fail-closed
// (proxy lokal mati) supaya tidak diam-diam keluar lewat IP asli.
const URBAN_EXTENSION_ID = 'eppiocemhmnlbhjplcgkofciiegomcon';
const URBAN_EXTENSION_URL = 'https://chromewebstore.google.com/detail/urban-vpn-proxy/eppiocemhmnlbhjplcgkofciiegomcon';
let urbanProxyState = { installed: false, connected: false, browser: null, endpoint: null, config: null, signature: '' };
let urbanPollTimer = null;

function readJsonSafe(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}

function urbanBrowserRoots() {
  const local = process.env.LOCALAPPDATA || (process.env.USERPROFILE ? path.join(process.env.USERPROFILE, 'AppData', 'Local') : '');
  if (!local) return [];
  return [
    { browser: 'Chrome', root: path.join(local, 'Google', 'Chrome', 'User Data') },
    { browser: 'Edge', root: path.join(local, 'Microsoft', 'Edge', 'User Data') },
  ];
}

function urbanProfileDirs(root) {
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name); } catch (e) {}
  const wanted = names.filter(name => name === 'Default' || /^Profile \d+$/.test(name) || name === 'Guest Profile');
  wanted.sort((a, b) => (a === 'Default' ? -1 : b === 'Default' ? 1 : a.localeCompare(b)));
  return wanted.map(name => path.join(root, name));
}

function urbanProxyServer(value) {
  if (!value || typeof value !== 'object') return null;
  const host = String(value.host || '').trim();
  const port = Number(value.port);
  let scheme = String(value.scheme || 'http').trim().toLowerCase();
  if (scheme === 'socks') scheme = 'socks5';
  if (!/^[A-Za-z0-9._-]+$/.test(host)) return null;
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  if (!['http', 'https', 'socks4', 'socks5'].includes(scheme)) return null;
  return { scheme, host, port, endpoint: `${host}:${port}`, rule: `${scheme}://${host}:${port}` };
}

function normalizeUrbanProxy(proxy) {
  if (!proxy || typeof proxy !== 'object') return null;
  const bypass = ['<local>'];
  const addBypass = (list) => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      const value = String(item || '').trim();
      if (/^[A-Za-z0-9.*:_-]+$/.test(value) && !bypass.includes(value)) bypass.push(value);
    }
  };
  if (proxy.mode === 'fixed_servers' && proxy.rules && typeof proxy.rules === 'object') {
    const rules = proxy.rules;
    addBypass(rules.bypassList);
    const single = urbanProxyServer(rules.singleProxy);
    if (single) {
      return { proxyRules: single.rule, proxyBypassRules: bypass.join(','), endpoint: single.endpoint };
    }
    const parts = [];
    const endpoints = [];
    const map = [['http', rules.proxyForHttp], ['https', rules.proxyForHttps], ['ftp', rules.proxyForFtp]];
    for (const [scheme, value] of map) {
      const server = urbanProxyServer(value);
      if (server) { parts.push(`${scheme}=${server.rule}`); endpoints.push(server.endpoint); }
    }
    const fallback = urbanProxyServer(rules.fallbackProxy);
    if (fallback && !parts.length) {
      return { proxyRules: fallback.rule, proxyBypassRules: bypass.join(','), endpoint: fallback.endpoint };
    }
    if (parts.length) {
      return { proxyRules: parts.join(';'), proxyBypassRules: bypass.join(','), endpoint: endpoints[0] };
    }
    return null;
  }
  if (proxy.mode === 'pac_script' && proxy.pacScript && typeof proxy.pacScript === 'object') {
    addBypass(proxy.pacScript.bypassList);
    const url = String(proxy.pacScript.url || '').trim();
    if (/^https?:\/\//i.test(url)) {
      return { pacScript: url, proxyBypassRules: bypass.join(','), endpoint: 'PAC' };
    }
    const data = String(proxy.pacScript.data || '');
    if (data) {
      return {
        pacScript: 'data:application/x-ns-proxy-autoconfig;base64,' + Buffer.from(data, 'utf8').toString('base64'),
        proxyBypassRules: bypass.join(','),
        endpoint: 'PAC',
      };
    }
  }
  return null;
}

function detectUrbanProxy() {
  const found = [];
  for (const { browser, root } of urbanBrowserRoots()) {
    for (const profileDir of urbanProfileDirs(root)) {
      const extensionDir = path.join(profileDir, 'Extensions', URBAN_EXTENSION_ID);
      let installed = false;
      try { installed = fs.existsSync(extensionDir); } catch (e) {}
      let config = null;
      let mtime = 0;
      for (const fileName of ['Preferences', 'Secure Preferences']) {
        const file = path.join(profileDir, fileName);
        const prefs = readJsonSafe(file);
        const entry = prefs && prefs.extensions && prefs.extensions.settings
          ? prefs.extensions.settings[URBAN_EXTENSION_ID]
          : null;
        if (entry) installed = true;
        const proxy = entry && ((entry.preferences && entry.preferences.proxy) || entry.proxy);
        const normalized = normalizeUrbanProxy(proxy);
        if (normalized) {
          config = normalized;
          try { mtime = Math.max(mtime, fs.statSync(file).mtimeMs); } catch (e) {}
        }
      }
      if (installed || config) {
        found.push({ installed: true, connected: !!config, browser, endpoint: config ? config.endpoint : null, config, mtime });
      }
    }
  }
  found.sort((a, b) => Number(b.connected) - Number(a.connected) || b.mtime - a.mtime);
  const best = found[0] || { installed: false, connected: false, browser: null, endpoint: null, config: null };
  const signature = JSON.stringify([best.installed, best.connected, best.browser, best.endpoint, best.config]);
  return { ...best, signature };
}

async function applyUrbanToPartition(slot) {
  const acc = accounts.find(a => a.slot === slot);
  try {
    const ses = session.fromPartition(partitionFor(slot));
    // v1.0.3 single-proxy: HANYA akun vpnProxy===true yang dapat
    // proxy Urban; akun lain DAN slot tanpa akun = direct.
    if (!acc || acc.vpnProxy !== true) {
      await ses.setProxy({ mode: 'direct' });
    } else if (urbanProxyState.config) {
      await ses.setProxy(urbanProxyState.config);
    } else {
      // Fail-closed: akun yang diaktifkan untuk Urban tidak boleh bocor
      // langsung bila ekstensi Urban belum terhubung.
      await ses.setProxy({ proxyRules: '127.0.0.1:9', proxyBypassRules: '<local>' });
    }
    if (ses.closeAllConnections) await ses.closeAllConnections();
  } catch (e) {}
}

async function applyUrbanToChatgpt() {
  try {
    const ses = session.fromPartition(CHATGPT_PARTITION);
    if (settings.chatgptVpn !== true) {
      await ses.setProxy({ mode: 'direct' });
    } else if (urbanProxyState.config) {
      await ses.setProxy(urbanProxyState.config);
    } else {
      await ses.setProxy({ proxyRules: '127.0.0.1:9', proxyBypassRules: '<local>' });
    }
    if (ses.closeAllConnections) await ses.closeAllConnections();
  } catch (e) {}
}

async function applyUrban() {
  urbanProxyState = detectUrbanProxy();
  for (const part of ['persist:home', 'persist:toolbar']) {
    try { await session.fromPartition(part).setProxy({ mode: 'direct' }); } catch (e) {}
  }
  for (let i = 0; i < MAX_ACCOUNTS; i++) await applyUrbanToPartition(i);
  await applyUrbanToChatgpt();
  const detail = urbanProxyState.connected ? null : (urbanProxyState.installed ? 'urbanNotConnected' : 'urbanMissing');
  vpnState = {
    mode: 'urban',
    status: urbanProxyState.connected ? 'connected' : 'error',
    ip: null,
    country: urbanProxyState.connected ? 'Urban VPN' : null,
    countryCode: null,
    detail,
    serverHost: urbanProxyState.endpoint,
    step: null,
    fallbackCountry: null,
  };
  broadcast();
  if (!urbanProxyState.connected) return { ok: false, errorKey: detail, vpn: vpnPublicState() };
  return { ok: true, vpn: vpnPublicState() };
}

async function refreshUrbanProxy() {
  if (!settings.vpn || settings.vpn.mode !== 'urban') return;
  const before = urbanProxyState.signature;
  const detected = detectUrbanProxy();
  if (detected.signature === before && vpnState.mode === 'urban') return;
  await applyUrban();
}

function startUrbanPoll() {
  if (urbanPollTimer) return;
  urbanPollTimer = setInterval(() => { refreshUrbanProxy().catch(() => {}); }, 15000);
}

function stopUrbanPoll() {
  if (urbanPollTimer) clearInterval(urbanPollTimer);
  urbanPollTimer = null;
}

function openUrbanExtension() {
  shell.openExternal(URBAN_EXTENSION_URL);
  return { ok: true };
}

async function fetchIpJsonViaSession(ses, url, parse) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (value) => { if (!done) { done = true; resolve(value); } };
    try {
      const req = electronNet.request({ url, session: ses, useSessionCookies: false });
      const timer = setTimeout(() => { try { req.abort(); } catch (e) {} finish(null); }, IP_CHECK_TIMEOUT_MS);
      req.on('response', (res) => {
        let body = '';
        res.on('data', (chunk) => { body += chunk.toString(); });
        res.on('end', () => {
          clearTimeout(timer);
          if (res.statusCode < 200 || res.statusCode >= 300) return finish(null);
          try { finish(parse(JSON.parse(body)) || null); } catch (e) { finish(null); }
        });
        res.on('error', () => { clearTimeout(timer); finish(null); });
      });
      req.on('error', () => { clearTimeout(timer); finish(null); });
      req.end();
    } catch (e) { finish(null); }
  });
}

async function checkPublicIpForMode() {
  const mode = settings.vpn && settings.vpn.mode;
  if (mode === 'urban' || mode === 'proxy') {
    const acc = accounts.find(a => a.vpnProxy === true); // v1.0.3 single-proxy
    if (acc || settings.chatgptVpn === true) {
      const ses = session.fromPartition(acc ? partitionFor(acc.slot) : CHATGPT_PARTITION);
      let r = await fetchIpJsonViaSession(ses, IP_CHECK_URL, (j) => ({
        ip: j.ip || null, country: j.country_name || null, countryCode: j.country_code || null,
      }));
      if (r && r.ip) return r;
      r = await fetchIpJsonViaSession(ses, IP_CHECK_URL_2, (j) => {
        if (j.status !== 'success') return null;
        return { ip: j.query || null, country: j.country || null, countryCode: j.countryCode || null };
      });
      if (r && r.ip) return r;
      r = await fetchIpJsonViaSession(ses, IP_CHECK_FALLBACK_URL, (j) => ({ ip: j.ip || null, country: null, countryCode: null }));
      if (r && r.ip) return r;
      return { ip: null, country: null, countryCode: null };
    }
  }
  return checkPublicIp();
}

// --- Proxy manual (per aplikasi, bukan VPN penuh) ---
function proxyPartitions() {
  const parts = ['persist:home', 'persist:toolbar', CHATGPT_PARTITION];
  for (let i = 0; i < MAX_ACCOUNTS; i++) parts.push('persist:acc' + i);
  return parts;
}

// Proxy PER AKUN (satu-satunya pilihan VPN yang bisa beda per akun —
// OpenVPN/WARP itu saklar global sistem, semua akun kena).
// v1.0.3 single-proxy:
//   - HANYA akun vpnProxy === true -> ikut proxy manual.
//   - Akun lain DAN slot tanpa akun -> DIRECT (tanpa proxy).
async function applyProxyToPartition(slot) {
  const acc = accounts.find(a => a.slot === slot);
  const p = (settings.vpn && settings.vpn.proxy) || {};
  try {
    if (acc && acc.vpnProxy === true && p.host && p.port) {
      await session.fromPartition(partitionFor(slot)).setProxy({ proxyRules: `${p.host}:${p.port}`, proxyBypassRules: '<local>' });
    } else {
      await session.fromPartition(partitionFor(slot)).setProxy({ mode: 'direct' });
    }
  } catch (e) {}
}

// v1.0.3: terapkan ulang pilihan single-proxy ke SEMUA partisi akun
// + ChatGPT (dipakai setelah toggle berubah, supaya akun yang baru
// dimatikan langsung direct dan yang dinyalakan langsung berproxy).
async function reapplyPerAccountProxy() {
  const mode = settings.vpn && settings.vpn.mode;
  if (mode === 'urban') {
    await applyUrban(); // deteksi ulang + semua partisi + ChatGPT
  } else if (mode === 'proxy') {
    for (let i = 0; i < MAX_ACCOUNTS; i++) await applyProxyToPartition(i);
    await applyProxyToChatgpt();
  }
}

async function applyProxyToChatgpt() {
  const p = (settings.vpn && settings.vpn.proxy) || {};
  try {
    if (settings.chatgptVpn !== true) {
      await session.fromPartition(CHATGPT_PARTITION).setProxy({ mode: 'direct' });
    } else if (p.host && p.port) {
      await session.fromPartition(CHATGPT_PARTITION).setProxy({ proxyRules: `${p.host}:${p.port}`, proxyBypassRules: '<local>' });
    }
  } catch (e) {}
}

async function setChatgptVpn(enabled) {
  settings.chatgptVpn = enabled === true;
  // v1.0.3 single-proxy: ChatGPT menyala = semua akun Muse mati.
  if (settings.chatgptVpn) {
    applySingleProxyChoice(accounts, null);
    saveAccounts(accounts);
  }
  saveSettings(settings);
  await reapplyPerAccountProxy();
  broadcast();
  return { ok: true, chatgptVpn: settings.chatgptVpn };
}

// Ubah toggle Urban/Proxy satu akun (dari kartu di home.js).
// v1.0.3 single-proxy: menyalakan satu akun mematikan akun lain +
// tab ChatGPT, lalu pilihan diterapkan ulang ke semua partisi.
// Mematikan akun yang menyala = tidak ada pemilik proxy.
// Di luar mode urban/proxy pilihan hanya disimpan (toggle di UI
// di-disable + catatan OpenVPN/WARP berlaku global).
async function setAccountVpn(slot, enabled) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (enabled === true) {
    applySingleProxyChoice(accounts, slot);
    settings.chatgptVpn = false;
    saveSettings(settings);
  } else {
    acc.vpnProxy = false;
  }
  saveAccounts(accounts);
  await reapplyPerAccountProxy();
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

async function applyProxy() {
  const p = (settings.vpn && settings.vpn.proxy) || {};
  if (!p.host || !p.port) return { ok: false, errorKey: 'proxyIncomplete' };
  const rules = `${p.host}:${p.port}`;
  for (const part of ['persist:home', 'persist:toolbar']) {
    try {
      await session.fromPartition(part).setProxy({ proxyRules: rules, proxyBypassRules: '<local>' });
    } catch (e) {}
  }
  // v1.0.3 single-proxy: partisi akun dipasang per akun — hanya
  // vpnProxy===true yang berproxy, sisanya direct.
  for (let i = 0; i < MAX_ACCOUNTS; i++) {
    await applyProxyToPartition(i);
  }
  await applyProxyToChatgpt();
  vpnState = { mode: 'proxy', status: 'connected', ip: null, country: null, countryCode: null, detail: null, serverHost: `${p.host}:${p.port}`, fallbackCountry: null };
  broadcast();
  return { ok: true, vpn: vpnPublicState() };
}

async function clearProxy() {
  stopUrbanPoll();
  for (const part of proxyPartitions()) {
    try { await session.fromPartition(part).setProxy({ mode: 'system' }); } catch (e) {}
  }
  vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, fallbackCountry: null };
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
    else if (vpnState.mode === 'proxy' || vpnState.mode === 'urban') await clearProxy();
    settings.vpn.mode = 'off';
    saveSettings(settings);
    vpnState = { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, fallbackCountry: null };
    broadcast();
    return { ok: true, vpn: vpnPublicState() };
  }
  if (mode === 'urban') {
    if (vpnState.mode === 'openvpn') await disconnectOpenVpn();
    else if (vpnState.mode === 'warp') await disconnectWarp();
    settings.vpn.mode = 'urban';
    saveSettings(settings);
    const r = await applyUrban();
    startUrbanPoll();
    return r;
  }
  if (mode === 'openvpn') {
    if (vpnState.mode === 'proxy' || vpnState.mode === 'urban') await clearProxy();
    const r = await connectOpenVpn(countryCode);
    if (r.ok) {
      settings.vpn.mode = 'openvpn';
      saveSettings(settings);
    } else {
      // v1.0.0 vpn — BEGIN: RETENSI ERROR — jangan reset ke 'off' (itu
      // bug 2026-12-04: renderVpn menghapus teks error begitu status
      // jadi 'off', user tidak pernah tahu penyebab gagalnya). Status
      // dipertahankan 'error' + detail = errorKey, supaya teks error
      // tetap tampil. Dibatalkan user (Batalkan) BUKAN error -> 'off'.
      // Error dibersihkan saat percobaan konek berikutnya (connectOpenVpn
      // menandai connecting + detail null) atau saat Mati (cabang 'off').
      const cancelled = r.errorKey === 'vpnCancelled';
      vpnState = { mode: 'off', status: cancelled ? 'off' : 'error', ip: null, country: null, countryCode: null, detail: cancelled ? null : r.errorKey, serverHost: null, fallbackCountry: null };
      broadcast();
      // v1.0.0 vpn — END
    }
    return r;
  }
  if (mode === 'warp') {
    if (vpnState.mode === 'proxy' || vpnState.mode === 'urban') await clearProxy();
    const r = await connectWarp();
    if (r.ok) {
      settings.vpn.mode = 'warp';
      saveSettings(settings);
    } else {
      // v1.0.0 vpn — BEGIN: retensi error yang sama seperti OpenVPN
      // (connectWarp sendiri sudah menandai 'error', tapi cabang ini
      // dulu menimpanya kembali ke 'off' — lihat komentar di atas).
      const cancelled = r.errorKey === 'vpnCancelled';
      vpnState = { mode: 'off', status: cancelled ? 'off' : 'error', ip: null, country: null, countryCode: null, detail: cancelled ? null : r.errorKey, serverHost: null, fallbackCountry: null };
      broadcast();
      // v1.0.0 vpn — END
    }
    return r;
  }
  if (mode === 'proxy') {
    stopUrbanPoll();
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
    if (mode === 'urban') {
      await applyUrban();
      startUrbanPoll();
      return;
    }
    if (mode === 'proxy') {
      await applyProxy();
      return;
    }
    if (mode === 'warp') {
      if (await warpIsConnected()) {
        const ip = await checkPublicIp();
        vpnState = { mode: 'warp', status: 'connected', ip: ip.ip, country: ip.country, countryCode: ip.countryCode, detail: null, serverHost: null, fallbackCountry: null };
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
          fallbackCountry: null, // v1.0.0 vpn — restore tidak tahu negara fallback sebelumnya.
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
    } else if (settings.vpn && settings.vpn.mode === 'urban' && authInfo && authInfo.isProxy) {
      event.preventDefault();
      vpnState = { ...vpnState, mode: 'urban', status: 'error', detail: 'urbanAuthRequired' };
      broadcast();
      callback();
    }
  } catch (e) {}
});

// ---------- Ruang Kru: kirim pesan + relay otomatis ----------
// Pesan ditulis dari tab Ruang Kru. Relay otomatis langsung dicoba setelah
// pesan diposting dan juga berjalan tiap 15 menit sebagai cadangan untuk
// kiriman yang masih antre. v1.0.4: pengiriman dikerjakan di jendela
// offscreen per akun (lihat blok "relay lewat jendela OFFSCREEN"), bukan
// di tab akun; akun ber-PIN yang belum diverifikasi tetap dilewati. Pesan
// diantar ke chat yang terbuka di akun itu sebagai pesan user ber-tag
// "[Room — dari <pengirim>]: ...".
//
// muse.ai tidak punya API resmi untuk mengirim pesan dari luar, jadi
// relay memakai otomasi DOM + input native Electron. Status delivered
// hanya diberikan setelah composer kosong DAN pesan terbukti muncul di
// halaman (atau jumlah pesan user bertambah). Draft composer yang sudah
// terisi tidak pernah ditimpa. Halaman login/PIN/composer sibuk membuat
// kiriman tetap queued dengan alasan jelas, bukan failed. v1.0.4: balasan
// = pesan asisten tepat SETELAH pesan ber-tag itu (dicari lewat teksnya),
// ditunggu sampai selesai streaming, jadi atribusinya pasti.

const ROOM_RELAY_INTERVAL_MS = 15 * 60 * 1000;
let roomRelayRunning = false;
let roomRelayTimer = null;
let roomRelayKickTimer = null;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scheduleRoomRelay(delayMs) {
  if (!settings.room || settings.room.relayEnabled === false) return;
  if (roomRelayKickTimer) clearTimeout(roomRelayKickTimer);
  roomRelayKickTimer = setTimeout(() => {
    roomRelayKickTimer = null;
    if (roomRelayRunning) {
      scheduleRoomRelay(1000);
      return;
    }
    roomRelayTick().catch(() => {});
  }, Math.max(0, delayMs || 0));
}

function roomPost(fromSlot, target, text) {
  const acc = accounts.find(a => a.slot === Number(fromSlot));
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  const clean = String(text || '').trim();
  if (!clean) return { ok: false, errorKey: 'roomEmpty' };
  const tgt = target === 'all' ? 'all' : Number(target);
  if (tgt !== 'all') {
    const tAcc = accounts.find(a => a.slot === tgt);
    if (!tAcc) return { ok: false, errorKey: 'accountNotFound' };
    if (tgt === acc.slot) return { ok: false, errorKey: 'roomSelfTarget' };
  }
  const msg = roomStore.createRoomMessage({ fromSlot: acc.slot, fromName: acc.name, target: tgt, text: clean });
  roomStore.initDeliveries(msg, accounts);
  room.messages.push(msg);
  if (room.messages.length > roomStore.ROOM_MAX_MESSAGES) room.messages = room.messages.slice(-roomStore.ROOM_MAX_MESSAGES);
  saveRoom();
  broadcast();
  scheduleRoomRelay(250);
  return { ok: true, message: msg };
}

function roomPublic() {
  return {
    messages: room.messages,
    relayEnabled: !!(settings.room && settings.room.relayEnabled !== false),
    perAccount: { ...((settings.room && settings.room.perAccount) || {}) },
    maxRounds: roomMaxRounds(),
    working: roomWorking ? { ...roomWorking, name: (accounts.find(a => a.slot === roomWorking.slot) || {}).name || '' } : null,
    accounts: accounts.map(a => ({ slot: a.slot, name: a.name, color: a.color })),
  };
}

async function execRoomScript(view, script) {
  try {
    const raw = await view.webContents.executeJavaScript(script);
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (e) {
    return null;
  }
}

// ---------- v1.0.4: relay lewat jendela OFFSCREEN per akun ----------
// Temuan 2026-12-17 (diuji ke muse.ai asli): tab akun yang tidak tampil
// tidak pernah memuat riwayat chat ("Loading chat"), jadi relay lama tidak
// bisa membuktikan terkirim dan tidak pernah melihat balasan. Relay kini
// membuka jendela offscreen (tidak tampil di layar, tidak mencuri fokus)
// dengan partisi akun tujuan, mengetik + mengirim di sana, menunggu
// balasan sampai selesai, lalu menutup jendelanya. Satu akun satu waktu.
//
// Mode grup: setelah semua tujuan sebuah pesan membalas (atau tertahan),
// balasan dirangkum jadi satu pesan "Ruang Kru" ke SEMUA akun (putaran
// berikutnya), sampai batas putaran di Pengaturan Ruang Kru (0-2, default 1).
const ROOM_WORKER_READY_MS = 45000;
const ROOM_WORKER_SEND_CHECK_MS = 6000;
const ROOM_WORKER_REPLY_MS = 4 * 60 * 1000;
const ROOM_WORKER_REPLY_POLL_MS = 3000;
const ROOM_WORKER_REPLY_STABLE_READS = 3;
const ROOM_WORKER_LATE_REPLY_MS = 20000;
let roomCurrentWorker = null;
let roomWorking = null; // { slot, phase } untuk status di UI

function setRoomWorking(slot, phase) {
  roomWorking = slot === null ? null : { slot, phase };
  broadcast();
}

async function openRoomWorker(slot) {
  const partition = partitionFor(slot);
  wireSession(partition);
  // Tab akun belum pernah dibuka di run ini = proxy partisi belum disetel.
  if (!accountViews.has(slot)) {
    if (settings.vpn && settings.vpn.mode === 'proxy') await applyProxyToPartition(slot);
    else if (settings.vpn && settings.vpn.mode === 'urban') await applyUrbanToPartition(slot);
  }
  const w = new BrowserWindow({
    show: false,
    width: 1200,
    height: 900,
    skipTaskbar: true,
    webPreferences: {
      offscreen: true,
      partition,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });
  roomCurrentWorker = w;
  w.webContents.setFrameRate(4);
  w.webContents.setAudioMuted(true);
  w.webContents.setUserAgent(CHROME_UA);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.loadURL(MUSE_URL).catch(() => {});
  return w;
}

function closeRoomWorker(w) {
  try { if (w && !w.isDestroyed()) w.destroy(); } catch (e) {}
  if (roomCurrentWorker === w) roomCurrentWorker = null;
}

// Tunggu halaman siap: kolom chat ada + riwayat chat selesai dimuat.
async function waitWorkerReady(w, tagged) {
  const started = Date.now();
  let probe = null;
  while (Date.now() - started < ROOM_WORKER_READY_MS) {
    await sleep(1000);
    if (w.isDestroyed()) break;
    probe = await execRoomScript(w, roomStore.buildWorkerProbeScript(tagged));
    if (!probe || !probe.ok) continue;
    const elapsed = Date.now() - started;
    if (probe.host === 'muse.ai' && probe.composerFound && !probe.loading && (probe.itemCount > 0 || elapsed > 8000)) {
      return { ready: true, probe };
    }
    if (elapsed > 8000 && (probe.login || (probe.host && probe.host !== 'muse.ai'))) {
      return { ready: false, reason: 'waiting-login', probe };
    }
  }
  return { ready: false, reason: probe && probe.login ? 'waiting-login' : 'waiting-composer', probe };
}

// Terkirim = ada pesan user ber-tag BARU (id beda dari sebelum kirim) dan
// kolom chat kosong. Enter dulu; bila teks masih di kolom, klik tombol kirim.
async function workerSendAndVerify(w, tagged, beforeTaggedId) {
  const check = async () => {
    const started = Date.now();
    let p = null;
    while (Date.now() - started < ROOM_WORKER_SEND_CHECK_MS) {
      await sleep(500);
      if (w.isDestroyed()) return { ok: false, p };
      p = await execRoomScript(w, roomStore.buildWorkerProbeScript(tagged));
      if (p && p.taggedId && p.taggedId !== beforeTaggedId && !String(p.composerText || '').trim()) {
        return { ok: true, p };
      }
    }
    return { ok: false, p };
  };
  try {
    w.webContents.focus();
    w.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Enter' });
    w.webContents.sendInputEvent({ type: 'char', keyCode: '\r' });
    w.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Enter' });
  } catch (e) {}
  let r = await check();
  if (r.ok) return r;
  if (r.p && String(r.p.composerText || '').trim()) {
    await execRoomScript(w, roomStore.buildRelayClickSendScript());
    r = await check();
    if (r.ok) return r;
  }
  const empty = r.p && !String(r.p.composerText || '').trim();
  return { ok: false, reason: empty ? 'send-unverified' : 'send-failed' };
}

// Tunggu balasan untuk pesan ber-tag sampai selesai (tidak streaming dan
// teks sama pada beberapa pembacaan berturut-turut).
async function workerCaptureReply(w, tagged, maxMs) {
  const started = Date.now();
  let lastSig = '';
  let stable = 0;
  let lastText = '';
  while (Date.now() - started < maxMs) {
    await sleep(ROOM_WORKER_REPLY_POLL_MS);
    if (w.isDestroyed()) break;
    const r = await execRoomScript(w, roomStore.buildWorkerReplyScript(tagged));
    if (!r || !r.ok || !r.found) continue;
    const text = String(r.text || '');
    const sig = r.count + '|' + text;
    if (text && !r.busy && sig === lastSig) {
      stable++;
      if (stable >= ROOM_WORKER_REPLY_STABLE_READS - 1) return text;
    } else {
      stable = 0;
    }
    lastSig = sig;
    lastText = text;
  }
  return null;
}

function roomTaggedText(msg) {
  const senderName = msg.fromName || ('Akun ' + (msg.fromSlot + 1));
  return roomStore.roomTag(senderName, msg.text);
}

async function deliverRoomMessage(item) {
  const msg = item.message;
  const slot = item.slot;
  const acc = accounts.find(a => a.slot === slot);
  const save = () => { saveRoom(); broadcast(); };
  const wait = (reason) => {
    roomStore.markDelivery(msg, slot, 'queued', reason);
    save();
    return { status: 'waiting', reason };
  };
  const fail = (reason) => {
    roomStore.markDelivery(msg, slot, 'failed', reason);
    save();
    return { status: 'failed', reason };
  };
  if (!acc) return wait('waiting-composer');
  // Akun ber-PIN hanya dikirimi bila PIN-nya sudah dibuka di sesi ini.
  if (pinHas(acc) && !unlockedSlots.has(slot) && !accountViews.has(slot)) return wait('waiting-pin');

  const tagged = roomTaggedText(msg);
  const prev = msg.deliveries[String(slot)] || {};
  setRoomWorking(slot, 'opening');
  const w = await openRoomWorker(slot);
  try {
    const ready = await waitWorkerReady(w, tagged);
    if (!ready.ready) return wait(ready.reason);
    const probe = ready.probe;

    if (prev.error === 'send-unverified' && probe.taggedId) {
      // Percobaan sebelumnya ternyata sudah masuk chat: jangan kirim ulang.
      roomStore.markDelivery(msg, slot, 'delivered');
    } else {
      if (String(probe.composerText || '').trim()) return wait('composer-busy');
      setRoomWorking(slot, 'sending');
      await execRoomScript(w, roomStore.buildWorkerFocusScript());
      try { w.webContents.focus(); await w.webContents.insertText(tagged); } catch (e) {}
      await sleep(300);
      let p = await execRoomScript(w, roomStore.buildWorkerProbeScript(tagged));
      if (!p || String(p.composerText || '').trim() !== tagged.trim()) {
        await execRoomScript(w, roomStore.buildWorkerSetTextScript(tagged));
        await sleep(300);
        p = await execRoomScript(w, roomStore.buildWorkerProbeScript(tagged));
      }
      if (!p || String(p.composerText || '').trim() !== tagged.trim()) return fail('composer-set-failed');
      const sent = await workerSendAndVerify(w, tagged, probe.taggedId || '');
      if (!sent.ok) return fail(sent.reason);
      roomStore.markDelivery(msg, slot, 'delivered');
    }
    roomStore.setReplyState(msg, slot, 'waiting');
    save();

    setRoomWorking(slot, 'reply');
    const reply = await workerCaptureReply(w, tagged, ROOM_WORKER_REPLY_MS);
    if (reply && roomStore.applyReply(room, msg.id, slot, acc.name, reply)) {
      roomStore.setReplyState(msg, slot, 'done');
    } else if (!(msg.replySeen && msg.replySeen[String(slot)])) {
      roomStore.setReplyState(msg, slot, 'late');
    }
    save();
    return { status: 'delivered', replied: !!reply };
  } catch (e) {
    return fail('send-failed');
  } finally {
    closeRoomWorker(w);
    setRoomWorking(null);
  }
}

// Balasan yang belum tertangkap (aplikasi sempat ditutup / balasan lambat):
// buka sebentar, baca balasan yang sudah ada, tutup.
async function captureLateReply(item) {
  const msg = item.message;
  const slot = item.slot;
  const acc = accounts.find(a => a.slot === slot);
  if (!acc || (pinHas(acc) && !unlockedSlots.has(slot) && !accountViews.has(slot))) return false;
  const tagged = roomTaggedText(msg);
  setRoomWorking(slot, 'reply');
  const w = await openRoomWorker(slot);
  try {
    const ready = await waitWorkerReady(w, tagged);
    if (!ready.ready) return false;
    const reply = await workerCaptureReply(w, tagged, ROOM_WORKER_LATE_REPLY_MS);
    if (reply && roomStore.applyReply(room, msg.id, slot, acc.name, reply)) {
      roomStore.setReplyState(msg, slot, 'done');
      saveRoom();
      broadcast();
      return true;
    }
    if (!roomStore.deliverySettled(msg, slot)) {
      roomStore.setReplyState(msg, slot, 'late');
      saveRoom();
      broadcast();
    }
    return false;
  } catch (e) {
    return false;
  } finally {
    closeRoomWorker(w);
    setRoomWorking(null);
  }
}

function roomMaxRounds() {
  return roomStore.normalizeMaxRounds(settings.room && settings.room.maxRounds);
}

async function roomRelayTick() {
  if (roomRelayRunning) return { ok: false, errorKey: 'roomRelayBusy' };
  roomRelayRunning = true;
  const summary = {
    checked: 0,
    delivered: 0,
    failed: 0,
    skippedPin: 0,
    skippedWaiting: 0,
    skippedNoTab: 0,
    replies: 0,
    digests: 0,
  };
  try {
    const enabledFor = (slot) => roomRelayEnabledFor(slot);
    // Batas putaran juga membatasi berapa kali loop ini berulang.
    for (let pass = 0; pass <= roomStore.ROOM_MAX_ROUNDS + 1; pass++) {
      if (!settings.room || settings.room.relayEnabled === false) {
        return { ok: true, ...summary, relayOff: true };
      }
      const due = roomStore.selectDueDeliveries(room, accounts, enabledFor);
      for (const item of due) {
        if (!settings.room || settings.room.relayEnabled === false) break;
        summary.checked++;
        const result = await deliverRoomMessage(item);
        if (result.status === 'delivered') {
          summary.delivered++;
          if (result.replied) summary.replies++;
        } else if (result.status === 'failed') summary.failed++;
        else if (result.reason === 'waiting-pin') summary.skippedPin++;
        else summary.skippedWaiting++;
      }
      // Hanya di putaran pertama: balasan tertunda dari sebelumnya.
      if (pass === 0) {
        const pending = roomStore.selectPendingReplies(room, accounts, enabledFor)
          .filter((it) => !due.some((d) => d.message === it.message && d.slot === it.slot));
        for (const item of pending) {
          if (!settings.room || settings.room.relayEnabled === false) break;
          if (await captureLateReply(item)) summary.replies++;
        }
      }
      // Mode grup: rangkum balasan jadi pesan baru ke semua akun.
      const maxRounds = roomMaxRounds();
      let made = 0;
      for (const m of [...room.messages]) {
        if (roomStore.digestReady(m, accounts, maxRounds)) {
          roomStore.createDigest(room, m, accounts);
          made++;
        }
      }
      if (made) {
        if (room.messages.length > roomStore.ROOM_MAX_MESSAGES) room.messages = room.messages.slice(-roomStore.ROOM_MAX_MESSAGES);
        summary.digests += made;
        saveRoom();
        broadcast();
        continue; // antar rangkuman yang baru dibuat
      }
      break;
    }
    broadcast();
    return { ok: true, ...summary };
  } catch (e) {
    return { ok: false, errorKey: 'roomRelayFailed' };
  } finally {
    roomRelayRunning = false;
    setRoomWorking(null);
  }
}


// ---------- v0.3.3: Update in-place (tanpa logout, tanpa uninstall) ----------
// Alur: cek daftar rilis GitHub → cari asset Windows terbaru →
// download ke MuseCrew.new.exe di folder exe → tulis updater batch →
// jalankan batch lepas → app.quit(). Batch menunggu proses mati,
// memindahkan file baru menjadi MuseCrew.exe (nama stabil, supaya
// shortcut tetap jalan), menghapus exe lama + dirinya sendiri, lalu
// menjalankan MuseCrew.exe. Folder MuseBox-data + sesi login TIDAK
// disentuh sama sekali — akun yang sudah login tetap login.
// v1.0.0 rebrand — BEGIN: nama asset + nama stabil di atas sudah
// MuseCrew; pengecualian lompat 0.3.5 -> 1.0.0 didokumentasikan di
// UPDATE_ASSET_RE dan applyUpdate (rilis 1.0.0 wajib juga memakai
// nama MuseBox-1.0.0-Windows-Portable.exe; batch menghapus
// MuseBox.exe lama di folder exe).
// v1.0.0 rebrand — END
// Repo ini merilis Windows dan Android bergantian di tag build-N yang
// sama, jadi cek memakai daftar rilis (bukan /latest) dan mengambil
// rilis terbaru yang BERISI asset Windows.
// Tanpa dependensi baru (tanpa electron-updater).

const UPDATE_REPO = 'arazkahfi14/musebox';
const UPDATE_RELEASES_URL = 'https://api.github.com/repos/' + UPDATE_REPO + '/releases?per_page=10';
// v1.0.0 rebrand — BEGIN
// Nama asset baru: MuseCrew-*-Windows-Portable.exe. Updater 0.3.5 LAMA
// hanya memakai pola MuseBox-* — jadi rilis 1.0.0 di GitHub WAJIB juga
// mempublikasikan biner yang sama dengan nama
// MuseBox-1.0.0-Windows-Portable.exe, kalau tidak user 0.3.5 tidak
// akan pernah menemukan update ini (cek mereka tidak cocok dengan
// pola MuseCrew-*). Mulai 1.0.0, updater ini menerima KEDUA nama dan
// mengutamakan MuseCrew bila keduanya ada di satu rilis.
// v1.0.0 rebrand — END
const UPDATE_ASSET_RE = /^Muse(Crew|Box)-(\d+\.\d+\.\d+)-Windows-Portable\.exe$/i;
const UPDATE_NEW_NAME = 'MuseCrew.new.exe';
const UPDATE_TARGET_NAME = 'MuseCrew.exe'; // nama stabil hasil update
const UPDATE_BATCH_NAME = 'update-musecrew.bat';
// v1.0.0 rebrand — BEGIN: nama stabil exe lama (0.3.5) yang harus
// dihapus batch saat lompat ke MuseCrew.exe (lihat applyUpdate).
const UPDATE_OLD_TARGET_NAME = 'MuseBox.exe';
// v1.0.0 rebrand — END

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

// True bila aplikasi jalan dari .exe portable (bukan mode developer
// electron.exe) — updater hanya boleh jalan dari .exe asli.
// v1.0.0 rebrand — BEGIN: terima MuseCrew.exe (baru) DAN MuseBox.exe
// (lama) — setelah lompat 0.3.5 -> 1.0.0, exe yang jalan masih bernama
// MuseBox.exe sampai update berikutnya menggantinya jadi MuseCrew.exe.
// v1.0.0 rebrand — END
function isPortableExe() {
  try { return /^(MuseBox|MuseCrew)/i.test(path.basename(app.getPath('exe'))); } catch (e) { return false; }
}

// v1.0.0 rebrand — BEGIN
// Pilih asset Windows dari daftar rilis GitHub (terbaru dulu):
// rilis pertama yang berisi asset Windows menang; di dalam satu rilis,
// asset MuseCrew-* diutamakan atas MuseBox-* (keduanya berisi biner
// yang sama — MuseBox-* hanya dipublikasikan supaya updater 0.3.5 lama
// bisa menemukan rilis 1.0.0). Mengembalikan null bila tidak ada.
// Dipisah dari checkUpdate() supaya bisa diuji tanpa network.
// v1.0.0 rebrand — END
function pickUpdateAsset(releases) {
  for (const rel of (Array.isArray(releases) ? releases : [])) {
    if (!rel || rel.draft) continue;
    let fallback = null;
    for (const a of (rel.assets || [])) {
      const m = UPDATE_ASSET_RE.exec(a.name || '');
      if (!m) continue;
      const found = { version: m[2], url: a.browser_download_url, size: a.size || 0, name: a.name, htmlUrl: rel.html_url || ('https://github.com/' + UPDATE_REPO + '/releases') };
      if (String(m[1]).toLowerCase() === 'crew') return found;
      if (!fallback) fallback = found;
    }
    if (fallback) return fallback;
  }
  return null;
}

// Cek update: daftar rilis GitHub → rilis terbaru yang berisi asset
// Windows → bandingkan versinya dengan app.getVersion().
async function checkUpdate() {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    let r;
    try {
      r = await fetch(UPDATE_RELEASES_URL, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'MuseCrew' }, signal: ctrl.signal });
    } finally { clearTimeout(t); }
    if (!r.ok) return { ok: false, errorKey: 'updCheckFailed' };
    const releases = await r.json();
    // v1.0.0 rebrand — BEGIN: pemilihan asset dipindah ke
    // pickUpdateAsset() (terima MuseCrew-* dan MuseBox-*, utamakan
    // MuseCrew). Perilaku lain tidak berubah.
    const found = pickUpdateAsset(releases);
    // v1.0.0 rebrand — END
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
// tunggu PID aplikasi mati → pindahkan .new.exe menjadi MuseCrew.exe →
// hapus exe lama (bila namanya beda dengan target) → hapus batch
// sendiri → jalankan MuseCrew.exe.
// v1.0.0 rebrand — BEGIN: extraDelete = daftar file exe lama di folder
// exe yang ikut dihapus (dipakai untuk MuseBox.exe — nama stabil 0.3.5
// — saat lompat ke MuseCrew.exe; lihat applyUpdate). Tanpa ini, folder
// akan berisi DUA exe (MuseBox.exe lama + MuseCrew.exe baru) dan user
// bisa tidak sengaja menjalankan yang lama.
// v1.0.0 rebrand — END
function buildUpdaterBatch({ oldExePath, newExePath, targetPath, pid, extraDelete }) {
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
  // v1.0.0 rebrand — BEGIN
  for (const extra of (Array.isArray(extraDelete) ? extraDelete : [])) {
    if (extra && String(extra).toLowerCase() !== targetPath.toLowerCase()) {
      lines.push('if exist ' + q(extra) + ' del /F /Q ' + q(extra));
    }
  }
  // v1.0.0 rebrand — END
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
      r = await fetch(info.url, { headers: { Accept: 'application/octet-stream', 'User-Agent': 'MuseCrew' }, signal: ctrl.signal });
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
  // mengganti MuseCrew.exe di tempat yang sama.
  // v1.0.0 rebrand — BEGIN: lompat 0.3.5 -> 1.0.0 — exe yang sedang
  // jalan masih bernama MuseBox.exe (nama stabil 0.3.5; updater lama
  // menulis target MuseBox.exe, dan file itulah yang ada di folder exe
  // sekarang). Setelah update ini, nama stabil jadi MuseCrew.exe, jadi
  // batch HARUS menghapus MuseBox.exe di folder exe — kalau tidak,
  // folder berisi dua exe dan shortcut lama tetap menjalankan 0.3.5.
  // (Catatan jujur: lompat ini hanya terjadi bila rilis 1.0.0 juga
  // dipublikasikan sebagai MuseBox-1.0.0-Windows-Portable.exe — updater
  // 0.3.5 tidak akan menemukan asset bernama MuseCrew-*.)
  const oldExe = app.getPath('exe');
  const target = path.join(exeDir, UPDATE_TARGET_NAME);
  const oldStable = path.join(exeDir, UPDATE_OLD_TARGET_NAME);
  const extraDelete = [];
  try {
    if (fs.existsSync(oldStable) && oldStable.toLowerCase() !== target.toLowerCase()) extraDelete.push(oldStable);
  } catch (e) {}
  // v1.0.0 rebrand — END
  const batPath = path.join(exeDir, UPDATE_BATCH_NAME);
  try {
    fs.writeFileSync(batPath, buildUpdaterBatch({ oldExePath: oldExe, newExePath: newPath, targetPath: target, pid: process.pid, extraDelete }), 'utf8');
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
    // v1.0.0 (integrasi): ikut salin gambar avatar custom + riwayat Ruang
    // Kru — tanpa ini keduanya hilang saat "Cari data lama" (akun yang
    // avatarCustom-nya mengarah ke file yang hilang akan direset bersih
    // oleh normalizeAvatar, tapi gambarnya tidak kembali).
    const srcAvatars = path.join(src, 'avatars');
    if (fs.existsSync(srcAvatars)) copyDirRecursive(srcAvatars, path.join(dest, 'avatars'));
    const srcRoom = path.join(src, 'room.json');
    if (fs.existsSync(srcRoom)) fs.copyFileSync(srcRoom, path.join(dest, 'room.json'));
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

// ---------- v1.0.3: kuota manual per akun ----------
// Input manual sisa kuota mingguan (%) dari kartu, untuk akun yang
// kuota observer-nya belum/tidak terbaca. Disimpan di accounts.json
// sebagai acc.quotaManual = { remainingPercent, at }. Renderer
// (smart switch + bar) memakai nilai manual hanya bila `at` lebih
// baru dari quotaAt observer; kosongkan (null) = kembali otomatis.
function setQuotaManual(slot, remainingPercent) {
  const acc = accounts.find(a => a.slot === slot);
  if (!acc) return { ok: false, errorKey: 'accountNotFound' };
  if (remainingPercent === null || remainingPercent === undefined || remainingPercent === '') {
    delete acc.quotaManual;
  } else {
    const v = Number(remainingPercent);
    if (!Number.isFinite(v) || v < 0 || v > 100) return { ok: false, errorKey: 'quotaManualInvalid' };
    acc.quotaManual = { remainingPercent: Math.round(v * 10) / 10, at: Date.now() };
  }
  saveAccounts(accounts);
  broadcast();
  return { ok: true, account: pinPublic(acc) };
}

// ---------- v1.0.3: notebook bersama ----------
// Satu file markdown lokal (notebook.md di folder data) untuk catatan
// bersama kru. Teks apa adanya — tanpa render markdown kompleks.
const notebookPath = () => path.join(app.getPath('userData'), 'notebook.md');
const NOTEBOOK_MAX_CHARS = 1000000;

function getNotebook() {
  try {
    return { ok: true, text: fs.readFileSync(notebookPath(), 'utf8') };
  } catch (e) {
    return { ok: true, text: '' }; // belum ada file = notebook kosong
  }
}

function setNotebook(text) {
  const clean = String(text == null ? '' : text).slice(0, NOTEBOOK_MAX_CHARS);
  try {
    fs.mkdirSync(path.dirname(notebookPath()), { recursive: true });
    fs.writeFileSync(notebookPath(), clean, 'utf8');
    return { ok: true, savedAt: Date.now() };
  } catch (e) {
    return { ok: false, errorKey: 'notebookFailed' };
  }
}

// ---------- v1.0.3: backup konfigurasi terenkripsi berpassword ----------
// Isi HANYA konfigurasi: accounts (tanpa pinEnc/pinPlain/email lama),
// settings (tanpa password proxy), notebook, room settings.
// TANPA cookie/sesi partisi — login tidak ikut berpindah.
// Enkripsi AES-256-GCM, kunci dari password via scrypt (crypto
// bawaan Node). Password diminta modal renderer, tidak pernah
// disimpan. Format file JSON:
//   { magic, version, salt, iv, tag, data }  (salt/iv/tag/data base64)
// v1.0.3 backup-crypto — BEGIN (murni, dites di test-v103.js)
const BACKUP_MAGIC = 'MUSECREW-BACKUP';
const BACKUP_VERSION = 1;

function encryptBackupPayload(payload, password) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(String(password), salt, 32, { N: 16384, r: 8, p: 1 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return {
    magic: BACKUP_MAGIC,
    version: BACKUP_VERSION,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

// Mengembalikan payload, atau null bila magic/versi tidak cocok,
// file rusak, atau password salah (tag GCM gagal diverifikasi).
function decryptBackupFile(fileObj, password) {
  try {
    if (!fileObj || fileObj.magic !== BACKUP_MAGIC || fileObj.version !== BACKUP_VERSION) return null;
    const salt = Buffer.from(String(fileObj.salt || ''), 'base64');
    const iv = Buffer.from(String(fileObj.iv || ''), 'base64');
    const tag = Buffer.from(String(fileObj.tag || ''), 'base64');
    const data = Buffer.from(String(fileObj.data || ''), 'base64');
    if (!salt.length || !iv.length || !tag.length || !data.length) return null;
    const key = crypto.scryptSync(String(password), salt, 32, { N: 16384, r: 8, p: 1 });
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    const payload = JSON.parse(plain);
    return (payload && typeof payload === 'object') ? payload : null;
  } catch (e) {
    return null;
  }
}
// v1.0.3 backup-crypto — END

function backupPayload() {
  const vpn = settings.vpn || defaultVpnSettings();
  const proxy = vpn.proxy || {};
  return {
    app: 'MuseCrew',
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    accounts: accounts.map(a => {
      const out = { ...a };
      delete out.pinEnc;
      delete out.pinPlain;
      delete out.email; // field lama, tidak dipakai — tidak ikut backup
      return out;
    }),
    settings: {
      language: settings.language,
      chatgptVpn: settings.chatgptVpn === true,
      vpn: {
        mode: vpn.mode || 'off',
        country: vpn.country || 'US',
        // Password proxy TIDAK ikut backup (passwordEnc/passwordPlain).
        proxy: { host: proxy.host || '', port: proxy.port || '', username: proxy.username || '' },
      },
      room: { ...(settings.room || defaultRoomSettings()) },
    },
    notebook: getNotebook().text,
    room: { ...(settings.room || defaultRoomSettings()) },
  };
}

async function exportBackup(password) {
  if (typeof password !== 'string' || password.length < 4) {
    return { ok: false, errorKey: 'backupPasswordTooShort' };
  }
  const stamp = new Date().toISOString().slice(0, 10);
  const opts = {
    title: 'Export backup MuseCrew',
    defaultPath: `musecrew-backup-${stamp}.json`,
    filters: [{ name: 'MuseCrew backup', extensions: ['json'] }],
  };
  let picked;
  try {
    picked = win ? await dialog.showSaveDialog(win, opts) : await dialog.showSaveDialog(opts);
  } catch (e) { return { ok: false, errorKey: 'backupFailed' }; }
  if (!picked || picked.canceled || !picked.filePath) return { ok: false, cancelled: true };
  try {
    const fileObj = encryptBackupPayload(backupPayload(), password);
    fs.writeFileSync(picked.filePath, JSON.stringify(fileObj, null, 2), 'utf8');
    return { ok: true, path: picked.filePath };
  } catch (e) {
    return { ok: false, errorKey: 'backupFailed' };
  }
}

// Sanitasi akun hasil import: whitelist field konfigurasi saja
// (PIN/email/field asing dibuang), slot unik 0..MAX-1, dan aturan
// single-proxy ditegakkan (hanya vpnProxy=true pertama yang hidup).
function sanitizeImportedAccounts(list) {
  const out = [];
  const usedSlots = new Set();
  let proxyTaken = false;
  for (const raw of Array.isArray(list) ? list : []) {
    if (!raw || typeof raw !== 'object') continue;
    const slot = Number(raw.slot);
    if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_ACCOUNTS || usedSlots.has(slot)) continue;
    usedSlots.add(slot);
    const name = String(raw.name || '').trim().slice(0, 24) || `Akun ${slot + 1}`;
    let vpnProxy = raw.vpnProxy === true && !proxyTaken;
    if (vpnProxy) proxyTaken = true;
    const acc = {
      slot,
      name,
      jobdesk: String(raw.jobdesk || '').trim().slice(0, 120),
      vpnProxy,
      color: typeof raw.color === 'string' && raw.color ? raw.color : colorForName(name),
      avatar: typeof raw.avatar === 'string' ? raw.avatar : '',
      avatarCustom: typeof raw.avatarCustom === 'string' ? raw.avatarCustom : '',
      createdAt: Number(raw.createdAt) || Date.now(),
      lastOpened: Number(raw.lastOpened) || null,
    };
    const qm = raw.quotaManual;
    if (qm && Number.isFinite(Number(qm.remainingPercent))
      && Number(qm.remainingPercent) >= 0 && Number(qm.remainingPercent) <= 100) {
      acc.quotaManual = { remainingPercent: Number(qm.remainingPercent), at: Number(qm.at) || Date.now() };
    }
    normalizeAvatar(acc); // avatarCustom yang filenya tidak ada dibersihkan
    out.push(acc);
  }
  return out;
}

async function importBackup(password) {
  if (typeof password !== 'string' || !password) {
    return { ok: false, errorKey: 'backupPasswordTooShort' };
  }
  const opts = {
    title: 'Import backup MuseCrew',
    properties: ['openFile'],
    filters: [{ name: 'MuseCrew backup', extensions: ['json'] }],
  };
  let picked;
  try {
    picked = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
  } catch (e) { return { ok: false, errorKey: 'backupFailed' }; }
  if (!picked || picked.canceled || !picked.filePaths || !picked.filePaths.length) {
    return { ok: false, cancelled: true };
  }
  let fileObj = null;
  try {
    fileObj = JSON.parse(fs.readFileSync(picked.filePaths[0], 'utf8'));
  } catch (e) { return { ok: false, errorKey: 'backupInvalidFile' }; }
  if (!fileObj || fileObj.magic !== BACKUP_MAGIC || fileObj.version !== BACKUP_VERSION) {
    return { ok: false, errorKey: 'backupInvalidFile' };
  }
  const payload = decryptBackupFile(fileObj, password);
  if (!payload || !Array.isArray(payload.accounts) || !payload.settings || typeof payload.settings !== 'object') {
    return { ok: false, errorKey: 'backupWrongPassword' };
  }

  // Ganti konfigurasi; sesi partisi (cookie/login) TIDAK disentuh.
  accounts = sanitizeImportedAccounts(payload.accounts);
  const anyProxyAccount = accounts.some(a => a.vpnProxy === true);
  const imp = payload.settings;
  const impVpn = (imp.vpn && typeof imp.vpn === 'object') ? imp.vpn : {};
  const impProxy = (impVpn.proxy && typeof impVpn.proxy === 'object') ? impVpn.proxy : {};
  const localProxy = (settings.vpn && settings.vpn.proxy) || {};
  const roomSettings = (payload.room && typeof payload.room === 'object')
    ? payload.room
    : ((imp.room && typeof imp.room === 'object') ? imp.room : defaultRoomSettings());
  settings = {
    language: imp.language === 'en' ? 'en' : 'id',
    // Single-proxy: akun berproxy menang, ChatGPT mati.
    chatgptVpn: !anyProxyAccount && imp.chatgptVpn === true,
    v103SingleProxyMigrated: true, // config import sudah single-proxy
    vpn: {
      mode: ['off', 'openvpn', 'warp', 'proxy', 'urban'].includes(impVpn.mode) ? impVpn.mode : 'off',
      country: String(impVpn.country || 'US').slice(0, 8),
      proxy: {
        host: String(impProxy.host || '').trim(),
        port: String(impProxy.port || '').trim(),
        username: String(impProxy.username || '').trim(),
        // Password proxy tidak ada di backup — pertahankan yang lokal
        // supaya proxy yang sudah terpasang tidak kehilangan password.
        passwordEnc: localProxy.passwordEnc || '',
        passwordPlain: localProxy.passwordPlain || '',
      },
    },
    room: {
      relayEnabled: roomSettings.relayEnabled !== false,
      perAccount: { ...((roomSettings.perAccount && typeof roomSettings.perAccount === 'object') ? roomSettings.perAccount : {}) },
    },
  };
  saveAccounts(accounts);
  saveSettings(settings);
  setNotebook(typeof payload.notebook === 'string' ? payload.notebook : '');
  unlockedSlots.clear(); // PIN tidak ikut backup — status buka lama tidak berlaku
  await reapplyPerAccountProxy();
  broadcast();
  return { ok: true, imported: accounts.length };
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    // v1.0.0 rebrand — BEGIN: latar krem (bukan gelap) supaya jendela
    // tidak berkedip gelap sebelum home.html dimuat; judul + ikon baru.
    backgroundColor: '#FAF4DF',
    title: 'MuseCrew',
    icon: path.join(__dirname, 'build', 'icon.png'),
    // v1.0.0 rebrand — END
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

  // v1.0.0 room — BEGIN: view Room terpisah DIHAPUS (room.html tidak
  // ada) — Room adalah seksi di home.html yang dimuat homeView di atas.
  // v1.0.0 room — END

  win.on('resize', layout);
  win.on('closed', () => {
    win = null;
    // v1.0.4: jendela relay offscreen ikut ditutup supaya aplikasi benar-benar keluar.
    closeRoomWorker(roomCurrentWorker);
  });

  layout();
}

// Aksi navigasi pada view akun aktif (back/forward/reload/home).
// Dipulihkan v0.3.0-fix: tombol nav di toolbar + handler IPC 'muse:nav'
// sempat terbuang saat penulisan ulang; fungsi aslinya bernama nav.
function nav(action) {
  const view = active === 'chatgpt' ? chatgptView
    : (active === 'home' || active === 'room') ? null : accountViews.get(active);
  if (!view) return { ok: false };
  const wc = view.webContents;
  if (action === 'back' && wc.canGoBack()) wc.goBack();
  else if (action === 'forward' && wc.canGoForward()) wc.goForward();
  else if (action === 'reload') wc.reload();
  else if (action === 'home') wc.loadURL(active === 'chatgpt' ? CHATGPT_URL : MUSE_URL);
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
  // Ruang Kru: relay langsung setelah post, tick awal untuk antrean lama,
  // lalu cadangan berkala tiap 15 menit.
  scheduleRoomRelay(10000);
  roomRelayTimer = setInterval(() => { roomRelayTick().catch(() => {}); }, ROOM_RELAY_INTERVAL_MS);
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
ipcMain.handle('muse:set-avatar', (_e, slot, avatar) => setAvatar(slot, avatar)); // v1.0.0 avatar: chibi Mugiwara
ipcMain.handle('muse:set-custom-avatar', (_e, slot) => setCustomAvatar(slot)); // v1.0.0 avatar: upload sendiri (dialog di main)
ipcMain.handle('muse:remove-custom-avatar', (_e, slot) => removeCustomAvatar(slot)); // v1.0.0 avatar
ipcMain.handle('muse:custom-avatar-data', (_e, slot) => customAvatarDataUrl(slot)); // v1.0.0 avatar: data URL untuk renderer
ipcMain.handle('muse:refresh-quota', (_e, slot) => refreshQuota(slot));
ipcMain.handle('muse:go-home', () => { showHome(); return { ok: true }; });
ipcMain.handle('muse:go-chatgpt', () => showChatgpt());
ipcMain.handle('muse:set-chatgpt-vpn', (_e, enabled) => setChatgptVpn(enabled));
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
  const r = await dialog.showMessageBox(win, { type: 'question', buttons: labels, defaultId: 0, cancelId: 0, title: 'MuseCrew', message });
  return r.response === 1;
});

// v0.3.0: VPN.
ipcMain.handle('muse:vpn-get-status', () => ({ ok: true, vpn: vpnPublicState() }));
// v1.0.0 accounts — BEGIN: toggle VPN (proxy) per akun.
ipcMain.handle('muse:set-account-vpn', (_e, slot, enabled) => setAccountVpn(slot, enabled));
// v1.0.0 accounts — END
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
  const ip = await checkPublicIpForMode();
  if (ip && ip.ip && (settings.vpn.mode === 'urban' || settings.vpn.mode === 'proxy')) {
    vpnState = { ...vpnState, ip: ip.ip, country: ip.country || vpnState.country, countryCode: ip.countryCode || vpnState.countryCode };
    broadcast();
  }
  return { ok: true, ...ip };
});
ipcMain.handle('muse:vpn-open-urban', () => openUrbanExtension());
ipcMain.handle('muse:vpn-open-proton', () => openProtonApp());

// Ruang Kru.
ipcMain.handle('muse:go-room', () => showRoom());
ipcMain.handle('muse:room-get', () => ({ ok: true, room: roomPublic() }));
ipcMain.handle('muse:room-post', (_e, fromSlot, target, text) => roomPost(fromSlot, target, text));
ipcMain.handle('muse:room-clear', () => {
  room = { version: 1, messages: [] };
  saveRoom();
  broadcast();
  return { ok: true };
});
ipcMain.handle('muse:room-copy', (_e, text) => {
  try { clipboard.writeText(String(text || '')); return { ok: true }; } catch (e) { return { ok: false, errorKey: 'roomCopyFailed' }; }
});
ipcMain.handle('muse:room-relay-now', () => roomRelayTick());
ipcMain.handle('muse:room-relay-toggle', (_e, enabled) => {
  if (!settings.room) settings.room = { relayEnabled: true, perAccount: {} };
  settings.room.relayEnabled = !!enabled;
  saveSettings(settings);
  broadcast();
  if (settings.room.relayEnabled) scheduleRoomRelay(250);
  return { ok: true, relayEnabled: settings.room.relayEnabled };
});
ipcMain.handle('muse:room-relay-account', (_e, slot, enabled) => {
  if (!settings.room) settings.room = { relayEnabled: true, perAccount: {} };
  settings.room.perAccount[String(Number(slot))] = !!enabled;
  saveSettings(settings);
  broadcast();
  if (enabled) scheduleRoomRelay(250);
  return { ok: true };
});
ipcMain.handle('muse:room-max-rounds', (_e, value) => {
  if (!settings.room) settings.room = defaultRoomSettings();
  settings.room.maxRounds = roomStore.normalizeMaxRounds(value);
  saveSettings(settings);
  broadcast();
  scheduleRoomRelay(250);
  return { ok: true, maxRounds: settings.room.maxRounds };
});
ipcMain.handle('muse:room-retry', async (_e, messageId) => {
  const n = roomStore.resetFailedDeliveries(room, messageId);
  if (n > 0) { saveRoom(); broadcast(); }
  const relay = n > 0 ? await roomRelayTick() : null;
  return { ok: true, retried: n, relay };
});

// v0.3.3: PIN pengunci per akun (verifikasi HANYA di main).
ipcMain.handle('muse:set-pin', (_e, slot, pin, pinBy) => setPin(slot, pin, pinBy));
ipcMain.handle('muse:change-pin', (_e, slot, oldPin, newPin, pinBy) => changePin(slot, oldPin, newPin, pinBy));
ipcMain.handle('muse:remove-pin', (_e, slot, pin) => removePin(slot, pin));
ipcMain.handle('muse:verify-pin', (_e, slot, pin) => verifyPin(slot, pin));

// v1.0.3: kuota manual + notebook bersama + backup terenkripsi.
ipcMain.handle('muse:set-quota-manual', (_e, slot, remainingPercent) => setQuotaManual(slot, remainingPercent));
ipcMain.handle('muse:notebook-get', () => getNotebook());
ipcMain.handle('muse:notebook-set', (_e, text) => setNotebook(text));
ipcMain.handle('muse:backup-export', (_e, password) => exportBackup(password));
ipcMain.handle('muse:backup-import', (_e, password) => importBackup(password));

// v0.3.3: update in-place + impor data lama + restart.
ipcMain.handle('muse:check-update', () => checkUpdate());
ipcMain.handle('muse:apply-update', () => applyUpdate());
ipcMain.handle('muse:import-old-data', () => importOldData());
ipcMain.handle('muse:restart', () => { app.relaunch(); app.quit(); return { ok: true }; });