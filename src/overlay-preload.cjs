const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('titles', {
  listen: callback => ipcRenderer.on('title', (_, value) => callback(value)),
  onZoomTime: callback => ipcRenderer.on('zoom-time', (_, id, ms) => callback(id, ms)),
  onClear: callback => ipcRenderer.on('clear-title', (_, finishSound) => callback(finishSound)),
  onTitleWidth: callback => ipcRenderer.on('title-width', (_, percent) => callback(percent)),
  onVolume: callback => ipcRenderer.on('sound-volume', (_, volume) => callback(volume)),
  onPreview: callback => ipcRenderer.on('preview-sound', () => callback()),
  onHideAll: callback => ipcRenderer.on('hide-all', (_, hidden) => callback(Boolean(hidden))),
  onFlightHudVisible: callback => ipcRenderer.on('flight-hud-visible', (_, visible) => callback(Boolean(visible))),
  onTacticalRingVisible: callback => ipcRenderer.on('tactical-ring-visible', (_, visible) => callback(Boolean(visible))),
  onFlightAlign: callback => ipcRenderer.on('flight-align', (_, align) => callback(align)),
  onAutoFadeIdle: callback => ipcRenderer.on('auto-fade-idle', (_, enabled) => callback(Boolean(enabled))),
  onWidgetStyle: callback => ipcRenderer.on('widget-style', (_, style) => callback(style)),
  ready: id => ipcRenderer.send('title-ready', id),
})

contextBridge.exposeInMainWorld('telemetry', {
  onFrame: callback => ipcRenderer.on('telemetry-frame', (_, frame) => callback(frame)),
  resolveShipModel: info => ipcRenderer.invoke('resolve-ship-model', info),
})
