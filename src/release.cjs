const { app, BrowserWindow, Menu, Tray, ipcMain, safeStorage, shell } = require('electron')
const path = require('node:path')
const { preferences } = require('./preferences.cjs')
const { titleWidth } = require('./title-options.cjs')
const { subscribe, validPassphrase } = require('./stream.cjs')
const { PassphraseCache } = require('./passphrase.cjs')
const { ArrivalDetector } = require('./titles.cjs')
const { QuantumZoom } = require('./quantum-zoom.cjs')
const { createOverlay } = require('./overlay.cjs')
const { watchReplayKey } = require('./replay-key.cjs')

const product = 'Star Big Title'
const issuesUrl = 'https://github.com/GrakePch/star-big-title/issues'
app.setName(product)
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'),product))
}
const icon = path.join(__dirname,'settings','app.ico')
let win, tray, overlay, prefs, cache, quitting = false
let unsubscribe, stopKey, detector, zoom, lastPlace, generation = 0
let phase = 'idle', error = '', trayLabel

function show() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function state() {
  return { ...prefs.value, phase, error, saved:cache.saved, version:app.getVersion(),
    obsPreview:overlay.previewing }
}

function refresh() {
  if (quitting) return
  const zh = prefs.value.ui === 'zh'
  const label = {
    idle:zh ? '未连接' : 'Disconnected',
    connecting:zh ? '连接中' : 'Connecting',
    waiting:zh ? '等待游戏' : 'Waiting for game',
    connected:zh ? '已连接' : 'Connected',
  }[phase]
  if (trayLabel !== label) {
    trayLabel = label
    tray.setToolTip(product + ' · ' + label)
    tray.setContextMenu(Menu.buildFromTemplate([
      { label:product + ' · ' + label, enabled:false },
      { type:'separator' },
      { label:zh ? '打开设置' : 'Open settings', click:show },
      { label:zh ? '退出' : 'Quit', click:() => app.quit() },
    ]))
  }
  win.webContents.send('state', state())
}

function clearFlight() {
  stopKey?.()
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
  if (lastPlace) overlay.replay(lastPlace, prefs.value.mode)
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
      const now = performance.now()
      const previewing = overlay.previewing
      const place = detector.next(sample, now, !previewing)
      // Menus and loading screens can temporarily omit the location.
      lastPlace = detector.replayPlace(sample.hierarchy) ?? lastPlace
      if (previewing) return
      if (zoom.update(sample,place,detector,prefs.value,now)) return
      if (blockAutomaticTitle(sample)) overlay.hideAutomatic()
      else if (place) overlay.show(place, prefs.value.mode)
    },
  })
}

function create() {
  const dir = app.getPath('userData')
  prefs = preferences(dir, app.getPreferredSystemLanguages()[0] || app.getLocale())
  cache = new PassphraseCache(dir, safeStorage)
  Menu.setApplicationMenu(null)
  win = new BrowserWindow({
    width:670, height:824, minWidth:560, minHeight:500, show:false, icon,
    title:product, backgroundColor:'#10151c', titleBarStyle:'hidden',
    titleBarOverlay:{ color:'#10151c', symbolColor:'#dce4ed', height:44 },
    webPreferences:{ preload:path.join(__dirname,'release-preload.cjs'), sandbox:true,
      nodeIntegration:false, contextIsolation:true, devTools:false, partition:'settings' },
  })
  win.webContents.setWindowOpenHandler(({url}) => {
    if (url === issuesUrl) shell.openExternal(issuesUrl).catch(error => console.error('Unable to open GitHub Issues',error))
    return { action:'deny' }
  })
  win.webContents.on('will-navigate', e => e.preventDefault())
  win.once('ready-to-show',show)
  win.on('close', event => {
    if (!quitting) {
      event.preventDefault()
      win.hide()
    }
  })
  tray = new Tray(icon)
  tray.on('click',show)
  tray.on('double-click',show)
  overlay = createOverlay(win.getBounds())
  overlay.setTitleWidth(prefs.value.titleWidth)
  function applySound(volume = prefs.value.volume) {
    overlay.setVolume(prefs.value.sound ? volume / 100 : 0)
  }
  applySound()
  function handle(channel, fn) {
    ipcMain.handle(channel, (event,...args) => {
      if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return
      return fn(...args)
    })
  }
  handle('settings',state)
  handle('licenses',() => require('node:fs/promises').readFile(path.join(__dirname,'settings','LICENSES.txt'),'utf8'))
  handle('preview-sound',() => overlay.previewSound())
  handle('obs-preview',enabled => {
    if (typeof enabled !== 'boolean') return
    overlay.setPreview(enabled,prefs.value.mode,win.getBounds())
    // Preview tracks arrivals without passing them to the zoom controller.
    if (enabled && zoom) zoom = new QuantumZoom(overlay)
    if (!enabled) overlay.setTitleWidth(prefs.value.titleWidth)
    refresh()
  })
  handle('adjust-title-width',width => {
    if (overlay.previewing && Number.isInteger(width) && width >= titleWidth.min && width <= titleWidth.max) {
      overlay.setTitleWidth(width)
    }
  })
  handle('adjust-volume',volume => {
    if (Number.isInteger(volume) && volume >= 0 && volume <= 100) applySound(volume)
  })
  handle('preference',(key,value) => {
    if (!prefs.set(key,value)) error = 'settings'
    else if (error === 'settings') error = ''
    if (key === 'sound' || key === 'volume') applySound()
    if (key === 'titleWidth') overlay.setTitleWidth(prefs.value.titleWidth)
    if (key === 'mode' && overlay.previewing) overlay.setPreview(true,prefs.value.mode)
    if (key === 'quantumZoom' && !prefs.value.quantumZoom) zoom?.cancel()
    if (key === 'cooldownSeconds' && detector) detector.cooldownSeconds = prefs.value.cooldownSeconds
    refresh()
  })
  handle('connect',connect)
  handle('disconnect',() => disconnect())
  handle('forget',() => {
    cache.forget()
    disconnect(cache.warning ? 'forget' : '')
  })
  win.loadFile(path.join(__dirname,'settings','index.html'))
  refresh()
  if (cache.saved) connect('')
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance',show)
  app.on('activate',show)
  app.on('before-quit',() => {
    quitting = true
    disconnect()
    overlay?.destroy()
    tray?.destroy()
  })
  app.whenReady().then(() => {
    app.setAppUserModelId('StarBigTitle.Desktop')
    create()
  })
}
