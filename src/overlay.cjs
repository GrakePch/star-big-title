const path = require('node:path')
const { BrowserWindow, screen, ipcMain } = require('electron')
const { gameRect } = require('./game-window.cjs')
const { titleText } = require('./titles.cjs')
const { RAMP_MS, FADE_MS } = require('./quantum-zoom.cjs')
const idleSize = { width:64, height:64 }

function createOverlay() {
  const window = new BrowserWindow({
    show:false, ...idleSize, transparent:true, frame:false, backgroundColor:'#00000000',
    focusable:false, skipTaskbar:true, hasShadow:false, resizable:false, movable:false,
    fullscreenable:false, minimizable:false, maximizable:false,
    webPreferences: { preload:path.join(__dirname,'overlay-preload.cjs'), partition:'overlay',
      contextIsolation:true, sandbox:true, nodeIntegration:false, backgroundThrottling:false,
      autoplayPolicy:'no-user-gesture-required' },
  })
  window.setIgnoreMouseEvents(true)
  window.setAlwaysOnTop(true, 'screen-saver')
  window.webContents.setWindowOpenHandler(() => ({ action:'deny' }))
  window.webContents.on('will-navigate', event => event.preventDefault())
  // Windows fades in a newly shown native window. Keep it mapped and switch
  // only the text, with a tiny empty surface between titles.
  const loaded = window.loadFile(path.join(__dirname, 'overlay.html')).then(() => {
    if (!window.isDestroyed()) window.showInactive()
  })
  let id = 0, checking, timeout, live = false, replaying = false, zooming = false

  function hide(finishSound = false) {
    if (!live && !timeout && !pending) return
    ++id
    clearInterval(checking)
    clearTimeout(timeout)
    live = false
    replaying = false
    zooming = false
    timeout = pending = null
    if (!window.isDestroyed()) {
      window.webContents.send('clear-title',finishSound)
      window.setBounds({ ...window.getBounds(), ...idleSize })
    }
  }

  function follow() {
    const bounds = gameRect()
    if (!bounds) {
      hide()
      return false
    }
    const target = screen.screenToDipRect(null, bounds)
    const last = window.getBounds()
    if (Object.keys(target).some(k => last[k] !== target[k])) window.setBounds(target)
    return true
  }

  let pending
  function ready(event, token) {
    if (window.isDestroyed() || event.sender !== window.webContents || pending !== token) return
    pending = null
    if (live && !follow()) return
    if (live && !zooming) checking = setInterval(follow, 100)
    clearTimeout(timeout)
    timeout = setTimeout(() => hide(true), 3000)
  }
  ipcMain.on('title-ready', ready)

  function show(place, mode, previewBounds, zoomMs) {
    hide()
    if (mode === 'off') return false
    live = !previewBounds
    if (previewBounds) window.setBounds(previewBounds)
    else if (!follow()) return false
    const token = ++id
    pending = token
    if (zoomMs !== undefined) {
      zooming = true
      checking = setInterval(follow, 100)
      // A frozen game can outlast the ramp. The stream watchdog clears
      // the overlay on disconnect, and ready() starts the hold timer.
    }
    loaded.then(() => {
      if (token === id && !window.isDestroyed()) {
        window.webContents.send('title', { ...titleText(place, mode), id:token,
          zoomMs, zoomDurationMs:RAMP_MS, zoomFadeMs:FADE_MS })
      }
    })
    return true
  }

  function destroy() {
    hide()
    ipcMain.removeListener('title-ready', ready)
    if (!window.isDestroyed()) window.destroy()
  }
  function send(channel, value) {
    loaded.then(() => {
      if (!window.isDestroyed()) window.webContents.send(channel,value)
    })
  }
  return { show, hide, destroy,
    startZoom(place, mode, ms) { return !replaying && show(place,mode,null,ms) },
    syncZoom(ms) {
      if (zooming && pending) window.webContents.send('zoom-time',pending,ms)
      return zooming
    },
    replay(place, mode) { replaying = show(place, mode) },
    hideAutomatic() { if (!replaying) hide() },
    setTitleWidth: percent => send('title-width',percent),
    setVolume: volume => send('sound-volume',volume),
    previewSound: () => send('preview-sound'),
  }
}
module.exports = { createOverlay }
