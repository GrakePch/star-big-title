const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('titles', {
  listen: callback => ipcRenderer.on('title', (_, value) => callback(value)),
  onClear: callback => ipcRenderer.on('clear-title', (_,finishSound) => callback(finishSound)),
  onTitleWidth: callback => ipcRenderer.on('title-width', (_,percent) => callback(percent)),
  onVolume: callback => ipcRenderer.on('sound-volume', (_,volume) => callback(volume)),
  onPreview: callback => ipcRenderer.on('preview-sound', () => callback()),
  ready: id => ipcRenderer.send('title-ready', id),
})
