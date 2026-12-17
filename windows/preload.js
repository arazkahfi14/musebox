const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('muse', {
  getState: () => ipcRenderer.invoke('muse:get-state'),
  onState: (cb) => ipcRenderer.on('muse:state', (_e, s) => cb(s)),

  // v1.0.1 accounts — BEGIN: tambah akun tanpa email (login Gmail di tab) + toggle VPN per akun.
  addAccount: (name, jobdesk) => ipcRenderer.invoke('muse:add-account', name, jobdesk),
  setAccountVpn: (slot, enabled) => ipcRenderer.invoke('muse:set-account-vpn', slot, enabled),
  // v1.0.1 accounts — END
  openAccount: (slot) => ipcRenderer.invoke('muse:open-account', slot),
  openAll: () => ipcRenderer.invoke('muse:open-all'),
  closeTab: (slot) => ipcRenderer.invoke('muse:close-tab', slot),
  removeAccount: (slot) => ipcRenderer.invoke('muse:remove-account', slot),
  goHome: () => ipcRenderer.invoke('muse:go-home'),
  goChatgpt: () => ipcRenderer.invoke('muse:go-chatgpt'),
  setChatgptVpn: (enabled) => ipcRenderer.invoke('muse:set-chatgpt-vpn', enabled),
  nav: (action) => ipcRenderer.invoke('muse:nav', action),
  confirm: (message, buttons) => ipcRenderer.invoke('muse:confirm', message, buttons),
  setLanguage: (lang) => ipcRenderer.invoke('muse:set-language', lang),
  openSettings: () => ipcRenderer.invoke('muse:open-settings'),
  onOpenSettings: (cb) => ipcRenderer.on('muse:open-settings', () => cb()),

  // v0.3.0: jobdesk + sinkron kuota manual.
  setJobdesk: (slot, jobdesk) => ipcRenderer.invoke('muse:set-jobdesk', slot, jobdesk),
  // v1.0.0 avatar: chibi Mugiwara per akun + upload gambar sendiri.
  setAvatar: (slot, avatar) => ipcRenderer.invoke('muse:set-avatar', slot, avatar),
  setCustomAvatar: (slot) => ipcRenderer.invoke('muse:set-custom-avatar', slot),
  removeCustomAvatar: (slot) => ipcRenderer.invoke('muse:remove-custom-avatar', slot),
  customAvatarData: (slot) => ipcRenderer.invoke('muse:custom-avatar-data', slot),
  refreshQuota: (slot) => ipcRenderer.invoke('muse:refresh-quota', slot),

  // v0.3.0: VPN (mode openvpn/warp/proxy/off; openvpn pakai kode negara).
  vpnGetStatus: () => ipcRenderer.invoke('muse:vpn-get-status'),
  vpnGetCountries: () => ipcRenderer.invoke('muse:vpn-get-countries'),
  vpnConnect: (mode, country) => ipcRenderer.invoke('muse:vpn-connect', mode, country),
  vpnDisconnect: () => ipcRenderer.invoke('muse:vpn-disconnect'),
  vpnSetProxy: (proxy) => ipcRenderer.invoke('muse:vpn-set-proxy', proxy),
  vpnCheckIp: () => ipcRenderer.invoke('muse:vpn-check-ip'),
  vpnOpenProton: () => ipcRenderer.invoke('muse:vpn-open-proton'),
  vpnOpenUrban: () => ipcRenderer.invoke('muse:vpn-open-urban'),

  // Ruang Kru: tab Room + relay manual/otomatis.
  goRoom: () => ipcRenderer.invoke('muse:go-room'),
  roomGet: () => ipcRenderer.invoke('muse:room-get'),
  roomPost: (fromSlot, target, text) => ipcRenderer.invoke('muse:room-post', fromSlot, target, text),
  roomClear: () => ipcRenderer.invoke('muse:room-clear'),
  roomCopy: (text) => ipcRenderer.invoke('muse:room-copy', text),
  roomRelayNow: () => ipcRenderer.invoke('muse:room-relay-now'),
  roomRelayToggle: (enabled) => ipcRenderer.invoke('muse:room-relay-toggle', enabled),
  roomRelayAccount: (slot, enabled) => ipcRenderer.invoke('muse:room-relay-account', slot, enabled),
  roomRetry: (messageId) => ipcRenderer.invoke('muse:room-retry', messageId),
  roomMaxRounds: (value) => ipcRenderer.invoke('muse:room-max-rounds', value),

  // v0.3.3: PIN pengunci per akun (verifikasi di main; renderer tidak
  // pernah menerima PIN asli).
  setPin: (slot, pin, pinBy) => ipcRenderer.invoke('muse:set-pin', slot, pin, pinBy),
  changePin: (slot, oldPin, newPin, pinBy) => ipcRenderer.invoke('muse:change-pin', slot, oldPin, newPin, pinBy),
  removePin: (slot, pin) => ipcRenderer.invoke('muse:remove-pin', slot, pin),
  verifyPin: (slot, pin) => ipcRenderer.invoke('muse:verify-pin', slot, pin),

  // v1.0.3: kuota manual per akun + notebook bersama + backup
  // konfigurasi terenkripsi berpassword (dialog file di main;
  // password hanya lewat, tidak disimpan).
  setQuotaManual: (slot, remainingPercent) => ipcRenderer.invoke('muse:set-quota-manual', slot, remainingPercent),
  notebookGet: () => ipcRenderer.invoke('muse:notebook-get'),
  notebookSet: (text) => ipcRenderer.invoke('muse:notebook-set', text),
  backupExport: (password) => ipcRenderer.invoke('muse:backup-export', password),
  backupImport: (password) => ipcRenderer.invoke('muse:backup-import', password),

  // v0.3.3: update in-place + impor data lama + restart.
  checkUpdate: () => ipcRenderer.invoke('muse:check-update'),
  applyUpdate: () => ipcRenderer.invoke('muse:apply-update'),
  importOldData: () => ipcRenderer.invoke('muse:import-old-data'),
  restartApp: () => ipcRenderer.invoke('muse:restart'),
  onUpdateAvailable: (cb) => ipcRenderer.on('muse:update-available', (_e, info) => cb(info)),
});
