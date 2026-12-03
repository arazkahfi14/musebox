let state = { accounts: [], openSlots: [], active: 'home', settings: { language: 'id' }, version: '0.2.1', dataDir: '', portable: true, vpn: { mode: 'off', status: 'off', ip: null, country: null, countryCode: null, detail: null, serverHost: null, selectedCountry: 'US', countries: [], proxyHost: '', proxyPort: '', proxyUsername: '', proxyHasPassword: false } };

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
function formatQuota(acc) {
  const q = acc.quota;
  if (!q) return '';
  const parts = [];
  if (q.planName) parts.push(q.planName);
  if (typeof q.weeklyUsedPercent === 'number' && q.weeklyUsedPercent >= 0) {
    let w = L('quotaWeekly') + ' ' + trimPct(q.weeklyUsedPercent) + '%';
    if (q.weeklyResetText) w += ' • ' + L('quotaResets') + ' ' + q.weeklyResetText;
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
  if (state.accounts.length >= 10) { errEl.textContent = L('maxAccounts'); return; }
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
  document.getElementById('foot').textContent = L('versionLine', state.version || '0.2.1');
  addName.placeholder = L('addPlaceholder');
  if (addJobdesk) addJobdesk.placeholder = L('jobdeskPlaceholder');
  const personaHint = document.getElementById('add-persona-hint');
  if (personaHint) personaHint.textContent = L('personaHint');
  document.getElementById('add-submit').textContent = L('add');
  document.getElementById('add-cancel').textContent = L('cancel');
  countEl.textContent = L('count', state.accounts.length);
  document.getElementById('open-all').disabled = !state.accounts.length;

  applySettingsTexts();
  renderVpn();

  grid.innerHTML = '';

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

  for (const acc of state.accounts) {
    const card = document.createElement('button');
    card.className = 'card' + (state.openSlots.includes(acc.slot) ? ' open' : '');

    const letter = (acc.name.trim()[0] || 'M').toUpperCase();
    const voxFile = /^[A-Z]$/.test(letter) ? letter : 'default';

    // v0.3.0: jobdesk + baris kuota + penanda pesan belum dibaca.
    let extra = '';
    if (acc.jobdesk) extra += `<span class="jobdesk">${esc(acc.jobdesk)}</span>`;
    const quotaLine = formatQuota(acc);
    if (quotaLine) extra += `<span class="quota">${esc(quotaLine)}</span>`;
    if (acc.unread) {
      let preview = (acc.unreadPreview || '').trim().replace(/\s+/g, ' ');
      if (preview.length > 60) preview = preview.slice(0, 60) + '…';
      extra += `<span class="unread">● ${esc(L('newMessage'))}${preview ? ': ' + esc(preview) : ''}</span>`;
    }

    let meta = (state.openSlots.includes(acc.slot) ? L('openTab') + ' · ' : '') + esc(relTime(acc.lastOpened));
    const sess = sessionText(acc);
    if (sess) meta += ' · ' + esc(sess);

    card.innerHTML = `<span class="name">${esc(acc.name)}</span>${extra}<br><span class="meta">${meta}</span>
<span class="edit-jobdesk" title="${esc(L('editJobdesk'))}" aria-label="${esc(L('editJobdesk'))}">&#9998;</span>
<span class="remove" title="${esc(L('removeTitle'))}" aria-label="${esc(L('removeTitle'))}">&#10005;</span>`;

    // Avatar voxel: PNG kubus 3D per huruf (renderer/voxels/<huruf>.png).
    // Kalau file hilang, jatuh ke kotak warna huruf sebagai cadangan.
    const img = document.createElement('img');
    img.className = 'avatar-voxel';
    img.src = `voxels/${voxFile}.png`;
    img.alt = '';
    img.draggable = false;
    img.addEventListener('error', () => {
      const fb = document.createElement('span');
      fb.className = 'avatar-fallback';
      fb.style.background = acc.color;
      fb.textContent = letter;
      img.replaceWith(fb);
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
      window.muse.openAccount(acc.slot);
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
  document.getElementById('settings-close').textContent = L('close');
  document.getElementById('lang-id').setAttribute('aria-pressed', lang() === 'id' ? 'true' : 'false');
  document.getElementById('lang-en').setAttribute('aria-pressed', lang() === 'en' ? 'true' : 'false');

  // v0.3.0: label-label bagian VPN.
  const setText = (id, key) => { const el = document.getElementById(id); if (el) el.textContent = L(key); };
  setText('vpn-label', 'vpnTitle');
  setText('vpn-country-label', 'vpnCountryLabel');
  setText('vpn-check-ip', 'vpnCheckIp');
  setText('vpn-proton', 'vpnProton');
  setText('vpn-proxy-save', 'vpnProxySave');
  setText('vpn-note', 'vpnNote');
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

function vpnStatusText(v) {
  if (!v) return L('vpnOff');
  if (v.status === 'connecting') return L('vpnConnecting');
  if (v.status === 'connected') {
    const where = v.country ? v.country : (v.countryCode || '');
    return L('vpnConnected', where || 'VPN') + (v.ip ? ' · ' + v.ip : '');
  }
  if (v.status === 'error') {
    if (v.detail === 'vpn-wrong-country' || v.detail === 'vpn-not-us') {
      return L('vpnError') + ' (' + L('vpnErrWrongCountry') + ')';
    }
    return L('vpnError') + (v.detail ? ' (' + v.detail + ')' : '');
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
  const modes = { off: 'vpn-off', openvpn: 'vpn-openvpn', warp: 'vpn-warp', proxy: 'vpn-proxy' };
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
  const errEl2 = document.getElementById('vpn-error');
  if (errEl2 && v.status !== 'error' && v.status !== 'connecting') errEl2.textContent = '';
}

function vpnShowError(errorKey) {
  const el = document.getElementById('vpn-error');
  if (!el) return;
  const map = {
    openvpnMissing: 'vpnErrOpenvpnMissing',
    warpMissing: 'vpnErrWarpMissing',
    warpFailed: 'vpnErrWarpFailed',
    vpnNoUs: 'vpnErrNoUs',
    vpnNoCountry: 'vpnErrNoCountry',
    vpnListFailed: 'vpnErrListFailed',
    vpnWriteFailed: 'vpnErrWriteFailed',
    vpnTimeout: 'vpnErrTimeout',
    vpnCancelled: 'vpnErrCancelled',
    proxyIncomplete: 'vpnErrProxyIncomplete',
    protonMissing: 'vpnErrProtonMissing',
    vpnBadMode: 'vpnErrBadMode',
  };
  el.textContent = L(map[errorKey] || 'vpnErrGeneric');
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
document.getElementById('vpn-openvpn').addEventListener('click', () => vpnSetMode('openvpn'));
document.getElementById('vpn-warp').addEventListener('click', () => vpnSetMode('warp'));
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
});

document.getElementById('lang-id').addEventListener('click', () => window.muse.setLanguage('id'));
document.getElementById('lang-en').addEventListener('click', () => window.muse.setLanguage('en'));

window.muse.onOpenSettings(openSettings);

document.getElementById('open-all').addEventListener('click', () => window.muse.openAll());
document.getElementById('add-cancel').addEventListener('click', () => { addForm.style.display = 'none'; errEl.textContent = ''; });
document.getElementById('add-submit').addEventListener('click', async () => {
  const r = await window.muse.addAccount(addName.value, addJobdesk ? addJobdesk.value : '');
  if (r.ok) { addForm.style.display = 'none'; errEl.textContent = ''; }
  else errEl.textContent = L(r.errorKey || 'maxAccounts');
});

addName.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('add-submit').click(); });

window.muse.onState(s => { state = s; render(); });
window.muse.getState().then(s => { state = s; render(); });
