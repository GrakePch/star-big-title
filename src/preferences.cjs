const fs = require('node:fs')
const path = require('node:path')
const titleOptions = require('./title-options.cjs')

const valid = {
  mode: v => ['en','zh','both'].includes(v),
  ui: v => ['en','zh'].includes(v),
  sound: v => typeof v === 'boolean',
  quantumZoom: v => typeof v === 'boolean',
  volume: v => Number.isInteger(v) && v >= 0 && v <= 100,
}
for (const [key,{min,max,step}] of Object.entries(titleOptions)) {
  valid[key] = v => Number.isInteger(v) && v >= min && v <= max && (v - min) % step === 0
}

function preferences(folder, locale) {
  const file = path.join(folder,'settings.json')
  const value = { mode:'both', ui:/^zh\b/i.test(locale) ? 'zh' : 'en', sound:true, volume:35, quantumZoom:false }
  for (const [key,option] of Object.entries(titleOptions)) value[key] = option.default
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
    // The previous slider expressed scale relative to the original 85% width.
    if (saved?.titleWidth === undefined && Number.isInteger(saved?.fontScale) &&
        saved.fontScale >= 25 && saved.fontScale <= 115) {
      saved.titleWidth = Math.round(saved.fontScale * 85 / 100)
    }
    // Migrate cooldowns saved by the previous one-second slider.
    const seconds = saved?.cooldownSeconds
    const { min, max, step } = titleOptions.cooldownSeconds
    if (Number.isInteger(seconds) && seconds >= min && seconds <= max) {
      saved.cooldownSeconds = Math.round(seconds / step) * step
    }
    for (const [key,accepts] of Object.entries(valid)) {
      if (accepts(saved?.[key])) value[key] = saved[key]
    }
  } catch { /* New profile or damaged file: start with safe defaults. */ }

  function set(key, next) {
    if (typeof key !== 'string' || !Object.hasOwn(valid,key) || !valid[key](next)) return false
    if (value[key] === next) return true
    try {
      fs.writeFileSync(file + '.tmp', JSON.stringify({...value,[key]:next}) + '\n')
      fs.renameSync(file + '.tmp',file)
      value[key] = next
      return true
    } catch { return false }
  }
  return { value, set }
}

module.exports = { preferences }
