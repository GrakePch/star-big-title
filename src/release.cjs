const { app, BrowserWindow, Menu, Tray, ipcMain, safeStorage, shell, globalShortcut } = require('electron')
const path = require('node:path')
const { preferences, WIDGET_KEYS } = require('./preferences.cjs')
const { titleWidth } = require('./title-options.cjs')
const { subscribe, validPassphrase } = require('./stream.cjs')
const { PassphraseCache } = require('./passphrase.cjs')
const { ArrivalDetector } = require('./titles.cjs')
const { QuantumZoom } = require('./quantum-zoom.cjs')
const { createOverlay } = require('./overlay.cjs')
const { watchReplayKey } = require('./replay-key.cjs')

const product = 'STAR CINEMA'
const issuesUrl = 'https://github.com/GrakePch/star-big-title/issues'
app.setName(product)
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'), product))
}
const icon = path.join(__dirname, 'settings', 'app.ico')
let win, tray, overlay, prefs, cache, quitting = false
let unsubscribe, stopKey, detector, zoom, lastPlace, generation = 0
let phase = 'idle', error = '', trayLabel
let demoTimer = null, demoTick = 0, demoQt = false
let registeredToggleHotkey = ''

function registerToggleHotkey(accel) {
  if (registeredToggleHotkey) {
    try { globalShortcut.unregister(registeredToggleHotkey) } catch {}
    registeredToggleHotkey = ''
  }
  const clean = typeof accel === 'string' ? accel.trim() : ''
  if (!clean) return
  try {
    const ok = globalShortcut.register(clean, () => {
      if (!prefs || !overlay) return
      const next = !prefs.value.hideAll
      prefs.set('hideAll', next)
      overlay.setHideAll(next)
      refresh()
    })
    if (ok) registeredToggleHotkey = clean
  } catch {}
}

function show() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function state() {
  return {
    ...prefs.value,
    phase,
    error,
    saved: cache.saved,
    version: app.getVersion(),
    obsPreview: overlay.previewing,
    hudPreview: overlay.hudPreviewing,
    demoQt,
  }
}

function refresh() {
  if (quitting) return
  const label = {
    idle: 'Disconnected',
    connecting: 'Connecting',
    waiting: 'Waiting for game',
    connected: 'Connected',
  }[phase]
  if (trayLabel !== label) {
    trayLabel = label
    tray.setToolTip(product + ' · ' + label)
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: product + ' · ' + label, enabled: false },
      { type: 'separator' },
      { label: 'Open controls', click: show },
      { label: 'Quit', click: () => app.quit() },
    ]))
  }
  if (win && !win.isDestroyed()) win.webContents.send('state', state())
}

function stopDemoLoop() {
  if (demoTimer) {
    clearInterval(demoTimer)
    demoTimer = null
  }
  demoQt = false
}

function buildDemoFrame(t) {
  const heading = (142 + Math.sin(t * 0.14) * 14 + 360) % 360
  const speed = demoQt ? 185000000 : Math.round(218 + Math.sin(t * 0.35) * 18)
  const alt = demoQt ? 85000 : Math.round(1420 + Math.sin(t * 0.22) * 35)
  const vsi = Math.round(Math.cos(t * 0.22) * 8)
  return {
    game: 'GAME_STATE_IN_GAME',
    locomotion: 'ACTOR_LOCOMOTION_STATE_SEATED',
    quantum: demoQt ? 'QUANTUM_TRAVEL_STATE_TRAVELING' : 'QUANTUM_TRAVEL_STATE_IDLE',
    vehicle: {
      name: 'F7A Hornet Mk II',
      class_name: 'anvl_hornet_f7a_mk2',
      health: 0.96,
      master_mode: { mode: demoQt ? 'VEHICLE_MASTER_MODE_QUANTUM' : 'VEHICLE_MASTER_MODE_SCM' },
      quantum_travel: { active: demoQt },
      shields: { level: 0.91, faces: [0.94, 0.88] },
      power: {
        powerplants: true,
        weapons: true,
        engines: true,
        shield_generators: true,
        coolers: true,
        life_support: true,
        sensors: true,
        gravity_generators: true,
      },
      power_pips: {
        weapons: 3,
        engines: 3,
        shield_generators: 4,
        coolers: 2,
        life_support: 1,
        sensors: 1,
        gravity_generators: 1,
      },
      flight: {
        heading,
        speed,
        radar_altitude: alt,
        altitude: alt,
        vsi,
        roll: Math.sin(t * 0.55) * 8,
        pitch: Math.cos(t * 0.4) * 4,
        yaw_rate: Math.cos(t * 0.3) * 3,
        hydrogen_fuel: 0.84,
        quantum_fuel: 0.72,
        boost: { reserves: 0.92, critical: false },
        ifcs_coupled: { active: true },
        ifcs_cruise_mode: { active: false },
        ifcs_g_safe: { active: true },
        gear: 'RETRACTED',
        vtol: 'RETRACTED',
      },
    },
    force_feedback: {
      angular: Math.abs(Math.sin(t * 0.45)) * 0.45,
      linear: 0.35 + Math.abs(Math.sin(t * 0.35)) * 0.25,
      gunfire: 0,
    },
    weapons: {
      gimbals_locked: true,
    },
  }
}

function setHudPreview(enabled) {
  const next = Boolean(enabled)
  if (!next) {
    stopDemoLoop()
    overlay.setHudPreview(false, win.getBounds())
    refresh()
    return
  }
  overlay.setHudPreview(true, win.getBounds())
  demoTick = 0
  overlay.sendTelemetry(buildDemoFrame(0))
  if (!demoTimer) {
    demoTimer = setInterval(() => {
      if (phase === 'connected') return
      demoTick += 0.12
      overlay.sendTelemetry(buildDemoFrame(demoTick))
    }, 120)
  }
  refresh()
}

function syncAllHudPrefs() {
  const v = prefs.value
  overlay.setFlightHudVisible(v.flightHud)
  overlay.setTacticalRingVisible(v.tacticalRing)
  overlay.setHideAll(v.hideAll)
  overlay.setFlightAlign(v.flightAlign)
  overlay.setAutoFadeIdle(v.autoFadeIdle)
  overlay.setWidgetStyle({ widget: 'all', color: v.hudColor, hudVfx: v.hudVfx, widgetFont: v.widgetFont, vfxColor1: v.vfxColor1, vfxColor2: v.vfxColor2 })
  overlay.setWidgetStyle({ widget: 'titles', titleStyle: v.titleStyle, titleVfx: v.titleVfx, titleFont: v.titleFont, titleShowFaction: v.titleShowFaction, titleShowTime: v.titleShowTime })
  for (const w of WIDGET_KEYS) {
    const payload = {
      widget: w,
      printSpeedPct: v.widgetSpeeds?.[w] ?? 100,
      printDelayMs: v.widgetDelays?.[w] ?? (w === 'titles' ? 3000 : 0),
      offsetX: v.widgetOffsets?.[w]?.x ?? 0,
      offsetY: v.widgetOffsets?.[w]?.y ?? 0,
    }
    if (w !== 'titles') payload.scale = (v.widgetScales?.[w] ?? 100) / 100
    overlay.setWidgetStyle(payload)
  }
}

function clearFlight() {
  stopKey?.()
  zoom?.cancel()
  stopKey = lastPlace = detector = zoom = null
  overlay?.hide()
}

function disconnect(reason = '') {
  ++generation
  unsubscribe?.()
  unsubscribe = null
  clearFlight()
  phase = 'idle'
  error = reason
  refresh()
}

function blockAutomaticTitle(sample) {
  return !sample?.hierarchy?.length || sample.menu || sample.game !== 'GAME_STATE_IN_GAME' ||
    sample.quantum === 'QUANTUM_TRAVEL_STATE_TRAVELING' || !!detector?.jump
}

function repeat() {
  if (lastPlace) overlay.replay(lastPlace, 'en')
}

async function connect(input) {
  if (phase !== 'idle' || typeof input !== 'string') return
  const token = ++generation
  phase = 'connecting'
  error = ''
  refresh()
  const reuse = !input && cache.saved
  const secret = reuse ? await cache.read() : input
  if (token !== generation) return
  if (!validPassphrase(secret)) return disconnect(reuse ? 'read' : 'invalid')
  let authenticated = false
  unsubscribe = subscribe(secret, {
    onWaiting() {
      clearFlight()
      phase = 'waiting'
      refresh()
    },
    onError(reason) {
      if (reason === 'auth' && (reuse || authenticated)) cache.forget()
      disconnect(reason)
    },
    onFrame(sample, first) {
      if (first) {
        if (overlay.hudPreviewing) setHudPreview(false)
        detector = new ArrivalDetector(prefs.value.cooldownSeconds)
        zoom = new QuantumZoom(overlay)
        stopKey = watchReplayKey(repeat)
        phase = 'connected'
        if (!authenticated && !reuse) {
          cache.save(secret).then(() => {
            if (token === generation && cache.warning) error = 'save'
            refresh()
          })
        }
        authenticated = true
        refresh()
      }
      overlay.sendTelemetry(sample)
      const now = performance.now()
      const previewing = overlay.previewing
      const place = detector.next(sample, now, !previewing)
      lastPlace = detector.replayPlace(sample.hierarchy) ?? lastPlace
      if (previewing) return
      if (prefs.value.titleStyle === 'big-title' && zoom?.update(sample, place, detector, { quantumZoom: true, mode: 'en' }, now)) return
      if (blockAutomaticTitle(sample)) overlay.hideAutomatic()
      else if (place) overlay.show(place, 'en', undefined, sample.hierarchy)
    },
  })
}

function create() {
  const dir = app.getPath('userData')
  prefs = preferences(dir)
  cache = new PassphraseCache(dir, safeStorage)
  Menu.setApplicationMenu(null)
  win = new BrowserWindow({
    width: 700, height: 760, minWidth: 580, minHeight: 540, show: false, icon,
    title: product, backgroundColor: '#05070c', titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#05070c', symbolColor: '#c8c8c8', height: 42 },
    webPreferences: {
      preload: path.join(__dirname, 'release-preload.cjs'), sandbox: true,
      nodeIntegration: false, contextIsolation: true, devTools: false, partition: 'settings',
    },
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === issuesUrl) shell.openExternal(issuesUrl).catch(err => console.error('Unable to open GitHub Issues', err))
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.once('ready-to-show', show)
  win.on('close', event => {
    if (!quitting) {
      event.preventDefault()
      win.hide()
    }
  })
  tray = new Tray(icon)
  tray.on('click', show)
  tray.on('double-click', show)
  overlay = createOverlay()
  overlay.setTitleWidth(prefs.value.titleWidth)
  function applySound(volume = prefs.value.volume) {
    overlay.setVolume(prefs.value.sound ? volume / 100 : 0)
  }
  applySound()
  syncAllHudPrefs()

  function handle(channel, fn) {
    ipcMain.handle(channel, (event, ...args) => {
      if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return
      return fn(...args)
    })
  }
  handle('settings', state)
  handle('licenses', () => require('node:fs/promises').readFile(path.join(__dirname, 'settings', 'LICENSES.txt'), 'utf8'))
  handle('preview-sound', () => overlay.previewSound())
  handle('obs-preview', enabled => {
    if (typeof enabled !== 'boolean') return
    overlay.setPreview(enabled, 'en', win.getBounds())
    if (!enabled) overlay.setTitleWidth(prefs.value.titleWidth)
    refresh()
  })
  handle('hud-preview', enabled => {
    if (typeof enabled !== 'boolean') return
    setHudPreview(enabled)
  })
  handle('demo-qt', enabled => {
    if (typeof enabled !== 'boolean') return
    demoQt = enabled
    if (overlay.hudPreviewing && phase !== 'connected') {
      overlay.sendTelemetry(buildDemoFrame(demoTick))
    }
    refresh()
  })
  handle('test-arrival', () => {
    overlay.testArrival('en', win.getBounds())
  })
  handle('replay-printout', () => {
    if (!prefs.value.flightHud) return
    overlay.setFlightHudVisible(false)
    setTimeout(() => overlay.setFlightHudVisible(true), 60)
  })
  handle('adjust-title-width', width => {
    if (overlay.previewing && Number.isInteger(width) && width >= titleWidth.min && width <= titleWidth.max) {
      overlay.setTitleWidth(width)
    }
  })
  handle('adjust-volume', volume => {
    if (Number.isInteger(volume) && volume >= 0 && volume <= 100) applySound(volume)
  })
  handle('adjust-widget-style', style => {
    if (!style || typeof style !== 'object') return
    overlay.setWidgetStyle(style)
  })
  handle('preference', (key, value) => {
    if (!prefs.set(key, value)) error = 'settings'
    else if (error === 'settings') error = ''
    if (key === 'sound' || key === 'volume') applySound()
    if (key === 'titleWidth') overlay.setTitleWidth(prefs.value.titleWidth)
    if (key === 'cooldownSeconds' && detector) detector.cooldownSeconds = prefs.value.cooldownSeconds
    if (key === 'flightHud') overlay.setFlightHudVisible(prefs.value.flightHud)
    if (key === 'tacticalRing') overlay.setTacticalRingVisible(prefs.value.tacticalRing)
    if (key === 'hideAll') overlay.setHideAll(prefs.value.hideAll)
    if (key === 'toggleHotkey') registerToggleHotkey(prefs.value.toggleHotkey)
    if (key === 'hudVfx') overlay.setWidgetStyle({ widget: 'all', hudVfx: prefs.value.hudVfx })
    if (key === 'titleStyle') overlay.setWidgetStyle({ widget: 'titles', titleStyle: prefs.value.titleStyle })
    if (key === 'titleVfx') overlay.setWidgetStyle({ widget: 'titles', titleVfx: prefs.value.titleVfx })
    if (key === 'titleShowFaction') overlay.setWidgetStyle({ widget: 'titles', titleShowFaction: prefs.value.titleShowFaction })
    if (key === 'titleShowTime') overlay.setWidgetStyle({ widget: 'titles', titleShowTime: prefs.value.titleShowTime })
    if (key === 'vfxColor1' || key === 'vfxColor2') overlay.setWidgetStyle({ widget: 'all', vfxColor1: prefs.value.vfxColor1, vfxColor2: prefs.value.vfxColor2 })
    if (key === 'widgetFont') overlay.setWidgetStyle({ widget: 'all', widgetFont: prefs.value.widgetFont })
    if (key === 'titleFont') overlay.setWidgetStyle({ widget: 'titles', titleFont: prefs.value.titleFont })
    if (key === 'flightAlign') overlay.setFlightAlign(prefs.value.flightAlign)
    if (key === 'autoFadeIdle') overlay.setAutoFadeIdle(prefs.value.autoFadeIdle)
    if (key === 'hudColor') overlay.setWidgetStyle({ widget: 'all', color: prefs.value.hudColor })
    if (key === 'widgetScales') {
      for (const w of WIDGET_KEYS) {
        if (w !== 'titles') overlay.setWidgetStyle({ widget: w, scale: (prefs.value.widgetScales[w] ?? 100) / 100 })
      }
    }
    if (key === 'widgetSpeeds') {
      for (const w of WIDGET_KEYS) {
        overlay.setWidgetStyle({ widget: w, printSpeedPct: prefs.value.widgetSpeeds[w] ?? 100 })
      }
    }
    if (key === 'widgetDelays') {
      for (const w of WIDGET_KEYS) {
        overlay.setWidgetStyle({ widget: w, printDelayMs: prefs.value.widgetDelays[w] ?? (w === 'titles' ? 3000 : 0) })
      }
    }
    if (key === 'widgetOffsets') {
      for (const w of WIDGET_KEYS) {
        const o = prefs.value.widgetOffsets?.[w] || { x: 0, y: 0 }
        overlay.setWidgetStyle({ widget: w, offsetX: o.x, offsetY: o.y })
      }
    }
    refresh()
  })
  handle('connect', connect)
  handle('disconnect', () => disconnect())
  handle('forget', () => {
    cache.forget()
    disconnect(cache.warning ? 'forget' : '')
  })
  registerToggleHotkey(prefs.value.toggleHotkey)
  win.loadFile(path.join(__dirname, 'settings', 'index.html'))
  refresh()
  if (cache.saved) connect('')
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', show)
  app.on('activate', show)
  app.on('before-quit', () => {
    quitting = true
    try { globalShortcut.unregisterAll() } catch {}
    stopDemoLoop()
    disconnect()
    overlay?.destroy()
    tray?.destroy()
  })
  app.whenReady().then(() => {
    app.setAppUserModelId('StarCinema.Desktop')
    create()
  })
}
