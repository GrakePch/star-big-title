import titleOptions from '../title-options.cjs'

const HUD_WIDGET_KEYS = ['heading', 'power', 'shields', 'flight', 'reticle']
const ALL_WIDGET_KEYS = ['heading', 'power', 'shields', 'flight', 'reticle', 'titles']

const statusLabels = {
  idle: 'Disconnected',
  connecting: 'Connecting',
  waiting: 'Waiting for game',
  connected: 'Connected',
}

const hintMessages = {
  hint: 'Enable Game Telemetry in Star Citizen, click the passphrase to copy it, and paste it above.',
  savedHint: 'Click Connect to reuse your saved passphrase, or paste a new one to replace it.',
  activeHint: 'Overlay is live. Press Ctrl + Alt + F8 in game to replay the current location.',
  waitHint: 'Start Star Citizen and enable Game Telemetry. Retrying automatically…',
  connectingHint: 'Connecting to Star Citizen on this PC…',
  invalid: 'Paste a valid passphrase from Star Citizen settings (up to 128 ASCII characters).',
  auth: 'The game rejected the passphrase. Copy it again from Star Citizen settings.',
  unsupported: 'This game version does not support the telemetry interface.',
  read: 'Unable to read the saved passphrase. Paste it again.',
  save: 'Connected, but the passphrase could not be saved on this PC.',
  forgetError: 'Could not delete the saved passphrase. Check folder permissions.',
  settingsError: 'Could not save this setting. Check folder permissions.',
}

const $ = id => document.getElementById(id)
const api = window.settings
let current

const fmtSec = ms => (Number(ms || 0) / 1000).toFixed(1) + 's'
const fmtPx = px => (px > 0 ? '+' : '') + Math.round(px) + 'px'

// Symmetric screen-edge inset mapping when "All HUD Widgets" is targeted
function applySymmetricInset(baseOffsets, axis, val) {
  const next = {}
  for (const k of ALL_WIDGET_KEYS) {
    next[k] = { x: baseOffsets?.[k]?.x ?? 0, y: baseOffsets?.[k]?.y ?? 0 }
  }
  if (axis === 'x') {
    next.power.x = val
    next.titles.x = val
    next.shields.x = -val
    next.flight.x = current?.flightAlign === 'center' ? 0 : -val
    next.heading.x = 0
  } else {
    next.heading.y = val
    next.power.y = val
    next.shields.y = val
    next.flight.y = -val
    next.titles.y = -val
  }
  return next
}

for (const [key, option] of Object.entries(titleOptions)) {
  const slider = $(key)
  slider.min = option.min
  slider.max = option.max
  slider.step = option.step
  slider.addEventListener('input', () => {
    const val = Number(slider.value)
    const unit = key === 'titleWidth' ? '%' : 's'
    $(key + 'Value').value = val + unit
    $(key + 'Reset').disabled = val === option.default
    if (key === 'titleWidth' && current.obsPreview) api.adjustTitleWidth(val)
  })
  slider.addEventListener('change', () => api.change(key, Number(slider.value)))
  $(key + 'Reset').onclick = () => api.change(key, option.default)
}

function updateLevel() {
  const vol = Number($('volume').value)
  $('level').value = vol + '%'
  $('previewSound').disabled = !current.sound || !vol
}

function syncWidgetSlidersFromState() {
  if (!current) return
  const target = $('widgetTarget').value
  const isAll = target === 'all'
  const scaleVal = isAll ? (current.widgetScales?.flight ?? 100) : (current.widgetScales?.[target] ?? 100)
  const speedVal = isAll ? (current.widgetSpeeds?.flight ?? 25) : (current.widgetSpeeds?.[target] ?? 25)
  const defaultDelay = target === 'titles' ? 3000 : 7200
  const delayVal = isAll ? (current.widgetDelays?.flight ?? 7200) : (current.widgetDelays?.[target] ?? defaultDelay)
  const offX = isAll ? (current.widgetOffsets?.power?.x ?? 0) : (current.widgetOffsets?.[target]?.x ?? 0)
  const offY = isAll ? (current.widgetOffsets?.power?.y ?? 0) : (current.widgetOffsets?.[target]?.y ?? 0)

  const isTitles = target === 'titles'
  for (const id of ['widgetScaleLabel', 'widgetScale', 'widgetScaleValue', 'widgetScaleReset', 'widgetSpeedLabel', 'widgetSpeed', 'widgetSpeedValue', 'widgetSpeedReset']) {
    $(id).hidden = isTitles
  }
  $('widgetScale').value = scaleVal
  $('widgetScaleValue').value = scaleVal + '%'
  $('widgetScaleReset').disabled = scaleVal === 100

  $('widgetOffsetXLabel').textContent = isAll ? 'Inset X' : 'Offset X'
  $('widgetOffsetYLabel').textContent = isAll ? 'Inset Y' : 'Offset Y'
  $('widgetOffsetX').value = offX
  $('widgetOffsetXValue').value = fmtPx(offX)
  $('widgetOffsetXReset').disabled = offX === 0
  $('widgetOffsetY').value = offY
  $('widgetOffsetYValue').value = fmtPx(offY)
  $('widgetOffsetYReset').disabled = offY === 0

  $('widgetSpeed').value = speedVal
  $('widgetSpeedValue').value = speedVal + '%'
  $('widgetSpeedReset').disabled = speedVal === 25

  $('widgetDelay').value = delayVal
  $('widgetDelayValue').value = fmtSec(delayVal)
  $('widgetDelayReset').disabled = delayVal === defaultDelay

  const titleSpeedPct = current.widgetSpeeds?.titles ?? 100
  $('titleSpeed').value = titleSpeedPct
  $('titleSpeedValue').value = titleSpeedPct + '%'
  $('titleSpeedReset').disabled = titleSpeedPct === 100

  const titleDelayMs = current.widgetDelays?.titles ?? 3000
  $('titleDelay').value = titleDelayMs
  $('titleDelayValue').value = fmtSec(titleDelayMs)
  $('titleDelayReset').disabled = titleDelayMs === 3000

  const rx = current.widgetOffsets?.reticle?.x ?? 0
  const ry = current.widgetOffsets?.reticle?.y ?? 0
  if ($('reticleOffsetX')) {
    $('reticleOffsetX').value = rx
    $('reticleOffsetXValue').value = fmtPx(rx)
    $('reticleOffsetXReset').disabled = rx === 0
    $('reticleOffsetY').value = ry
    $('reticleOffsetYValue').value = fmtPx(ry)
    $('reticleOffsetYReset').disabled = ry === 0
  }
}

function updateColorUI(hex) {
  const normalized = (hex || '#b8b8b8').toLowerCase()
  $('hudColor').value = normalized
  $('hudColorHex').textContent = normalized.toUpperCase()
  $('sample').style.color = normalized
  for (const btn of document.querySelectorAll('#colorSwatches .swatch-btn')) {
    btn.classList.toggle('active', btn.dataset.color.toLowerCase() === normalized)
  }
}

function render(state) {
  const previous = current
  current = state
  const { phase, error, saved } = state

  $('status').dataset.phase = phase
  $('statusText').textContent = statusLabels[phase] || phase
  $('version').textContent = 'v' + state.version

  const idle = phase === 'idle'
  $('secret').placeholder = idle && saved
    ? 'Leave blank to reuse saved passphrase'
    : 'Paste Star Citizen Game Telemetry Passphrase'
  $('secret').disabled = !idle
  $('eye').hidden = !idle
  $('forget').hidden = !saved
  $('action').textContent = idle ? 'Connect' : phase === 'connected' ? 'Disconnect' : 'Cancel'
  $('action').classList.toggle('secondary', !idle)

  const reason = ['settings', 'forget'].includes(error) ? error + 'Error' : error
  $('hint').classList.toggle('warning', !!error)
  $('hint').textContent = hintMessages[reason] || (idle ? (saved ? hintMessages.savedHint : hintMessages.hint) :
    phase === 'waiting' ? hintMessages.waitHint : phase === 'connected' ? hintMessages.activeHint : hintMessages.connectingHint)

  for (const btn of $('flightAlign').querySelectorAll('.seg-btn')) {
    btn.classList.toggle('active', btn.dataset.value === state.flightAlign)
  }
  if ($('titleStyle')) {
    for (const btn of $('titleStyle').querySelectorAll('.seg-btn')) {
      btn.classList.toggle('active', btn.dataset.value === (state.titleStyle || 'rogue'))
    }
    const isBig = state.titleStyle === 'big-title'
    $('sample').style.textAlign = isBig ? 'center' : 'left'
    $('primary').style.letterSpacing = isBig ? '0.14em' : ''
    $('previewSound').textContent = isBig ? 'Test Sting' : 'Test Tick'
  }

  for (const key of ['sound', 'hudPreview', 'flightHud', 'tacticalRing', 'autoFadeIdle', 'hudVfx', 'titleVfx', 'titleShowFaction', 'titleShowTime', 'hideAll']) {
    $(key).checked = Boolean(state[key])
  }
  $('obsPreviewCheck').checked = Boolean(state.obsPreview)
  $('demoQt').checked = Boolean(state.demoQt)
  $('demoQtWrap').classList.toggle('disabled', !state.hudPreview || phase === 'connected')
  if (!recordingHotkey) updateHotkeyUI(state.toggleHotkey)
  $('widgetFont').value = state.widgetFont || 'default'
  $('titleFont').value = state.titleFont || 'default'
  $('sample').style.fontFamily = resolveFontStack(state.titleFont || 'default')
  updateSampleMeta(state)
  updateVfxColorUI(state.vfxColor1, state.vfxColor2)

  updateColorUI(state.hudColor)
  syncWidgetSlidersFromState()

  for (const [key, option] of Object.entries(titleOptions)) {
    const val = state[key]
    const unit = key === 'titleWidth' ? '%' : 's'
    if (previous?.[key] !== val || error === 'settings') $(key).value = val
    $(key + 'Value').value = val + unit
    $(key + 'Reset').disabled = val === option.default
  }

  $('volume').disabled = !state.sound
  if (previous?.volume !== state.volume || error === 'settings') $('volume').value = state.volume
  updateLevel()

  document.querySelector('main').hidden = false
}

for (const key of ['sound', 'flightHud', 'tacticalRing', 'autoFadeIdle', 'hudVfx', 'titleVfx', 'titleShowFaction', 'titleShowTime', 'hideAll']) {
  $(key).addEventListener('change', () => api.change(key, $(key).checked))
}
$('hudPreview').addEventListener('change', () => api.setHudPreview($('hudPreview').checked))
$('obsPreviewCheck').addEventListener('change', () => api.setObsPreview($('obsPreviewCheck').checked))
$('demoQt').addEventListener('change', () => api.setDemoQt($('demoQt').checked))
$('testArrivalBtn').onclick = () => api.testArrival()
$('replayPrintBtn').onclick = () => api.replayPrintout()

$('hudColor').addEventListener('input', () => {
  const color = $('hudColor').value
  updateColorUI(color)
  api.adjustWidgetStyle({ widget: 'all', color })
})
$('hudColor').addEventListener('change', () => api.change('hudColor', $('hudColor').value))
for (const btn of document.querySelectorAll('#colorSwatches .swatch-btn')) {
  btn.onclick = () => {
    const color = btn.dataset.color
    updateColorUI(color)
    api.adjustWidgetStyle({ widget: 'all', color })
    api.change('hudColor', color)
  }
}

$('widgetTarget').addEventListener('change', syncWidgetSlidersFromState)

// Scale
$('widgetScale').addEventListener('input', () => {
  const target = $('widgetTarget').value
  if (target === 'titles') return
  const val = Number($('widgetScale').value)
  $('widgetScaleValue').value = val + '%'
  $('widgetScaleReset').disabled = val === 100
  if (target === 'all') {
    for (const k of HUD_WIDGET_KEYS) api.adjustWidgetStyle({ widget: k, scale: val / 100 })
  } else {
    api.adjustWidgetStyle({ widget: target, scale: val / 100 })
  }
})
$('widgetScale').addEventListener('change', () => {
  const target = $('widgetTarget').value
  if (target === 'titles') return
  const val = Number($('widgetScale').value)
  const next = { ...(current.widgetScales || {}) }
  if (target === 'all') { for (const k of HUD_WIDGET_KEYS) next[k] = val } else { next[target] = val }
  api.change('widgetScales', next)
})
$('widgetScaleReset').onclick = () => {
  const target = $('widgetTarget').value
  if (target === 'titles') return
  const next = { ...(current.widgetScales || {}) }
  if (target === 'all') { for (const k of HUD_WIDGET_KEYS) next[k] = 25 } else { next[target] = 25 }
  api.change('widgetScales', next)
}

// Offset X & Y
function handleOffsetInput(axis) {
  const slider = axis === 'x' ? $('widgetOffsetX') : $('widgetOffsetY')
  const out = axis === 'x' ? $('widgetOffsetXValue') : $('widgetOffsetYValue')
  const rst = axis === 'x' ? $('widgetOffsetXReset') : $('widgetOffsetYReset')
  const val = Number(slider.value)
  const target = $('widgetTarget').value
  out.value = fmtPx(val)
  rst.disabled = val === 0
  if (target === 'all') {
    const mapped = applySymmetricInset(current.widgetOffsets, axis, val)
    for (const k of ALL_WIDGET_KEYS) {
      api.adjustWidgetStyle({ widget: k, offsetX: mapped[k].x, offsetY: mapped[k].y })
    }
  } else {
    api.adjustWidgetStyle(axis === 'x' ? { widget: target, offsetX: val } : { widget: target, offsetY: val })
  }
}

function handleOffsetCommit(axis, forceVal = null) {
  const slider = axis === 'x' ? $('widgetOffsetX') : $('widgetOffsetY')
  const val = forceVal !== null ? forceVal : Number(slider.value)
  const target = $('widgetTarget').value
  let next
  if (target === 'all') {
    next = applySymmetricInset(current.widgetOffsets, axis, val)
  } else {
    next = {}
    for (const k of ALL_WIDGET_KEYS) {
      next[k] = { x: current.widgetOffsets?.[k]?.x ?? 0, y: current.widgetOffsets?.[k]?.y ?? 0 }
    }
    next[target][axis] = val
  }
  api.change('widgetOffsets', next)
}

$('widgetOffsetX').addEventListener('input', () => handleOffsetInput('x'))
$('widgetOffsetX').addEventListener('change', () => handleOffsetCommit('x'))
$('widgetOffsetXReset').onclick = () => handleOffsetCommit('x', 0)

$('widgetOffsetY').addEventListener('input', () => handleOffsetInput('y'))
$('widgetOffsetY').addEventListener('change', () => handleOffsetCommit('y'))
$('widgetOffsetYReset').onclick = () => handleOffsetCommit('y', 0)

function handleReticleOffsetInput(axis) {
  const slider = axis === 'x' ? $('reticleOffsetX') : $('reticleOffsetY')
  const out = axis === 'x' ? $('reticleOffsetXValue') : $('reticleOffsetYValue')
  const rst = axis === 'x' ? $('reticleOffsetXReset') : $('reticleOffsetYReset')
  const val = Number(slider.value)
  out.value = fmtPx(val)
  rst.disabled = val === 0
  if ($('widgetTarget').value === 'reticle') {
    const wSlider = axis === 'x' ? $('widgetOffsetX') : $('widgetOffsetY')
    const wOut = axis === 'x' ? $('widgetOffsetXValue') : $('widgetOffsetYValue')
    const wRst = axis === 'x' ? $('widgetOffsetXReset') : $('widgetOffsetYReset')
    wSlider.value = val
    wOut.value = fmtPx(val)
    wRst.disabled = val === 0
  }
  api.adjustWidgetStyle(axis === 'x' ? { widget: 'reticle', offsetX: val } : { widget: 'reticle', offsetY: val })
}

function handleReticleOffsetCommit(axis, forceVal = null) {
  const slider = axis === 'x' ? $('reticleOffsetX') : $('reticleOffsetY')
  const val = forceVal !== null ? forceVal : Number(slider.value)
  const next = {}
  for (const k of ALL_WIDGET_KEYS) {
    next[k] = { x: current.widgetOffsets?.[k]?.x ?? 0, y: current.widgetOffsets?.[k]?.y ?? 0 }
  }
  next.reticle[axis] = val
  api.adjustWidgetStyle(axis === 'x' ? { widget: 'reticle', offsetX: val } : { widget: 'reticle', offsetY: val })
  api.change('widgetOffsets', next)
}

$('reticleOffsetX')?.addEventListener('input', () => handleReticleOffsetInput('x'))
$('reticleOffsetX')?.addEventListener('change', () => handleReticleOffsetCommit('x'))
if ($('reticleOffsetXReset')) $('reticleOffsetXReset').onclick = () => handleReticleOffsetCommit('x', 0)
$('reticleOffsetY')?.addEventListener('input', () => handleReticleOffsetInput('y'))
$('reticleOffsetY')?.addEventListener('change', () => handleReticleOffsetCommit('y'))
if ($('reticleOffsetYReset')) $('reticleOffsetYReset').onclick = () => handleReticleOffsetCommit('y', 0)

// Print Speed (HUD widgets only — Arrival Title has its own Title Speed slider)
$('widgetSpeed').addEventListener('input', () => {
  const target = $('widgetTarget').value
  if (target === 'titles') return
  const val = Number($('widgetSpeed').value)
  $('widgetSpeedValue').value = val + '%'
  $('widgetSpeedReset').disabled = val === 25
  if (target === 'all') {
    for (const k of HUD_WIDGET_KEYS) api.adjustWidgetStyle({ widget: k, printSpeedPct: val })
  } else {
    api.adjustWidgetStyle({ widget: target, printSpeedPct: val })
  }
})
$('widgetSpeed').addEventListener('change', () => {
  const target = $('widgetTarget').value
  if (target === 'titles') return
  const val = Number($('widgetSpeed').value)
  const next = { ...(current.widgetSpeeds || {}) }
  if (target === 'all') { for (const k of HUD_WIDGET_KEYS) next[k] = val } else { next[target] = val }
  api.change('widgetSpeeds', next)
})
$('widgetSpeedReset').onclick = () => {
  const target = $('widgetTarget').value
  if (target === 'titles') return
  const next = { ...(current.widgetSpeeds || {}) }
  if (target === 'all') { for (const k of HUD_WIDGET_KEYS) next[k] = 100 } else { next[target] = 100 }
  api.change('widgetSpeeds', next)
}
$('applySpeedAllBtn').onclick = () => {
  const val = Number($('widgetSpeed').value)
  const next = { ...(current.widgetSpeeds || {}) }
  for (const k of HUD_WIDGET_KEYS) {
    next[k] = val
    api.adjustWidgetStyle({ widget: k, printSpeedPct: val })
  }
  api.change('widgetSpeeds', next)
}

// Dedicated Arrival Title Speed slider (independent of HUD widget speeds)
$('titleSpeed').addEventListener('input', () => {
  const val = Number($('titleSpeed').value)
  $('titleSpeedValue').value = val + '%'
  $('titleSpeedReset').disabled = val === 100
  api.adjustWidgetStyle({ widget: 'titles', printSpeedPct: val })
})
$('titleSpeed').addEventListener('change', () => {
  const val = Number($('titleSpeed').value)
  const next = { ...(current.widgetSpeeds || {}), titles: val }
  api.change('widgetSpeeds', next)
})
$('titleSpeedReset').onclick = () => {
  const next = { ...(current.widgetSpeeds || {}), titles: 100 }
  api.adjustWidgetStyle({ widget: 'titles', printSpeedPct: 100 })
  api.change('widgetSpeeds', next)
}

// Print Delay
$('widgetDelay').addEventListener('input', () => {
  const val = Number($('widgetDelay').value)
  const target = $('widgetTarget').value
  const defaultDelay = target === 'titles' ? 3000 : 7200
  $('widgetDelayValue').value = fmtSec(val)
  $('widgetDelayReset').disabled = val === defaultDelay
  if (target === 'titles') {
    $('titleDelay').value = val
    $('titleDelayValue').value = fmtSec(val)
    $('titleDelayReset').disabled = val === 3000
    api.adjustWidgetStyle({ widget: 'titles', printDelayMs: val })
  } else if (target === 'all') {
    for (const k of HUD_WIDGET_KEYS) api.adjustWidgetStyle({ widget: k, printDelayMs: val })
  } else {
    api.adjustWidgetStyle({ widget: target, printDelayMs: val })
  }
})
$('widgetDelay').addEventListener('change', () => {
  const val = Number($('widgetDelay').value)
  const target = $('widgetTarget').value
  const next = { ...(current.widgetDelays || {}) }
  if (target === 'all') { for (const k of HUD_WIDGET_KEYS) next[k] = val } else { next[target] = val }
  api.change('widgetDelays', next)
})
$('widgetDelayReset').onclick = () => {
  const target = $('widgetTarget').value
  const next = { ...(current.widgetDelays || {}) }
  if (target === 'all') { for (const k of HUD_WIDGET_KEYS) next[k] = 7200 }
  else { next[target] = target === 'titles' ? 3000 : 7200 }
  api.change('widgetDelays', next)
}
$('applyDelayHudBtn').onclick = () => {
  const val = Number($('widgetDelay').value)
  const next = { ...(current.widgetDelays || {}) }
  for (const k of HUD_WIDGET_KEYS) {
    next[k] = val
    api.adjustWidgetStyle({ widget: k, printDelayMs: val })
  }
  api.change('widgetDelays', next)
}

// Dedicated Arrival Title Delay slider (synced with widgetDelays.titles)
$('titleDelay').addEventListener('input', () => {
  const val = Number($('titleDelay').value)
  $('titleDelayValue').value = fmtSec(val)
  $('titleDelayReset').disabled = val === 3000
  if ($('widgetTarget').value === 'titles') {
    $('widgetDelay').value = val
    $('widgetDelayValue').value = fmtSec(val)
    $('widgetDelayReset').disabled = val === 3000
  }
  api.adjustWidgetStyle({ widget: 'titles', printDelayMs: val })
})
$('titleDelay').addEventListener('change', () => {
  const val = Number($('titleDelay').value)
  const next = { ...(current.widgetDelays || {}), titles: val }
  api.change('widgetDelays', next)
})
$('titleDelayReset').onclick = () => {
  const next = { ...(current.widgetDelays || {}), titles: 3000 }
  api.change('widgetDelays', next)
}

$('resetAllWidgets').onclick = () => {
  const scales = {}, speeds = {}, delays = {}, offsets = {}
  for (const k of ALL_WIDGET_KEYS) {
    scales[k] = 100
    speeds[k] = k === 'titles' ? 100 : 25
    delays[k] = k === 'titles' ? 3000 : 7200
    offsets[k] = { x: 0, y: 0 }
  }
  api.change('hudColor', '#b8b8b8')
  api.change('widgetScales', scales)
  api.change('widgetSpeeds', speeds)
  api.change('widgetDelays', delays)
  api.change('widgetOffsets', offsets)
}

$('volume').addEventListener('input', () => {
  updateLevel()
  api.adjustVolume(Number($('volume').value))
})
$('volume').addEventListener('change', () => api.change('volume', Number($('volume').value)))
$('previewSound').onclick = () => api.previewSound()

for (const btn of $('flightAlign').querySelectorAll('.seg-btn')) {
  btn.onclick = () => api.change('flightAlign', btn.dataset.value)
}
if ($('titleStyle')) {
  for (const btn of $('titleStyle').querySelectorAll('.seg-btn')) {
    btn.onclick = () => api.change('titleStyle', btn.dataset.value)
  }
}

function mask() { $('secret').type = 'password' }
$('eye').onclick = () => { $('secret').type = $('secret').type === 'password' ? 'text' : 'password' }
window.addEventListener('blur', () => { if (current) mask() })

$('action').onclick = () => {
  if (current.phase !== 'idle') return api.disconnect()
  const secret = $('secret').value.trim()
  if (!secret && !current.saved) {
    $('secret').focus()
    $('hint').classList.add('warning')
    $('hint').textContent = hintMessages.invalid
    return
  }
  mask()
  $('secret').value = ''
  api.connect(secret)
}
$('secret').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing) $('action').click()
}
$('forget').onclick = () => { mask(); $('secret').value = ''; api.forget() }
$('about').onclick = () => $('info').showModal()
$('licenses').onclick = async () => {
  if (!$('notice').textContent) $('notice').textContent = await api.licenses()
  $('notice').hidden = !$('notice').hidden
}
$('done').onclick = () => $('info').close()

api.listen(render)


let recordingHotkey = false

function keyEventToAccelerator(e) {
  const mods = []
  if (e.ctrlKey) mods.push('Ctrl')
  if (e.altKey) mods.push('Alt')
  if (e.shiftKey) mods.push('Shift')
  if (e.metaKey) mods.push('Super')
  const code = e.code || ''
  if (['ControlLeft','ControlRight','ShiftLeft','ShiftRight','AltLeft','AltRight','MetaLeft','MetaRight'].includes(code)) {
    return null
  }
  let key = ''
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3)
  else if (/^Digit[0-9]$/.test(code)) key = code.slice(5)
  else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(code)) key = code
  else if (/^Numpad[0-9]$/.test(code)) key = 'num' + code.slice(6)
  else {
    const map = {
      Space: 'Space', Tab: 'Tab', Enter: 'Return', Backspace: 'Backspace',
      Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End',
      PageUp: 'PageUp', PageDown: 'PageDown',
      ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
      Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
    }
    key = map[code] || ''
  }
  if (!key) return null
  return [...mods, key].join('+')
}

function updateHotkeyUI(accel) {
  const btn = $('toggleHotkeyBtn')
  const clr = $('toggleHotkeyClear')
  if (!btn || !clr) return
  btn.classList.toggle('recording', recordingHotkey)
  if (recordingHotkey) {
    btn.textContent = 'Press key… (Esc)'
    btn.classList.remove('assigned')
    clr.disabled = true
    return
  }
  const clean = typeof accel === 'string' ? accel.trim() : ''
  btn.textContent = clean || 'Not Assigned'
  btn.classList.toggle('assigned', !!clean)
  clr.disabled = !clean
}

$('toggleHotkeyBtn').onclick = () => {
  recordingHotkey = !recordingHotkey
  updateHotkeyUI(current?.toggleHotkey)
}
$('toggleHotkeyClear').onclick = () => {
  recordingHotkey = false
  api.change('toggleHotkey', '')
}
window.addEventListener('keydown', e => {
  if (!recordingHotkey) return
  e.preventDefault()
  e.stopPropagation()
  if (e.code === 'Escape') {
    recordingHotkey = false
    updateHotkeyUI(current?.toggleHotkey)
    return
  }
  const accel = keyEventToAccelerator(e)
  if (!accel) return
  recordingHotkey = false
  updateHotkeyUI(accel)
  api.change('toggleHotkey', accel)
}, true)

const FONT_STACKS = {
  default: '"Bahnschrift Light Condensed", "Bahnschrift", "DIN Condensed", "Arial Narrow", "Helvetica Neue", sans-serif',
  Bahnschrift: '"Bahnschrift", "DIN Alternate", "Segoe UI", sans-serif',
  Orbitron: '"Orbitron", "Eurostile", sans-serif',
  Rajdhani: '"Rajdhani", "Bahnschrift", sans-serif',
  'Chakra Petch': '"Chakra Petch", "Bahnschrift", sans-serif',
  'Exo 2': '"Exo 2", "Segoe UI", sans-serif',
  'Share Tech Mono': '"Share Tech Mono", "Consolas", monospace',
  'Space Grotesk': '"Space Grotesk", "Helvetica Neue", sans-serif',
  Oswald: '"Oswald", "DIN Condensed", sans-serif',
  Eurostile: '"Eurostile", "Orbitron", sans-serif',
  'DIN Condensed': '"DIN Condensed", "Bahnschrift Light Condensed", sans-serif',
  'Avenir Next': '"Avenir Next", "Segoe UI", sans-serif',
  'Segoe UI': '"Segoe UI", -apple-system, sans-serif',
  'Helvetica Neue': '"Helvetica Neue", Arial, sans-serif',
  Consolas: '"Consolas", "Menlo", monospace',
  Menlo: '"Menlo", "Consolas", monospace',
}
function resolveFontStack(name) {
  return FONT_STACKS[name] || FONT_STACKS.default
}

$('widgetFont').addEventListener('change', () => {
  const f = $('widgetFont').value
  api.adjustWidgetStyle({ widget: 'all', widgetFont: f })
  api.change('widgetFont', f)
})
$('titleFont').addEventListener('change', () => {
  const f = $('titleFont').value
  $('sample').style.fontFamily = resolveFontStack(f)
  api.adjustWidgetStyle({ widget: 'titles', titleFont: f })
  api.change('titleFont', f)
})

function resolveLocationFaction(titleText, subtitleText) {
  const hay = ((titleText || '') + ' ' + (subtitleText || '')).toUpperCase()
  if (/GRIM\s*HEX/.test(hay)) return 'NINE TAILS · UNLAWFUL'
  if (/AREA\s*18|ARCCORP|BAIJINI|LYRIA|WALA/.test(hay)) return 'ARCCORP SECURITY · UEE'
  if (/LORVILLE|HURSTON|EVERUS|ABERDEEN|ARIAL|ITA|MAGDA/.test(hay)) return 'HURSTON DYNAMICS · UEE'
  if (/ORISON|CRUSADER|SERAPHIM|CELLIN|DAYMAR|YELA/.test(hay)) return 'CRUSADER INDUSTRIES · UEE'
  if (/NEW\s*BABBAGE|MICROTECH|TRESSLER|CALLIOPE|CLIO|EUTERPE/.test(hay)) return 'MICROTECH · UEE'
  if (/RUIN\s*STATION/.test(hay)) return 'HEADHUNTERS · PYRO'
  if (/BLOOM/.test(hay)) return 'CITIZENS FOR PYRO · PYRO'
  if (/PYRO|CHECKMATE|ORBITUARY|MONOX|TERMINUS|IGNIS|VATRA|ADIR|FAIRO|FUEGO/.test(hay)) return 'ROUGH & READY · PYRO'
  if (/NYX|LEVSKI|DELAMAR/.test(hay)) return "PEOPLE'S ALLIANCE · NYX"
  if (/STANTON/.test(hay)) return 'UEE · STANTON'
  return 'UEE JURISDICTION'
}
function formatStarCitizenDateTime() {
  const now = new Date()
  const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC']
  const mon = months[now.getUTCMonth()]
  const day = String(now.getUTCDate()).padStart(2, '0')
  const year = now.getUTCFullYear() + 930
  const hh = String(now.getUTCHours()).padStart(2, '0')
  const mm = String(now.getUTCMinutes()).padStart(2, '0')
  return `${mon} ${day}, ${year} · ${hh}:${mm} SET`
}
function buildTitleMetaLine(titleText, subtitleText, showFaction, showTime) {
  const parts = []
  if (showFaction) parts.push(resolveLocationFaction(titleText, subtitleText))
  if (showTime) parts.push(formatStarCitizenDateTime())
  return parts.join('  //  ')
}
function updateSampleMeta(st) {
  const facEl = $('sampleFaction')
  const dtEl = $('sampleDatetime')
  if (facEl) {
    const showF = Boolean(st?.titleShowFaction)
    facEl.textContent = showF ? resolveLocationFaction('AREA 18', 'ARCCORP | STANTON SYSTEM') : ''
    facEl.hidden = !showF
  }
  if (dtEl) {
    const showT = Boolean(st?.titleShowTime)
    dtEl.textContent = showT ? formatStarCitizenDateTime() : ''
    dtEl.hidden = !showT
  }
}

function updateVfxColorUI(c1, c2) {
  const n1 = (c1 || '#ffd35b').toLowerCase()
  const n2 = (c2 || '#ff851a').toLowerCase()
  $('vfxColor1').value = n1
  $('vfxColor2').value = n2
  for (const btn of document.querySelectorAll('#vfxPresets .vfx-preset-btn')) {
    const match = btn.dataset.c1.toLowerCase() === n1 && btn.dataset.c2.toLowerCase() === n2
    btn.classList.toggle('active', match)
    btn.style.borderColor = match ? '#e2a44b' : ''
  }
}
$('vfxColor1').addEventListener('input', () => {
  const c1 = $('vfxColor1').value
  updateVfxColorUI(c1, $('vfxColor2').value)
  api.adjustWidgetStyle({ widget: 'all', vfxColor1: c1 })
})
$('vfxColor1').addEventListener('change', () => api.change('vfxColor1', $('vfxColor1').value))
$('vfxColor2').addEventListener('input', () => {
  const c2 = $('vfxColor2').value
  updateVfxColorUI($('vfxColor1').value, c2)
  api.adjustWidgetStyle({ widget: 'all', vfxColor2: c2 })
})
$('vfxColor2').addEventListener('change', () => api.change('vfxColor2', $('vfxColor2').value))
for (const btn of document.querySelectorAll('#vfxPresets .vfx-preset-btn')) {
  btn.onclick = () => {
    const c1 = btn.dataset.c1
    const c2 = btn.dataset.c2
    updateVfxColorUI(c1, c2)
    api.adjustWidgetStyle({ widget: 'all', vfxColor1: c1, vfxColor2: c2 })
    api.change('vfxColor1', c1)
    api.change('vfxColor2', c2)
  }
}


render(await api.state())
