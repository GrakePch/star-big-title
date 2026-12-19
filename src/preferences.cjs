const fs = require('node:fs')
const path = require('node:path')

const valid = {
  mode: v => ['en','zh','both'].includes(v),
  ui: v => ['en','zh'].includes(v),
  sound: v => typeof v === 'boolean',
  volume: v => Number.isInteger(v) && v >= 0 && v <= 100,
}

function preferences(folder, locale) {
  const file = path.join(folder,'settings.json')
  const value = { mode:'both', ui:/^zh\b/i.test(locale) ? 'zh' : 'en', sound:true, volume:35 }
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'))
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
