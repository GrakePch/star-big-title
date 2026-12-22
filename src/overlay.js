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

const initialZoomScale = .01523
window.titles.onZoomTime((id,ms) => {
  if (active?.id !== id || !active.zoomMs) return
  active.updated = performance.now()
  active.zoomMs = ms
})
function animate(value) {
  if (value !== active) return
  if (value.zoomMs > 0) {
    // Bridge one 20 Hz sample and reserve the last millisecond for the
    // confirmed exit, which also triggers sound.
    const elapsed = Math.min(performance.now()-value.updated,50)
    const remaining = Math.max(1,value.zoomMs-elapsed)
    const progress = Math.max(value.zoomProgress,1 - remaining / value.zoomDurationMs)
    value.zoomProgress = progress
    // Fit the small starting and halfway sizes with zero slope at both ends.
    const eased = progress ** 7 * (8 - 7 * progress)
    const scale = initialZoomScale + (1 - initialZoomScale) * eased
    const fade = Math.min(1,progress * value.zoomDurationMs / value.zoomFadeMs)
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
  if (!value.silent) playSound()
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
  if (value.silent) arrival.pause()
  if (value.zoomMs !== undefined) {
    value.updated = performance.now()
    value.zoomProgress = 0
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
