// Unit test kecil v1.0.3 — jalankan: node windows/test-v103.js
// Menguji logika MURNI yang sama dengan yang dipakai aplikasi:
// blok bertanda di main.js (single-proxy + backup crypto) dan
// renderer/home.js (skor kuota/smart switch) diekstrak lalu dieval,
// jadi test ini gagal bila logika aslinya berubah/rusak.
'use strict';
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function extract(file, beginMarker, endMarker) {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const a = src.indexOf(beginMarker);
  const b = src.indexOf(endMarker);
  assert(a >= 0 && b > a, `marker tidak ditemukan di ${file}: ${beginMarker}`);
  return src.slice(a + beginMarker.length, b);
}

// --- single-proxy (main.js) ---
const singleProxySrc = extract(
  'main.js',
  '// v1.0.3 single-proxy — BEGIN (logika murni, dites di test-v103.js):',
  '// v1.0.3 single-proxy — END',
);
// eslint-disable-next-line no-eval
const applySingleProxyChoice = eval(singleProxySrc + '\napplySingleProxyChoice;');

{
  // Migrasi: semua mati.
  const list = [{ slot: 0, vpnProxy: true }, { slot: 1, vpnProxy: true }, { slot: 2 }];
  assert.strictEqual(applySingleProxyChoice(list, null), true);
  assert.deepStrictEqual(list.map(a => a.vpnProxy), [false, false, false]);
  // Nyalakan slot 1: hanya dia yang hidup.
  applySingleProxyChoice(list, 1);
  assert.deepStrictEqual(list.map(a => a.vpnProxy), [false, true, false]);
  // Pindah ke slot 0: slot 1 otomatis mati.
  applySingleProxyChoice(list, 0);
  assert.deepStrictEqual(list.map(a => a.vpnProxy), [true, false, false]);
  // ChatGPT menyala = semua akun mati; tidak ada perubahan bila sudah mati.
  applySingleProxyChoice(list, null);
  assert.strictEqual(applySingleProxyChoice(list, null), false);
  console.log('ok - single-proxy');
}

// --- backup crypto (main.js) ---
const backupSrc = extract(
  'main.js',
  '// v1.0.3 backup-crypto — BEGIN (murni, dites di test-v103.js)',
  '// v1.0.3 backup-crypto — END',
);
// eslint-disable-next-line no-eval
const { encryptBackupPayload, decryptBackupFile } = eval(
  backupSrc + '\n({ encryptBackupPayload, decryptBackupFile });',
);

{
  const payload = {
    app: 'MuseCrew',
    accounts: [{ slot: 0, name: 'Luffy', vpnProxy: true }],
    settings: { language: 'id', chatgptVpn: false },
    notebook: '# catatan\nisi notebook',
    room: { relayEnabled: true, perAccount: {} },
  };
  const fileObj = encryptBackupPayload(payload, 'password-rahasia');
  assert.strictEqual(fileObj.magic, 'MUSECREW-BACKUP');
  assert.strictEqual(fileObj.version, 1);
  for (const k of ['salt', 'iv', 'tag', 'data']) {
    assert.strictEqual(typeof fileObj[k], 'string', k);
    assert(Buffer.from(fileObj[k], 'base64').length > 0, k);
  }
  // Roundtrip password benar.
  assert.deepStrictEqual(decryptBackupFile(fileObj, 'password-rahasia'), payload);
  // Password salah -> null (tag GCM gagal).
  assert.strictEqual(decryptBackupFile(fileObj, 'password-salah'), null);
  // Magic salah / file rusak -> null.
  assert.strictEqual(decryptBackupFile({ ...fileObj, magic: 'LAIN' }, 'password-rahasia'), null);
  assert.strictEqual(decryptBackupFile(null, 'password-rahasia'), null);
  const tampered = { ...fileObj, data: Buffer.from('rusak').toString('base64') };
  assert.strictEqual(decryptBackupFile(tampered, 'password-rahasia'), null);
  // Dua export payload sama -> ciphertext beda (salt/iv acak).
  const again = encryptBackupPayload(payload, 'password-rahasia');
  assert.notStrictEqual(again.data, fileObj.data);
  console.log('ok - backup crypto roundtrip + password salah');
}

// --- skor kuota / smart switch (renderer/home.js) ---
const quotaSrc = extract(
  path.join('renderer', 'home.js'),
  '// v1.0.3 quota-score — BEGIN (logika murni, dites di test-v103.js):',
  '// v1.0.3 quota-score — END',
);
// eslint-disable-next-line no-eval
const { quotaRemaining, quotaScore, bestQuotaAccount } = eval(
  quotaSrc + '\n({ quotaRemaining, quotaScore, bestQuotaAccount });',
);

{
  const auto = { slot: 0, quota: { weeklyUsedPercent: 30, additionalUsedPercent: 50 }, quotaAt: 1000 };
  assert.deepStrictEqual(quotaRemaining(auto), { remaining: 70, source: 'auto', additionalRemaining: 50 });
  assert.strictEqual(quotaScore(auto), 70 + 10); // bonus 0,2 x 50

  // Manual lebih baru dari quotaAt -> menang.
  const manualNew = { ...auto, slot: 5, quotaManual: { remainingPercent: 95, at: 2000 } };
  assert.strictEqual(quotaRemaining(manualNew).source, 'manual');
  assert.strictEqual(quotaRemaining(manualNew).remaining, 95);
  // Manual lebih lama dari quotaAt -> data otomatis yang dipakai.
  const manualOld = { ...auto, quotaManual: { remainingPercent: 95, at: 500 } };
  assert.strictEqual(quotaRemaining(manualOld).source, 'auto');
  // Manual tanpa data observer sama sekali -> tetap dipakai.
  const manualOnly = { slot: 1, quotaManual: { remainingPercent: 40, at: 2000 } };
  assert.strictEqual(quotaScore(manualOnly), 40);
  // Tanpa data apa pun -> null (diabaikan smart switch).
  assert.strictEqual(quotaRemaining({ slot: 2 }), null);
  assert.strictEqual(quotaScore({ slot: 2, quota: { weeklyUsedPercent: -1 } }), null);
  // Bonus tambahan dibatasi +20.
  const full = { slot: 3, quota: { weeklyUsedPercent: 0, additionalUsedPercent: 0 }, quotaAt: 1 };
  assert.strictEqual(quotaScore(full), 120);
  // Best = skor tertinggi; tanpa data dilewati; semua kosong -> null.
  assert.strictEqual(bestQuotaAccount([{ slot: 9 }, auto, manualNew]).slot, 5);
  assert.strictEqual(bestQuotaAccount([{ slot: 9 }, { slot: 10 }]), null);
  console.log('ok - quota score / smart switch');
}

console.log('SEMUA TEST v1.0.3 LULUS');
