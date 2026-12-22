const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('settings', {
  state: () => ipcRenderer.invoke('settings'),
  licenses: () => ipcRenderer.invoke('licenses'),
  change: (key, value) => ipcRenderer.invoke('preference',key,value),
  previewSound: () => ipcRenderer.invoke('preview-sound'),
  setObsPreview: enabled => ipcRenderer.invoke('obs-preview',enabled),
  adjustTitleWidth: width => ipcRenderer.invoke('adjust-title-width',width),
  adjustVolume: volume => ipcRenderer.invoke('adjust-volume',volume),
  connect: secret => ipcRenderer.invoke('connect',secret),
  disconnect: () => ipcRenderer.invoke('disconnect'),
  forget: () => ipcRenderer.invoke('forget'),
  listen: callback => ipcRenderer.on('state', (_,state) => callback(state)),
})
