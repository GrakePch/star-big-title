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
  if (!finishSound) arrival.pause()
})
window.titles.listen(async value => {
  active = value
  container.hidden = false
  container.style.visibility = 'hidden'
  title.textContent = value.title
  subtitle.textContent = value.subtitle
  await document.fonts.ready
  if (active !== value) return
  layout()
  container.style.visibility = 'visible'
  playSound()
  window.titles.ready(value.id)
})
