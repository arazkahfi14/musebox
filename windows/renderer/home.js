let state = { accounts: [], openSlots: [], active: 'home', settings: { language: 'id' }, version: '0.2.1', dataDir: '', portable: true };
const grid = document.getElementById('grid');
const countEl = document.getElementById('count');
const errEl = document.getElementById('error');
const addForm = document.getElementById('add-form');
const addName = document.getElementById('add-name');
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

function openAddForm() {
  if (state.accounts.length >= 10) { errEl.textContent = L('maxAccounts'); return; }
  errEl.textContent = '';
  addForm.style.display = 'flex';
  addName.value = '';
  addName.focus();
}

function render() {
  document.documentElement.lang = lang();
  document.getElementById('tagline').textContent = L('tagline');
  document.getElementById('open-all').textContent = L('openAll');
  document.getElementById('section-title').textContent = L('chooseAccount');
  document.getElementById('foot').textContent = L('versionLine', state.version || '0.2.1');
  addName.placeholder = L('addPlaceholder');
  document.getElementById('add-submit').textContent = L('add');
  document.getElementById('add-cancel').textContent = L('cancel');
  countEl.textContent = L('count', state.accounts.length);
  document.getElementById('open-all').disabled = !state.accounts.length;
  applySettingsTexts();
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
    card.innerHTML = `<span class="name">${esc(acc.name)}</span><br><span class="meta">${state.openSlots.includes(acc.slot) ? L('openTab') + ' · ' : ''}${esc(relTime(acc.lastOpened))}</span>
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

// ---------- Pengaturan (modal bahasa + folder data) ----------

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
}
function openSettings() {
  applySettingsTexts();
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
});
document.getElementById('lang-id').addEventListener('click', () => window.muse.setLanguage('id'));
document.getElementById('lang-en').addEventListener('click', () => window.muse.setLanguage('en'));
window.muse.onOpenSettings(openSettings);

document.getElementById('open-all').addEventListener('click', () => window.muse.openAll());
document.getElementById('add-cancel').addEventListener('click', () => { addForm.style.display = 'none'; errEl.textContent = ''; });
document.getElementById('add-submit').addEventListener('click', async () => {
  const r = await window.muse.addAccount(addName.value);
  if (r.ok) { addForm.style.display = 'none'; errEl.textContent = ''; }
  else errEl.textContent = L(r.errorKey || 'maxAccounts');
});
addName.addEventListener('keydown', (e) => { if (e.key === 'Enter') document.getElementById('add-submit').click(); });

window.muse.onState(s => { state = s; render(); });
window.muse.getState().then(s => { state = s; render(); });
