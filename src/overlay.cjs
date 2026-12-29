const fs = require('node:fs')
const path = require('node:path')
const { BrowserWindow, screen, ipcMain } = require('electron')
const { gameRect, visibleGameRect } = require('./game-window.cjs')
const { titleText } = require('./titles.cjs')
const { RAMP_MS, FADE_MS } = require('./quantum-zoom.cjs')
const idleSize = { width: 64, height: 64 }
const defaultPreviewSize = { width: 1280, height: 720 }

let shipNameMap = null
function loadShipNameMap() {
  if (shipNameMap) return shipNameMap
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'data', 'ship_names.json'), 'utf8')
    shipNameMap = JSON.parse(raw)
  } catch {
    shipNameMap = {}
  }
  return shipNameMap
}

function resolveShipGlb({ name, className } = {}) {
  const map = loadShipNameMap()
  const dirs = [
    process.env.STAR_CINEMA_MODELS_DIR,
    path.join(__dirname, 'assets', 'models', 'holo'),
    path.resolve(__dirname, '../../SpoonerSystems-Beta/models/holo'),
  ].filter(Boolean)

  const candidates = []
  const add = s => {
    const clean = String(s || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '')
    if (clean && !candidates.includes(clean)) candidates.push(clean)
  }
  if (className) add(className)
  const nameKey = String(name || '').trim().toLowerCase()
  if (nameKey && map[nameKey]) add(map[nameKey])
  for (const base of [...candidates]) {
    const parts = base.split('_')
    while (parts.length > 2) {
      parts.pop()
      add(parts.join('_'))
    }
  }

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) continue
    for (const slug of candidates) {
      const full = path.join(dir, `${slug}.glb`)
      if (fs.existsSync(full)) {
        return { slug, bytes: new Uint8Array(fs.readFileSync(full)) }
      }
    }
  }
  return null
}

let shipModelIpcRegistered = false
function ensureShipModelIpc() {
  if (shipModelIpcRegistered) return
  shipModelIpcRegistered = true
  ipcMain.handle('resolve-ship-model', (_event, info) => resolveShipGlb(info))
}

function fallbackPreviewBounds(referenceBounds) {
  const workArea = screen.getDisplayMatching(referenceBounds).workArea
  const scale = Math.min(1, workArea.width / defaultPreviewSize.width, workArea.height / defaultPreviewSize.height)
  const width = Math.max(1, Math.round(defaultPreviewSize.width * scale))
  const height = Math.max(1, Math.round(defaultPreviewSize.height * scale))
  return {
    width,
    height,
    x: workArea.x + Math.round((workArea.width - width) / 2),
    y: workArea.y + Math.round((workArea.height - height) / 2),
  }
}

function fullDisplayPreviewBounds(referenceBounds) {
  const workArea = screen.getDisplayMatching(referenceBounds).workArea
  return { x: workArea.x, y: workArea.y, width: workArea.width, height: workArea.height }
}

function createOverlay() {
  ensureShipModelIpc()
  const window = new BrowserWindow({
    show: false, ...idleSize, title: 'STAR CINEMA - Overlay',
    transparent: true, frame: false, backgroundColor: '#00000000',
    focusable: false, skipTaskbar: true, hasShadow: false, resizable: false, movable: false,
    fullscreenable: false, minimizable: false, maximizable: false,
    webPreferences: {
      preload: path.join(__dirname, 'overlay-preload.cjs'), partition: 'overlay',
      contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  })
  window.setIgnoreMouseEvents(true)
  window.setAlwaysOnTop(true, 'screen-saver')
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', event => event.preventDefault())
  let id = 0, checking, timeout, live = false, replaying = false, zooming = false
  let previewMode, hudPreviewActive = false, pending, lastGameBounds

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
    if (!window.isDestroyed()) window.webContents.send('clear-title', finishSound)
  }

  function resize(target) {
    const current = window.getBounds()
    if (Object.keys(target).some(k => current[k] !== target[k])) window.setBounds(target)
  }

  function fitGame(bounds) {
    if (!bounds) return false
    lastGameBounds = screen.screenToDipRect(null, bounds)
    resize(lastGameBounds)
    return true
  }

  function syncIdleBounds() {
    if (!live && !previewMode && !hudPreviewActive && !window.isDestroyed()) fitGame(visibleGameRect())
  }

  function follow() {
    if (fitGame(gameRect())) return true
    if (hudPreviewActive) return true
    clear()
    return false
  }

  function ready(event, token) {
    if (window.isDestroyed() || event.sender !== window.webContents || !pending || pending !== token) return
    pending = null
    if (previewMode || (!hudPreviewActive && !follow())) return
    if (!zooming && !hudPreviewActive) checking = setInterval(follow, 100)
    clearTimeout(timeout)
    timeout = setTimeout(() => clear(true), 12000)
  }
  ipcMain.on('title-ready', ready)

  function show(place, mode, zoomMs, hierarchy = null) {
    if (previewMode) return false
    clear()
    if (mode === 'off') return false
    live = true
    if (!follow()) return false
    if (zoomMs !== undefined) {
      zooming = true
      checking = setInterval(follow, 100)
    }
    sendTitle({ ...titleText(place, mode, hierarchy), zoomMs, zoomDurationMs: RAMP_MS, zoomFadeMs: FADE_MS })
    return true
  }

  function sendTitle(text) {
    const token = pending = ++id
    loaded.then(() => {
      if (token === id && !window.isDestroyed()) {
        window.webContents.send('title', { ...text, id: token })
      }
    })
  }

  function testArrival(mode, referenceBounds) {
    clear()
    if (!fitGame(visibleGameRect()) && referenceBounds) {
      resize(fullDisplayPreviewBounds(referenceBounds))
    }
    live = true
    sendTitle({
      title: mode === 'zh' ? '18区' : 'AREA 18',
      subtitle: mode === 'zh' ? '弧光星 | 斯坦顿星系' : 'ARCCORP | STANTON SYSTEM',
      segments: mode === 'zh' ? ['弧光星', '斯坦顿星系'] : ['ARCCORP', 'STANTON SYSTEM'],
      silent: false,
    })
  }

  function setHudPreview(enabled, referenceBounds) {
    const next = Boolean(enabled)
    if (hudPreviewActive === next) return
    hudPreviewActive = next
    if (hudPreviewActive) {
      if (!fitGame(visibleGameRect()) && referenceBounds) {
        resize(fullDisplayPreviewBounds(referenceBounds))
      }
      loaded.then(() => {
        if (!window.isDestroyed()) window.showInactive()
      })
    } else {
      send('telemetry-frame', { game: 'GAME_STATE_MAIN_MENU', vehicle: null })
      if (!previewMode && !live && !fitGame(visibleGameRect())) {
        resize(lastGameBounds ?? { ...window.getBounds(), ...idleSize })
      }
    }
  }

  function setPreview(enabled, mode, referenceBounds) {
    if (!enabled) {
      if (!previewMode) return
      clear()
      previewMode = null
      if (!hudPreviewActive && !fitGame(visibleGameRect())) {
        resize(lastGameBounds ?? { ...window.getBounds(), ...idleSize })
      }
      return
    }
    if (previewMode === mode) return
    if (!previewMode) {
      clear()
      if (!fitGame(visibleGameRect())) resize(fallbackPreviewBounds(referenceBounds))
    }
    previewMode = mode
    sendTitle({
      title: mode === 'zh' ? '地点标题' : 'AREA 18',
      subtitle: mode === 'zh' ? '' : 'ARCCORP | STANTON SYSTEM',
      segments: mode === 'zh' ? [] : ['ARCCORP', 'STANTON SYSTEM'],
      silent: true,
    })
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
      if (!window.isDestroyed()) window.webContents.send(channel, value)
    })
  }

  return {
    show, hide, destroy, setPreview, setHudPreview, testArrival,
    get previewing() { return !!previewMode },
    get hudPreviewing() { return hudPreviewActive },
    startZoom(place, mode, ms) { return !replaying && show(place, mode, ms) },
    syncZoom(ms) {
      if (zooming && pending) window.webContents.send('zoom-time', pending, ms)
      return zooming
    },
    replay(place, mode, hierarchy = null) { replaying = show(place, mode, undefined, hierarchy) },
    hideAutomatic() { if (!replaying) hide() },
    sendTelemetry: frame => send('telemetry-frame', frame),
    setHideAll: hidden => send('hide-all', Boolean(hidden)),
    setFlightHudVisible: visible => send('flight-hud-visible', Boolean(visible)),
    setTacticalRingVisible: visible => send('tactical-ring-visible', Boolean(visible)),
    setFlightAlign: align => send('flight-align', align === 'center' ? 'center' : 'right'),
    setAutoFadeIdle: enabled => send('auto-fade-idle', Boolean(enabled)),
    setWidgetStyle: style => send('widget-style', style),
    setTitleWidth: percent => send('title-width', percent),
    setVolume: volume => send('sound-volume', volume),
    previewSound: () => send('preview-sound'),
  }
}
module.exports = { createOverlay, resolveShipGlb }
