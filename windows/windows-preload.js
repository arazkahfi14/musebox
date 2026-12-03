const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('muse', {
  getState: () => ipcRenderer.invoke('muse:get-state'),
  onState: (cb) => ipcRenderer.on('muse:state', (_e, s) => cb(s)),

  addAccount: (name, jobdesk) => ipcRenderer.invoke('muse:add-account', name, jobdesk),
  openAccount: (slot) => ipcRenderer.invoke('muse:open-account', slot),
  openAll: () => ipcRenderer.invoke('muse:open-all'),
  closeTab: (slot) => ipcRenderer.invoke('muse:close-tab', slot),
  removeAccount: (slot) => ipcRenderer.invoke('muse:remove-account', slot),
  goHome: () => ipcRenderer.invoke('muse:go-home'),
  nav: (action) => ipcRenderer.invoke('muse:nav', action),
  confirm: (message, buttons) => ipcRenderer.invoke('muse:confirm', message, buttons),
  setLanguage: (lang) => ipcRenderer.invoke('muse:set-language', lang),
  openSettings: () => ipcRenderer.invoke('muse:open-settings'),
  onOpenSettings: (cb) => ipcRenderer.on('muse:open-settings', () => cb()),

  // v0.3.0: jobdesk + sinkron kuota manual.
  setJobdesk: (slot, jobdesk) => ipcRenderer.invoke('muse:set-jobdesk', slot, jobdesk),
  refreshQuota: (slot) => ipcRenderer.invoke('muse:refresh-quota', slot),

  // v0.3.0: VPN (mode openvpn/warp/proxy/off; openvpn pakai kode negara).
  vpnGetStatus: () => ipcRenderer.invoke('muse:vpn-get-status'),
  vpnGetCountries: () => ipcRenderer.invoke('muse:vpn-get-countries'),
  vpnConnect: (mode, country) => ipcRenderer.invoke('muse:vpn-connect', mode, country),
  vpnDisconnect: () => ipcRenderer.invoke('muse:vpn-disconnect'),
  vpnSetProxy: (proxy) => ipcRenderer.invoke('muse:vpn-set-proxy', proxy),
  vpnCheckIp: () => ipcRenderer.invoke('muse:vpn-check-ip'),
  vpnOpenProton: () => ipcRenderer.invoke('muse:vpn-open-proton'),
});
