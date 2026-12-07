let state = { accounts: [], openSlots: [], active: 'home', settings: { language: 'id' }, vpn: { mode: 'off', status: 'off' } };

const tabsEl = document.getElementById('tabs');

const lang = () => (state.settings && state.settings.language) || 'id';

const L = (key, ...args) => t(lang(), key, ...args);

function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function render() {
  document.documentElement.lang = lang();

  // v1.0.0 room — BEGIN: tab Room bukan tab akun — tombol nav mati di Room.
  const onAccount = state.active !== 'home' && state.active !== 'room'; // termasuk tab ChatGPT
  // v1.0.0 room — END

  // v0.3.0-fix: tombol navigasi dipulihkan (sempat terbuang saat tulis ulang).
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

  // v0.3.0: tombol status VPN (klik = buka Pengaturan bagian VPN).
  const vpnBtn = document.getElementById('vpn-btn');
  if (vpnBtn) {
    const v = state.vpn || { mode: 'off', status: 'off' };
    let label = 'VPN: ' + L('vpnOffShort');
    let cls = 'vpn-btn off';
    if (v.status === 'connecting') { label = 'VPN: …'; cls = 'vpn-btn connecting'; }
    else if (v.mode === 'urban' && v.status === 'connected') { label = 'Urban ✓'; cls = 'vpn-btn on'; }
    else if (v.mode === 'urban' && v.status === 'error') { label = 'Urban !'; cls = 'vpn-btn error'; }
    else if (v.status === 'connected' && v.countryCode === 'US') { label = 'VPN: USA ✓'; cls = 'vpn-btn us'; }
    else if (v.status === 'connected') { label = 'VPN: ' + (v.countryCode || v.country || '✓'); cls = 'vpn-btn on'; }
    else if (v.status === 'error') { label = 'VPN: !'; cls = 'vpn-btn error'; }
    vpnBtn.textContent = label;
    vpnBtn.className = cls;
    vpnBtn.title = (v.ip ? 'IP: ' + v.ip + ' · ' : '') + (v.country || L('vpnTitle'));
  }

  tabsEl.innerHTML = '';

  const homeTab = document.createElement('button');
  homeTab.className = 'tab' + (state.active === 'home' ? ' active' : '');
  homeTab.innerHTML = '<span class="dot" style="background:#3b82f6"></span><span class="tname">' + esc(L('home')) + '</span>';
  homeTab.addEventListener('click', () => window.muse.goHome());
  tabsEl.appendChild(homeTab);

  // v1.0.0 room — BEGIN: tab "Ruang Kru" (pesan antar akun). Lencana
  // ungu = jumlah kiriman yang masih antre (dari state.room.queued).
  const roomTab = document.createElement('button');
  roomTab.className = 'tab' + (state.active === 'room' ? ' active' : '');
  const roomQueued = (state.room && state.room.queued > 0)
    ? '<span class="room-badge" title="' + esc(L('roomQueuedTitle')) + '">' + state.room.queued + '</span>' : '';
  roomTab.innerHTML = '<span class="dot" style="background:#8b5cf6"></span><span class="tname">' + esc(L('roomTitle')) + '</span>' + roomQueued;
  roomTab.addEventListener('click', () => window.muse.goRoom());
  tabsEl.appendChild(roomTab);
  // v1.0.0 room — END

  // Tab khusus ChatGPT (bukan akun Muse): satu tab tetap, sesi sendiri.
  const chatgptTab = document.createElement('button');
  chatgptTab.className = 'tab' + (state.active === 'chatgpt' ? ' active' : '');
  chatgptTab.innerHTML = '<span class="dot" style="background:#10a37f"></span><span class="tname">' + esc(L('chatgptTitle')) + '</span>';
  chatgptTab.addEventListener('click', () => window.muse.goChatgpt());
  tabsEl.appendChild(chatgptTab);

  for (const slot of state.openSlots) {
    const acc = state.accounts.find(a => a.slot === slot);
    if (!acc) continue;
    const tab = document.createElement('button');
    tab.className = 'tab' + (state.active === slot ? ' active' : '');
    // v0.3.0: titik merah bila ada pesan belum dibaca; angka Approval bila ada.
    const unreadDot = acc.unread ? '<span class="unread-dot" title="' + esc(L('newMessage')) + '"></span>' : '';
    const appr = (typeof acc.approvals === 'number' && acc.approvals > 0)
      ? '<span class="appr-badge" title="Approval">' + acc.approvals + '</span>' : '';
    tab.innerHTML = `<span class="dot" style="background:${esc(acc.color)}"></span><span class="tname">${esc(acc.name)}</span>${unreadDot}${appr}<span class="x" title="${esc(L('closeTab'))}">&#10005;</span>`;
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
document.getElementById('vpn-btn').addEventListener('click', () => window.muse.openSettings());

window.muse.onState(s => { state = s; render(); });
window.muse.getState().then(s => { state = s; render(); });
