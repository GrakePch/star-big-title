const path = require('node:path')
const { BrowserWindow, screen, ipcMain } = require('electron')
const { gameRect, visibleGameRect } = require('./game-window.cjs')
const { titleText } = require('./titles.cjs')
const { RAMP_MS, FADE_MS } = require('./quantum-zoom.cjs')
const defaultPreviewSize = { width:1280, height:720 }

function fallbackPreviewBounds(referenceBounds) {
  const workArea = screen.getDisplayMatching(referenceBounds).workArea
  const scale = Math.min(1, workArea.width / defaultPreviewSize.width, workArea.height / defaultPreviewSize.height)
  const width = Math.max(1,Math.round(defaultPreviewSize.width * scale))
  const height = Math.max(1,Math.round(defaultPreviewSize.height * scale))
  return { width, height,
    x:workArea.x + Math.round((workArea.width - width) / 2),
    y:workArea.y + Math.round((workArea.height - height) / 2) }
}

function createOverlay(referenceBounds) {
  const initialGame = visibleGameRect()
  const initialBounds = initialGame ? screen.screenToDipRect(null,initialGame) : fallbackPreviewBounds(referenceBounds)
  const window = new BrowserWindow({
    show:false, ...initialBounds, title:'Star Big Title - Overlay',
    transparent:true, frame:false, backgroundColor:'#00000000',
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
  let id = 0, checking, timeout, live = false, replaying = false, zooming = false
  let previewMode, pending, hasGameBounds = !!initialGame
  // Keep the capture surface mapped at game size between titles. Resizing it
  // on every trigger can leave Windows Graphics Capture on the idle frame.
  const loaded = window.loadFile(path.join(__dirname, 'overlay.html')).then(() => {
    if (window.isDestroyed()) return
    syncIdleBounds()
    window.showInactive()
  })
  const idleChecking = setInterval(syncIdleBounds, 500)

  function clear(finishSound = false) {
    if (!live && !timeout && !pending && !previewMode) return
    ++id
    clearInterval(checking)
    clearTimeout(timeout)
    live = false
    replaying = false
    zooming = false
    timeout = pending = null
    if (!window.isDestroyed()) window.webContents.send('clear-title',finishSound)
  }

  function resize(target) {
    const current = window.getBounds()
    if (Object.keys(target).some(k => current[k] !== target[k])) window.setBounds(target)
  }

  function fitGame(bounds) {
    if (!bounds) return false
    resize(screen.screenToDipRect(null,bounds))
    hasGameBounds = true
    return true
  }

  function syncIdleBounds() {
    if (!live && !previewMode && !window.isDestroyed()) fitGame(visibleGameRect())
  }

  function follow() {
    if (fitGame(gameRect())) return true
    clear()
    return false
  }

  function ready(event, token) {
    if (window.isDestroyed() || event.sender !== window.webContents || !pending || pending !== token) return
    pending = null
    if (previewMode || !follow()) return
    if (!zooming) checking = setInterval(follow, 100)
    clearTimeout(timeout)
    timeout = setTimeout(() => clear(true), 3000)
  }
  ipcMain.on('title-ready', ready)

  function show(place, mode, zoomMs) {
    if (previewMode) return false
    clear()
    if (mode === 'off') return false
    live = true
    if (!follow()) return false
    if (zoomMs !== undefined) {
      zooming = true
      checking = setInterval(follow, 100)
      // A frozen game can outlast the ramp. The stream watchdog clears
      // the overlay on disconnect, and ready() starts the hold timer.
    }
    sendTitle({ ...titleText(place, mode), zoomMs, zoomDurationMs:RAMP_MS, zoomFadeMs:FADE_MS })
    return true
  }

  function sendTitle(text) {
    const token = pending = ++id
    loaded.then(() => {
      if (token === id && !window.isDestroyed()) {
        window.webContents.send('title', { ...text, id:token })
      }
    })
  }

  function setPreview(enabled, mode, settingsBounds) {
    if (!enabled) {
      if (!previewMode) return
      clear()
      previewMode = null
      syncIdleBounds()
      return
    }
    if (previewMode === mode) return
    // Keep this same native window and its bounds stable while OBS selects it.
    if (!previewMode) {
      clear()
      if (!fitGame(visibleGameRect()) && !hasGameBounds) resize(fallbackPreviewBounds(settingsBounds))
    }
    previewMode = mode
    sendTitle({ title:mode === 'zh' ? '地点标题' : 'LOCATION TITLE',
      subtitle:mode === 'both' ? '地点标题' : '', silent:true })
  }

  function hide() {
    if (!previewMode) clear()
  }

  function destroy() {
    clearInterval(idleChecking)
    clear()
    ipcMain.removeListener('title-ready', ready)
    if (!window.isDestroyed()) window.destroy()
  }
  function send(channel, value) {
    loaded.then(() => {
      if (!window.isDestroyed()) window.webContents.send(channel,value)
    })
  }
  return { show, hide, destroy, setPreview,
    get previewing() { return !!previewMode },
    startZoom(place, mode, ms) { return !replaying && show(place,mode,ms) },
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
