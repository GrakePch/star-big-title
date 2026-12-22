import '@material/web/button/filled-button.js'
import '@material/web/button/text-button.js'
import '@material/web/textfield/outlined-text-field.js'
import '@material/web/iconbutton/icon-button.js'
import '@material/web/labs/segmentedbutton/outlined-segmented-button.js'
import '@material/web/labs/segmentedbuttonset/outlined-segmented-button-set.js'
import '@material/web/dialog/dialog.js'
import '@material/web/switch/switch.js'
import '@material/web/slider/slider.js'
import { Stanton2 as crusader } from '../data/locations.json'
import titleOptions from '../title-options.cjs'
import { mdiGamepadVariantOutline, mdiKeyOutline, mdiEyeOutline, mdiEyeOffOutline, mdiVideoOutline,
  mdiFormatTitle, mdiRestore, mdiTranslate, mdiVolumeHigh, mdiPlayCircleOutline } from '@mdi/js'

const icons = {
  game:mdiGamepadVariantOutline, key:mdiKeyOutline, show:mdiEyeOutline,
  hide:mdiEyeOffOutline, capture:mdiVideoOutline, title:mdiFormatTitle, language:mdiTranslate,
  reset:mdiRestore, sound:mdiVolumeHigh, play:mdiPlayCircleOutline,
}
for (const svg of document.querySelectorAll('svg[data-icon]')) {
  const path = document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',icons[svg.dataset.icon])
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.append(path)
}

const strings = {
  en:{
    settings:'Settings', connection:'Game connection', titleLang:'Location titles', uiLang:'App language',
    modes:['English','Chinese','English + Chinese'], preview:'Title preview',
    titleWidth:'Max title width', cooldownSeconds:'Same-location cooldown', seconds:' s', reset:'Reset',
    quantumZoom:'Zoom on quantum exit',
    obsPreview:'Recording Capture Test',
    sound:'Title sound', volume:'Volume', previewSound:'Preview sound',
    tray:'Closing this window keeps the app in the system tray.', about:'About',
    idle:'Disconnected', connecting:'Connecting', waiting:'Waiting for game', connected:'Connected',
    label:'Game Telemetry Passphrase', saved:'Saved passphrase', reuse:'Leave blank to reuse',
    connect:'Connect', disconnect:'Disconnect', cancel:'Cancel', forget:'Forget passphrase',
    reveal:'Show passphrase', mask:'Hide passphrase',
    hint:'Enable Game Telemetry in Star Citizen, then click the passphrase to copy it.',
    savedHint:'Connect with the saved passphrase or paste a new one to replace it.',
    activeHint:'Titles are on. Press Ctrl + Alt + F8 in game to replay the current location.',
    waitHint:'Start Star Citizen and enable Game Telemetry. Retrying automatically.',
    connectingHint:'Connecting to Star Citizen on this PC…',
    invalid:'Paste a valid passphrase from the game settings (up to 128 ASCII characters).',
    auth:'The game rejected the passphrase. Copy it again from the game settings.',
    unsupported:'This game version does not support the telemetry interface.',
    read:'Unable to read the saved passphrase. Paste it again.',
    save:'Connected, but the passphrase could not be saved on this PC.',
    forgetError:'Could not delete the saved passphrase. Check folder permissions.',
    settingsError:'Could not save this setting. Check folder permissions.',
    help:'In Star Citizen, open Options → Comms, FOIP, VR & Head Tracking. Set Local Services Access to Local Only and Game Telemetry to Yes. Click Game Telemetry Passphrase and paste it here. Titles appear when the game is in the foreground. Use windowed or borderless mode.',
    privacy:'The app reads local game telemetry to show titles. It keeps no flight history and uploads no data. After a successful connection, your passphrase is encrypted on this PC for automatic reconnection. Choose “Forget passphrase” to remove it. All settings stay on this PC.',
    credits:'Independent, unofficial tool. Neither endorsed nor supported by RSI or Cloud Imperium Games. Chinese location names come from TheWanderingCitizen/SCCL via 42KIT. Locations without a matching translation use the in-game name.',
    scope:'Original code and sound are MIT licensed. Community Chinese translations use CC BY-NC-SA 4.0. The SDK, game content and other third-party materials have separate terms.',
    issues:'Report an issue on GitHub', licenses:'Licenses and notices', done:'Done',
  },
  zh:{
    settings:'设置', connection:'游戏连接', titleLang:'地点标题', uiLang:'界面语言',
    modes:['英文','中文','英文 + 中文副标题'], preview:'标题预览',
    titleWidth:'标题最大宽度', cooldownSeconds:'同一地点冷却时间', seconds:' 秒', reset:'恢复默认',
    quantumZoom:'量子退出同步缩放',
    obsPreview:'录制捕捉测试',
    sound:'标题音效', volume:'音量', previewSound:'试听音效',
    tray:'关闭窗口后，应用将在系统托盘中继续运行。', about:'关于',
    idle:'未连接', connecting:'连接中', waiting:'等待游戏', connected:'已连接',
    label:'游戏遥测口令', saved:'已保存口令', reuse:'留空使用已保存的口令',
    connect:'连接', disconnect:'断开连接', cancel:'取消', forget:'清除口令',
    reveal:'显示口令', mask:'隐藏口令',
    hint:'在游戏设置中开启 Game Telemetry，点击 Game Telemetry Passphrase 复制口令。',
    savedHint:'可直接使用已保存的口令连接，也可粘贴新口令进行替换。',
    activeHint:'标题已开启。在游戏中按 Ctrl + Alt + F8 可重播当前地点。',
    waitHint:'请启动游戏并开启 Game Telemetry，应用会自动重试。',
    connectingHint:'正在连接本机的 Star Citizen…',
    invalid:'请粘贴有效的游戏遥测口令，最多 128 个 ASCII 字符。',
    auth:'游戏拒绝了此口令，请回到游戏设置重新复制。',
    unsupported:'当前游戏版本不支持此遥测接口。',
    read:'无法读取已保存的口令，请重新粘贴。',
    save:'已连接，但口令未能加密保存到本机。',
    forgetError:'无法清除已保存的口令，请检查文件夹权限。',
    settingsError:'无法保存设置，请检查文件夹权限。',
    help:'打开游戏设置 → Comms, FOIP, VR & Head Tracking，将 Local Services Access 设为 Local Only，Game Telemetry 设为 Yes。点击 Game Telemetry Passphrase 后在此粘贴。游戏处于前台时才会显示标题，建议使用窗口或无边框模式。',
    privacy:'应用只在本机读取游戏遥测，用于显示地点标题。不保存飞行记录，不上传数据。连接成功后，口令会加密保存在本机，下次启动自动重连。可通过“清除口令”删除。所有设置均保留在本机。',
    credits:'独立非官方工具，未获 RSI 或 Cloud Imperium Games 背书或支持。中文地名来自星际公民汉化组的 TheWanderingCitizen/SCCL 仓库，经 42KIT 获取。未匹配时显示游戏原名。',
    scope:'原创代码和音效采用 MIT 许可。社区中文译文采用 CC BY-NC-SA 4.0 许可。SDK、游戏内容及其他第三方材料适用各自条款。',
    issues:'在 GitHub 上反馈', licenses:'许可与声明', done:'完成',
  },
}
const $ = id => document.getElementById(id)
const api = window.settings
let current
function measureTitlePreview() {
  const sample = $('sample')
  const text = sample.firstElementChild
  text.style.fontSize = '100px'
  const width = $('primary').getBoundingClientRect().width
  const height = text.getBoundingClientRect().height
  text.style.fontSize = ''
  if (!width) return
  sample.style.setProperty('--preview-font-unit',`${100 / width}cqw`)
  // Reserve room at the largest width so the sliders stay put during a drag.
  sample.style.setProperty('--preview-max-height',`${height / width * titleOptions.titleWidth.max}cqw`)
}
function updateAdjustment(key,t) {
  const slider = $(key)
  const unit = key === 'titleWidth' ? '%' : t.seconds
  const initial = titleOptions[key].default
  $(key+'Value').value = slider.ariaValueText = slider.value + unit
  const reset = $(key+'Reset')
  reset.disabled = slider.value === initial
  reset.ariaLabel = reset.title = t.reset + ' · ' + t[key] + ' (' + initial + unit + ')'
  if (key === 'titleWidth') $('sample').style.setProperty('--preview-width',slider.value)
}
for (const [key,option] of Object.entries(titleOptions)) {
  const slider = $(key)
  slider.min = option.min
  slider.max = option.max
  slider.step = option.step
  slider.addEventListener('input',() => {
    updateAdjustment(key,strings[current.ui])
    if (key === 'titleWidth' && current.obsPreview) api.adjustTitleWidth(slider.value)
  })
  slider.addEventListener('change',() => api.change(key,slider.value))
  $(key+'Reset').onclick = () => api.change(key,option.default)
}
function updateLevel() {
  const volume = $('volume').value
  $('level').value = volume + '%'
  $('previewSound').disabled = !current.sound || !volume
}
function render(state) {
  const previous = current
  current = state
  const { mode, ui, phase, error, saved } = state
  const t = strings[ui]
  document.documentElement.lang = ui === 'zh' ? 'zh-CN' : 'en'
  document.querySelectorAll('[data-text]').forEach(el => { el.textContent = t[el.dataset.text] })
  $('status').dataset.phase = phase
  $('status').textContent = t[phase]
  $('version').textContent = 'v'+state.version
  const idle = phase === 'idle'
  $('secret').label = saved ? t.saved : t.label
  $('secret').placeholder = idle && saved ? t.reuse : ''
  $('secret').disabled = !idle
  $('eye').hidden = !idle
  $('eye').ariaLabel = $('eye').selected ? t.mask : t.reveal
  $('forget').hidden = !saved
  $('forget').textContent = t.forget
  $('action').textContent = idle ? t.connect : phase === 'connected' ? t.disconnect : t.cancel
  $('action').classList.toggle('secondary', !idle)
  const reason = ['settings','forget'].includes(error) ? error+'Error' : error
  $('hint').classList.toggle('warning',!!error)
  $('hint').textContent = t[reason] || (idle ? saved ? t.savedHint : t.hint :
    phase === 'waiting' ? t.waitHint : phase === 'connected' ? t.activeHint : t.connectingHint)
  for (const [key,label] of [['ui',t.uiLang],['mode',t.titleLang]]) {
    $(key).ariaLabel = label
    Array.from($(key).children).forEach((button,i) => {
      if (key === 'mode') button.label = t.modes[i]
      button.selected = button.dataset.value === state[key]
    })
  }
  $('sample').ariaLabel = t.preview
  for (const key of Object.keys(titleOptions)) {
    $(key).ariaLabel = t[key]
    if (previous?.[key] !== state[key] || error === 'settings') $(key).value = state[key]
    updateAdjustment(key,t)
  }
  for (const key of ['sound','quantumZoom','obsPreview']) {
    $(key).ariaLabel = t[key]
    $(key).selected = state[key]
  }
  $('volume').ariaLabel = t.volume
  $('volume').disabled = !state.sound
  if (previous?.volume !== state.volume || error === 'settings') $('volume').value = state.volume
  $('previewSound').ariaLabel = $('previewSound').title = t.previewSound
  updateLevel()
  document.querySelector('main').hidden = false
  if (previous?.mode !== mode) {
    $('primary').textContent = mode === 'zh' ? crusader.zh : crusader.en.toUpperCase()
    $('secondary').textContent = mode === 'both' ? crusader.zh : ''
    measureTitlePreview()
    document.fonts.ready.then(measureTitlePreview)
  }
}
for (const key of ['sound','quantumZoom']) {
  $(key).addEventListener('change', () => api.change(key,$(key).selected))
}
// Let an active preview follow the drag, then persist once on commit.
$('volume').addEventListener('input',() => {
  updateLevel()
  api.adjustVolume($('volume').value)
})
$('volume').addEventListener('change', () => api.change('volume',$('volume').value))
$('previewSound').onclick = () => api.previewSound()
$('obsPreview').addEventListener('change', () => api.setObsPreview($('obsPreview').selected))
for (const id of ['mode','ui']) {
  $(id).addEventListener('segmented-button-set-selection',e => {
    if (e.detail.selected) api.change(id,e.detail.button.dataset.value)
  })
}
function mask() {
  $('eye').selected = false
  $('secret').type = 'password'
  $('eye').ariaLabel = strings[current.ui].reveal
}
$('eye').addEventListener('change', () => {
  const visible = $('eye').selected
  $('secret').type = visible ? 'text' : 'password'
  $('eye').ariaLabel = strings[current.ui][visible ? 'mask' : 'reveal']
})
window.addEventListener('blur', () => { if (current) mask() })
$('action').onclick = () => {
  if (current.phase !== 'idle') return api.disconnect()
  const secret = $('secret').value.trim()
  if (!secret && !current.saved) {
    $('secret').focus()
    $('hint').classList.add('warning')
    $('hint').textContent = strings[current.ui].invalid
    return
  }
  mask()
  $('secret').value = ''
  api.connect(secret)
}
$('secret').onkeydown = e => {
  if (e.key === 'Enter' && !e.isComposing && e.composedPath()[0].tagName === 'INPUT') $('action').click()
}
$('forget').onclick = () => { mask(); $('secret').value = ''; api.forget() }
$('about').onclick = () => $('info').show()
$('licenses').onclick = async () => {
  if (!$('notice').textContent) $('notice').textContent = await api.licenses()
  $('notice').hidden = !$('notice').hidden
}
$('done').onclick = () => $('info').close()
api.listen(render)
render(await api.state())
