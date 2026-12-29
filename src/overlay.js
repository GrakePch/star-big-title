document.body.classList.add('vfx-hud-glitch', 'vfx-title-glitch')
let titleShowFaction = true
let titleShowTime = true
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

const container = document.querySelector('#titles')
const title = document.querySelector('#title')
const subtitle = document.querySelector('#subtitle')
const titleFaction = document.querySelector('#title-faction')
const titleDatetime = document.querySelector('#title-datetime')
function hexToRgba(hex, alpha) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '')
  if (!m) return null
  return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`
}
function applyVfxColors(c1, c2) {
  if (c1) {
    const r1 = hexToRgba(c1, 0.65)
    if (r1) document.documentElement.style.setProperty('--vfx-c1', r1)
  }
  if (c2) {
    const r2 = hexToRgba(c2, 0.65)
    const rs = hexToRgba(c2, 0.15)
    if (r2) document.documentElement.style.setProperty('--vfx-c2', r2)
    if (rs) document.documentElement.style.setProperty('--vfx-scan', rs)
  }
}

const arrival = document.querySelector('#arrival')

const PRE_DELAY_MS = 3000
const CHAR_DELAY_MS = 75
const TITLE_TO_SUBTITLE_MS = 650
const SEGMENT_GAP_MS = 550
const DISPLAY_TOTAL_MS = 12000
const FADE_OUT_MS = 1400

let active = null
let masterVolume = 0.35
let audioCtx = null
let titlePrintSpeedPct = 100
let titleDelayMs = PRE_DELAY_MS
let titleStyle = 'rogue'

arrival.volume = 0
window.titles.onVolume(volume => {
  masterVolume = Math.max(0, Math.min(1, Number(volume) || 0))
  arrival.volume = masterVolume
  if (!masterVolume) arrival.pause()
})

function playDigitalTick() {
  if (!masterVolume) return
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext
    if (!AudioContextCtor) return
    if (!audioCtx) audioCtx = new AudioContextCtor()
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {})

    const now = audioCtx.currentTime
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(1040, now)
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.02)

    const peak = 0.08 * masterVolume
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peak, now + 0.003)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02)

    osc.connect(gain)
    gain.connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.022)
  } catch {}
}

window.titles.onPreview(() => {
  if (titleStyle === 'big-title') {
    if (!masterVolume) return
    try { arrival.currentTime = 0; arrival.volume = masterVolume; arrival.play().catch(() => {}) } catch {}
  } else {
    playDigitalTick()
  }
})

function sleep(ms, token) {
  return new Promise(resolve => {
    const timer = setTimeout(() => resolve(active === token), ms)
    token.timers.push(timer)
  })
}

function clearTimers(token) {
  if (!token?.timers) return
  for (const timer of token.timers) clearTimeout(timer)
  token.timers.length = 0
}

function resetView(finishSound = false) {
  if (active) clearTimers(active)
  active = null
  container.hidden = true
  container.classList?.remove('fading')
  container.style.opacity = ''
  title.textContent = ''
  subtitle.textContent = ''
  if (titleFaction) { titleFaction.textContent = ''; titleFaction.hidden = true }
  if (titleDatetime) { titleDatetime.textContent = ''; titleDatetime.hidden = true }
  if (!finishSound) arrival.pause()
}

window.titles.onClear(finishSound => resetView(finishSound))
window.titles.onHideAll?.(hidden => { document.body.classList.toggle('hide-all', Boolean(hidden)) })
window.titles.onFlightAlign?.(align => { document.body.classList.toggle('flight-bottom-center', align === 'center') })

window.titles.onTitleWidth(percent => {
  const scale = Math.max(0.4, Math.min(1.5, Number(percent) / 85))
  title.style.fontSize = (72 * scale) + 'pt'
  subtitle.style.fontSize = (24 * scale) + 'pt'
})

window.titles.onZoomTime((id, ms) => {
  if (!active || active.id !== id || titleStyle !== 'big-title') return
  const dur = Math.max(100, Number(active.zoomDurationMs) || 367)
  const p = 1 - Math.max(0, Math.min(1, Number(ms) / dur))
  const sc = 1.28 - 0.28 * p
  container.classList.add('big-zoom-live')
  container.style.setProperty('--big-scale', sc.toFixed(3))
  if (ms <= 0) container.classList.remove('big-zoom-live')
})

window.titles.onWidgetStyle?.(style => {
  if (!style) return
  if (typeof style.hudVfx === 'boolean') {
    document.body.classList.toggle('vfx-hud-glitch', style.hudVfx)
  }
  if (style.titleStyle === 'rogue' || style.titleStyle === 'big-title') {
    titleStyle = style.titleStyle
    document.body.classList.toggle('title-style-big', titleStyle === 'big-title')
  }
  if (typeof style.titleVfx === 'boolean') {
    document.body.classList.toggle('vfx-title-glitch', style.titleVfx)
  }
  if (typeof style.titleShowFaction === 'boolean') {
    titleShowFaction = style.titleShowFaction
  }
  if (typeof style.titleShowTime === 'boolean') {
    titleShowTime = style.titleShowTime
  }
  if (typeof style.vfxColor1 === 'string' || typeof style.vfxColor2 === 'string') {
    applyVfxColors(style.vfxColor1, style.vfxColor2)
  }
  if (typeof style.widgetFont === 'string') {
    document.documentElement.style.setProperty('--widget-font', resolveFontStack(style.widgetFont))
  }
  if (typeof style.titleFont === 'string') {
    document.documentElement.style.setProperty('--title-font', resolveFontStack(style.titleFont))
  }
  if (typeof style.color === 'string' && /^#[0-9a-f]{6}$/i.test(style.color)) {
    document.documentElement.style.setProperty('--rogue-text', style.color)
    container.style.color = style.color
    title.style.color = style.color
    subtitle.style.color = style.color
  }
  if (style.widget === 'titles') {
    if (typeof style.printSpeedPct === 'number' && Number.isFinite(style.printSpeedPct)) {
      titlePrintSpeedPct = Math.max(5, Math.min(300, style.printSpeedPct))
    }
    if (typeof style.printDelayMs === 'number' && Number.isFinite(style.printDelayMs)) {
      titleDelayMs = Math.max(0, Math.min(10000, Math.round(style.printDelayMs)))
    }
  }
  if (style.widget === 'titles' || style.widget === 'all') {
    if (typeof style.offsetX === 'number' && Number.isFinite(style.offsetX)) {
      container.style.setProperty('--w-offset-x', Math.max(-600, Math.min(600, Math.round(style.offsetX))) + 'px')
    }
    if (typeof style.offsetY === 'number' && Number.isFinite(style.offsetY)) {
      container.style.setProperty('--w-offset-y', Math.max(-600, Math.min(600, Math.round(style.offsetY))) + 'px')
    }
  }
})

async function typeText(element, text, token, silent, prefix = '') {
  let rendered = prefix
  const charDelay = Math.max(12, Math.round(CHAR_DELAY_MS / (titlePrintSpeedPct / 100)))
  for (const ch of text) {
    if (active !== token) return false
    rendered += ch
    element.textContent = rendered
    if (!silent && ch.trim()) playDigitalTick()
    const ok = await sleep(charDelay, token)
    if (!ok) return false
  }
  return true
}

window.titles.listen(async message => {
  if (active) clearTimers(active)
  const token = active = { ...message, timers: [] }
  if (token.silent) arrival.pause()

  container.classList?.remove('fading')
  container.style.opacity = '1'
  title.textContent = ''
  subtitle.textContent = ''

  await document.fonts.ready
  if (active !== token) return

  if (token.silent) {
    container.hidden = false
  container.classList.remove('vfx-burst'); void container.offsetWidth; container.classList.add('vfx-burst'); setTimeout(() => container.classList.remove('vfx-burst'), 1000)
    title.textContent = token.title || ''
    subtitle.textContent = token.subtitle || ''
    if (titleFaction) { titleFaction.textContent = titleShowFaction ? resolveLocationFaction(token.title, token.subtitle) : ''; titleFaction.hidden = !titleShowFaction }
    if (titleDatetime) { titleDatetime.textContent = titleShowTime ? formatStarCitizenDateTime() : ''; titleDatetime.hidden = !titleShowTime }
    window.titles.ready(token.id)
    return
  }

  const startedAt = Date.now()
  if (titleStyle === 'big-title') {
    const isZoom = token.zoomMs !== undefined
    if (!isZoom && titleDelayMs > 0 && !(await sleep(titleDelayMs, token))) return
    container.hidden = false
    container.classList.remove('vfx-burst')
    void container.offsetWidth
    container.classList.add('vfx-burst')
    setTimeout(() => container.classList.remove('vfx-burst'), 1000)
    title.textContent = token.title || ''
    subtitle.textContent = token.subtitle || ''
    if (titleFaction) { titleFaction.textContent = titleShowFaction ? resolveLocationFaction(token.title, token.subtitle) : ''; titleFaction.hidden = !titleShowFaction }
    if (titleDatetime) { titleDatetime.textContent = titleShowTime ? formatStarCitizenDateTime() : ''; titleDatetime.hidden = !titleShowTime }
    if (isZoom) {
      container.classList.add('big-zoom-live')
      container.style.setProperty('--big-scale', '1.28')
    } else {
      container.classList.remove('big-zoom-live')
      container.style.setProperty('--big-scale', '1.14')
      container.style.opacity = '0'
      void container.offsetWidth
      container.style.opacity = '1'
      container.style.setProperty('--big-scale', '1')
    }
    if (masterVolume > 0) {
      try { arrival.currentTime = 0; arrival.volume = masterVolume; arrival.play().catch(() => {}) } catch {}
    }
    window.titles.ready(token.id)
    if (!(await sleep(Math.max(2500, DISPLAY_TOTAL_MS - FADE_OUT_MS), token))) return
    container.classList.remove('big-zoom-live')
    container.classList?.add('fading')
    container.style.opacity = '0'
    return
  }
  if (titleDelayMs > 0 && !(await sleep(titleDelayMs, token))) return

  container.hidden = false
  container.classList.remove('vfx-burst'); void container.offsetWidth; container.classList.add('vfx-burst'); setTimeout(() => container.classList.remove('vfx-burst'), 1000)
  window.titles.ready(token.id)

  if (!(await typeText(title, token.title || '', token, false))) return

  const segments = Array.isArray(token.segments) && token.segments.length
    ? token.segments
    : (token.subtitle ? token.subtitle.split(' | ') : [])

  if (segments.length) {
    if (!(await sleep(TITLE_TO_SUBTITLE_MS, token))) return
    let current = ''
    for (let i = 0; i < segments.length; i++) {
      if (i > 0) {
        if (!(await sleep(SEGMENT_GAP_MS, token))) return
        current += ' | '
        subtitle.textContent = current
      }
      if (!(await typeText(subtitle, segments[i], token, false, current))) return
      current += segments[i]
    }
  }

  if (titleFaction && titleShowFaction) {
    const fac = resolveLocationFaction(token.title, token.subtitle)
    if (fac) {
      titleFaction.hidden = false
      if (!(await sleep(280, token))) return
      if (!(await typeText(titleFaction, fac, token, false))) return
    }
  }
  if (titleDatetime && titleShowTime) {
    const dt = formatStarCitizenDateTime()
    titleDatetime.hidden = false
    if (!(await sleep(220, token))) return
    if (!(await typeText(titleDatetime, dt, token, false))) return
  }

  const elapsedVisible = Date.now() - startedAt - titleDelayMs
  const remainingHold = Math.max(1500, DISPLAY_TOTAL_MS - FADE_OUT_MS - elapsedVisible)
  if (!(await sleep(remainingHold, token))) return

  container.classList?.add('fading')
  container.style.opacity = '0'
})
