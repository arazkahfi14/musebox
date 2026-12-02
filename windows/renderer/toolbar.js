let state = { accounts: [], openSlots: [], active: 'home', settings: { language: 'id' } };
const tabsEl = document.getElementById('tabs');
const lang = () => (state.settings && state.settings.language) || 'id';
const L = (key, ...args) => t(lang(), key, ...args);

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function render() {
  document.documentElement.lang = lang();
  const onAccount = state.active !== 'home';
  document.getElementById('nav-back').disabled = !onAccount;
  document.getElementById('nav-forward').disabled = !onAccount;
  document.getElementById('nav-reload').disabled = !onAccount;
  document.getElementById('nav-back').title = L('back');
  document.getElementById('nav-forward').title = L('forward');
  document.getElementById('nav-reload').title = L('reload');
  document.getElementById('nav-home').title = L('home');
  document.getElementById('tab-add').title = L('addTab');
  const settingsBtn = document.getElementById('settings-btn');
  settingsBtn.innerHTML = '&#9881; ' + esc(L('settings'));
  settingsBtn.setAttribute('aria-label', L('settings'));
  tabsEl.innerHTML = '';

  const homeTab = document.createElement('button');
  homeTab.className = 'tab' + (state.active === 'home' ? ' active' : '');
  homeTab.innerHTML = '<span class="dot" style="background:#3b82f6"></span><span class="tname">' + esc(L('home')) + '</span>';
  homeTab.addEventListener('click', () => window.muse.goHome());
  tabsEl.appendChild(homeTab);

  for (const slot of state.openSlots) {
    const acc = state.accounts.find(a => a.slot === slot);
    if (!acc) continue;
    const tab = document.createElement('button');
    tab.className = 'tab' + (state.active === slot ? ' active' : '');
    tab.innerHTML = `<span class="dot" style="background:${esc(acc.color)}"></span><span class="tname">${esc(acc.name)}</span><span class="x" title="${esc(L('closeTab'))}">&#10005;</span>`;
    tab.addEventListener('click', (e) => {
      if (e.target.classList.contains('x')) { e.stopPropagation(); window.muse.closeTab(slot); return; }
      window.muse.openAccount(slot);
    });
    tabsEl.appendChild(tab);
  }
}

document.getElementById('nav-back').addEventListener('click', () => window.muse.nav('back'));
document.getElementById('nav-forward').addEventListener('click', () => window.muse.nav('forward'));
document.getElementById('nav-reload').addEventListener('click', () => window.muse.nav('reload'));
document.getElementById('nav-home').addEventListener('click', () => window.muse.goHome());
document.getElementById('tab-add').addEventListener('click', () => window.muse.goHome());
document.getElementById('settings-btn').addEventListener('click', () => window.muse.openSettings());

window.muse.onState(s => { state = s; render(); });
window.muse.getState().then(s => { state = s; render(); });
