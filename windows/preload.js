const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('muse', {
  getState: () => ipcRenderer.invoke('muse:get-state'),
  onState: (cb) => ipcRenderer.on('muse:state', (_e, s) => cb(s)),
  addAccount: (name) => ipcRenderer.invoke('muse:add-account', name),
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
});
