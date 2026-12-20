const container = document.querySelector('#titles')
const title = document.querySelector('#title')
const subtitle = document.querySelector('#subtitle')
const arrival = document.querySelector('#arrival')
let active
const originalWidth = 85
let titleWidth = originalWidth

// One preloaded voice for both settings preview and location changes.
arrival.volume = 0
window.titles.onVolume(volume => {
  arrival.volume = volume
  if (!volume) arrival.pause()
})
function playSound() {
  if (!arrival.volume) return
  arrival.currentTime = 0
  arrival.play().catch(error => {
    if (error.name !== 'AbortError') console.warn('Unable to play arrival sound', error.name)
  })
}
window.titles.onPreview(playSound)

// Scale of both lines in the approved 60 fps microTech clip, sampled more
// densely during the final 150 ms. Interpolate at the display's refresh rate.
const zoomKeys = [
  [146,.01523],[152,.01692],[158,.01886],[164,.02102],[170,.02332],[176,.02605],
  [182,.02966],[188,.03501],[194,.04186],[200,.05078],[206,.06253],[212,.07895],
  [218,.09845],[224,.12134],[230,.15770],[232,.17491],[236,.22191],[240,.28934],
  [244,.38445],[246,.45561],[248,.55008],[249,.61119],[250,.68356],[251,.75701],
  [252,.83310],[253,.91098],[254,.96326],[255,.98864],[256,1],
]
window.titles.onZoomTime((id,ms) => {
  if (active?.id !== id || !active.zoomMs) return
  active.updated = performance.now()
  active.zoomMs = ms
})
function animate(value) {
  if (value !== active) return
  if (value.zoomMs > 0) {
    // Bridge one 20 Hz sample only. Repeated game frames do not refresh
    // this clock. Only a game-time zero or confirmed exit triggers sound.
    const elapsed = Math.min(performance.now()-value.updated,50)
    const remaining = Math.max(0,value.zoomMs-elapsed)
    const frame = Math.max(value.frame,256 - remaining * .06)
    value.frame = frame
    const i = zoomKeys.findIndex(([at],index) => index > 0 && at >= frame)
    const [a,from] = zoomKeys[i-1], [b,to] = zoomKeys[i]
    const scale = from + (to-from) * (frame-a) / (b-a)
    const fade = Math.min(1,(frame-146)/27)
    container.style.transform = 'scale('+scale+')'
    container.style.opacity = fade * fade * (3 - 2*fade)
    requestAnimationFrame(() => animate(value))
    return
  }
  present(value)
}

function present(value) {
  container.style.transform = ''
  container.style.opacity = ''
  playSound()
  window.titles.ready(value.id)
}

function fit(element, maxWidth, maxHeight) {
  if (!element.textContent) return
  element.style.fontSize = '100px'
  const scale = Math.min(maxWidth / element.offsetWidth, maxHeight / element.offsetHeight)
  const size = 100 * scale
  element.style.fontSize = size + 'px'
  // Variable font metrics at small sizes can be wider than the 100px estimate.
  const width = element.getBoundingClientRect().width
  if (width > maxWidth) element.style.fontSize = (size * maxWidth / width) + 'px'
}

function layout() {
  if (container.hidden) return
  const ratio = titleWidth / originalWidth
  fit(title, innerWidth * titleWidth / 100, innerHeight * .35 * ratio)
  fit(subtitle, innerWidth * .78 * ratio, innerHeight * .055 * ratio)
  subtitle.style.marginTop = (1.85 * ratio) + 'vh'
}

window.addEventListener('resize', layout)
window.titles.onTitleWidth(percent => {
  titleWidth = percent
  layout()
})
window.titles.onClear(finishSound => {
  active = null
  container.hidden = true
  container.style.transform = ''
  container.style.opacity = ''
  if (!finishSound) arrival.pause()
})
window.titles.listen(async message => {
  const value = active = { ...message }
  if (value.zoomMs !== undefined) {
    value.updated = performance.now()
    value.frame = 146
  }
  container.hidden = false
  container.style.visibility = 'hidden'
  title.textContent = value.title
  subtitle.textContent = value.subtitle
  await document.fonts.ready
  if (active !== value) return
  layout()
  container.style.visibility = 'visible'
  if (value.zoomMs !== undefined) animate(value)
  else present(value)
})
