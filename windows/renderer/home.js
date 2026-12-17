let state = { accounts: [], openSlots: [], active: 'home', settings: { language: 'id', chatgptVpn: false }, version: '1.0.3', dataDir: '', portable: true, update: { checked: false, hasUpdate: false }, vpn: { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, step: null, selectedCountry: 'US', countries: [], proxyHost: '', proxyPort: '', proxyUsername: '', proxyHasPassword: false, fallbackCountry: null, urbanInstalled: false, urbanConnected: false, urbanBrowser: null, urbanEndpoint: null } };

// v1.0.0 avatar — BEGIN
// Daftar avatar chibi Mugiwara — HARUS sama dengan MUGIWARA_AVATARS /
// MUGIWARA_NAMES di main.js. Nama tampil sama di semua bahasa (nama anggota
// tidak diterjemahkan).
const MUGIWARA_AVATARS = ['luffy', 'zoro', 'nami', 'usopp', 'sanji', 'chopper', 'robin', 'franky', 'brook', 'jinbe'];
const MUGIWARA_NAMES = { luffy: 'Luffy', zoro: 'Zoro', nami: 'Nami', usopp: 'Usopp', sanji: 'Sanji', chopper: 'Chopper', robin: 'Robin', franky: 'Franky', brook: 'Brook', jinbe: 'Jinbe' };

// Cache gambar custom per slot: slot -> data URL ('' = gagal dimuat / tidak
// ada). Dihapus saat custom di-upload/diganti/dihapus supaya tidak basi.
const customAvatarCache = new Map();
// v1.0.0 avatar — END

const grid = document.getElementById('grid');

const countEl = document.getElementById('count');

const errEl = document.getElementById('error');

const addForm = document.getElementById('add-form');

const addName = document.getElementById('add-name');
const addJobdesk = document.getElementById('add-jobdesk');

const lang = () => (state.settings && state.settings.language) || 'id';

const L = (key, ...args) => t(lang(), key, ...args);

function relTime(ts) {
  if (!ts) return L('neverOpened');
  const d = Date.now() - ts;
  if (d < 60 * 1000) return L('justOpened');
  if (d < 60 * 60 * 1000) return L('minAgo', Math.floor(d / 60000));
  if (d < 24 * 60 * 60 * 1000) return L('hoursAgo', Math.floor(d / 3600000));
  return new Date(ts).toLocaleDateString(L('dateLocale'), { day: 'numeric', month: 'short' });
}

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function trimPct(v) {
  if (v === Math.floor(v)) return String(v);
  return String(Math.round(v * 10) / 10);
}

// v0.3.0: satu baris kuota ringkas, contoh:
// "Pro • Mingguan 42% • reset 7 Des • Tambahan 10% terpakai • Approval (2) • sync 21.30"
function formatResetAt(q) {
  const at = Number(q && q.weeklyResetAt);
  if (Number.isFinite(at) && at > 0) {
    try {
      return new Date(at).toLocaleString(L('dateLocale'), {
        weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
      });
    } catch (e) {}
  }
  return (q && q.weeklyResetText) || '';
}

function formatQuota(acc) {
  const q = acc.quota;
  if (!q) return '';
  const parts = [];
  if (q.planName) parts.push(q.planName);
  if (typeof q.weeklyUsedPercent === 'number' && q.weeklyUsedPercent >= 0) {
    let w = L('quotaWeekly') + ' ' + trimPct(q.weeklyUsedPercent) + '%';
    const resetAt = formatResetAt(q);
    if (resetAt) w += ' • ' + L('quotaResets') + ' ' + resetAt;
    parts.push(w);
  }
  if (typeof q.additionalUsedPercent === 'number' && q.additionalUsedPercent >= 0) {
    let a = L('quotaAdditional') + ' ' + trimPct(q.additionalUsedPercent) + '% ' + L('quotaUsed');
    if (q.additionalLeftText) a += ' (' + q.additionalLeftText + ')';
    else if (q.additionalPermanent) a += ' (' + L('quotaPermanent') + ')';
    parts.push(a);
  }
  if (typeof acc.approvals === 'number' && acc.approvals > 0) {
    parts.push('Approval (' + acc.approvals + ')');
  }
  if (!parts.length) return '';
  if (acc.quotaAt) {
    try {
      parts.push(L('quotaSync') + ' ' + new Date(acc.quotaAt).toLocaleTimeString(L('dateLocale'), { hour: '2-digit', minute: '2-digit' }));
    } catch (e) {}
  }
  return parts.join(' • ');
}

// v1.0.3 quota-score — BEGIN (logika murni, dites di test-v103.js):
// Sisa kuota mingguan satu akun untuk bar ringkas + smart switch.
// Nilai manual (acc.quotaManual) menang hanya bila lebih baru dari
// data observer (acc.quotaAt); selain itu pakai 100 - weeklyUsed.
// Mengembalikan null bila tidak ada data sama sekali (akun seperti
// itu diabaikan smart switch).
function quotaRemaining(acc) {
  if (!acc) return null;
  const q = acc.quota || {};
  const clamp = (v) => Math.max(0, Math.min(100, v));
  let additionalRemaining = null;
  if (typeof q.additionalUsedPercent === 'number' && q.additionalUsedPercent >= 0) {
    additionalRemaining = clamp(100 - q.additionalUsedPercent);
  }
  const manual = acc.quotaManual;
  if (manual && typeof manual.remainingPercent === 'number'
    && Number(manual.at || 0) > Number(acc.quotaAt || 0)) {
    return { remaining: clamp(manual.remainingPercent), source: 'manual', additionalRemaining };
  }
  if (typeof q.weeklyUsedPercent === 'number' && q.weeklyUsedPercent >= 0) {
    return { remaining: clamp(100 - q.weeklyUsedPercent), source: 'auto', additionalRemaining };
  }
  return null;
}

// Skor smart switch: sisa mingguan + bonus sisa kuota tambahan
// (maks +20, yaitu 0,2 x sisa tambahan %). Null = tanpa data.
function quotaScore(acc) {
  const r = quotaRemaining(acc);
  if (!r) return null;
  let score = r.remaining;
  if (r.additionalRemaining !== null) score += Math.min(20, r.additionalRemaining * 0.2);
  return score;
}

// Akun sisa tertinggi (null bila semua tanpa data kuota).
function bestQuotaAccount(list) {
  let best = null;
  let bestScore = null;
  for (const acc of list || []) {
    const score = quotaScore(acc);
    if (score === null) continue;
    if (bestScore === null || score > bestScore) { best = acc; bestScore = score; }
  }
  return best;
}
// v1.0.3 quota-score — END

// v1.0.3: sortir akun (pilihan di actions-row, tersimpan di
// localStorage renderer). Urutan tampil ini juga yang dipakai
// shortcut Ctrl+1..9.
const SORT_MODES = ['slot', 'quota', 'name', 'lastOpened'];
let sortMode = 'slot';
try {
  const savedSort = window.localStorage.getItem('musecrew-sort');
  if (SORT_MODES.includes(savedSort)) sortMode = savedSort;
} catch (e) {}
let displayedAccounts = []; // urutan tampil terakhir (untuk Ctrl+1..9)

function sortedAccounts() {
  const list = [...(state.accounts || [])];
  if (sortMode === 'quota') {
    list.sort((a, b) => {
      const sa = quotaScore(a);
      const sb = quotaScore(b);
      if (sa === null && sb === null) return a.slot - b.slot;
      if (sa === null) return 1; // tanpa data kuota di belakang
      if (sb === null) return -1;
      return (sb - sa) || (a.slot - b.slot);
    });
  } else if (sortMode === 'name') {
    list.sort((a, b) => String(a.name).localeCompare(String(b.name)) || (a.slot - b.slot));
  } else if (sortMode === 'lastOpened') {
    list.sort((a, b) => (Number(b.lastOpened || 0) - Number(a.lastOpened || 0)) || (a.slot - b.slot));
  } else {
    list.sort((a, b) => a.slot - b.slot);
  }
  return list;
}

// Buka akun dengan hormat PIN (pola sama seperti klik kartu): akun
// terkunci yang tab-nya belum terbuka minta PIN dulu.
function openAccountWithPin(acc) {
  if (!acc) return;
  if (acc.pinLocked && !state.openSlots.includes(acc.slot)) {
    openPinModal(acc.slot, acc.name, 'verify');
    return;
  }
  window.muse.openAccount(acc.slot);
}

// v0.3.0: teks masalah sesi (null bila sesi tampak normal).
function sessionText(acc) {
  const s = acc.session;
  if (!s) return null;
  if (s.state === 'signed-out') return L('sessionExpired');
  if (s.vmState) {
    const low = String(s.vmState).toLowerCase();
    if (low.includes('stop') || low.includes('sleep') || low.includes('suspend')
      || low.includes('terminat') || low.includes('offline')
      || low.includes('error') || low.includes('fail')) {
      return 'VM: ' + s.vmState;
    }
  }
  return null;
}

function openAddForm() {
  // v1.0.0 accounts — limit naik dari 10 ke 25.
  if (state.accounts.length >= 25) { errEl.textContent = L('maxAccounts'); return; }
  errEl.textContent = '';
  addForm.style.display = 'flex';
  addName.value = '';
  if (addJobdesk) addJobdesk.value = '';
  addName.focus();
}

function render() {
  document.documentElement.lang = lang();
  document.getElementById('tagline').textContent = L('tagline');
  document.getElementById('open-all').textContent = L('openAll');
  document.getElementById('section-title').textContent = L('chooseAccount');
  document.getElementById('foot').textContent = L('versionLine', state.version || '1.0.3');
  addName.placeholder = L('addPlaceholder');
  if (addJobdesk) addJobdesk.placeholder = L('jobdeskPlaceholder');
  const personaHint = document.getElementById('add-persona-hint');
  if (personaHint) personaHint.textContent = L('personaHint');
  document.getElementById('add-submit').textContent = L('add');
  document.getElementById('add-cancel').textContent = L('cancel');
  countEl.textContent = L('count', state.accounts.length);
  document.getElementById('open-all').disabled = !state.accounts.length;
  // v1.0.3: label smart switch + sortir + notebook di actions-row.
  const smartBtn = document.getElementById('smart-switch');
  if (smartBtn) {
    smartBtn.textContent = L('smartSwitch');
    smartBtn.title = L('smartSwitchTitle');
    smartBtn.disabled = !state.accounts.length;
  }
  const sortLabel = document.getElementById('sort-label');
  if (sortLabel) sortLabel.textContent = L('sortLabel');
  const sortSelect = document.getElementById('sort-select');
  if (sortSelect) {
    const sortKeys = { slot: 'sortSlot', quota: 'sortQuota', name: 'sortName', lastOpened: 'sortLastOpened' };
    for (const opt of sortSelect.options) {
      if (sortKeys[opt.value]) opt.textContent = L(sortKeys[opt.value]);
    }
    if (document.activeElement !== sortSelect) sortSelect.value = sortMode;
  }
  const notebookBtn = document.getElementById('open-notebook');
  if (notebookBtn) notebookBtn.textContent = L('notebook');

  // v1.0.0 room — BEGIN: ganti seksi Beranda/Room + badge tombol Room.
  // Dipanggil SEBELUM early-return akun kosong, supaya tab Room tetap
  // bisa dibuka walau belum ada akun (tampil pesan roomNoAccounts).
  applyRoomSection();
  // v1.0.0 room — END

  applySettingsTexts();
  renderVpn();
  renderUpdate(); // v0.3.3: status update aplikasi di Pengaturan

  grid.innerHTML = '';
  displayedAccounts = sortedAccounts(); // v1.0.3: urutan tampil (sortir) untuk Ctrl+1..9

  if (!state.accounts.length) {
    const panel = document.createElement('div');
    panel.className = 'empty-panel';

    const img = document.createElement('img');
    img.className = 'empty-logo';
    img.src = 'voxels/logo-m.png';
    img.alt = '';
    img.width = 96;
    img.height = 96;
    img.draggable = false;

    const h = document.createElement('h2');
    h.textContent = L('emptyTitle');

    const p = document.createElement('p');
    p.textContent = L('emptyText');

    const cta = document.createElement('button');
    cta.className = 'btn-primary btn-big';
    cta.textContent = '+ ' + L('emptyCta');
    cta.addEventListener('click', openAddForm);

    panel.append(img, h, p, cta);
    grid.appendChild(panel);
    return;
  }

  for (const acc of displayedAccounts) {
    const card = document.createElement('button');
    card.className = 'card' + (state.openSlots.includes(acc.slot) ? ' open' : '');

    const letter = (acc.name.trim()[0] || 'M').toUpperCase();
    const voxFile = /^[A-Z]$/.test(letter) ? letter : 'default';

    // v0.3.0: jobdesk + baris kuota + penanda pesan belum dibaca.
    let extra = '';
    if (acc.jobdesk) extra += `<span class="jobdesk">${esc(acc.jobdesk)}</span>`;
    // v1.0.0 accounts — BEGIN: badge OTP + hint login manual bila sesi
    // berakhir + toggle VPN per-akun.
    if (acc.otpWaiting) extra += `<span class="otp-badge">🔔 ${esc(L('otpWaiting'))}</span>`;
    // v1.0.0 accounts — END
    // v0.3.3: badge gembok PIN (siapa yang memasang).
    if (acc.pinLocked) extra += `<span class="pinlock">🔒 ${esc(L(acc.pinBy === 'admin' ? 'pinByAdmin' : 'pinBySelf'))}</span>`;
    const quotaLine = formatQuota(acc);
    if (quotaLine) extra += `<span class="quota quota-click" title="${esc(L('quotaBarTitle'))}">${esc(quotaLine)}</span>`;
    // v1.0.3: bar sisa kuota ringkas (selalu tampil; klik baris ini
    // membuka modal sisa kuota manual — juga jalan masuk saat belum
    // ada data observer sama sekali).
    const qr = quotaRemaining(acc);
    if (qr) {
      const pct = Math.round(qr.remaining * 10) / 10;
      const barColor = qr.remaining >= 50 ? '#22c55e' : (qr.remaining >= 20 ? '#f59e0b' : '#ef4444');
      const manualTag = qr.source === 'manual' ? ' · ' + L('quotaManualTag') : '';
      extra += `<span class="quota-bar-row quota-click" title="${esc(L('quotaBarTitle'))}"><span class="quota-bar"><span class="quota-bar-fill" style="width:${pct}%;background:${barColor}"></span></span><span class="quota-remaining">${esc(L('quotaRemaining', trimPct(pct)) + manualTag)}</span></span>`;
    } else {
      extra += `<span class="quota-bar-row quota-click" title="${esc(L('quotaBarTitle'))}"><span class="quota-bar"><span class="quota-bar-fill" style="width:0%"></span></span><span class="quota-remaining">${esc(L('quotaNoData'))}</span></span>`;
    }
    if (acc.unread) {
      let preview = (acc.unreadPreview || '').trim().replace(/\s+/g, ' ');
      if (preview.length > 60) preview = preview.slice(0, 60) + '…';
      extra += `<span class="unread">● ${esc(L('newMessage'))}${preview ? ': ' + esc(preview) : ''}</span>`;
    }
    // v1.0.1 accounts — BEGIN: sesi berakhir = minta login manual dengan
    // Gmail di tab ini (aplikasi tidak mengisi login / membaca kode OTP).
    if (acc.session && acc.session.state === 'signed-out') {
      extra += `<span class="login-hint">${esc(L('loginHint'))}</span>`;
    }
    // v1.0.1 accounts — END

    let meta = (state.openSlots.includes(acc.slot) ? L('openTab') + ' · ' : '') + esc(relTime(acc.lastOpened));
    const sess = sessionText(acc);
    if (sess) meta += ' · ' + esc(sess);

    // v1.0.0 accounts — BEGIN: toggle VPN (proxy) per akun di kartu.
    // Hanya aktif bila mode VPN = proxy; di mode OpenVPN/WARP/mati
    // toggle di-disable + ada catatan (title) bahwa OpenVPN/WARP itu
    // saklar global — pilihan per akun hanya berlaku untuk mode Proxy.
    const vpnMode = (state.vpn && state.vpn.mode) || 'off';
    const vpnOn = acc.vpnProxy === true; // v1.0.3 single-proxy
    let vpnToggle = '';
    if (vpnMode === 'proxy' || vpnMode === 'urban') {
      const onKey = vpnMode === 'urban' ? 'vpnUrbanOn' : 'vpnProxyOn';
      const offKey = vpnMode === 'urban' ? 'vpnUrbanOff' : 'vpnProxyOff';
      vpnToggle = `<span class="vpn-toggle ${vpnOn ? 'on' : 'off'}" title="${esc(L('vpnPerAccountToggleTitle'))}" aria-label="${esc(L('vpnPerAccountToggleTitle'))}">🔀 ${esc(vpnOn ? L(onKey) : L(offKey))}</span>`;
    } else if (vpnMode === 'openvpn' || vpnMode === 'warp') {
      vpnToggle = `<span class="vpn-toggle disabled" title="${esc(L('vpnPerAccountGlobal'))}">🔀 ${esc(L('vpnPerAccountLabel'))} · ${esc(L('vpnGlobalShort'))}</span>`;
    } else {
      vpnToggle = `<span class="vpn-toggle disabled" title="${esc(L('vpnPerAccountNeedProxy'))}">🔀 ${esc(L('vpnPerAccountLabel'))}</span>`;
    }
    // v1.0.0 accounts — END

    card.innerHTML = `<span class="name">${esc(acc.name)}</span>${extra}<br><span class="meta">${meta}</span>${vpnToggle}
<span class="edit-jobdesk" title="${esc(L('editJobdesk'))}" aria-label="${esc(L('editJobdesk'))}">&#9998;</span>
<span class="pin-btn${acc.pinLocked ? ' locked' : ''}" title="${esc(L('pinTitle'))}" aria-label="${esc(L('pinTitle'))}">🔒</span>
<span class="remove" title="${esc(L('removeTitle'))}" aria-label="${esc(L('removeTitle'))}">&#10005;</span>`;

    // v1.0.0 avatar: prioritas tampil custom (upload sendiri) -> chibi
    // Mugiwara (renderer/mugiwara/<nama>.png) -> voxel huruf -> kotak warna
    // huruf sebagai cadangan. Gambar custom dimuat async sebagai data URL
    // dari main (renderer tidak membaca file userData langsung); sementara
    // menunggu, kartu menampilkan fallback Mugiwara/voxel. Ketuk avatar
    // untuk menggantinya.
    const mugiwara = MUGIWARA_AVATARS.includes(acc.avatar) ? acc.avatar : '';
    const hasCustom = typeof acc.avatarCustom === 'string' && acc.avatarCustom !== '';
    const img = document.createElement('img');
    img.className = mugiwara || hasCustom ? 'avatar-mugiwara' : 'avatar-voxel';
    img.alt = '';
    img.draggable = false;
    img.title = L('changeAvatar');
    img.style.cursor = 'pointer';
    let stage = hasCustom ? 'custom-pending' : (mugiwara ? 'mugiwara' : 'voxel');
    const setStageSrc = () => {
      if (stage === 'mugiwara') { img.className = 'avatar-mugiwara'; img.src = `mugiwara/${mugiwara}.png`; }
      else { img.className = 'avatar-voxel'; img.src = `voxels/${voxFile}.png`; }
    };
    if (hasCustom && customAvatarCache.has(acc.slot) && customAvatarCache.get(acc.slot)) {
      stage = 'custom';
      img.className = 'avatar-custom';
      img.src = customAvatarCache.get(acc.slot);
    } else {
      setStageSrc();
      if (hasCustom && !customAvatarCache.has(acc.slot)) {
        window.muse.customAvatarData(acc.slot).then((r) => {
          if (!r || !r.ok || !r.dataUrl) { customAvatarCache.set(acc.slot, ''); return; }
          customAvatarCache.set(acc.slot, r.dataUrl);
          if (!img.isConnected) return;
          stage = 'custom';
          img.className = 'avatar-custom';
          img.src = r.dataUrl;
        }).catch(() => { customAvatarCache.set(acc.slot, ''); });
      }
    }
    img.addEventListener('error', () => {
      if (stage === 'custom' && mugiwara) { stage = 'mugiwara'; setStageSrc(); return; }
      if (stage !== 'voxel') { stage = 'voxel'; setStageSrc(); return; }
      const fb = document.createElement('span');
      fb.className = 'avatar-fallback';
      fb.style.background = acc.color;
      fb.textContent = letter;
      img.replaceWith(fb);
    });
    img.addEventListener('click', (e) => {
      e.stopPropagation();
      openAvatarModal(acc.slot, acc.name, acc.avatar || '', acc.avatarCustom || '');
    });
    card.prepend(img);

    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('remove')) {
        e.stopPropagation();
        window.muse.confirm(L('removeConfirm', acc.name), [L('cancel'), L('removeConfirmYes')])
          .then(ok => { if (ok) window.muse.removeAccount(acc.slot); });
        return;
      }
      if (e.target.classList.contains('edit-jobdesk')) {
        e.stopPropagation();
        openJobdeskModal(acc.slot, acc.name, acc.jobdesk || '');
        return;
      }
      // v1.0.3: klik baris/bar kuota = modal sisa kuota manual.
      if (e.target.closest && e.target.closest('.quota-click')) {
        e.stopPropagation();
        openQuotaManualModal(acc);
        return;
      }
      // Toggle Urban/Proxy per akun (v1.0.3 single-proxy: menyalakan
      // akun ini mematikan yang lain di main). Di luar mode
      // urban/proxy toggle di-disable — klik diabaikan.
      if (e.target.classList.contains('vpn-toggle')) {
        e.stopPropagation();
        if (!state.vpn || (state.vpn.mode !== 'proxy' && state.vpn.mode !== 'urban')) return;
        window.muse.setAccountVpn(acc.slot, acc.vpnProxy !== true);
        return;
      }
      if (e.target.classList.contains('pin-btn')) {
        e.stopPropagation();
        openPinModal(acc.slot, acc.name, acc.pinLocked ? 'change' : 'set');
        return;
      }
      // Kartu terkunci minta PIN dulu (kecuali tab-nya sudah terbuka).
      openAccountWithPin(acc);
    });

    grid.appendChild(card);
  }

  const add = document.createElement('button');
  add.className = 'card add';
  add.innerHTML = '<span class="plus">+</span>' + esc(L('addAccount'));
  add.addEventListener('click', openAddForm);
  grid.appendChild(add);
}

// ---------- Pengaturan (modal bahasa + folder data + VPN) ----------
const modal = document.getElementById('settings-modal');

function applySettingsTexts() {
  document.getElementById('settings-title').textContent = L('settingsTitle');
  document.getElementById('language-label').textContent = L('languageLabel');
  document.getElementById('data-folder-label').textContent = L('dataFolderLabel');
  document.getElementById('data-folder').textContent = state.dataDir || '';
  document.getElementById('data-note').textContent = state.portable ? L('portableNote') : L('fallbackNote');
  // v1.0.0 rebrand — BEGIN: kabar migrasi data lama (hanya bila migrasi
  // benar-benar terjadi saat startup ini; state.migration dari main).
  const migEl = document.getElementById('migration-note');
  if (migEl) {
    const m = state.migration;
    migEl.textContent = (m && m.migrated) ? L('migrationNote', m.from || '', m.accounts || 0) : '';
  }
  // v1.0.0 rebrand — END
  document.getElementById('settings-close').textContent = L('close');
  document.getElementById('lang-id').setAttribute('aria-pressed', lang() === 'id' ? 'true' : 'false');
  document.getElementById('lang-en').setAttribute('aria-pressed', lang() === 'en' ? 'true' : 'false');

  // v0.3.0: label-label bagian VPN.
  const setText = (id, key) => { const el = document.getElementById(id); if (el) el.textContent = L(key); };
  setText('vpn-label', 'vpnTitle');
  setText('vpn-country-label', 'vpnCountryLabel');
  setText('vpn-check-ip', 'vpnCheckIp');
  setText('vpn-proton', 'vpnProton');
  setText('vpn-open-urban', 'vpnOpenUrban');
  setText('vpn-cancel', 'vpnCancel'); // v0.3.5: tombol Batalkan saat connecting.
  setText('vpn-proxy-save', 'vpnProxySave');
  setText('vpn-note', 'vpnNote');
  setText('chatgpt-vpn-label', 'chatgptVpnLabel');
  setText('chatgpt-vpn-note', 'chatgptVpnNote');
  setText('chatgpt-vpn-off', 'chatgptVpnOff');
  setText('chatgpt-vpn-on', 'chatgptVpnOn');
  const chatgptVpn = !!(state.settings && state.settings.chatgptVpn);
  document.getElementById('chatgpt-vpn-off').setAttribute('aria-pressed', chatgptVpn ? 'false' : 'true');
  document.getElementById('chatgpt-vpn-on').setAttribute('aria-pressed', chatgptVpn ? 'true' : 'false');
  // v0.3.3: label-label bagian Update + data lama.
  setText('update-label', 'updTitle');
  setText('update-check', 'updCheck');
  setText('update-apply', 'updNow');
  setText('import-label', 'updImportTitle');
  setText('import-note', 'updImportNote');
  setText('import-data', 'updImport');
  // v1.0.3: label backup konfigurasi di Pengaturan.
  setText('backup-label', 'backupTitle');
  setText('backup-note', 'backupNote');
  setText('backup-export', 'backupExport');
  setText('backup-import', 'backupImport');
  const host = document.getElementById('vpn-proxy-host');
  if (host) host.placeholder = L('vpnProxyHostPh');
  const port = document.getElementById('vpn-proxy-port');
  if (port) port.placeholder = L('vpnProxyPortPh');
  const user = document.getElementById('vpn-proxy-user');
  if (user) user.placeholder = L('vpnProxyUserPh');
  const pass = document.getElementById('vpn-proxy-pass');
  if (pass) pass.placeholder = L('vpnProxyPassPh');
}

// ---------- v0.3.0: VPN (status + tombol mode + proxy) ----------
let vpnCountriesSig = '';
let vpnCountriesAt = 0;

// Ambil daftar negara live dari main (cache 5 menit di renderer).
// Dipanggil saat modal Pengaturan dibuka; daftar kosong = tetap USA.
async function loadVpnCountries() {
  if (Date.now() - vpnCountriesAt < 5 * 60 * 1000) return;
  try {
    const r = await window.muse.vpnGetCountries();
    if (r && r.ok && r.countries) {
      state.vpn = { ...(state.vpn || {}), countries: r.countries };
      vpnCountriesAt = Date.now();
      renderVpn();
    }
  } catch (e) {}
}

// v1.0.0 vpn — BEGIN: peta errorKey/detail -> teks lokal. Dipakai
// vpnStatusText() (baris status) dan vpnShowError() (baris #vpn-error)
// supaya keduanya menampilkan kalimat yang sama, bukan kunci mentah
// seperti "vpnTimeout". 'vpn-wrong-country'/'vpn-not-us' adalah detail
// dari restore saat startup (bukan errorKey dari connect).
const VPN_ERROR_KEYS = {
  openvpnMissing: 'vpnErrOpenvpnMissing',
  warpMissing: 'vpnErrWarpMissing',
  warpFailed: 'vpnErrWarpFailed',
  'warp-failed': 'vpnErrWarpFailed',
  vpnNoUs: 'vpnErrNoUs',
  vpnNoCountry: 'vpnErrNoCountry',
  vpnListFailed: 'vpnErrListFailed',
  vpnWriteFailed: 'vpnErrWriteFailed',
  vpnTimeout: 'vpnErrTimeout',
  vpnCancelled: 'vpnErrCancelled',
  vpnProcessDied: 'vpnErrProcessDied', // v0.3.5: openvpn.exe mati sendiri.
  vpnServersUnreachable: 'vpnErrServersUnreachable', // v1.0.0 vpn: semua server gagal health-check.
  proxyIncomplete: 'vpnErrProxyIncomplete',
  protonMissing: 'vpnErrProtonMissing',
  urbanMissing: 'vpnErrUrbanMissing',
  urbanNotConnected: 'vpnErrUrbanNotConnected',
  urbanAuthRequired: 'vpnErrUrbanAuthRequired',
  vpnBadMode: 'vpnErrBadMode',
  'vpn-wrong-country': 'vpnErrWrongCountry',
  'vpn-not-us': 'vpnErrWrongCountry',
};
function vpnErrorText(detail) {
  if (!detail) return L('vpnErrGeneric');
  return L(VPN_ERROR_KEYS[detail] || 'vpnErrGeneric');
}
// v1.0.0 vpn — END

// v1.0.0 vpn — BEGIN: nama negara dari daftar live (untuk pemberitahuan
// fallback); bila tidak ada di daftar, tampilkan kodenya apa adanya.
function vpnCountryName(code) {
  const list = (state.vpn && state.vpn.countries) || [];
  const found = list.find(c => c.code === code);
  return found ? found.name : (code || '');
}
// v1.0.0 vpn — END

function vpnStatusText(v) {
  if (!v) return L('vpnOff');
  // v0.3.5: selama connecting tampilkan langkahnya (ambil server /
  // luncurkan / tunggu IP) supaya tidak terlihat beku di satu teks.
  if (v.status === 'connecting') {
    // v1.0.0 vpn — BEGIN: langkah 'trying-fallback' saat pengalihan negara.
    const stepKey = { 'fetching-servers': 'vpnStepFetchingServers', launching: 'vpnStepLaunching', 'waiting-ip': 'vpnStepWaitingIp', 'trying-fallback': 'vpnStepTryingFallback' }[v.step || ''];
    // v1.0.0 vpn — END
    return stepKey ? L(stepKey) : L('vpnConnecting');
  }
  if (v.status === 'connected') {
    if (v.mode === 'urban') {
      return L('vpnUrbanConnected', v.urbanBrowser || 'Chrome/Edge') + (v.ip ? ' · ' + v.ip : '');
    }
    const where = v.country ? v.country : (v.countryCode || '');
    return L('vpnConnected', where || 'VPN') + (v.ip ? ' · ' + v.ip : '');
  }
  if (v.status === 'error') {
    // v1.0.0 vpn — BEGIN: tampilkan penyebab gagalnya sebagai kalimat
    // (dulu kunci mentah seperti "vpnTimeout" yang tampil di sini).
    return L('vpnError') + (v.detail ? ' (' + vpnErrorText(v.detail) + ')' : '');
    // v1.0.0 vpn — END
  }
  return L('vpnOff');
}

function renderVpn() {
  const v = state.vpn || { mode: 'off', status: 'off' };
  const statusEl = document.getElementById('vpn-status');
  if (statusEl) statusEl.textContent = vpnStatusText(v);
  const ipEl = document.getElementById('vpn-ip');
  if (ipEl) {
    ipEl.textContent = v.ip ? ('IP: ' + v.ip + (v.country ? ' · ' + v.country : '')) : '';
  }
  // v1.0.0 vpn — BEGIN: pemberitahuan pengalihan negara — tampil selama
  // koneksi ini memakai negara fallback (saat connecting fallback maupun
  // setelah terhubung lewat fallback). Contoh: "Server United States
  // tidak bisa dihubungi — dialihkan ke Japan." Disembunyikan bila
  // tidak ada fallback (null) — mis. setelah Mati / percobaan baru.
  const fbEl = document.getElementById('vpn-fallback');
  if (fbEl) {
    if (v.fallbackCountry) {
      fbEl.textContent = L('vpnFallbackNotice', vpnCountryName(v.selectedCountry || 'US'), vpnCountryName(v.fallbackCountry));
      fbEl.style.display = 'block';
    } else {
      fbEl.textContent = '';
      fbEl.style.display = 'none';
    }
  }
  // v1.0.0 vpn — END
  const modes = { off: 'vpn-off', openvpn: 'vpn-openvpn', warp: 'vpn-warp', proxy: 'vpn-proxy', urban: 'vpn-urban' };
  for (const [mode, id] of Object.entries(modes)) {
    const btn = document.getElementById(id);
    if (btn) {
      btn.setAttribute('aria-pressed', v.mode === mode ? 'true' : 'false');
      btn.disabled = v.status === 'connecting';
    }
  }
  // Dropdown negara: isi dari daftar live (hanya negara yang sedang online).
  // Opsi dibangun ulang hanya bila daftarnya berubah, supaya pilihan user
  // tidak tertimpa oleh broadcast state; nilai tidak direset saat select fokus.
  const sel = document.getElementById('vpn-country');
  if (sel) {
    const countries = v.countries || [];
    const sig = JSON.stringify(countries.map(c => [c.code, c.servers]));
    if (countries.length && sig !== vpnCountriesSig) {
      vpnCountriesSig = sig;
      sel.innerHTML = countries.map(c => {
        const label = c.code === 'US' ? c.name + ' (default)' : c.name;
        return `<option value="${esc(c.code)}">${esc(label)} (${c.servers})</option>`;
      }).join('');
    }
    if (countries.length && document.activeElement !== sel) {
      const want = v.selectedCountry || 'US';
      sel.value = countries.some(c => c.code === want) ? want : 'US';
    }
    sel.disabled = v.status === 'connecting';
  }
  const form = document.getElementById('vpn-proxy-form');
  if (form) form.style.display = v.mode === 'proxy' ? 'block' : 'none';
  // Isi field proxy dari state, tapi jangan timpa yang sedang diketik.
  const fill = (id, val) => {
    const el = document.getElementById(id);
    if (el && document.activeElement !== el) el.value = val || '';
  };
  fill('vpn-proxy-host', v.proxyHost);
  fill('vpn-proxy-port', v.proxyPort);
  fill('vpn-proxy-user', v.proxyUsername);
  const passEl = document.getElementById('vpn-proxy-pass');
  if (passEl && document.activeElement !== passEl && !passEl.value) {
    passEl.placeholder = v.proxyHasPassword ? L('vpnProxyPassSaved') : L('vpnProxyPassPh');
  }
  // v1.0.0 vpn — RETENSI ERROR: teks #vpn-error HANYA dihapus bila status
  // bukan 'error' dan bukan 'connecting'. Ini sudah benar sejak v0.3.5 —
  // bug 2026-12-04 ada di main (setVpnMode mereset status ke 'off' saat
  // gagal, sehingga baris ini menghapus teksnya); main kini mempertahankan
  // status 'error' + detail, jadi teks ini bertahan sampai percobaan
  // berikutnya (vpnSetMode membersihkannya di awal) atau Mati.
  const errEl2 = document.getElementById('vpn-error');
  if (errEl2 && v.status !== 'error' && v.status !== 'connecting') errEl2.textContent = '';
  // v0.3.5: tombol Batalkan hanya tampil selama connecting. Tombol mode
  // (Mati/OpenVPN/…) sengaja di-disable saat connecting (lihat atas),
  // jadi Batalkan adalah satu-satunya jalan keluar dari loop tunggu.
  const cancelBtn = document.getElementById('vpn-cancel');
  if (cancelBtn) cancelBtn.style.display = v.status === 'connecting' ? 'inline-block' : 'none';
}

function vpnShowError(errorKey) {
  const el = document.getElementById('vpn-error');
  if (!el) return;
  // v1.0.0 vpn — BEGIN: peta kunci dipindah ke VPN_ERROR_KEYS di atas
  // (dipakai bersama vpnStatusText) — perilaku tidak berubah.
  el.textContent = vpnErrorText(errorKey);
  // v1.0.0 vpn — END
}

async function vpnSetMode(mode) {
  const errEl2 = document.getElementById('vpn-error');
  if (errEl2) errEl2.textContent = '';
  // OpenVPN memakai negara yang dipilih di dropdown (default USA).
  const country = mode === 'openvpn'
    ? ((document.getElementById('vpn-country') || {}).value || 'US')
    : undefined;
  const r = mode === 'off'
    ? await window.muse.vpnDisconnect()
    : await window.muse.vpnConnect(mode, country);
  if (!r.ok && r.errorKey) vpnShowError(r.errorKey);
  const s = await window.muse.vpnGetStatus();
  if (s && s.vpn) { state.vpn = s.vpn; renderVpn(); }
}

document.getElementById('vpn-off').addEventListener('click', () => vpnSetMode('off'));
// v0.3.5: Batalkan saat connecting — memakai jalur setVpnMode('off')
// yang sama (matikan openvpn.exe + reset state); loop tunggu di main
// melihat state berubah lalu mengembalikan vpnCancelled.
document.getElementById('vpn-cancel').addEventListener('click', () => vpnSetMode('off'));
document.getElementById('vpn-openvpn').addEventListener('click', () => vpnSetMode('openvpn'));
document.getElementById('vpn-warp').addEventListener('click', () => vpnSetMode('warp'));
document.getElementById('vpn-urban').addEventListener('click', () => vpnSetMode('urban'));
document.getElementById('vpn-proxy').addEventListener('click', async () => {
  // Pilih mode proxy dulu (tanpa connect) supaya form-nya tampil;
  // connect terjadi saat "Simpan & pakai proxy" ditekan.
  const s = await window.muse.vpnGetStatus();
  if (s && s.vpn) {
    state.vpn = { ...s.vpn, mode: 'proxy', status: 'off' };
    renderVpn();
  }
});
document.getElementById('vpn-proxy-save').addEventListener('click', async () => {
  const host = document.getElementById('vpn-proxy-host').value.trim();
  const port = document.getElementById('vpn-proxy-port').value.trim();
  const username = document.getElementById('vpn-proxy-user').value.trim();
  const password = document.getElementById('vpn-proxy-pass').value;
  const r = await window.muse.vpnSetProxy({ host, port, username, password });
  if (!r.ok && r.errorKey) { vpnShowError(r.errorKey); return; }
  const r2 = await window.muse.vpnConnect('proxy');
  if (!r2.ok && r2.errorKey) vpnShowError(r2.errorKey);
  const s = await window.muse.vpnGetStatus();
  if (s && s.vpn) { state.vpn = s.vpn; renderVpn(); }
});
document.getElementById('vpn-check-ip').addEventListener('click', async () => {
  const r = await window.muse.vpnCheckIp();
  const ipEl = document.getElementById('vpn-ip');
  if (ipEl) {
    ipEl.textContent = r && r.ip
      ? ('IP: ' + r.ip + (r.country ? ' · ' + r.country : ''))
      : L('vpnIpUnknown');
  }
});
document.getElementById('vpn-proton').addEventListener('click', async () => {
  const r = await window.muse.vpnOpenProton();
  if (!r.ok && r.errorKey) vpnShowError(r.errorKey);
});
document.getElementById('chatgpt-vpn-off').addEventListener('click', async () => { await window.muse.setChatgptVpn(false); });
document.getElementById('chatgpt-vpn-on').addEventListener('click', async () => { await window.muse.setChatgptVpn(true); });
document.getElementById('vpn-open-urban').addEventListener('click', async () => {
  const r = await window.muse.vpnOpenUrban();
  if (!r.ok && r.errorKey) vpnShowError(r.errorKey);
});

// ---------- v0.3.0: modal edit jobdesk ----------
const jobdeskModal = document.getElementById('jobdesk-modal');
let jobdeskSlot = -1;

function openJobdeskModal(slot, name, current) {
  jobdeskSlot = slot;
  document.getElementById('jobdesk-title').textContent = L('editJobdesk') + ' — ' + name;
  const input = document.getElementById('jobdesk-input');
  input.value = current || '';
  input.placeholder = L('jobdeskPlaceholder');
  document.getElementById('jobdesk-save').textContent = L('save');
  document.getElementById('jobdesk-cancel').textContent = L('cancel');
  jobdeskModal.hidden = false;
  input.focus();
}

function closeJobdeskModal() {
  jobdeskModal.hidden = true;
  jobdeskSlot = -1;
}

document.getElementById('jobdesk-save').addEventListener('click', async () => {
  if (jobdeskSlot < 0) return;
  const value = document.getElementById('jobdesk-input').value.trim();
  await window.muse.setJobdesk(jobdeskSlot, value);
  closeJobdeskModal();
});
document.getElementById('jobdesk-cancel').addEventListener('click', closeJobdeskModal);
document.getElementById('jobdesk-backdrop').addEventListener('click', closeJobdeskModal);
document.getElementById('jobdesk-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('jobdesk-save').click();
  if (e.key === 'Escape') closeJobdeskModal();
});

// ---------- v0.3.3: PIN pengunci per akun ----------
// Mode modal: 'verify' (buka tab terkunci) | 'set' (pasang pertama
// kali) | 'change' (ganti, wajib PIN lama) | 'remove' (hapus, wajib
// PIN lama). Verifikasi PIN dilakukan di main (window.muse.verifyPin);
// renderer tidak pernah menerima PIN asli.
const pinModal = document.getElementById('pin-modal');
let pinSlot = -1;
let pinMode = 'verify';
let pinPendingName = '';

function pinByValue() {
  const r = document.querySelector('input[name="pin-by"]:checked');
  return r ? r.value : 'self';
}

function openPinModal(slot, name, mode) {
  pinSlot = slot;
  pinMode = mode;
  pinPendingName = name;
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? 'block' : 'none'; };
  ['pin-old', 'pin-new', 'pin-confirm', 'pin-verify'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('pin-error').textContent = '';
  document.getElementById('pin-old').placeholder = L('pinOldPh');
  document.getElementById('pin-new').placeholder = L('pinNewPh');
  document.getElementById('pin-confirm').placeholder = L('pinConfirmPh');
  document.getElementById('pin-verify').placeholder = L('pinPh');
  document.getElementById('pin-by-label').textContent = L('pinByLabel');
  document.getElementById('pin-by-self').textContent = L('pinBySelfOpt');
  document.getElementById('pin-by-admin').textContent = L('pinByAdminOpt');
  document.getElementById('pin-cancel').textContent = L('cancel');
  document.getElementById('pin-remove-link').textContent = L('pinRemoveLink');
  const title = document.getElementById('pin-title');
  const saveBtn = document.getElementById('pin-save');
  const removeLink = document.getElementById('pin-remove-link');
  let focusId = 'pin-verify';
  if (mode === 'verify') {
    title.textContent = L('pinVerifyTitle', name);
    show('pin-old-row', false); show('pin-new-row', false); show('pin-confirm-row', false);
    show('pin-verify-row', true); show('pin-by-row', false);
    saveBtn.textContent = L('pinOpen');
    removeLink.style.display = 'none';
  } else if (mode === 'set') {
    title.textContent = L('pinSetTitle', name);
    show('pin-old-row', false); show('pin-new-row', true); show('pin-confirm-row', true);
    show('pin-verify-row', false); show('pin-by-row', true);
    saveBtn.textContent = L('save');
    removeLink.style.display = 'none';
    focusId = 'pin-new';
  } else if (mode === 'change') {
    title.textContent = L('pinChangeTitle', name);
    show('pin-old-row', true); show('pin-new-row', true); show('pin-confirm-row', true);
    show('pin-verify-row', false); show('pin-by-row', true);
    saveBtn.textContent = L('save');
    removeLink.style.display = 'inline-block';
    focusId = 'pin-old';
  } else { // remove
    title.textContent = L('pinRemoveTitle', name);
    show('pin-old-row', true); show('pin-new-row', false); show('pin-confirm-row', false);
    show('pin-verify-row', false); show('pin-by-row', false);
    saveBtn.textContent = L('pinRemoveLink');
    removeLink.style.display = 'none';
    focusId = 'pin-old';
  }
  pinModal.hidden = false;
  setTimeout(() => { const el = document.getElementById(focusId); if (el) el.focus(); }, 0);
}

function closePinModal() {
  pinModal.hidden = true;
  pinSlot = -1;
}

// v1.0.0 avatar — BEGIN
// ---------- Modal pemilih avatar: grid 10 Mugiwara + "Huruf" + upload sendiri ----------
// Pilih Mugiwara/Huruf = langsung simpan via muse:set-avatar (sekaligus
// menghapus gambar custom akun itu); Upload = dialog file di main via
// muse:set-custom-avatar; state terbaru datang lewat broadcast -> render()
// menggambar ulang kartu.
const avatarModal = document.getElementById('avatar-modal');
let avatarSlot = -1;

function avatarShowError(msg) { document.getElementById('avatar-error').textContent = msg || ''; }

function openAvatarModal(slot, name, current, currentCustom) {
  avatarSlot = slot;
  document.getElementById('avatar-title').textContent = L('avatarTitle') + ' — ' + name;
  document.getElementById('avatar-cancel').textContent = L('cancel');
  const removeCustomBtn = document.getElementById('avatar-remove-custom');
  removeCustomBtn.textContent = L('avatarRemoveCustom');
  removeCustomBtn.style.display = currentCustom ? 'inline-block' : 'none';
  avatarShowError('');
  const gridEl = document.getElementById('avatar-grid');
  gridEl.innerHTML = '';
  const letter = (String(name || '').trim()[0] || 'M').toUpperCase();
  const hasCustom = !!currentCustom;
  const choices = MUGIWARA_AVATARS.map(a => ({ value: a, label: MUGIWARA_NAMES[a], img: `mugiwara/${a}.png` }));
  choices.push({ value: '', label: L('avatarLetter'), img: null });
  for (const c of choices) {
    const b = document.createElement('button');
    // Bila custom aktif, tidak ada pilihan Mugiwara/Huruf yang terpilih
    // (custom yang tampil di kartu) — upload-lah yang terpilih.
    b.className = 'avatar-choice' + (!hasCustom && c.value === (current || '') ? ' selected' : '');
    b.type = 'button';
    if (c.img) {
      const im = document.createElement('img');
      im.src = c.img;
      im.alt = c.label;
      im.draggable = false;
      b.appendChild(im);
    } else {
      const sp = document.createElement('span');
      sp.className = 'avatar-choice-letter';
      sp.textContent = letter;
      b.appendChild(sp);
    }
    const lb = document.createElement('span');
    lb.className = 'avatar-choice-label';
    lb.textContent = c.label;
    b.appendChild(lb);
    b.addEventListener('click', async () => {
      const r = await window.muse.setAvatar(avatarSlot, c.value);
      if (r && r.ok) { customAvatarCache.delete(avatarSlot); closeAvatarModal(); }
      else if (r && r.errorKey) avatarShowError(L(r.errorKey));
    });
    gridEl.appendChild(b);
  }
  // Kartu "Upload gambar sendiri" — terpilih bila custom sedang aktif.
  const up = document.createElement('button');
  up.className = 'avatar-choice avatar-choice-upload' + (hasCustom ? ' selected' : '');
  up.type = 'button';
  const upIc = document.createElement('span');
  upIc.className = 'avatar-choice-letter';
  upIc.textContent = '＋';
  up.appendChild(upIc);
  const upLb = document.createElement('span');
  upLb.className = 'avatar-choice-label';
  upLb.textContent = L('avatarUpload');
  up.appendChild(upLb);
  up.addEventListener('click', async () => {
    const r = await window.muse.setCustomAvatar(avatarSlot);
    if (r && r.ok) { customAvatarCache.delete(avatarSlot); closeAvatarModal(); }
    else if (r && r.cancelled) { /* batal di dialog — diam saja */ }
    else if (r && r.errorKey) avatarShowError(L(r.errorKey));
    else avatarShowError(L('customAvatarFailed'));
  });
  gridEl.appendChild(up);
  avatarModal.hidden = false;
}

function closeAvatarModal() {
  avatarModal.hidden = true;
  avatarSlot = -1;
}

document.getElementById('avatar-cancel').addEventListener('click', closeAvatarModal);
document.getElementById('avatar-backdrop').addEventListener('click', closeAvatarModal);
document.getElementById('avatar-remove-custom').addEventListener('click', async () => {
  if (avatarSlot < 0) return;
  const r = await window.muse.removeCustomAvatar(avatarSlot);
  if (r && r.ok) { customAvatarCache.delete(avatarSlot); closeAvatarModal(); }
  else if (r && r.errorKey) avatarShowError(L(r.errorKey));
});
// v1.0.0 avatar — END

function pinShowError(msg) { document.getElementById('pin-error').textContent = msg; }

document.getElementById('pin-cancel').addEventListener('click', closePinModal);
document.getElementById('pin-backdrop').addEventListener('click', closePinModal);
document.getElementById('pin-remove-link').addEventListener('click', () => {
  if (pinSlot < 0) return;
  openPinModal(pinSlot, pinPendingName, 'remove');
});
document.getElementById('pin-save').addEventListener('click', async () => {
  if (pinSlot < 0) return;
  const v = (id) => document.getElementById(id).value.trim();
  const digits = (s) => /^\d{4,6}$/.test(s);
  if (pinMode === 'verify') {
    const pin = v('pin-verify');
    if (!digits(pin)) { pinShowError(L('pinInvalid')); return; }
    const r = await window.muse.verifyPin(pinSlot, pin);
    if (!r.ok) { pinShowError(L(r.errorKey || 'pinWrong')); return; }
    const slot = pinSlot;
    closePinModal();
    window.muse.openAccount(slot);
    return;
  }
  if (pinMode === 'set') {
    const pin = v('pin-new');
    if (!digits(pin)) { pinShowError(L('pinInvalid')); return; }
    if (pin !== v('pin-confirm')) { pinShowError(L('pinMismatch')); return; }
    const r = await window.muse.setPin(pinSlot, pin, pinByValue());
    if (!r.ok) { pinShowError(L(r.errorKey || 'pinInvalid')); return; }
    closePinModal();
    return;
  }
  if (pinMode === 'change') {
    const oldPin = v('pin-old');
    const pin = v('pin-new');
    if (!digits(pin)) { pinShowError(L('pinInvalid')); return; }
    if (pin !== v('pin-confirm')) { pinShowError(L('pinMismatch')); return; }
    const r = await window.muse.changePin(pinSlot, oldPin, pin, pinByValue());
    if (!r.ok) { pinShowError(L(r.errorKey || 'pinWrong')); return; }
    closePinModal();
    return;
  }
  if (pinMode === 'remove') {
    const oldPin = v('pin-old');
    const r = await window.muse.removePin(pinSlot, oldPin);
    if (!r.ok) { pinShowError(L(r.errorKey || 'pinWrong')); return; }
    closePinModal();
    return;
  }
});
['pin-old', 'pin-new', 'pin-confirm', 'pin-verify'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('pin-save').click();
    if (e.key === 'Escape') closePinModal();
  });
});

// ---------- v0.3.3: update in-place + cari data lama ----------
function renderUpdate() {
  const u = state.update || {};
  const statusEl = document.getElementById('update-status');
  const applyBtn = document.getElementById('update-apply');
  if (!statusEl) return;
  if (u.hasUpdate) {
    statusEl.textContent = L('updAvailableShort', u.latest, u.current);
    if (applyBtn) applyBtn.style.display = 'inline-block';
  } else if (u.checked) {
    statusEl.textContent = L('updLatest', u.current || state.version || '');
    if (applyBtn) applyBtn.style.display = 'none';
  } else {
    statusEl.textContent = L('updNotChecked');
    if (applyBtn) applyBtn.style.display = 'none';
  }
}

function updShowError(errorKey, htmlUrl) {
  const el = document.getElementById('update-error');
  if (!el) return;
  el.textContent = L(errorKey || 'updCheckFailed');
  // Bila ada link rilis manual, tampilkan sebagai catatan di bawah error.
  const note = document.getElementById('update-note');
  if (note && htmlUrl) note.textContent = htmlUrl;
}

async function startApplyUpdate() {
  const errEl3 = document.getElementById('update-error');
  if (errEl3) errEl3.textContent = '';
  const note = document.getElementById('update-note');
  if (note) note.textContent = L('updDownloading');
  const r = await window.muse.applyUpdate();
  if (!r.ok) { updShowError(r.errorKey, r.htmlUrl); if (note) note.textContent = ''; return; }
  // Berhasil: aplikasi akan keluar sendiri dalam <1 detik (updater
  // batch melanjutkan di luar aplikasi).
  if (note) note.textContent = L('updReady');
}

async function runCheckUpdate() {
  const errEl3 = document.getElementById('update-error');
  if (errEl3) errEl3.textContent = '';
  const statusEl = document.getElementById('update-status');
  const btn = document.getElementById('update-check');
  if (btn) btn.disabled = true;
  if (statusEl) statusEl.textContent = L('updChecking');
  const r = await window.muse.checkUpdate();
  if (btn) btn.disabled = false;
  if (!r.ok) { updShowError(r.errorKey); renderUpdate(); return; }
  renderUpdate();
  if (r.hasUpdate) {
    const go = await window.muse.confirm(L('updAvailable', r.latest, r.current), [L('updLater'), L('updNow')]);
    if (go) startApplyUpdate();
  }
}

document.getElementById('update-check').addEventListener('click', runCheckUpdate);
document.getElementById('update-apply').addEventListener('click', async () => {
  const go = await window.muse.confirm(L('updAvailableShort', (state.update || {}).latest || '', (state.update || {}).current || ''), [L('updLater'), L('updNow')]);
  if (go) startApplyUpdate();
});
document.getElementById('import-data').addEventListener('click', async () => {
  const errEl3 = document.getElementById('import-error');
  if (errEl3) errEl3.textContent = '';
  // Tutup semua tab akun dulu supaya file sesi tidak terkunci saat disalin.
  for (const slot of [...state.openSlots]) {
    try { await window.muse.closeTab(slot); } catch (e) {}
  }
  const r = await window.muse.importOldData();
  if (!r.ok) {
    if (r.errorKey === 'cancelled') return;
    if (errEl3) errEl3.textContent = L(r.errorKey || 'updImportFailed');
    return;
  }
  const go = await window.muse.confirm(L('updImportOk', r.imported), [L('updRestartLater'), L('updRestartNow')]);
  if (go) window.muse.restartApp();
});

// Cek otomatis saat dibuka: main mengirim event ini hanya bila ada
// versi baru — tanyakan sekali, jangan ganggu bila tidak ada update.
window.muse.onUpdateAvailable(async (info) => {
  const go = await window.muse.confirm(L('updAvailable', info.latest, info.current), [L('updLater'), L('updNow')]);
  if (go) startApplyUpdate();
});

// ---------- Pengaturan (modal) ----------
function openSettings() {
  applySettingsTexts();
  renderVpn();
  loadVpnCountries();
  modal.hidden = false;
  document.getElementById('settings-close').focus();
}

function closeSettings() {
  modal.hidden = true;
}

document.getElementById('settings-close').addEventListener('click', closeSettings);
document.getElementById('settings-backdrop').addEventListener('click', closeSettings);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.hidden) closeSettings();
  if (e.key === 'Escape' && jobdeskModal && !jobdeskModal.hidden) closeJobdeskModal();
  if (e.key === 'Escape' && pinModal && !pinModal.hidden) closePinModal();
  if (e.key === 'Escape' && avatarModal && !avatarModal.hidden) closeAvatarModal(); // v1.0.0 avatar
  if (e.key === 'Escape' && !document.getElementById('quota-manual-modal').hidden) closeQuotaManualModal(); // v1.0.3
  if (e.key === 'Escape' && !document.getElementById('notebook-modal').hidden) closeNotebookModal(); // v1.0.3
  if (e.key === 'Escape' && !document.getElementById('backup-modal').hidden) closeBackupModal(); // v1.0.3
});

document.getElementById('lang-id').addEventListener('click', () => window.muse.setLanguage('id'));
document.getElementById('lang-en').addEventListener('click', () => window.muse.setLanguage('en'));

window.muse.onOpenSettings(openSettings);

document.getElementById('open-all').addEventListener('click', async () => {
  const r = await window.muse.openAll();
  // v0.3.3: akun terkunci PIN dilewati Open All — tampilkan jumlahnya.
  const note = document.getElementById('openall-note');
  if (note) note.textContent = (r && r.skipped > 0) ? L('openAllSkipped', r.skipped) : '';
});
document.getElementById('add-cancel').addEventListener('click', () => { addForm.style.display = 'none'; errEl.textContent = ''; });
document.getElementById('add-submit').addEventListener('click', async () => {
  const r = await window.muse.addAccount(addName.value, addJobdesk ? addJobdesk.value : '');
  if (r.ok) { addForm.style.display = 'none'; errEl.textContent = ''; }
  else errEl.textContent = L(r.errorKey || 'maxAccounts');
});

addName.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('add-submit').click(); });
if (addJobdesk) addJobdesk.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('add-submit').click(); });

// ---------- v1.0.3: smart switch + sortir + shortcut Ctrl+1..9 ----------
// Smart switch membuka akun sisa kuota tertinggi (skor quotaScore;
// akun tanpa data kuota diabaikan; PIN dihormati seperti klik kartu).
document.getElementById('smart-switch').addEventListener('click', () => {
  const best = bestQuotaAccount(state.accounts);
  if (!best) { errEl.textContent = L('smartSwitchNoData'); return; }
  errEl.textContent = '';
  openAccountWithPin(best);
});

document.getElementById('sort-select').addEventListener('change', (e) => {
  if (!SORT_MODES.includes(e.target.value)) return;
  sortMode = e.target.value;
  try { window.localStorage.setItem('musecrew-sort', sortMode); } catch (err) {}
  render();
});

// Ctrl+1..9 membuka akun urutan tampil (hasil sortir). Diabaikan saat
// mengetik di input/textarea/select atau saat modal apa pun terbuka.
document.addEventListener('keydown', (e) => {
  if (!e.ctrlKey || e.altKey || e.metaKey) return;
  if (!/^[1-9]$/.test(e.key)) return;
  const target = e.target;
  const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;
  const modalIds = ['settings-modal', 'jobdesk-modal', 'pin-modal', 'avatar-modal', 'quota-manual-modal', 'notebook-modal', 'backup-modal'];
  if (modalIds.some(id => { const el = document.getElementById(id); return el && !el.hidden; })) return;
  const acc = displayedAccounts[Number(e.key) - 1];
  if (!acc) return;
  e.preventDefault();
  openAccountWithPin(acc);
});

// ---------- v1.0.3: modal sisa kuota manual ----------
const quotaManualModal = document.getElementById('quota-manual-modal');
let quotaManualSlot = -1;

function openQuotaManualModal(acc) {
  quotaManualSlot = acc.slot;
  document.getElementById('quota-manual-title').textContent = L('quotaManualTitle', acc.name);
  document.getElementById('quota-manual-note').textContent = L('quotaManualNote');
  const input = document.getElementById('quota-manual-input');
  input.placeholder = L('quotaManualPh');
  input.value = (acc.quotaManual && typeof acc.quotaManual.remainingPercent === 'number')
    ? String(acc.quotaManual.remainingPercent) : '';
  document.getElementById('quota-manual-error').textContent = '';
  document.getElementById('quota-manual-clear').textContent = L('quotaManualClear');
  document.getElementById('quota-manual-cancel').textContent = L('cancel');
  document.getElementById('quota-manual-save').textContent = L('save');
  quotaManualModal.hidden = false;
  setTimeout(() => input.focus(), 0);
}

function closeQuotaManualModal() {
  quotaManualModal.hidden = true;
  quotaManualSlot = -1;
}

async function saveQuotaManual(value) {
  if (quotaManualSlot < 0) return;
  const r = await window.muse.setQuotaManual(quotaManualSlot, value);
  if (!r || !r.ok) {
    document.getElementById('quota-manual-error').textContent = L((r && r.errorKey) || 'quotaManualInvalid');
    return;
  }
  closeQuotaManualModal();
}

document.getElementById('quota-manual-save').addEventListener('click', () => {
  const raw = document.getElementById('quota-manual-input').value.trim();
  if (raw === '') { saveQuotaManual(null); return; } // kosong = kembali otomatis
  const v = Number(raw);
  if (!Number.isFinite(v) || v < 0 || v > 100) {
    document.getElementById('quota-manual-error').textContent = L('quotaManualInvalid');
    return;
  }
  saveQuotaManual(v);
});
document.getElementById('quota-manual-clear').addEventListener('click', () => saveQuotaManual(null));
document.getElementById('quota-manual-cancel').addEventListener('click', closeQuotaManualModal);
document.getElementById('quota-manual-backdrop').addEventListener('click', closeQuotaManualModal);
document.getElementById('quota-manual-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('quota-manual-save').click();
  if (e.key === 'Escape') closeQuotaManualModal();
});

// ---------- v1.0.3: notebook bersama ----------
const notebookModal = document.getElementById('notebook-modal');

async function openNotebookModal() {
  document.getElementById('notebook-title').textContent = L('notebookTitle');
  document.getElementById('notebook-note').textContent = L('notebookNote');
  const textEl = document.getElementById('notebook-text');
  textEl.placeholder = L('notebookPh');
  document.getElementById('notebook-status').textContent = '';
  document.getElementById('notebook-error').textContent = '';
  document.getElementById('notebook-close').textContent = L('close');
  document.getElementById('notebook-save').textContent = L('save');
  notebookModal.hidden = false;
  try {
    const r = await window.muse.notebookGet();
    textEl.value = (r && r.ok && typeof r.text === 'string') ? r.text : '';
  } catch (e) {
    textEl.value = '';
    document.getElementById('notebook-error').textContent = L('notebookFailed');
  }
  textEl.focus();
}

function closeNotebookModal() { notebookModal.hidden = true; }

document.getElementById('open-notebook').addEventListener('click', openNotebookModal);
document.getElementById('notebook-close').addEventListener('click', closeNotebookModal);
document.getElementById('notebook-backdrop').addEventListener('click', closeNotebookModal);
document.getElementById('notebook-save').addEventListener('click', async () => {
  const statusEl = document.getElementById('notebook-status');
  const errorEl = document.getElementById('notebook-error');
  statusEl.textContent = '';
  errorEl.textContent = '';
  const r = await window.muse.notebookSet(document.getElementById('notebook-text').value);
  if (r && r.ok) statusEl.textContent = L('notebookSaved');
  else errorEl.textContent = L((r && r.errorKey) || 'notebookFailed');
});

// ---------- v1.0.3: backup konfigurasi terenkripsi ----------
// Password diminta lewat modal ini dan hanya diteruskan ke main
// (dialog file di main); tidak disimpan di renderer.
const backupModal = document.getElementById('backup-modal');
let backupMode = 'export'; // 'export' | 'import'

function openBackupModal(mode) {
  backupMode = mode;
  document.getElementById('backup-modal-title').textContent = L(mode === 'export' ? 'backupExportTitle' : 'backupImportTitle');
  const pw = document.getElementById('backup-password');
  const confirm = document.getElementById('backup-password-confirm');
  pw.value = '';
  confirm.value = '';
  pw.placeholder = L('backupPasswordPh');
  confirm.placeholder = L('backupPasswordConfirmPh');
  document.getElementById('backup-confirm-row').style.display = mode === 'export' ? 'block' : 'none';
  document.getElementById('backup-modal-error').textContent = '';
  document.getElementById('backup-cancel').textContent = L('cancel');
  document.getElementById('backup-submit').textContent = L(mode === 'export' ? 'backupExport' : 'backupImport');
  backupModal.hidden = false;
  setTimeout(() => pw.focus(), 0);
}

function closeBackupModal() {
  backupModal.hidden = true;
  document.getElementById('backup-password').value = '';
  document.getElementById('backup-password-confirm').value = '';
}

function backupShowStatus(text, isError) {
  const statusEl = document.getElementById('backup-status');
  const errorEl = document.getElementById('backup-error');
  if (statusEl) statusEl.textContent = isError ? '' : text;
  if (errorEl) errorEl.textContent = isError ? text : '';
}

document.getElementById('backup-export').addEventListener('click', () => openBackupModal('export'));
document.getElementById('backup-import').addEventListener('click', () => openBackupModal('import'));
document.getElementById('backup-cancel').addEventListener('click', closeBackupModal);
document.getElementById('backup-backdrop').addEventListener('click', closeBackupModal);
document.getElementById('backup-submit').addEventListener('click', async () => {
  const password = document.getElementById('backup-password').value;
  const errorEl = document.getElementById('backup-modal-error');
  if (password.length < 4) { errorEl.textContent = L('backupPasswordTooShort'); return; }
  if (backupMode === 'export'
    && password !== document.getElementById('backup-password-confirm').value) {
    errorEl.textContent = L('backupPasswordMismatch');
    return;
  }
  if (backupMode === 'import') {
    const go = await window.muse.confirm(L('backupImportConfirm'), [L('cancel'), L('backupImportYes')]);
    if (!go) return;
  }
  const r = backupMode === 'export'
    ? await window.muse.backupExport(password)
    : await window.muse.backupImport(password);
  if (r && r.cancelled) { closeBackupModal(); return; } // batal di dialog file
  if (!r || !r.ok) {
    errorEl.textContent = L((r && r.errorKey) || 'backupFailed');
    return;
  }
  closeBackupModal();
  backupShowStatus(
    backupMode === 'export' ? L('backupExported') : L('backupImported', r.imported || 0),
    false,
  );
});
['backup-password', 'backup-password-confirm'].forEach(id => {
  document.getElementById(id).addEventListener('keydown', (e) => {
    if (e.key === 'Enter') document.getElementById('backup-submit').click();
    if (e.key === 'Escape') closeBackupModal();
  });
});

// v1.0.0 room — BEGIN: Ruang Kru (seksi di home.html).
// Alur data: main menyimpan room.json; renderer mengambilnya lewat
// muse:room-get (roomGet) dan me-render ulang saat state broadcast
// datang (render -> applyRoomSection -> refreshRoom). Pesan TIDAK
// dikirim dari sini langsung ke muse.ai — relay otomatis jalan di main
// (tiap 15 menit), relay manual = tombol Salin (main menulis clipboard
// via muse:room-copy, fallback navigator.clipboard bila gagal).
let roomData = null; // { messages, relayEnabled, perAccount, accounts }
let roomLoading = false;
let roomDirty = false; // refresh diminta saat fetch sedang jalan
let roomListSig = '';
let roomFormSig = '';
let roomAcctSig = '';

function roomAccountName(slot) {
  const list = (roomData && roomData.accounts) || state.accounts || [];
  const acc = list.find(a => a.slot === Number(slot));
  return acc ? acc.name : ('Akun ' + (Number(slot) + 1));
}

function roomAccountColor(slot) {
  const list = (roomData && roomData.accounts) || state.accounts || [];
  const acc = list.find(a => a.slot === Number(slot));
  return (acc && acc.color) || '#8b5cf6';
}

function roomTargetLabel(msg) {
  if (msg.target === 'all') return L('roomTargetAll');
  return roomAccountName(msg.target);
}

function roomTime(ts) {
  try {
    return new Date(ts).toLocaleString(L('dateLocale'), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch (e) { return ''; }
}

// Teks statis seksi Room (dipanggil tiap render — idempotent).
function applyRoomStaticTexts() {
  const setText = (id, key) => { const el = document.getElementById(id); if (el) el.textContent = L(key); };
  setText('room-title', 'roomTitle');
  setText('room-subtitle', 'roomSubtitle');
  setText('room-manual-note', 'roomManualNote');
  setText('room-relay-toggle-label', 'roomRelayAuto');
  setText('room-relay-now', 'roomRelayNow');
  setText('room-peraccount-label', 'roomPerAccount');
  setText('room-rounds-label', 'roomRoundsLabel');
  const roundsSel = document.getElementById('room-rounds');
  if (roundsSel) {
    ['roomRounds0', 'roomRounds1', 'roomRounds2'].forEach((k, i) => {
      if (roundsSel.options[i]) roundsSel.options[i].textContent = L(k);
    });
  }
  setText('room-send', 'roomSend');
  setText('room-list-title', 'roomListTitle');
  setText('room-clear', 'roomClear');
  setText('room-back', 'roomBack');
  const textEl = document.getElementById('room-text');
  if (textEl) textEl.placeholder = L('roomTextPh');
  const fromSel = document.getElementById('room-from');
  if (fromSel) fromSel.setAttribute('aria-label', L('roomFromLabel'));
  const targetSel = document.getElementById('room-target');
  if (targetSel) targetSel.setAttribute('aria-label', L('roomTargetLabel'));
}

// Ganti seksi Beranda <-> Room berdasarkan state.active; badge tombol
// Room = jumlah kiriman antre (state.room.queued dari main).
function applyRoomSection() {
  const showRoom = state.active === 'room';
  const homeMain = document.getElementById('home-main');
  const roomSection = document.getElementById('room-section');
  if (homeMain) homeMain.style.display = showRoom ? 'none' : '';
  if (roomSection) roomSection.style.display = showRoom ? '' : 'none';
  applyRoomStaticTexts();
  const label = document.getElementById('go-room-label');
  if (label) label.textContent = L('roomTitle');
  const badge = document.getElementById('go-room-badge');
  const queued = (state.room && state.room.queued) || 0;
  if (badge) {
    badge.hidden = queued <= 0;
    badge.textContent = String(queued);
    badge.title = L('roomQueuedTitle');
  }
  if (showRoom) refreshRoom();
}

async function refreshRoom() {
  if (roomLoading) { roomDirty = true; return; }
  roomLoading = true;
  try {
    const r = await window.muse.roomGet();
    if (r && r.ok && r.room) { roomData = r.room; renderRoom(); }
    else {
      const el = document.getElementById('room-status');
      if (el) el.textContent = L('roomErrorGeneric');
    }
  } catch (e) {
    const el = document.getElementById('room-status');
    if (el) el.textContent = L('roomErrorGeneric');
  } finally {
    roomLoading = false;
    if (roomDirty) { roomDirty = false; refreshRoom(); }
  }
}

// Opsi pengirim + tujuan. Tujuan TIDAK memuat pengirim yang dipilih
// (main juga menolaknya dengan roomSelfTarget — ini hanya UX).
function renderRoomForm() {
  const accounts = (roomData && roomData.accounts) || [];
  const fromSel = document.getElementById('room-from');
  const targetSel = document.getElementById('room-target');
  if (!fromSel || !targetSel) return;
  const sig = JSON.stringify(accounts.map(a => [a.slot, a.name])) + '|' + fromSel.value;
  if (sig === roomFormSig) return;
  roomFormSig = sig;
  const prevFrom = fromSel.value;
  const prevTarget = targetSel.value;
  fromSel.innerHTML = accounts.map(a =>
    `<option value="${a.slot}">${esc(a.name)}</option>`).join('');
  if (prevFrom && accounts.some(a => String(a.slot) === prevFrom)) fromSel.value = prevFrom;
  const fromSlot = Number(fromSel.value);
  const targets = accounts.filter(a => a.slot !== fromSlot);
  targetSel.innerHTML = `<option value="all">${esc(L('roomTargetAll'))}</option>` +
    targets.map(a => `<option value="${a.slot}">${esc(a.name)}</option>`).join('');
  if (prevTarget && (prevTarget === 'all' || targets.some(a => String(a.slot) === prevTarget))) {
    targetSel.value = prevTarget;
  }
}

// Toggle relay per akun (default aktif bila tidak ada di map).
function renderRoomAccountToggles() {
  const wrap = document.getElementById('room-account-toggles');
  if (!wrap) return;
  const accounts = (roomData && roomData.accounts) || [];
  const per = (roomData && roomData.perAccount) || {};
  const sig = JSON.stringify(accounts.map(a => [a.slot, a.name, per[String(a.slot)] !== false]));
  if (sig === roomAcctSig) return;
  roomAcctSig = sig;
  wrap.innerHTML = '';
  if (!accounts.length) {
    const p = document.createElement('p');
    p.className = 'room-empty';
    p.textContent = L('roomNoAccounts');
    wrap.appendChild(p);
    return;
  }
  for (const acc of accounts) {
    const label = document.createElement('label');
    label.className = 'room-acct-toggle';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = per[String(acc.slot)] !== false;
    box.addEventListener('change', async () => {
      await window.muse.roomRelayAccount(acc.slot, box.checked);
      refreshRoom();
    });
    const dot = document.createElement('span');
    dot.className = 'room-sender-dot';
    dot.style.background = acc.color || '#8b5cf6';
    const name = document.createElement('span');
    name.textContent = acc.name;
    label.append(box, dot, name);
    wrap.appendChild(label);
  }
}

function roomDeliveryReason(error) {
  const keys = {
    'waiting-pin': 'roomWaitingPin',
    'waiting-login': 'roomWaitingLogin',
    'waiting-composer': 'roomWaitingComposer',
    'composer-busy': 'roomComposerBusy',
    'composer-set-failed': 'roomSendFailed',
    'send-unverified': 'roomSendUnverified',
    'send-failed': 'roomSendFailed',
  };
  return keys[error] ? L(keys[error]) : L('roomSendFailed');
}

function roomDeliveryChip(slot, d) {
  const statusKey = d.status === 'delivered' ? 'roomStatusDelivered'
    : d.status === 'failed' ? 'roomStatusFailed' : 'roomStatusQueued';
  const cls = d.status === 'delivered' ? 'delivered' : d.status === 'failed' ? 'failed' : 'queued';
  let html = `<span class="room-delivery ${cls}"><span class="room-delivery-name">${esc(roomAccountName(slot))}</span>: ${esc(L(statusKey))}`;
  if (d.error && d.status !== 'delivered') {
    html += ` <span class="room-delivery-err">(${esc(roomDeliveryReason(d.error))})</span>`;
  }
  // v1.0.4: status balasan setelah terkirim.
  if (d.status === 'delivered' && (d.reply === 'waiting' || d.reply === 'late')) {
    html += ` <span class="room-delivery-err">(${esc(L(d.reply === 'waiting' ? 'roomReplyWaiting' : 'roomReplyLate'))})</span>`;
  }
  return html + '</span>';
}

function renderRoomList() {
  const listEl = document.getElementById('room-list');
  const emptyEl = document.getElementById('room-empty');
  if (!listEl) return;
  const messages = (roomData && roomData.messages) || [];
  const sig = JSON.stringify(messages);
  if (sig === roomListSig) return;
  roomListSig = sig;
  listEl.innerHTML = '';
  if (emptyEl) {
    emptyEl.textContent = messages.length ? '' : L('roomNoMessages');
    emptyEl.style.display = messages.length ? 'none' : '';
  }
  // Terbaru di atas.
  for (const msg of [...messages].reverse()) {
    const box = document.createElement('div');
    box.className = 'room-msg';
    const head = document.createElement('div');
    head.className = 'room-msg-head';
    const dot = document.createElement('span');
    dot.className = 'room-sender-dot';
    dot.style.background = roomAccountColor(msg.fromSlot);
    const sender = document.createElement('span');
    sender.className = 'room-sender';
    sender.textContent = msg.fromName || roomAccountName(msg.fromSlot);
    const target = document.createElement('span');
    target.className = 'room-target';
    target.textContent = '→ ' + roomTargetLabel(msg);
    const time = document.createElement('span');
    time.className = 'room-time';
    time.textContent = roomTime(msg.createdAt);
    head.append(dot, sender, target, time);
    const body = document.createElement('div');
    body.className = 'room-msg-text';
    body.textContent = msg.text;
    box.append(head, body);
    // Status kirim per target.
    const deliveries = msg.deliveries || {};
    const keys = Object.keys(deliveries);
    if (keys.length) {
      const dWrap = document.createElement('div');
      dWrap.className = 'room-deliveries';
      dWrap.innerHTML = keys.map(k => roomDeliveryChip(k, deliveries[k])).join('');
      box.appendChild(dWrap);
    }
    // Balasan relay (bukan pesan room — tidak pernah di-relay ulang).
    for (const rep of (msg.replies || [])) {
      const r = document.createElement('div');
      r.className = 'room-reply';
      const rHead = document.createElement('div');
      rHead.className = 'room-reply-head';
      const rDot = document.createElement('span');
      rDot.className = 'room-sender-dot';
      rDot.style.background = roomAccountColor(rep.fromSlot);
      const rName = document.createElement('span');
      rName.className = 'room-sender';
      rName.textContent = '↩ ' + (rep.fromName || roomAccountName(rep.fromSlot));
      const rTime = document.createElement('span');
      rTime.className = 'room-time';
      rTime.textContent = roomTime(rep.createdAt);
      rHead.append(rDot, rName, rTime);
      const rBody = document.createElement('div');
      rBody.className = 'room-msg-text';
      rBody.textContent = rep.text;
      r.append(rHead, rBody);
      box.appendChild(r);
    }
    // Aksi: Salin + Coba lagi (hanya bila ada yang gagal).
    const actions = document.createElement('div');
    actions.className = 'room-msg-actions';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn-ghost room-btn';
    copyBtn.textContent = L('roomCopy');
    copyBtn.addEventListener('click', async () => {
      const tagged = '[Room — dari ' + (msg.fromName || roomAccountName(msg.fromSlot)) + ']: ' + msg.text;
      const ok = await copyRoomText(tagged);
      if (ok) {
        copyBtn.textContent = L('roomCopied');
        setTimeout(() => { copyBtn.textContent = L('roomCopy'); }, 1500);
      } else {
        const st = document.getElementById('room-status');
        if (st) st.textContent = L('roomCopyFailed');
      }
    });
    actions.appendChild(copyBtn);
    const hasFailed = keys.some(k => deliveries[k].status === 'failed');
    if (hasFailed) {
      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'btn-ghost room-btn';
      retryBtn.textContent = L('roomRetry');
      retryBtn.addEventListener('click', async () => {
        const r = await window.muse.roomRetry(msg.id);
        const st = document.getElementById('room-status');
        if (st) {
          if (r && r.ok && r.relay && r.relay.ok && !r.relay.relayOff) {
            const waiting = (r.relay.skippedPin || 0) + (r.relay.skippedWaiting || 0);
            st.textContent = L('roomRelayDone', r.relay.delivered || 0, r.relay.failed || 0, waiting);
          } else {
            st.textContent = (r && r.ok) ? L('roomRetried', r.retried || 0) : L('roomRelayFailed');
          }
        }
        refreshRoom();
      });
      actions.appendChild(retryBtn);
    }
    box.appendChild(actions);
    listEl.appendChild(box);
  }
}

function renderRoom() {
  const toggle = document.getElementById('room-relay-toggle');
  if (toggle && roomData) toggle.checked = roomData.relayEnabled !== false;
  // v1.0.4: batas putaran grup + apa yang sedang dikerjakan relay.
  const roundsSel = document.getElementById('room-rounds');
  if (roundsSel && roomData && document.activeElement !== roundsSel) roundsSel.value = String(roomData.maxRounds ?? 1);
  const workEl = document.getElementById('room-working');
  if (workEl) {
    const wk = roomData && roomData.working;
    const phaseKey = wk ? ({ opening: 'roomWorkingOpening', sending: 'roomWorkingSending', reply: 'roomWorkingReply' })[wk.phase] : '';
    workEl.textContent = wk && phaseKey ? L(phaseKey, wk.name || roomAccountName(wk.slot)) : '';
  }
  renderRoomForm();
  renderRoomAccountToggles();
  renderRoomList();
}

// Salin via main (clipboard Electron); bila gagal, fallback ke
// clipboard web; bila itu pun gagal, kembalikan false (UI menampilkan
// roomCopyFailed).
async function copyRoomText(text) {
  try {
    const r = await window.muse.roomCopy(text);
    if (r && r.ok) return true;
  } catch (e) {}
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) { return false; }
}

document.getElementById('room-relay-toggle').addEventListener('change', async (e) => {
  await window.muse.roomRelayToggle(e.target.checked);
  refreshRoom();
});
document.getElementById('room-relay-now').addEventListener('click', async () => {
  const st = document.getElementById('room-relay-status');
  if (st) st.textContent = L('roomRelayBusy');
  const r = await window.muse.roomRelayNow();
  if (st) {
    if (!r) st.textContent = L('roomRelayFailed');
    else if (!r.ok) st.textContent = L(r.errorKey || 'roomRelayFailed');
    else if (r.relayOff) st.textContent = L('roomRelayOff');
    else st.textContent = L('roomRelayDone', r.delivered || 0, r.failed || 0, (r.skippedPin || 0) + (r.skippedWaiting || 0));
  }
  refreshRoom();
});
document.getElementById('room-rounds').addEventListener('change', async (e) => {
  await window.muse.roomMaxRounds(Number(e.target.value));
  refreshRoom();
});
document.getElementById('room-from').addEventListener('change', () => { roomFormSig = ''; renderRoomForm(); });
document.getElementById('room-post-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errEl = document.getElementById('room-post-error');
  const textEl = document.getElementById('room-text');
  if (errEl) errEl.textContent = '';
  const text = textEl ? textEl.value : '';
  if (!text.trim()) { if (errEl) errEl.textContent = L('roomEmpty'); return; }
  const fromSel = document.getElementById('room-from');
  const targetSel = document.getElementById('room-target');
  if (!fromSel.value || !((roomData && roomData.accounts) || []).length) {
    if (errEl) errEl.textContent = L('roomNoAccounts');
    return;
  }
  const r = await window.muse.roomPost(Number(fromSel.value), targetSel.value, text);
  if (!r || !r.ok) {
    if (errEl) errEl.textContent = L((r && r.errorKey) || 'roomErrorGeneric');
    return;
  }
  if (textEl) textEl.value = '';
  refreshRoom();
});
document.getElementById('room-clear').addEventListener('click', async () => {
  const go = await window.muse.confirm(L('roomClearConfirm'), [L('cancel'), L('roomClearYes')]);
  if (!go) return;
  await window.muse.roomClear();
  roomListSig = '';
  refreshRoom();
});
document.getElementById('room-back').addEventListener('click', () => window.muse.goHome());
document.getElementById('go-room').addEventListener('click', () => window.muse.goRoom());
// v1.0.0 room — END

window.muse.onState(s => { state = s; render(); });
window.muse.getState().then(s => { state = s; render(); });
