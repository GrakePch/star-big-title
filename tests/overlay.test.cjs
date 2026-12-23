const assert = require('node:assert/strict')
const { EventEmitter } = require('node:events')
const fs = require('node:fs')
const { createRequire } = require('node:module')
const path = require('node:path')
const { test } = require('node:test')
const { runInThisContext, runInNewContext } = require('node:vm')

const source = path.resolve(__dirname,'../src/overlay.cjs')
const loadOverlay = runInThisContext('(function(require,__dirname,module) {\n' +
  fs.readFileSync(source,'utf8') + '\n})', { filename:source })
const gameBounds = { x:40, y:40, width:960, height:540 }
const workArea = { x:-1920, y:50, width:1920, height:1000 }
const settingsBounds = { x:-1200, y:100, width:670, height:824 }
const fallbackBounds = { x:-1600, y:190, width:1280, height:720 }
const crusader = { id:'Stanton2', display_name:'Crusader' }

async function fixture(t, { visibleBounds = null, displayArea = workArea,
  gameClient = gameBounds, toDip = bounds => bounds } = {}) {
  const ipcMain = new EventEmitter()
  let window, foreground = false, gameChecks = 0, visible = visibleBounds
  class BrowserWindow {
    constructor(options) {
      window = this
      this.options = options
      const { x,y,width,height } = options
      this.bounds = { x,y,width,height }
      this.resizes = []
      this.messages = []
      this.webContents = new EventEmitter()
      this.webContents.setWindowOpenHandler = () => {}
      this.webContents.send = (...message) => this.messages.push(message)
    }
    setIgnoreMouseEvents(ignore) { this.ignoresMouse = ignore }
    setAlwaysOnTop() {}
    loadFile(file) { this.file = file; return Promise.resolve() }
    showInactive() { this.visible = true }
    isDestroyed() { return !!this.destroyed }
    destroy() { this.destroyed = true }
    getBounds() { return this.bounds }
    setBounds(bounds) { this.bounds = bounds; this.resizes.push(bounds) }
  }
  const screen = {
    screenToDipRect: (_,bounds) => toDip(bounds),
    getDisplayMatching(bounds) {
      assert.deepEqual(bounds,settingsBounds)
      return { workArea:displayArea }
    },
  }
  const module = { exports:{} }
  const requireSource = createRequire(source)
  loadOverlay(name => {
    if (name === 'electron') return { BrowserWindow, ipcMain, screen }
    if (name === './game-window.cjs') return {
      gameRect() { gameChecks++; return foreground ? gameClient : null },
      visibleGameRect: () => visible,
    }
    return requireSource(name)
  },path.dirname(source),module)
  const overlay = module.exports.createOverlay(settingsBounds)
  t.after(() => overlay.destroy())
  await Promise.resolve()
  return {
    overlay, window, ipcMain,
    foreground: value => { foreground = value },
    visibleGame: bounds => { visible = bounds },
    get gameChecks() { return gameChecks },
    get title() { return window.messages.findLast(([channel]) => channel === 'title')?.[1] },
    ready(id) { ipcMain.emit('title-ready',{ sender:window.webContents },id) },
  }
}

test('OBS uses the same transparent, non-focusing overlay with a stable title', async t => {
  const { window } = await fixture(t)
  assert.equal(window.options.title,'Star Big Title - Overlay')
  assert.match(fs.readFileSync(window.file,'utf8'),/<title>Star Big Title - Overlay<\/title>/)
  assert.equal(window.visible,true)
  assert.equal(window.options.transparent,true)
  assert.equal(window.options.focusable,false)
  assert.equal(window.options.skipTaskbar,true)
  assert.equal(window.ignoresMouse,true)
})

test('preview stays visible with no game, after renderer acknowledgement and telemetry clears', async t => {
  t.mock.timers.enable({ apis:['setTimeout','setInterval'] })
  const fx = await fixture(t)
  fx.overlay.setPreview(true,'both',settingsBounds)
  await Promise.resolve()
  assert.deepEqual(fx.window.bounds,fallbackBounds)
  assert.equal(fx.title.title,'LOCATION TITLE')
  assert.equal(fx.title.subtitle,'地点标题')
  assert.equal(fx.title.silent,true)
  fx.ready(fx.title.id)
  fx.overlay.hide()
  fx.overlay.hideAutomatic()
  t.mock.timers.tick(10000)
  assert.equal(fx.gameChecks,0)
  assert.equal(fx.window.messages.some(([channel]) => channel === 'clear-title'),false)
  assert.equal(fx.window.bounds.width,1280)
})

test('active preview keeps its bounds when mode and width change or a live title is requested', async t => {
  const fx = await fixture(t)
  fx.overlay.setPreview(true,'en',settingsBounds)
  await Promise.resolve()
  assert.equal(fx.title.subtitle,'')
  const bounds = fx.window.bounds
  const id = fx.title.id
  fx.foreground(true)
  assert.equal(fx.overlay.show(crusader,'both'),false)
  assert.equal(fx.overlay.startZoom(crusader,'both',250),false)
  fx.overlay.replay(crusader,'both')
  await Promise.resolve()
  assert.equal(fx.title.id,id)
  assert.equal(fx.gameChecks,0)
  fx.overlay.setPreview(true,'zh')
  fx.overlay.setTitleWidth(50)
  await Promise.resolve()
  assert.equal(fx.title.title,'地点标题')
  assert.equal(fx.title.subtitle,'')
  assert.deepEqual(fx.window.messages.at(-1),['title-width',50])
  assert.deepEqual(fx.window.bounds,bounds)
})

test('preview and replay use the same game client bounds across displays and DPI', async t => {
  const gameClient = { x:200, y:60, width:3840, height:2160 }
  const gameDip = { x:100, y:30, width:1920, height:1080 }
  const fx = await fixture(t,{ visibleBounds:gameClient, gameClient, toDip:bounds => {
    assert.deepEqual(bounds,gameClient)
    return gameDip
  } })
  fx.overlay.setPreview(true,'en',settingsBounds)
  assert.deepEqual(fx.window.bounds,gameDip)
  assert.equal(fx.gameChecks,0)
  fx.overlay.setPreview(false)
  fx.foreground(true)
  fx.overlay.replay(crusader,'en')
  assert.deepEqual(fx.window.bounds,gameDip)
})

test('preview fits a smaller display when no game window is available', async t => {
  const fx = await fixture(t,{ displayArea:{ x:20, y:0, width:900, height:1280 } })
  fx.overlay.setPreview(true,'en',settingsBounds)
  assert.deepEqual(fx.window.bounds,{ x:20, y:387, width:900, height:506 })
})

test('without a game the overlay starts at preview size and stays there when preview ends', async t => {
  t.mock.timers.enable({ apis:['setTimeout','setInterval'] })
  const fx = await fixture(t)
  assert.deepEqual(fx.window.bounds,fallbackBounds)
  fx.overlay.setPreview(true,'en',settingsBounds)
  await Promise.resolve()
  const previewId = fx.title.id
  fx.ready(previewId)
  fx.overlay.setPreview(false)
  assert.deepEqual(fx.window.messages.at(-1),['clear-title',false])
  t.mock.timers.tick(1000)
  assert.deepEqual(fx.window.bounds,fallbackBounds)
  assert.deepEqual(fx.window.resizes,[])
  assert.equal(fx.overlay.show(crusader,'en'),false)
  fx.foreground(true)
  assert.equal(fx.overlay.show(crusader,'en'),true)
  await Promise.resolve()
  assert.deepEqual(fx.window.bounds,gameBounds)
  assert.equal(fx.title.title,'CRUSADER')
  assert.notEqual(fx.title.silent,true)
  fx.ready(previewId)
  t.mock.timers.tick(3000)
  assert.deepEqual(fx.window.bounds,gameBounds)
  fx.ready(fx.title.id)
  t.mock.timers.tick(3000)
  assert.deepEqual(fx.window.messages.at(-1),['clear-title',true])
  assert.deepEqual(fx.window.bounds,gameBounds)
})

test('keeps game bounds from startup through preview, replays, timeout and focus loss', async t => {
  t.mock.timers.enable({ apis:['setTimeout','setInterval'] })
  const fx = await fixture(t,{ visibleBounds:gameBounds })
  assert.deepEqual(fx.window.bounds,gameBounds)
  fx.overlay.setPreview(true,'en',settingsBounds)
  fx.overlay.setPreview(false)
  fx.foreground(true)
  fx.overlay.replay(crusader,'en')
  await Promise.resolve()
  fx.ready(fx.title.id)
  t.mock.timers.tick(3000)
  assert.deepEqual(fx.window.messages.at(-1),['clear-title',true])
  fx.overlay.replay(crusader,'en')
  await Promise.resolve()
  fx.ready(fx.title.id)
  fx.foreground(false)
  fx.visibleGame(null)
  t.mock.timers.tick(100)
  assert.deepEqual(fx.window.messages.at(-1),['clear-title',false])
  t.mock.timers.tick(1000)
  fx.overlay.setPreview(true,'en',settingsBounds)
  await Promise.resolve()
  assert.equal(fx.title.title,'LOCATION TITLE')
  fx.overlay.setPreview(false)
  assert.deepEqual(fx.window.bounds,gameBounds)
  assert.deepEqual(fx.window.resizes,[])
})

test('follows a game window that opens or resizes while the overlay is idle', async t => {
  t.mock.timers.enable({ apis:['setTimeout','setInterval'] })
  const fx = await fixture(t)
  fx.visibleGame(gameBounds)
  t.mock.timers.tick(500)
  assert.deepEqual(fx.window.bounds,gameBounds)
  const resized = { ...gameBounds, width:1280, height:720 }
  fx.visibleGame(resized)
  t.mock.timers.tick(500)
  assert.deepEqual(fx.window.resizes,[gameBounds,resized])
  assert.equal(fx.title,undefined)
})

test('turning preview off before its send cancels the pending sample', async t => {
  const fx = await fixture(t)
  fx.overlay.setPreview(true,'en',settingsBounds)
  fx.overlay.setPreview(false)
  await Promise.resolve()
  assert.equal(fx.title,undefined)
})

test('renderer acknowledges the preview without playing arrival sound', async () => {
  const element = () => ({ style:{}, offsetWidth:100, offsetHeight:20,
    getBoundingClientRect: () => ({ width:100 }) })
  const elements = { titles:element(), title:element(), subtitle:element(), arrival:element() }
  let onTitle, onVolume, onClear, plays = 0
  const ready = []
  elements.arrival.play = async () => { plays++; elements.arrival.paused = false }
  elements.arrival.pause = () => { elements.arrival.paused = true }
  runInNewContext(fs.readFileSync(path.join(path.dirname(source),'overlay.js'),'utf8'), {
    document:{ querySelector: selector => elements[selector.slice(1)], fonts:{ ready:Promise.resolve() } },
    window:{ addEventListener() {}, titles:{
      listen: f => { onTitle = f }, onVolume: f => { onVolume = f },
      ready: id => ready.push(id), onClear: f => { onClear = f }, onTitleWidth() {}, onZoomTime() {}, onPreview() {},
    } },
    innerWidth:1280, innerHeight:720,
  })
  onVolume(.35)
  await onTitle({ id:1, title:'LOCATION TITLE', subtitle:'', silent:true })
  assert.equal(elements.titles.hidden,false)
  assert.equal(plays,0)
  assert.deepEqual(ready,[1])
  await onTitle({ id:2, title:'CRUSADER', subtitle:'' })
  assert.equal(plays,1)
  onClear(true)
  assert.equal(elements.arrival.paused,false)
  await onTitle({ id:3, title:'LOCATION TITLE', subtitle:'', silent:true })
  assert.equal(elements.arrival.paused,true)
  assert.equal(plays,1)
})
