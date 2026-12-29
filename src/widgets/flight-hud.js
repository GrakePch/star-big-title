(() => {
  const hudRoot = document.getElementById('hud-root')
  if (!hudRoot || !window.telemetry?.onFrame) return

  const POWER_SYSTEMS = [
    { key: 'weapons', label: 'WPN', ann: 'wpn', max: 4, nominal: 3 },
    { key: 'engines', label: 'ENG', ann: 'thr', max: 4, nominal: 3 },
    { key: 'shield_generators', altKey: 'shield_emitters', label: 'SHLD', ann: 'shld', max: 4, nominal: 3 },
    { key: 'coolers', label: 'COOL', ann: 'cool', max: 3, nominal: 2 },
    { key: 'life_support', label: 'LIFE', ann: null, max: 2, nominal: 1 },
    { key: 'sensors', label: 'SENS', ann: 'radr', max: 2, nominal: 1 },
    { key: 'gravity_generators', label: 'GRAV', ann: null, max: 1, nominal: 1 },
  ]

  const IDLE_FADE_MS = 10000
  const HUD_CHAR_DELAY_MS = 150

  const hud = document.createElement('div')
  hud.id = 'flight-hud'
  hud.hidden = true
  hud.innerHTML = `
    <div class="hud-heading hud-widget" data-widget="heading">
      <div class="hud-heading-val" id="hudHeading">000°</div>
    </div>
    <div class="hud-reticle hud-widget" id="hudReticle" data-widget="reticle">
      <svg viewBox="-95 -95 190 190" class="hud-reticle-svg" aria-hidden="true">
        <circle id="reticleOuter" class="reticle-outer" cx="0" cy="0" r="46" />
        <path id="reticleInner" class="reticle-inner" d="M 21 0 A 21 21 0 1 0 -21 0 A 21 21 0 1 0 21 0" />
        <g id="reticleCross" class="reticle-cross">
          <line id="rcL" x1="-12" y1="0" x2="-5" y2="0" />
          <line id="rcR" x1="5" y1="0" x2="12" y2="0" />
          <line id="rcT" x1="0" y1="-12" x2="0" y2="-5" />
          <line id="rcB" x1="0" y1="5" x2="0" y2="12" />
        </g>
        <g id="reticleChevron" transform="rotate(0)" style="display:none">
          <path id="reticleChevronPath" class="reticle-chevron" d="M 48 -6 L 58 0 L 48 6" />
        </g>
        <circle id="reticleLead" class="reticle-lead" cx="0" cy="0" r="3.4" />
      </svg>
      <div class="reticle-status" id="reticleStatus">SCM · GIMBAL LOCK</div>
    </div>
    <div class="hud-power-panel hud-widget" id="hudPowerPanel" data-widget="power">
      <div class="hud-power-list" id="hudPowerList"></div>
    </div>
    <div class="hud-shields-panel hud-widget" id="hudShieldsPanel" data-widget="shields">
      <div class="hud-shield-viz" id="hudShieldViz">
        <svg viewBox="0 0 180 180" class="hud-shield-svg" aria-hidden="true">
          <circle cx="90" cy="90" r="68" class="shield-track" />
          <g id="hudShieldArcs"></g>
          <g id="hudShipFallback" class="ship-silhouette">
            <path d="M90 36 L98 62 L126 92 L126 104 L100 94 L98 122 L110 134 L110 140 L94 134 L90 142 L86 134 L70 140 L70 134 L82 122 L80 94 L54 104 L54 92 L82 62 Z" />
            <path d="M90 48 L94 74 L90 82 L86 74 Z" class="ship-canopy" />
          </g>
        </svg>
        <div id="hudShip3D" class="ship-3d-canvas" style="display:none"></div>
        <div class="shield-face-tag face-front" id="faceTagFront"></div>
        <div class="shield-face-tag face-back" id="faceTagBack"></div>
        <div class="shield-face-tag face-left" id="faceTagLeft"></div>
        <div class="shield-face-tag face-right" id="faceTagRight"></div>
      </div>
      <div class="hud-shield-stats">
        <div class="hud-mini-stat"><span class="hud-metric-label">SHLD</span><span class="hud-mini-val" id="hudShieldTotal">--%</span></div>
        <div class="hud-mini-stat"><span class="hud-metric-label">HULL</span><span class="hud-mini-val" id="hudHullTotal">--%</span></div>
      </div>
    </div>
    <div class="hud-right-stack hud-widget" id="hudFlightPanel" data-widget="flight">
      <div class="hud-ship-bar">
        <span class="hud-mode-pill" id="hudMode">SCM</span>
        <span class="hud-ship-label" id="hudShipName">--</span>
      </div>
      <div class="hud-metrics">
        <div><div class="hud-metric-label">SPD</div><div class="hud-metric-val"><span id="hudSpeed">0</span><span class="hud-metric-unit">M/S</span></div></div>
        <div><div class="hud-metric-label">ALT</div><div class="hud-metric-val"><span id="hudAlt">- -</span><span class="hud-metric-unit" id="hudAltUnit"></span></div></div>
        <div><div class="hud-metric-label">VSI</div><div class="hud-metric-val"><span id="hudVsi">0</span><span class="hud-metric-unit">M/S</span></div></div>
        <div><div class="hud-metric-label">H2</div><div class="hud-metric-val"><span id="hudH2Val">--</span><span class="hud-metric-unit">%</span></div></div>
        <div><div class="hud-metric-label">QT</div><div class="hud-metric-val"><span id="hudQtVal">--</span><span class="hud-metric-unit">%</span></div></div>
        <div><div class="hud-metric-label">BST</div><div class="hud-metric-val"><span id="hudBstVal">--</span><span class="hud-metric-unit">%</span></div></div>
      </div>
      <div class="hud-flags">
        <span class="hud-flag" id="flagCoupled">CPLD</span>
        <span class="hud-flag" id="flagCruise">CRUISE</span>
        <span class="hud-flag" id="flagGSafe">G-SAFE</span>
        <span class="hud-flag" id="flagGear">GEAR</span>
        <span class="hud-flag" id="flagVtol">VTOL</span>
      </div>
    </div>
  `
  hudRoot.appendChild(hud)

  const powerList = hud.querySelector('#hudPowerList')
  const powerNodes = {}
  for (const item of POWER_SYSTEMS) {
    const row = document.createElement('div')
    row.className = 'hud-pwr-row state-off'
    row.innerHTML = `<span class="pwr-name">${item.label}</span><span class="pwr-lvl">0/${item.max}</span>`
    powerList.appendChild(row)
    powerNodes[item.key] = { row, nameEl: row.querySelector('.pwr-name'), lvlEl: row.querySelector('.pwr-lvl') }
  }

  const els = {
    heading: hud.querySelector('#hudHeading'), mode: hud.querySelector('#hudMode'), shipName: hud.querySelector('#hudShipName'),
    shieldViz: hud.querySelector('#hudShieldViz'), shieldArcs: hud.querySelector('#hudShieldArcs'),
    shipFallback: hud.querySelector('#hudShipFallback'), ship3dWrap: hud.querySelector('#hudShip3D'),
    faceFront: hud.querySelector('#faceTagFront'), faceBack: hud.querySelector('#faceTagBack'),
    faceLeft: hud.querySelector('#faceTagLeft'), faceRight: hud.querySelector('#faceTagRight'),
    shieldTotal: hud.querySelector('#hudShieldTotal'), hullTotal: hud.querySelector('#hudHullTotal'),
    speed: hud.querySelector('#hudSpeed'), alt: hud.querySelector('#hudAlt'), altUnit: hud.querySelector('#hudAltUnit'),
    vsi: hud.querySelector('#hudVsi'), h2Val: hud.querySelector('#hudH2Val'), qtVal: hud.querySelector('#hudQtVal'), bstVal: hud.querySelector('#hudBstVal'),
    flagCoupled: hud.querySelector('#flagCoupled'), flagCruise: hud.querySelector('#flagCruise'),
    flagGSafe: hud.querySelector('#flagGSafe'), flagGear: hud.querySelector('#flagGear'), flagVtol: hud.querySelector('#flagVtol'),
    reticleWrap: hud.querySelector('#hudReticle'),
    reticleOuter: hud.querySelector('#reticleOuter'),
    reticleInner: hud.querySelector('#reticleInner'),
    rcL: hud.querySelector('#rcL'), rcR: hud.querySelector('#rcR'), rcT: hud.querySelector('#rcT'), rcB: hud.querySelector('#rcB'),
    reticleChevron: hud.querySelector('#reticleChevron'),
    reticleChevronPath: hud.querySelector('#reticleChevronPath'),
    reticleLead: hud.querySelector('#reticleLead'),
    reticleStatus: hud.querySelector('#reticleStatus'),
  }

  const SVG_NS = els.shieldArcs.namespaceURI
  let activeShipKey = '', ship3d = null, flightHudEnabled = true, inQuantumTravel = false, currentHudColor = null
  let autoFadeEnabled = false, idleFaded = false, idleTimer = null, lastSignificantSig = '', wasVisible = false
  let printToken = 0, printTimers = [], isPrinting = false
  const widgetPrintSpeed = { heading: 25, power: 25, shields: 25, flight: 25, reticle: 25 }
  const widgetPrintDelay = { heading: 7200, power: 7200, shields: 7200, flight: 7200, reticle: 7200 }
  let tacticalRingEnabled = true
  let prevHdgDeg = null, prevHdgMs = 0, smoothYawRate = 0, smoothDx = 0, smoothDy = 0

  function setLiveText(el, text) {
    if (!el) return
    el.dataset.targetText = text
    if (!isPrinting) el.textContent = text
  }

  function cancelPrintout() {
    printToken++
    for (const id of printTimers) clearTimeout(id)
    printTimers = []
    isPrinting = false
    els.shieldViz.classList.remove('printing-visual')
    for (const w of hud.querySelectorAll('.hud-widget')) w.classList.remove('printing-fade')
    for (const flag of hud.querySelectorAll('.hud-right-stack .hud-flag')) flag.classList.remove('flag-fade-hidden')
  }

  function triggerHudPrintout() {
    for (const wEl of hud.querySelectorAll('.hud-widget')) {
      wEl.classList.remove('vfx-burst'); void wEl.offsetWidth; wEl.classList.add('vfx-burst')
      setTimeout(() => wEl.classList.remove('vfx-burst'), 950)
    }
    cancelPrintout()
    const token = ++printToken
    isPrinting = true
    const groups = [
      { widget: 'heading', delay: (widgetPrintDelay.heading || 0), nodes: [els.heading] },
      { widget: 'power', delay: 120 + (widgetPrintDelay.power || 0), nodes: Array.from(hud.querySelectorAll('.hud-power-panel .pwr-name, .hud-power-panel .pwr-lvl')) },
      { widget: 'shields', delay: 220 + (widgetPrintDelay.shields || 0), nodes: [els.faceFront, els.faceBack, els.faceLeft, els.faceRight, ...hud.querySelectorAll('.hud-shields-panel .hud-metric-label'), els.shieldTotal, els.hullTotal] },
      { widget: 'flight', delay: 320 + (widgetPrintDelay.flight || 0), nodes: [els.mode, els.shipName, ...hud.querySelectorAll('.hud-right-stack .hud-metric-label, .hud-right-stack .hud-metric-unit'), els.speed, els.alt, els.vsi, els.h2Val, els.qtVal, els.bstVal] },
    ]
    for (const grp of groups) {
      const wEl = hud.querySelector(`.hud-widget[data-widget="${grp.widget}"]`)
      if (wEl) {
        wEl.classList.add('printing-fade')
        void wEl.offsetWidth
        printTimers.push(setTimeout(() => { if (token === printToken) wEl.classList.remove('printing-fade') }, grp.delay + 20))
      }
    }
    const flightFlags = Array.from(hud.querySelectorAll('.hud-right-stack .hud-flag'))
    for (const flag of flightFlags) { flag.classList.add('flag-fade-hidden'); void flag.offsetWidth }

    const allEntries = []
    for (const grp of groups) {
      const speedPct = widgetPrintSpeed[grp.widget] || 100
      const charDelay = Math.max(12, Math.round(HUD_CHAR_DELAY_MS / (speedPct / 100)))
      const stagger = Math.max(12, Math.round(110 / (speedPct / 100)))
      let localIdx = 0
      for (const el of grp.nodes) {
        if (!el) continue
        const full = el.dataset.targetText !== undefined ? el.dataset.targetText : el.textContent
        el.dataset.targetText = full
        if (!full) continue
        el.textContent = ''
        allEntries.push({ widget: grp.widget, el, delay: grp.delay, charDelay, stagger, localIdx: localIdx++ })
      }
    }
    els.shieldViz.classList.add('printing-visual')
    printTimers.push(setTimeout(() => { if (token === printToken) els.shieldViz.classList.remove('printing-visual') }, 320 + (widgetPrintDelay.shields || 0)))

    let maxEnd = 0, powerTextEnd = 0, flightTextEnd = 0
    for (const entry of allEntries) {
      const { widget, el, delay, charDelay, stagger, localIdx } = entry
      const startAt = delay + (localIdx % 6) * stagger
      const len = Math.max(1, (el.dataset.targetText || '').length)
      for (let c = 1; c <= len; c++) {
        const t = startAt + c * charDelay
        if (t > maxEnd) maxEnd = t
        if (widget === 'power' && t > powerTextEnd) powerTextEnd = t
        if (widget === 'flight' && t > flightTextEnd) flightTextEnd = t
        printTimers.push(setTimeout(() => {
          if (token !== printToken) return
          el.textContent = (el.dataset.targetText || '').slice(0, c)
        }, t))
      }
    }
    const flagStep = Math.max(35, Math.round(190 / ((widgetPrintSpeed.flight || 100) / 100)))
    ;[...flightFlags].reverse().forEach((flag, i) => {
      const t = flightTextEnd + 180 + i * flagStep
      if (t > maxEnd) maxEnd = t
      printTimers.push(setTimeout(() => { if (token === printToken) flag.classList.remove('flag-fade-hidden') }, t))
    })
    printTimers.push(setTimeout(() => {
      if (token !== printToken) return
      isPrinting = false
      for (const { el } of allEntries) el.textContent = el.dataset.targetText || ''
    }, maxEnd + 40))
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '').replace('#', '')
    if (!/^[0-9a-f]{6}$/i.test(clean)) return `rgba(200, 200, 200, ${alpha})`
    return `rgba(${parseInt(clean.slice(0, 2), 16)}, ${parseInt(clean.slice(2, 4), 16)}, ${parseInt(clean.slice(4, 6), 16)}, ${alpha})`
  }

  function applyUniformColor(color) {
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return
    const isCustom = color.toLowerCase() !== '#c8c8c8'
    document.documentElement.style.setProperty('--rogue-text', color)
    const titlesEl = document.getElementById('titles')
    const titleEl = document.getElementById('title')
    const subtitleEl = document.getElementById('subtitle')
    if (titlesEl) titlesEl.style.color = color
    if (titleEl) titleEl.style.color = color
    if (subtitleEl) subtitleEl.style.color = color
    for (const el of hud.querySelectorAll('.hud-widget')) {
      el.style.setProperty('--w-color', color)
      el.style.setProperty('--w-dim', hexToRgba(color, 0.56))
      el.style.setProperty('--w-line', hexToRgba(color, 0.28))
      el.style.setProperty('--w-accent', isCustom ? color : '#7dd3fc')
      el.style.setProperty('--w-glow', isCustom ? hexToRgba(color, 0.6) : 'rgba(56, 189, 248, 0.55)')
    }
    currentHudColor = isCustom ? color : null
    if (ship3d) ship3d.setAccentColor(currentHudColor)
  }

  function applyWidgetStyle({ widget, scale, color, printSpeedPct, printDelayMs, offsetX, offsetY } = {}) {
    if (typeof scale === 'number' && Number.isFinite(scale)) {
      const clamped = String(Math.max(0.5, Math.min(1.8, scale)))
      if (widget === 'all') {
        for (const el of hud.querySelectorAll('.hud-widget')) el.style.setProperty('--w-scale', clamped)
      } else if (widget) {
        const el = hud.querySelector(`.hud-widget[data-widget="${widget}"]`)
        if (el) el.style.setProperty('--w-scale', clamped)
      }
    }
    if (typeof printSpeedPct === 'number' && Number.isFinite(printSpeedPct)) {
      const clampedSpd = Math.max(5, Math.min(300, printSpeedPct))
      if (widget === 'all') {
        for (const k of Object.keys(widgetPrintSpeed)) widgetPrintSpeed[k] = clampedSpd
      } else if (widget && widget in widgetPrintSpeed) {
        widgetPrintSpeed[widget] = clampedSpd
      }
    }
    if (typeof printDelayMs === 'number' && Number.isFinite(printDelayMs)) {
      const clampedDelay = Math.max(0, Math.min(10000, Math.round(printDelayMs)))
      if (widget === 'all') {
        for (const k of Object.keys(widgetPrintDelay)) widgetPrintDelay[k] = clampedDelay
      } else if (widget && widget in widgetPrintDelay) {
        widgetPrintDelay[widget] = clampedDelay
      }
    }
    if (typeof offsetX === 'number' && Number.isFinite(offsetX)) {
      const ox = Math.max(-600, Math.min(600, Math.round(offsetX))) + 'px'
      if (widget === 'all') {
        for (const el of hud.querySelectorAll('.hud-widget')) el.style.setProperty('--w-offset-x', ox)
      } else if (widget) {
        const el = hud.querySelector(`.hud-widget[data-widget="${widget}"]`)
        if (el) el.style.setProperty('--w-offset-x', ox)
      }
    }
    if (typeof offsetY === 'number' && Number.isFinite(offsetY)) {
      const oy = Math.max(-600, Math.min(600, Math.round(offsetY))) + 'px'
      if (widget === 'all') {
        for (const el of hud.querySelectorAll('.hud-widget')) el.style.setProperty('--w-offset-y', oy)
      } else if (widget) {
        const el = hud.querySelector(`.hud-widget[data-widget="${widget}"]`)
        if (el) el.style.setProperty('--w-offset-y', oy)
      }
    }
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) applyUniformColor(color)
  }

  function clearIdleTimer() { if (idleTimer) { clearTimeout(idleTimer); idleTimer = null } }
  function scheduleIdleFade() {
    clearIdleTimer()
    if (!autoFadeEnabled || !flightHudEnabled || inQuantumTravel || hud.hidden) return
    idleTimer = setTimeout(() => {
      if (!autoFadeEnabled || !flightHudEnabled || inQuantumTravel || hud.hidden) return
      idleFaded = true
      hud.classList.add('idle-faded')
    }, IDLE_FADE_MS)
  }
  function wakeFromSignificantChange() {
    if (!flightHudEnabled || inQuantumTravel || hud.hidden) return
    if (idleFaded) { idleFaded = false; hud.classList.remove('idle-faded'); triggerHudPrintout() }
    scheduleIdleFade()
  }
  function syncHudVisibility(shouldShow) {
    const effectivelyVisible = Boolean(shouldShow && flightHudEnabled && !inQuantumTravel)
    hud.classList.toggle('hud-hidden', !flightHudEnabled)
    hud.classList.toggle('qt-hidden', inQuantumTravel)
    if (!effectivelyVisible) { cancelPrintout(); clearIdleTimer(); wasVisible = false; return }
    if (!wasVisible) {
      wasVisible = true; idleFaded = false; hud.classList.remove('idle-faded')
      triggerHudPrintout(); scheduleIdleFade()
    }
  }

  window.titles?.onFlightHudVisible?.(v => { flightHudEnabled = Boolean(v); syncHudVisibility(!hud.hidden) })
  window.titles?.onTacticalRingVisible?.(v => { tacticalRingEnabled = Boolean(v); els.reticleWrap?.classList.toggle('reticle-hidden', !tacticalRingEnabled) })
  window.titles?.onAutoFadeIdle?.(enabled => {
    autoFadeEnabled = Boolean(enabled)
    if (!autoFadeEnabled) {
      clearIdleTimer()
      if (idleFaded) { idleFaded = false; hud.classList.remove('idle-faded'); if (wasVisible) triggerHudPrintout() }
    } else scheduleIdleFade()
  })
  window.titles?.onWidgetStyle?.(style => applyWidgetStyle(style))

  function ensureShip3D() {
    if (ship3d) return ship3d
    if (typeof window.TopDownShip3D !== 'function') return null
    try { ship3d = new window.TopDownShip3D(els.ship3dWrap, { maxRollDeg: 12, maxYawDeg: 10, maxPitchDeg: 10 }) }
    catch { ship3d = null }
    return ship3d
  }

  function syncShipVisual(shipName, className) {
    const key = `${shipName || ''}|${className || ''}`
    if (key === activeShipKey) return
    activeShipKey = key
    els.ship3dWrap.style.display = 'none'
    els.shipFallback.style.display = ''
    if ((!shipName && !className) || typeof window.telemetry?.resolveShipModel !== 'function') return
    window.telemetry.resolveShipModel({ name: shipName, className }).then(async res => {
      if (activeShipKey !== key || !res?.bytes) return
      const viewer = ensureShip3D()
      if (!viewer) return
      try {
        const ok = await viewer.loadGlbBytes(res.bytes, res.slug)
        if (ok && activeShipKey === key) {
          els.ship3dWrap.style.display = 'block'
          els.shipFallback.style.display = 'none'
          if (currentHudColor) viewer.setAccentColor(currentHudColor)
          viewer.resize()
        }
      } catch {
        els.ship3dWrap.style.display = 'none'
        els.shipFallback.style.display = ''
      }
    }).catch(() => {})
  }

  const clamp01 = v => Math.max(0, Math.min(1, Number(v) || 0))
  const pct = v => Math.round(clamp01(v) * 100)
  const polarToCartesian = (cx, cy, r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
  }
  const arcPath = (cx, cy, r, startDeg, endDeg) => {
    const start = polarToCartesian(cx, cy, r, endDeg), end = polarToCartesian(cx, cy, r, startDeg)
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${endDeg - startDeg <= 180 ? '0' : '1'} 0 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`
  }
  const shieldStateClass = r => r <= 0.01 ? 'shield-down' : r < 0.15 ? 'shield-crit' : r < 0.4 ? 'shield-warn' : 'shield-ok'

  function renderShields(shields, hull) {
    els.shieldArcs.innerHTML = ''
    const faces = Array.isArray(shields?.faces) ? shields.faces : []
    const level = typeof shields?.level === 'number' ? clamp01(shields.level) : null
    setLiveText(els.faceFront, ''); setLiveText(els.faceBack, ''); setLiveText(els.faceLeft, ''); setLiveText(els.faceRight, '')
    if (faces.length === 1) {
      const ratio = clamp01(faces[0])
      const c = document.createElementNS(SVG_NS, 'circle')
      c.setAttribute('cx', '90'); c.setAttribute('cy', '90'); c.setAttribute('r', '68')
      c.setAttribute('class', 'shield-arc ' + shieldStateClass(ratio))
      els.shieldArcs.appendChild(c); setLiveText(els.faceFront, pct(ratio) + '%')
    } else if (faces.length === 2) {
      for (const s of [{ ratio: clamp01(faces[0]), start: -80, end: 80, el: els.faceFront }, { ratio: clamp01(faces[1]), start: 100, end: 260, el: els.faceBack }]) {
        const p = document.createElementNS(SVG_NS, 'path')
        p.setAttribute('d', arcPath(90, 90, 68, s.start, s.end))
        p.setAttribute('class', 'shield-arc ' + shieldStateClass(s.ratio))
        els.shieldArcs.appendChild(p); setLiveText(s.el, pct(s.ratio) + '%')
      }
    } else if (faces.length >= 4) {
      for (const s of [
        { ratio: clamp01(faces[0]), start: -38, end: 38, el: els.faceFront },
        { ratio: clamp01(faces[1]), start: 142, end: 218, el: els.faceBack },
        { ratio: clamp01(faces[2]), start: 232, end: 308, el: els.faceLeft },
        { ratio: clamp01(faces[3]), start: 52, end: 128, el: els.faceRight },
      ]) {
        const p = document.createElementNS(SVG_NS, 'path')
        p.setAttribute('d', arcPath(90, 90, 68, s.start, s.end))
        p.setAttribute('class', 'shield-arc ' + shieldStateClass(s.ratio))
        els.shieldArcs.appendChild(p); setLiveText(s.el, pct(s.ratio) + '%')
      }
    }
    if (level !== null) {
      setLiveText(els.shieldTotal, pct(level) + '%')
      els.shieldTotal.className = 'hud-mini-val ' + (level < 0.15 ? 'val-crit' : level < 0.4 ? 'val-warn' : '')
    } else { setLiveText(els.shieldTotal, '--%'); els.shieldTotal.className = 'hud-mini-val' }
    if (typeof hull === 'number') {
      const h = clamp01(hull)
      setLiveText(els.hullTotal, pct(h) + '%')
      els.hullTotal.className = 'hud-mini-val ' + (h < 0.3 ? 'val-crit' : h < 0.6 ? 'val-warn' : '')
      els.shipFallback.setAttribute('class', 'ship-silhouette ' + (h < 0.3 ? 'hull-crit' : h < 0.6 ? 'hull-warn' : ''))
      if (ship3d) ship3d.setHull(h)
    } else {
      setLiveText(els.hullTotal, '--%'); els.hullTotal.className = 'hud-mini-val'
      els.shipFallback.setAttribute('class', 'ship-silhouette'); if (ship3d) ship3d.setHull(null)
    }
  }

  function resolveSeverity(annState, level) {
    if (annState === 'ANNUNCIATOR_STATE_MAJOR_ON' || annState === 'ANNUNCIATOR_STATE_MAJOR_FLASHING') return 'state-fault'
    if (annState === 'ANNUNCIATOR_STATE_MINOR_ON' || annState === 'ANNUNCIATOR_STATE_MINOR_FLASHING') return 'state-warn'
    return level > 0 ? 'state-on' : 'state-off'
  }

  function renderPower(power, annunciators, powerPips) {
    const plantOnline = power ? Boolean(power.powerplants) : false
    for (const item of POWER_SYSTEMS) {
      const node = powerNodes[item.key]
      const on = plantOnline && power ? Boolean(power[item.key] || (item.altKey && power[item.altKey])) : false
      const explicitLvl = powerPips && typeof powerPips[item.key] === 'number' ? powerPips[item.key] : null
      const level = explicitLvl !== null ? Math.max(0, Math.min(item.max, Math.round(explicitLvl))) : (on ? item.nominal : 0)
      const ann = item.ann && annunciators ? annunciators[item.ann] : null
      node.row.className = 'hud-pwr-row ' + resolveSeverity(ann, level)
      setLiveText(node.lvlEl, `${level}/${item.max}`)
    }
  }

  const formatMasterMode = mm => {
    const raw = String(mm?.mode || '').replace(/^VEHICLE_MASTER_MODE_/, '')
    return (!raw || raw === 'UNSPECIFIED') ? 'SCM' : (raw === 'NAVIGATION' ? 'NAV' : raw)
  }
  const applyFuelText = (el, ratio, isBoost = false, critical = false) => {
    if (typeof ratio !== 'number') { setLiveText(el, '--'); el.className = ''; return }
    const p = pct(ratio)
    setLiveText(el, String(p))
    el.className = isBoost ? (p < 25 || critical ? 'val-crit' : '') : (p < 10 ? 'val-crit' : p < 25 ? 'val-warn' : '')
  }
  const isActiveState = state => typeof state === 'string' && /DEPLOYED|DEPLOYING|ENGAGED/i.test(state)
  const detectQuantumTravel = (v, fl) => Boolean(v?.quantum_travel?.active || v?.quantum?.active || fl?.in_quantum || fl?.quantum_travel_active || (/QUANTUM/i.test(String(v?.master_mode?.mode || '')) && (Number(fl?.speed) || 0) > 2000) || (Number(fl?.speed) || 0) > 500000)

  function buildSignificantSignature(vehicle, fl, mode) {
    const flags = [Boolean(fl.ifcs_coupled?.active), Boolean(fl.ifcs_cruise_mode?.active), Boolean(fl.ifcs_g_safe?.active), isActiveState(fl.gear), isActiveState(fl.vtol)].join(',')
    const faces = Array.isArray(vehicle.shields?.faces) ? vehicle.shields.faces.map(f => pct(f)).join(',') : ''
    const shld = typeof vehicle.shields?.level === 'number' ? pct(vehicle.shields.level) : ''
    const hull = typeof vehicle.health === 'number' ? pct(vehicle.health) : ''
    const pwr = JSON.stringify([vehicle.power || null, vehicle.power_pips || null, vehicle.annunciators || null])
    return `${vehicle.name || vehicle.class_name || ''}|${mode}|${flags}|${shld}|${faces}|${hull}|${pwr}`
  }

  function buildInnerRingPath(r, locked) {
    if (locked) return `M ${r} 0 A ${r} ${r} 0 1 0 ${-r} 0 A ${r} ${r} 0 1 0 ${r} 0`
    const segs = []
    for (let i = 0; i < 4; i++) {
      const a0 = i * (Math.PI / 2) + 0.25
      const a1 = a0 + Math.PI / 2 - 0.5
      segs.push(`M ${(Math.cos(a0) * r).toFixed(1)} ${(Math.sin(a0) * r).toFixed(1)} A ${r} ${r} 0 0 1 ${(Math.cos(a1) * r).toFixed(1)} ${(Math.sin(a1) * r).toFixed(1)}`)
    }
    return segs.join(' ')
  }

  function renderTacticalRing(fl, mode, ffb, weapons) {
    if (!els.reticleWrap) return
    els.reticleWrap.classList.toggle('reticle-hidden', !tacticalRingEnabled)
    if (!tacticalRingEnabled) return
    const now = performance.now()
    const hdg = typeof fl.heading === 'number' ? fl.heading : null
    if (hdg !== null) {
      if (prevHdgDeg !== null && prevHdgMs > 0) {
        const dt = Math.max(0.016, Math.min(0.5, (now - prevHdgMs) / 1000))
        let diff = hdg - prevHdgDeg
        if (diff > 180) diff -= 360
        if (diff < -180) diff += 360
        const instYaw = Math.max(-60, Math.min(60, diff / dt))
        smoothYawRate = smoothYawRate * 0.72 + instYaw * 0.28
      }
      prevHdgDeg = hdg
      prevHdgMs = now
    }
    const spd = typeof fl.speed === 'number' ? fl.speed : 0
    const vsi = typeof fl.vsi === 'number' ? fl.vsi : 0
    const ratio = spd > 5 ? Math.max(-0.98, Math.min(0.98, vsi / spd)) : 0
    const gammaDeg = Math.asin(ratio) * (180 / Math.PI)
    const targetDx = Math.max(-52, Math.min(52, smoothYawRate * 1.15))
    const targetDy = Math.max(-44, Math.min(44, -gammaDeg * 1.1))
    smoothDx = smoothDx * 0.75 + targetDx * 0.25
    smoothDy = smoothDy * 0.75 + targetDy * 0.25
    const angLoad = Math.max(0, Math.min(1, Number(ffb?.angular) || Math.min(1, Math.abs(smoothYawRate) / 45)))
    const linLoad = Math.max(0, Math.min(1, Number(ffb?.linear) || Math.min(1, spd / 450)))
    const recoil = Math.max(0, Math.min(1, Number(ffb?.gunfire) || 0)) * 5.5
    const ringR = 44 + angLoad * 9 + linLoad * 7 + recoil * 0.8
    els.reticleOuter.setAttribute('r', ringR.toFixed(1))
    const locked = weapons ? Boolean(weapons.gimbals_locked) : true
    const innerR = locked ? 21 : 26
    els.reticleInner.setAttribute('d', buildInnerRingPath(innerR, locked))
    els.reticleInner.setAttribute('class', 'reticle-inner' + (mode === 'NAV' ? ' mode-nav' : mode === 'STEALTH' ? ' mode-stealth' : ''))
    const g = (5 + recoil * 0.5).toFixed(1)
    const a = (12 + recoil * 0.6).toFixed(1)
    els.rcL.setAttribute('x1', '-' + a); els.rcL.setAttribute('x2', '-' + g)
    els.rcR.setAttribute('x1', g); els.rcR.setAttribute('x2', a)
    els.rcT.setAttribute('y1', '-' + a); els.rcT.setAttribute('y2', '-' + g)
    els.rcB.setAttribute('y1', g); els.rcB.setAttribute('y2', a)
    const mag = Math.hypot(smoothDx, smoothDy)
    const angRad = Math.atan2(smoothDy, smoothDx)
    if (mag > 3.5) {
      els.reticleChevron.style.display = ''
      els.reticleChevron.setAttribute('transform', `rotate(${(angRad * 180 / Math.PI).toFixed(1)})`)
      const c0 = (ringR + 2).toFixed(1)
      const c1 = (ringR + 11).toFixed(1)
      els.reticleChevronPath.setAttribute('d', `M ${c0} -5.5 L ${c1} 0 L ${c0} 5.5`)
    } else {
      els.reticleChevron.style.display = 'none'
    }
    const leadMag = Math.min(ringR - 6, mag * 0.72)
    els.reticleLead.setAttribute('cx', (Math.cos(angRad) * leadMag).toFixed(1))
    els.reticleLead.setAttribute('cy', (Math.sin(angRad) * leadMag).toFixed(1))
    setLiveText(els.reticleStatus, `${mode} · ${locked ? 'GIMBAL LOCK' : 'AUTO GIMBAL'}`)
  }

  window.telemetry.onFrame(frame => {
    const seated = !frame?.locomotion || frame.locomotion === 'ACTOR_LOCOMOTION_STATE_SEATED'
    const vehicle = frame?.vehicle
    if (!vehicle || !seated || frame?.game !== 'GAME_STATE_IN_GAME') {
      hud.hidden = true; syncHudVisibility(false); return
    }
    hud.hidden = false
    const fl = vehicle.flight || {}
    inQuantumTravel = detectQuantumTravel(vehicle, fl)
    const hdg = typeof fl.heading === 'number' ? ((Math.round(fl.heading) % 360) + 360) % 360 : 0
    setLiveText(els.heading, String(hdg).padStart(3, '0') + '°')
    const mode = formatMasterMode(vehicle.master_mode)
    setLiveText(els.mode, mode)
    els.mode.className = 'hud-mode-pill' + (mode === 'NAV' ? ' mode-nav' : '')
    setLiveText(els.shipName, vehicle.name || vehicle.class_name || '--')
    syncShipVisual(vehicle.name, vehicle.class_name)
    setLiveText(els.speed, String(typeof fl.speed === 'number' ? Math.round(fl.speed) : 0))
    const alt = typeof fl.radar_altitude === 'number' ? fl.radar_altitude : fl.altitude
    if (typeof alt === 'number' && Number.isFinite(alt) && alt <= 30000) {
      setLiveText(els.alt, Math.round(alt).toLocaleString('en-US'))
      setLiveText(els.altUnit, typeof fl.radar_altitude === 'number' ? 'M AGL' : 'M')
    } else { setLiveText(els.alt, '- -'); setLiveText(els.altUnit, '') }
    const vsi = typeof fl.vsi === 'number' ? Math.round(fl.vsi) : 0
    setLiveText(els.vsi, (vsi > 0 ? '+' : '') + vsi)
    applyFuelText(els.h2Val, fl.hydrogen_fuel)
    applyFuelText(els.qtVal, fl.quantum_fuel)
    applyFuelText(els.bstVal, fl.boost?.reserves, true, Boolean(fl.boost?.critical))
    els.flagCoupled.className = 'hud-flag' + (fl.ifcs_coupled?.active ? ' active' : '')
    els.flagCruise.className = 'hud-flag' + (fl.ifcs_cruise_mode?.active ? ' active' : '')
    els.flagGSafe.className = 'hud-flag' + (fl.ifcs_g_safe?.active ? ' active' : '')
    els.flagGear.className = 'hud-flag' + (isActiveState(fl.gear) ? ' warn' : '')
    els.flagVtol.className = 'hud-flag' + (isActiveState(fl.vtol) ? ' active' : '')
    if (ship3d) ship3d.updateMotion(fl)
    renderShields(vehicle.shields, vehicle.health)
    renderPower(vehicle.power, vehicle.annunciators, vehicle.power_pips)
    renderTacticalRing(fl, mode, frame?.force_feedback, frame?.weapons)
    syncHudVisibility(true)
    const sig = buildSignificantSignature(vehicle, fl, mode)
    if (lastSignificantSig && sig !== lastSignificantSig) wakeFromSignificantChange()
    lastSignificantSig = sig
  })
})()
