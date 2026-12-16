# Changelog MuseCrew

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
