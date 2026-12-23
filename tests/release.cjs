const { _electron: electron } = require('playwright-core')
const { serve, frame, pass } = require('./mock.cjs')
const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')

async function check() {
  fs.mkdirSync('.agents',{recursive:true})
  const base = fs.mkdtempSync(path.resolve('.agents','release-test-'))
  const profile = path.join(base,'profile')
  const fonts = 'node_modules/@fontsource-variable/google-sans'
  for (const file of ['src','sdk',fonts]) fs.cpSync(file,path.join(base,file),{recursive:true})
  const entry = path.join(base,'src/release.cjs')
  const stream = path.join(base,'src/stream.cjs')
  let count = 0, opens = 0, location = 'Orison'
  let quantum = 2, game = { state:3 }, remainingMs
  let destination = { id:'Stanton4', display_name:'microTech' }
  const server = await serve(call => {
    opens++
    const timer = setInterval(() => {
      const sample = frame(++count,location ? ['Stanton',location] : [],quantum)
      if (remainingMs != null) {
        sample.header.game_time_unix_ms = String(1800000600000-remainingMs)
        const drive = sample.vehicle.state.quantum_travel
        drive.destination = destination
        if (remainingMs > 50) drive.eta_seconds = remainingMs/1000
        else delete drive.eta_seconds
        if (location === destination.display_name) sample.actor.state.location.hierarchy.at(-1).id = destination.id
      }
      sample.game = game
      if (location === 'Dupree Industrial Manufacturing Facility') {
        sample.actor.state.location.hierarchy.at(-1).id = 'Stanton1_DistributionCentre_DupreeIndustrial_ManufacturingFacility'
      }
      call.write(sample)
    },50)
    call.on('cancelled',() => clearInterval(timer))
  })
  // Only the throwaway test copy can see the mock port and test tray handle.
  fs.writeFileSync(stream,fs.readFileSync(stream,'utf8').replace('127.0.0.1:2942',server.address))
  fs.writeFileSync(path.join(base,'src/game-window.cjs'),
    'exports.gameRect = () => global.foreground ? {x:40,y:40,width:640,height:360} : null; ' +
    'exports.visibleGameRect = () => null')
  fs.writeFileSync(path.join(base,'src/replay-key.cjs'),
    'exports.watchReplayKey = fn => { global.replay = fn; return () => { global.replay = null } }')
  fs.writeFileSync(entry,fs.readFileSync(entry,'utf8')
    .replace('onFrame(sample, first) {','onFrame(sample, first) { global.frameNumber = Number(sample.sequence);')
    .replace('tray = new Tray(icon)','tray = global.testTray = new Tray(icon)')
    .replace('tray.setContextMenu(Menu.buildFromTemplate','tray.setContextMenu(global.testMenu = Menu.buildFromTemplate'))
  const cache = path.join(profile,'telemetry-passphrase.bin')
  const settings = path.join(profile,'settings.json')
  const errors = []
  let app, page, overlay
  async function launch() {
    app = await electron.launch({args:[entry,'--mute-audio','--user-data-dir='+profile],timeout:15000})
    await app.firstWindow({timeout:10000})
    for (let n=0;n<80;n++) {
      page = app.windows().find(w=>w.url().endsWith('settings/index.html'))
      overlay = app.windows().find(w=>w.url().endsWith('overlay.html'))
      if (page && overlay) break
      await new Promise(resolve=>setTimeout(resolve,100))
    }
    page.setDefaultTimeout(5000)
    overlay.setDefaultTimeout(6000)
    overlay.on('pageerror',error=>errors.push(error.message))
    await overlay.evaluate(()=>{
      const audio = document.getElementById('arrival')
      window.starts = []
      audio.addEventListener('play',()=>window.starts.push(document.getElementById('titles').checkVisibility()))
    })
    page.on('pageerror',error=>errors.push(error.message))
    await page.locator('main').waitFor()
    assert.deepEqual(await page.evaluate(()=>Object.keys(window.settings).sort()),
      ['adjustTitleWidth','adjustVolume','change','connect','disconnect','forget','licenses','listen','previewSound','setObsPreview','state'])
  }
  const status = name=>page.locator('#status[data-phase="'+name+'"]').waitFor()
  const waitFrames = async n => {
    const target = count + n
    await app.evaluate(async (_,target) => {
      for (let i=0;i<100;i++) {
        if (global.frameNumber >= target) return
        await new Promise(resolve=>setTimeout(resolve,25))
      }
      throw Error('Timed out waiting for mock telemetry')
    },target)
  }
  const setting = (key,value) => page.waitForFunction(async ([k,v]) =>
    (await window.settings.state())[k] === v && document.getElementById(k).value === v,[key,value])
  const fontSize = (win,selector) => win.locator(selector).evaluate(el=>parseFloat(getComputedStyle(el).fontSize))
  const lang = async (group,value) => {
    await page.locator('#'+group+' [data-value="'+value+'"]').click()
    await page.waitForFunction(async ([g,v])=>(await window.settings.state())[g]===v,[group,value])
  }
  try {
    await launch()
    const mdi = require('@mdi/js')
    assert.deepEqual(await page.locator('svg[data-icon] path').evaluateAll(paths=>paths.map(p=>p.getAttribute('d'))),
      [mdi.mdiGamepadVariantOutline,mdi.mdiKeyOutline,mdi.mdiEyeOutline,mdi.mdiEyeOffOutline,mdi.mdiVideoOutline,mdi.mdiFormatTitle,
        mdi.mdiRestore,mdi.mdiRestore,mdi.mdiVolumeHigh,mdi.mdiPlayCircleOutline,mdi.mdiTranslate])
    const resetButtons = page.locator('.adjustments md-icon-button')
    const checkResets = async (labels,disabled) => {
      assert.deepEqual(await resetButtons.evaluateAll(buttons=>buttons.map(b=>[b.title,b.ariaLabel,b.disabled])),
        labels.map(label=>[label,label,disabled]))
    }
    const checkPreviewWidth = async percent => {
      await page.evaluate(()=>document.fonts.ready)
      const box = await page.locator('#sample').evaluate(el=>{
        const card = el.getBoundingClientRect()
        const content = el.firstElementChild.getBoundingClientRect()
        return { target:card.width, actual:el.querySelector('#primary').getBoundingClientRect().width,
          height:card.height, fits:content.top >= card.top && content.bottom <= card.bottom }
      })
      assert.ok(Math.abs(box.actual - box.target * percent / 100) < 1,JSON.stringify(box))
      assert.equal(box.fits,true)
      return box.height
    }
    await lang('ui','en')
    await lang('mode','en')
    const sample = await page.locator('#sample').evaluate(el=>{
      const {backgroundImage,backgroundPosition,backgroundBlendMode,filter}=getComputedStyle(el)
      return {backgroundImage,backgroundPosition,backgroundBlendMode,filter}
    })
    assert.match(sample.backgroundImage,/^url\("[^"]*\/crusader\.webp"\)$/)
    assert.equal(sample.backgroundPosition,'50% 50%')
    assert.equal(sample.backgroundBlendMode,'normal')
    assert.equal(sample.filter,'none')
    assert.equal(await page.textContent('#primary'),'CRUSADER')
    assert.equal(await page.textContent('#secondary'),'')
    await checkPreviewWidth(85)
    await lang('mode','both')
    assert.equal(await page.textContent('#primary'),'CRUSADER')
    assert.equal(await page.textContent('#secondary'),'十字军')
    const previewHeight = await checkPreviewWidth(85)
    const captureGroup = page.locator('main > section').nth(1)
    assert.equal(await captureGroup.locator('h2').textContent(),'Recording Capture Test')
    assert.equal(await captureGroup.evaluate(el=>el.previousElementSibling.querySelector('h2').textContent),'Game connection')
    const obsPreview = captureGroup.locator('#obsPreview')
    assert.equal(await obsPreview.evaluate(el=>el.ariaLabel),'Recording Capture Test')
    assert.equal(await obsPreview.evaluate(el=>el.selected),false)
    const captureBounds = () => app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()
      .find(w=>w.webContents.getURL().endsWith('/overlay.html')).getBounds())
    const idleBounds = await captureBounds()
    assert.ok(idleBounds.width > 64 && idleBounds.height > 64, JSON.stringify(idleBounds))
    await page.evaluate(()=>window.settings.setObsPreview('true'))
    assert.equal(await page.evaluate(async ()=>(await window.settings.state()).obsPreview),false)
    await obsPreview.click()
    await overlay.locator('#titles').waitFor({state:'visible'})
    assert.deepEqual(await captureBounds(),idleBounds)
    assert.equal(await overlay.title(),'Star Big Title - Overlay')
    assert.equal(await app.evaluate(({BrowserWindow}) => BrowserWindow.getAllWindows()
      .find(w=>w.webContents.getURL().endsWith('/overlay.html')).getTitle()),'Star Big Title - Overlay')
    assert.equal(await overlay.textContent('#title'),'LOCATION TITLE')
    assert.equal(await overlay.textContent('#subtitle'),'地点标题')
    const initialCaptureWidth = await overlay.locator('#title').evaluate(el=>el.offsetWidth)
    const track = await page.locator('#titleWidth input').boundingBox()
    const trackY = track.y + track.height / 2
    await page.mouse.move(track.x + track.width * .83,trackY)
    await page.mouse.down()
    try {
      await page.mouse.move(track.x + track.width * .15,trackY,{steps:5})
      await overlay.waitForFunction(width=>document.querySelector('#title').offsetWidth < width * .6,initialCaptureWidth)
      assert.equal(await page.evaluate(async ()=>(await window.settings.state()).titleWidth),85)
      assert.equal(JSON.parse(fs.readFileSync(settings)).titleWidth,85)
    } finally {
      await page.mouse.up()
    }
    await page.waitForFunction(async ()=>(await window.settings.state()).titleWidth < 60)
    await page.click('#titleWidthReset')
    await setting('titleWidth',85)
    await overlay.waitForFunction(width=>document.querySelector('#title').offsetWidth === width,initialCaptureWidth)
    await lang('mode','zh')
    await overlay.waitForFunction(()=>document.querySelector('#title').textContent === '地点标题')
    assert.equal(await overlay.textContent('#subtitle'),'')
    await lang('mode','both')
    await obsPreview.click()
    await overlay.locator('#titles').waitFor({state:'hidden'})
    assert.deepEqual(await captureBounds(),idleBounds)
    assert.deepEqual(await overlay.evaluate(()=>window.starts),[])
    await page.mouse.move(5,5)
    await page.waitForTimeout(500)
    await page.screenshot({path:'.agents/settings-en.png',scale:'css'})
    const zoomSwitch = page.locator('#quantumZoom')
    assert.equal(await zoomSwitch.evaluate(el=>el.selected),false)
    assert.equal(await zoomSwitch.evaluate(el=>el.ariaLabel),'Zoom on quantum exit')
    assert.equal(await page.textContent('#titleWidthValue'),'85%')
    assert.equal(await page.textContent('#cooldownSecondsValue'),'60 s')
    await checkResets(['Reset · Max title width (85%)','Reset · Same-location cooldown (60 s)'],true)
    await page.locator('#cooldownSeconds input').press('ArrowRight')
    await setting('cooldownSeconds',70)
    await page.locator('#cooldownSeconds input').press('ArrowLeft')
    await setting('cooldownSeconds',60)
    const primary = await fontSize(page,'#primary')
    const secondary = await fontSize(page,'#secondary')
    await page.locator('#titleWidth input').press('Home')
    await setting('titleWidth',20)
    assert.equal(await checkPreviewWidth(20),previewHeight)
    assert.ok(Math.abs(await fontSize(page,'#primary') * 85/20 - primary) < .01)
    assert.ok(Math.abs(await fontSize(page,'#secondary') * 85/20 - secondary) < .01)
    await page.locator('#cooldownSeconds input').press('End')
    await setting('cooldownSeconds',300)
    await page.click('#cooldownSecondsReset')
    await setting('cooldownSeconds',60)
    assert.equal(await page.textContent('#titleWidthValue'),'20%')
    await page.locator('#cooldownSeconds input').press('Home')
    await setting('cooldownSeconds',0)
    await page.click('#titleWidthReset')
    await setting('titleWidth',85)
    assert.equal(await page.textContent('#cooldownSecondsValue'),'0 s')
    await lang('ui','zh')
    await page.evaluate(()=>window.settings.change('titleWidth',75))
    await page.evaluate(()=>window.settings.change('cooldownSeconds',30))
    await setting('cooldownSeconds',30)
    await checkResets(['恢复默认 · 标题最大宽度 (85%)','恢复默认 · 同一地点冷却时间 (60 秒)'],false)
    await page.mouse.move(5,5)
    await page.screenshot({path:'.agents/settings-adjusted-zh.png',scale:'css',animations:'disabled'})
    await page.click('#titleWidthReset')
    await page.click('#cooldownSecondsReset')
    await setting('cooldownSeconds',60)
    await lang('mode','zh')
    assert.equal(await page.textContent('#primary'),'十字军')
    assert.equal(await page.textContent('#secondary'),'')
    const chinesePreviewHeight = await checkPreviewWidth(85)
    await page.locator('#titleWidth input').press('End')
    await setting('titleWidth',98)
    assert.equal(await checkPreviewWidth(98),chinesePreviewHeight)
    await page.click('#titleWidthReset')
    await setting('titleWidth',85)
    await page.mouse.move(5,5)
    await page.waitForTimeout(500)
    await page.screenshot({path:'.agents/settings-zh.png',scale:'css',fullPage:true})
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true)
    assert.equal(await zoomSwitch.evaluate(el=>el.ariaLabel),'量子退出同步缩放')
    assert.equal(await obsPreview.evaluate(el=>el.ariaLabel),'录制捕捉测试')
    await zoomSwitch.click()
    await page.waitForFunction(async ()=>(await window.settings.state()).quantumZoom)
    await page.locator('#titleWidth input').press('Home')
    await setting('titleWidth',20)
    await page.locator('#cooldownSeconds input').press('Home')
    await setting('cooldownSeconds',0)
    assert.equal(await page.locator('#level').textContent(),'35%')
    await page.click('#previewSound')
    await overlay.waitForFunction(()=>document.querySelector('audio').currentTime > .05)
    assert.deepEqual(await overlay.evaluate(()=>window.starts),[false])
    await page.locator('#volume input').press('ArrowRight')
    await overlay.waitForFunction(()=>document.querySelector('audio').volume === .36)
    await page.click('#sound')
    await overlay.waitForFunction(()=>document.querySelector('audio').paused && !document.querySelector('audio').volume)
    assert.equal(await page.locator('#volume').evaluate(el=>el.disabled),true)
    assert.equal(await page.locator('#previewSound').evaluate(el=>el.disabled),true)
    await page.click('#about')
    const issuesUrl = 'https://github.com/GrakePch/star-big-title/issues'
    await app.evaluate(({shell}) => {
      global.feedbackLinks = []
      shell.openExternal = async url => { global.feedbackLinks.push(url) }
    })
    await page.getByRole('link',{ name:'在 GitHub 上反馈' }).click()
    assert.deepEqual(await app.evaluate(()=>global.feedbackLinks),[issuesUrl])
    assert.equal(app.windows().length,2)
    assert.match(await page.textContent('#info [data-text="credits"]'),/TheWanderingCitizen\/SCCL/)
    assert.match(await page.textContent('#info [data-text="scope"]'),/MIT.*CC BY-NC-SA 4\.0/)
    await page.click('#licenses')
    await page.locator('#notice').waitFor()
    assert.match(await page.textContent('#notice'),/Cloud Imperium/)
    assert.match(await page.textContent('#notice'),/Material Design Icons by Pictogrammers/)
    assert.ok((await page.textContent('#notice')).includes(issuesUrl))
    assert.ok((await page.textContent('#notice')).includes('https://github.com/TheWanderingCitizen/SCCL'))
    assert.match(await page.textContent('#notice'),/MIT License\s+Copyright \(c\) 2026 GrakePCH/)
    assert.match(await page.textContent('#notice'),/creativecommons\.org\/licenses\/by-nc-sa\/4\.0\//)
    await page.keyboard.press('Escape')
    await page.locator('#secret input').fill('incorrect')
    await page.click('#eye')
    assert.equal(await page.getAttribute('#secret input','type'),'text')
    await page.click('#action')
    await page.locator('#hint.warning').waitFor()
    assert.ok(!fs.existsSync(cache))
    await page.locator('#secret input').fill(pass)
    await page.locator('#secret input').press('Enter')
    await status('connected')
    await page.locator('#forget').waitFor()
    assert.equal(await page.locator('#secret input').inputValue(),'')
    assert.ok(!fs.readFileSync(cache).includes(pass))
    assert.deepEqual(JSON.parse(fs.readFileSync(settings)),{mode:'zh',ui:'zh',sound:false,volume:36,quantumZoom:true,titleWidth:20,cooldownSeconds:0})
    const n = count
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.isFocusable()).close())
    await new Promise(resolve=>setTimeout(resolve,350))
    assert.ok(count>n+2)
    assert.equal(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().find(w=>w.isFocusable()).isVisible()),false)
    assert.equal(await app.evaluate(()=>global.testMenu.items.at(-1).label),'退出')
    await app.evaluate(()=>global.testTray.emit('click'))
    await page.waitForFunction(()=>!document.hidden)
    assert.equal(opens,1)
    await app.close()
    app = null
    await launch()
    await status('connected')
    assert.equal(opens,2)
    assert.equal(await page.textContent('h1'),'设置')
    assert.equal(await page.textContent('#primary'),'十字军')
    assert.equal(await page.locator('#sound').evaluate(el=>el.selected),false)
    assert.equal(await page.textContent('#level'),'36%')
    assert.equal(await page.textContent('#titleWidthValue'),'20%')
    assert.equal(await page.textContent('#cooldownSecondsValue'),'0 秒')
    assert.equal(await page.locator('#quantumZoom').evaluate(el=>el.selected),true)
    await page.click('#quantumZoom')
    await page.waitForFunction(async ()=>!(await window.settings.state()).quantumZoom)
    await app.evaluate(()=>{global.foreground=true;global.replay()})
    await overlay.locator('#titles').waitFor({state:'visible'})
    // ORISON reaches the height cap before the width cap in a 16:9 window.
    const checkShortTitle = async percent => {
      const box = await overlay.locator('#title').evaluate(el=>{
        const rect = el.getBoundingClientRect()
        return { width:rect.width/innerWidth, height:rect.height/innerHeight }
      })
      assert.ok(box.width < percent/100)
      assert.ok(Math.abs(box.height - .35 * percent/85) < .005,JSON.stringify(box))
    }
    await checkShortTitle(20)
    await page.click('#titleWidthReset')
    await setting('titleWidth',85)
    await overlay.waitForFunction(()=>document.querySelector('#title').offsetWidth > innerWidth * .5)
    await checkShortTitle(85)
    assert.deepEqual(await overlay.evaluate(()=>window.starts),[])
    await page.click('#sound')
    await overlay.waitForFunction(()=>document.querySelector('audio').volume === .36)
    await page.locator('#volume input').press('Home')
    await page.waitForFunction(async ()=>(await window.settings.state()).volume === 0)
    assert.equal(await page.locator('#previewSound').evaluate(el=>el.disabled),true)
    await page.locator('#volume input').press('End')
    await page.waitForFunction(async ()=>(await window.settings.state()).volume === 100)
    await page.evaluate(()=>window.settings.change('volume',36))
    await overlay.waitForFunction(()=>document.querySelector('audio').volume === .36)
    await app.evaluate(()=>{global.foreground=false;global.replay()})
    await overlay.locator('#titles').waitFor({state:'hidden'})
    assert.deepEqual(await overlay.evaluate(()=>window.starts),[])
    await app.evaluate(()=>{global.foreground=true})
    location = 'Crusader'
    await overlay.waitForFunction(()=>window.starts.length === 1 && document.querySelector('audio').currentTime > .05)
    await overlay.locator('#titles').waitFor({state:'hidden'})
    assert.equal(await overlay.evaluate(()=>document.querySelector('audio').paused),false)
    await overlay.waitForFunction(()=>document.querySelector('audio').ended)
    await app.evaluate(()=>global.replay())
    await overlay.waitForFunction(()=>window.starts.length === 2)
    assert.deepEqual(await overlay.evaluate(()=>window.starts),[true,true])
    location = 'Orison'
    await overlay.waitForFunction(()=>document.querySelector('#title').textContent === 'ORISON')
    location = 'Crusader'
    await overlay.waitForFunction(()=>document.querySelector('#title').textContent === 'CRUSADER')
    await page.click('#cooldownSecondsReset')
    await setting('cooldownSeconds',60)
    location = 'Daymar'
    await overlay.waitForFunction(()=>document.querySelector('#title').textContent === 'DAYMAR')
    location = 'Crusader'
    await overlay.locator('#titles').waitFor({state:'hidden'})
    assert.equal(await overlay.textContent('#title'),'DAYMAR')
    await lang('mode','both')
    await page.locator('#titleWidth input').press('End')
    await setting('titleWidth',98)
    location = 'Dupree Industrial Manufacturing Facility'
    await overlay.locator('#subtitle').waitFor({state:'visible'})
    assert.equal(await overlay.textContent('#subtitle'),'杜普里工业制造设施')
    const sizes = () => overlay.evaluate(() => ['title','subtitle'].map(id => {
      const el = document.getElementById(id)
      const rect = el.getBoundingClientRect()
      return { left:rect.left, right:rect.right, width:innerWidth, size:parseFloat(getComputedStyle(el).fontSize) }
    }))
    const large = await sizes()
    await overlay.screenshot({path:'.agents/long-title-max.png',scale:'css',omitBackground:true})
    assert.ok(large.every(item=>item.left >= 0 && item.right <= item.width),JSON.stringify(large))
    await page.click('#titleWidthReset')
    await setting('titleWidth',85)
    await overlay.waitForFunction(size=>parseFloat(getComputedStyle(document.querySelector('#title')).fontSize)<size,large[0].size)
    const normal = await sizes()
    for (const [item,limit] of [[large[0],.98],[normal[0],.85]]) {
      const width = item.right - item.left
      assert.ok(Math.abs(width - item.width * limit) < 1,JSON.stringify(item))
    }
    assert.ok(Math.abs(normal[1].size * 98/85 - large[1].size)<.1)
    // Traveling hides automatic titles, but must not clear a manual replay on the next frame.
    quantum = 4
    location = 'Hurston'
    await waitFrames(14)
    assert.equal(await overlay.locator('#titles').isVisible(),false)
    await app.evaluate(()=>global.replay())
    await overlay.locator('#titles').waitFor({state:'visible'})
    await waitFrames(5)
    assert.equal(await overlay.locator('#titles').isVisible(),true)
    assert.equal(await overlay.textContent('#title'),'HURSTON')
    // Replay did not consume the pending automatic arrival or its cooldown.
    const starts = await overlay.evaluate(()=>window.starts.length)
    quantum = 5
    await overlay.waitForFunction(n=>window.starts.length === n+1,starts)
    await page.click('#quantumZoom')
    await page.waitForFunction(async ()=>(await window.settings.state()).quantumZoom)
    quantum = 4
    remainingMs = 360
    await overlay.waitForFunction(()=>document.querySelector('#titles').style.transform.startsWith('scale('))
    await page.click('#quantumZoom')
    await overlay.locator('#titles').waitFor({state:'hidden'})
    assert.equal(await overlay.evaluate(()=>window.starts.length),starts+1)
    await page.click('#quantumZoom')
    await overlay.waitForFunction(()=>document.querySelector('#titles').style.transform.startsWith('scale('))
    assert.equal(await overlay.textContent('#title'),'MICROTECH')
    assert.equal(await overlay.textContent('#subtitle'),'微科星')
    const zoomScale = () => overlay.locator('#titles').evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).a)
    const small = await zoomScale()
    assert.ok(small > 0 && small < .2)
    remainingMs = 80
    await waitFrames(4)
    await overlay.waitForFunction(()=>document.querySelector('#title').getBoundingClientRect().width > innerWidth * .1)
    const frozen = await zoomScale()
    assert.ok(Math.abs(frozen - .867) < .01,`Unexpected scale at 30 ms remaining: ${frozen}`)
    await waitFrames(30)
    assert.equal(await zoomScale(),frozen)
    assert.equal(await overlay.evaluate(()=>window.starts.length),starts+1)
    remainingMs = 65
    location = 'microTech'
    await waitFrames(3)
    assert.ok(await zoomScale() > frozen)
    remainingMs = 0
    await waitFrames(4)
    const beforeExit = await zoomScale()
    assert.ok(beforeExit > .99 && beforeExit < 1,`Unexpected scale before the exit signal: ${beforeExit}`)
    assert.equal(await overlay.evaluate(()=>window.starts.length),starts+1)
    remainingMs = -10
    quantum = 2
    await overlay.waitForFunction(n=>window.starts.length === n+2,starts)
    assert.equal(await zoomScale(),1)
    await waitFrames(12)
    assert.equal(await overlay.evaluate(()=>window.starts.length),starts+2)
    assert.equal(await overlay.locator('#titles').isVisible(),true)

    // Enter preview between the zoom finishing and telemetry confirming the destination.
    destination = { id:'Stanton3', display_name:'ArcCorp' }
    quantum = 4
    remainingMs = 360
    await overlay.waitForFunction(()=>document.querySelector('#title').textContent === 'ARCCORP' &&
      document.querySelector('#titles').style.transform.startsWith('scale('))
    quantum = 2
    remainingMs = -10
    await overlay.waitForFunction(n=>window.starts.length === n+3,starts)
    await page.evaluate(()=>window.settings.setObsPreview(true))
    await overlay.waitForFunction(()=>document.querySelector('#title').textContent === 'LOCATION TITLE')
    location = 'ArcCorp'
    await waitFrames(14)
    assert.equal(await overlay.evaluate(()=>window.starts.length),starts+3)
    await page.evaluate(()=>window.settings.setObsPreview(false))
    await overlay.locator('#titles').waitFor({state:'hidden'})
    await waitFrames(3)
    assert.equal(await overlay.locator('#titles').isVisible(),false)
    location = 'Area18'
    await overlay.waitForFunction(n=>window.starts.length === n+4,starts)
    location = 'ArcCorp'
    await overlay.waitForFunction(n=>window.starts.length === n+5 &&
      document.querySelector('#title').textContent === 'ARCCORP',starts)

    remainingMs = null
    await page.click('#quantumZoom')
    game = {state:3,menu_open:true}
    location = 'Lorville'
    await waitFrames(3)
    await overlay.locator('#titles').waitFor({state:'hidden'})
    await app.evaluate(()=>global.replay())
    await overlay.locator('#titles').waitFor({state:'visible'})
    assert.equal(await overlay.textContent('#title'),'LORVILLE')
    game = {state:2}
    location = null
    await waitFrames(4)
    assert.equal(await overlay.locator('#titles').isVisible(),true)
    await overlay.locator('#titles').waitFor({state:'hidden'})
    await app.evaluate(()=>global.replay())
    await overlay.locator('#titles').waitFor({state:'visible'})
    assert.equal(await overlay.textContent('#title'),'LORVILLE')
    await lang('ui','en')
    assert.equal(await app.evaluate(()=>global.testMenu.items.at(-1).label),'Quit')
    await page.click('#action')
    await status('idle')
    await overlay.locator('#titles').waitFor({state:'hidden'})
    await page.click('#action')
    await status('connected')
    await app.evaluate(()=>global.replay())
    await waitFrames(3)
    assert.equal(await overlay.locator('#titles').isVisible(),false)
    await page.click('#forget')
    await status('idle')
    assert.ok(!fs.existsSync(cache))
    assert.deepEqual(JSON.parse(fs.readFileSync(settings)),{mode:'both',ui:'en',sound:true,volume:36,quantumZoom:false,titleWidth:85,cooldownSeconds:60})
    for (const folder of [base,profile]) assert.ok(!fs.existsSync(path.join(folder,'recordings')))
    assert.deepEqual(errors,[])
    const exit = app.waitForEvent('close',{timeout:6000})
    await app.evaluate(()=>{ setTimeout(()=>global.testMenu.items.at(-1).click(),50) })
    await exit
    app = null
    console.log('Release UI, tray, title audio, no flight records, credential and settings persistence OK')
  } finally {
    if (app) await app.close()
    server.close()
  }
}
check().catch(error=>{console.error(error);process.exitCode=1})
