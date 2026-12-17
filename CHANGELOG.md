# Changelog MuseCrew

## v1.0.4 (Windows) — 2026-12-17

Ruang Kru diperbaiki supaya benar-benar jadi grup.

- **Relay di jendela tersembunyi per akun.** Tab akun yang tidak tampil
  tidak pernah memuat riwayat chat muse.ai, jadi relay lama tidak bisa
  membuktikan terkirim dan tidak pernah melihat balasan. Kini relay
  membuka jendela offscreen (tidak tampil, tidak mencuri fokus) dengan
  sesi akun tujuan, lalu menutupnya lagi. Satu akun satu waktu.
- **Penanda halaman sesuai muse.ai sekarang** (`data-message-item`,
  `data-message-role`, `data-hatch-assistant-message-body`, `aria-busy`).
  Perbaikan bug lama: regex `\s` di skrip halaman tertulis `s`, sehingga
  cek "pesan terbukti masuk chat" sering meleset.
- **Balasan ditunggu sampai selesai** (tidak sedang mengetik + teks stabil,
  maks 4 menit) dan dipastikan milik pesan ber-tag itu. Balasan yang belum
  terbaca dicoba lagi di relay berikutnya (maks 6 jam).
- **Mode grup:** setelah semua tujuan membalas (atau tertahan login/PIN),
  balasan dirangkum jadi satu pesan "Ruang Kru" ke semua akun. Pesan
  langsung ke satu akun: balasannya diteruskan ke pengirim. Batas putaran
  di tab Ruang Kru: Mati / 1 (bawaan) / 2.
- **Deteksi logout** tidak lagi salah kena kata "masuk"; akun logout
  ditandai "menunggu login".
## v1.0.3 (Windows) — 2026-12-17

Adaptasi pola UX dari bongkar Diehao （叠号 v0.8.0), tanpa protokol privat,
impor cookie, auto-approval, atau computer use.

- **Urban/Proxy hanya satu akun.** Bawaan semua mati; migrasi sekali jalan
  mematikan semua toggle lama (termasuk tab ChatGPT) pada jalan pertama
  v1.0.3. Mengaktifkan satu akun otomatis mematikan yang lain. Ini
  memperbaiki risiko v1.0.2 (akun lama bawaannya semua `Urban: Aktif`).
- **Kuota ringkas + Smart switch.** Bar sisa kuota di tiap kartu, tombol
  Smart switch membuka akun sisa kuota tertinggi, dan sisa kuota bisa
  diisi manual per akun (klik baris/bar kuota) bila data otomatis kosong.
- **Shortcut + sortir.** Ctrl+1..9 membuka akun urutan tampil; akun bisa
  disortir per slot, kuota tertinggi, nama, atau terakhir dibuka.
- **Notebook bersama** antar akun (`notebook.md` di folder data).
- **Backup terenkripsi lokal** berpassword (AES-256-GCM + scrypt) untuk
  konfigurasi akun/pengaturan/notebook — tanpa cookie/sesi login dan
  tanpa PIN/password proxy.
- Ditunda ke v1.0.4: Ruang Kru @mention/mode review.

## v1.0.2 (Windows) — 2026-12-07

Mode Urban per akun (sinkron proxy ekstensi Urban VPN di Chrome/Edge),
relay Ruang Kru langsung + verifikasi terkirim, Home menampilkan hari/jam
reset kuota, tab khusus ChatGPT bersesi terpisah.
