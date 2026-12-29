const fs = require('node:fs')
const path = require('node:path')
const titleOptions = require('./title-options.cjs')

const WIDGET_KEYS = ['heading', 'power', 'shields', 'flight', 'reticle', 'titles']
const DEFAULT_SCALES = { heading: 100, power: 100, shields: 100, flight: 100, reticle: 100, titles: 100 }
const DEFAULT_SPEEDS = { heading: 25, power: 25, shields: 25, flight: 25, reticle: 25, titles: 100 }
const DEFAULT_DELAYS = { heading: 7200, power: 7200, shields: 7200, flight: 7200, reticle: 7200, titles: 3000 }
const DEFAULT_OFFSETS = {
  heading: { x: 0, y: 0 },
  power: { x: 0, y: 0 },
  shields: { x: 0, y: 0 },
  flight: { x: 0, y: 0 },
  reticle: { x: 0, y: 0 },
  titles: { x: 0, y: 0 },
}

function isWidgetMap(v, min, max) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  for (const k of WIDGET_KEYS) {
    const n = v[k]
    if (!Number.isInteger(n) || n < min || n > max) return false
  }
  return true
}

function isOffsetMap(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  for (const k of WIDGET_KEYS) {
    const o = v[k]
    if (!o || typeof o !== 'object' || Array.isArray(o)) return false
    if (!Number.isInteger(o.x) || o.x < -600 || o.x > 600) return false
    if (!Number.isInteger(o.y) || o.y < -600 || o.y > 600) return false
  }
  return true
}

function clonePrefValue(v) {
  return (typeof v === 'object' && v !== null) ? JSON.parse(JSON.stringify(v)) : v
}

const valid = {
  sound: v => typeof v === 'boolean',
  volume: v => Number.isInteger(v) && v >= 0 && v <= 100,
  flightHud: v => typeof v === 'boolean',
  tacticalRing: v => typeof v === 'boolean',
  hideAll: v => typeof v === 'boolean',
  flightAlign: v => v === 'right' || v === 'center',
  titleStyle: v => v === 'rogue' || v === 'big-title',
  autoFadeIdle: v => typeof v === 'boolean',
  hudColor: v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v),
  widgetScales: v => isWidgetMap(v, 60, 160),
  widgetSpeeds: v => isWidgetMap(v, 5, 300),
  widgetDelays: v => isWidgetMap(v, 0, 10000),
  widgetOffsets: v => isOffsetMap(v),
  toggleHotkey: v => typeof v === 'string' && v.length <= 64,
  hudVfx: v => typeof v === 'boolean',
  titleVfx: v => typeof v === 'boolean',
  titleShowFaction: v => typeof v === 'boolean',
  titleShowTime: v => typeof v === 'boolean',
  vfxColor1: v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v),
  vfxColor2: v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v),
  widgetFont: v => typeof v === 'string' && v.length > 0 && v.length <= 48,
  titleFont: v => typeof v === 'string' && v.length > 0 && v.length <= 48,
}
for (const [key, { min, max, step }] of Object.entries(titleOptions)) {
  valid[key] = v => Number.isInteger(v) && v >= min && v <= max && (v - min) % step === 0
}

function preferences(folder) {
  const file = path.join(folder, 'settings.json')
  const value = {
    sound: true,
    volume: 35,
    flightHud: true,
    tacticalRing: true,
    hideAll: false,
    flightAlign: 'right',
    titleStyle: 'rogue',
    autoFadeIdle: false,
    hudColor: '#b8b8b8',
    widgetScales: clonePrefValue(DEFAULT_SCALES),
    widgetSpeeds: clonePrefValue(DEFAULT_SPEEDS),
    widgetDelays: clonePrefValue(DEFAULT_DELAYS),
    toggleHotkey: '',
    hudVfx: true,
    titleVfx: true,
    titleShowFaction: true,
    titleShowTime: true,
    vfxColor1: '#ffd35b',
    vfxColor2: '#ff851a',
    widgetFont: 'default',
    titleFont: 'default',
    widgetOffsets: clonePrefValue(DEFAULT_OFFSETS),
  }
  for (const [key, option] of Object.entries(titleOptions)) value[key] = option.default

  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (saved?.titleWidth === undefined && Number.isInteger(saved?.fontScale) &&
        saved.fontScale >= 25 && saved.fontScale <= 115) {
      saved.titleWidth = Math.round(saved.fontScale * 85 / 100)
    }
    const seconds = saved?.cooldownSeconds
    const { min, max, step } = titleOptions.cooldownSeconds
    if (Number.isInteger(seconds) && seconds >= min && seconds <= max) {
      saved.cooldownSeconds = Math.round(seconds / step) * step
    }
    if (saved?.widgetScales && typeof saved.widgetScales === 'object') {
      saved.widgetScales = { ...clonePrefValue(DEFAULT_SCALES), ...saved.widgetScales }
    }
    if (saved?.widgetSpeeds && typeof saved.widgetSpeeds === 'object') {
      saved.widgetSpeeds = { ...clonePrefValue(DEFAULT_SPEEDS), ...saved.widgetSpeeds }
    }
    if (saved?.widgetDelays && typeof saved.widgetDelays === 'object') {
      saved.widgetDelays = { ...clonePrefValue(DEFAULT_DELAYS), ...saved.widgetDelays }
    }
    if (saved?.widgetOffsets && typeof saved.widgetOffsets === 'object') {
      saved.widgetOffsets = { ...clonePrefValue(DEFAULT_OFFSETS), ...saved.widgetOffsets }
    }
    for (const [key, accepts] of Object.entries(valid)) {
      if (accepts(saved?.[key])) value[key] = clonePrefValue(saved[key])
    }
  } catch { /* New profile or damaged file: start with safe defaults. */ }

  function set(key, next) {
    if (typeof key !== 'string' || !Object.hasOwn(valid, key) || !valid[key](next)) return false
    const cloned = clonePrefValue(next)
    if (JSON.stringify(value[key]) === JSON.stringify(cloned)) return true
    try {
      fs.writeFileSync(file + '.tmp', JSON.stringify({ ...value, [key]: cloned }, null, 2) + '\n')
      fs.renameSync(file + '.tmp', file)
      value[key] = cloned
      return true
    } catch { return false }
  }
  return { value, set }
}

module.exports = { preferences, WIDGET_KEYS, DEFAULT_SCALES, DEFAULT_SPEEDS, DEFAULT_DELAYS, DEFAULT_OFFSETS }
