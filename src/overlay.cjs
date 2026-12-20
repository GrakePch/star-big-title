const path = require('node:path')
const { BrowserWindow, screen, ipcMain } = require('electron')
const { gameRect } = require('./game-window.cjs')
const { titleText } = require('./titles.cjs')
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
  let id = 0, checking, timeout, live = false, replaying = false

  function hide(finishSound = false) {
    if (!live && !timeout && !pending) return
    ++id
    clearInterval(checking)
    clearTimeout(timeout)
    live = false
    replaying = false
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
    if (live) checking = setInterval(follow, 100)
    timeout = setTimeout(() => hide(true), 3000)
  }
  ipcMain.on('title-ready', ready)

  function show(place, mode, previewBounds) {
    hide()
    if (mode === 'off') return false
    live = !previewBounds
    if (previewBounds) window.setBounds(previewBounds)
    else if (!follow()) return false
    const token = ++id
    pending = token
    loaded.then(() => {
      if (token === id && !window.isDestroyed()) {
        window.webContents.send('title', { ...titleText(place, mode), id:token })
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
    replay(place, mode) { replaying = show(place, mode) },
    hideAutomatic() { if (!replaying) hide() },
    setTitleWidth: percent => send('title-width',percent),
    setVolume: volume => send('sound-volume',volume),
    previewSound: () => send('preview-sound'),
  }
}
module.exports = { createOverlay }
