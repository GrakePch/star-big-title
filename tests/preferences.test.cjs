const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { preferences } = require('../src/preferences.cjs')

test('upgrade language-only settings and preserve disabled audio and zero volume', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'title-prefs-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const file = path.join(dir,'settings.json')
  fs.writeFileSync(file,JSON.stringify({mode:'zh',ui:'en'}))
  const prefs = preferences(dir,'zh-CN')
  assert.deepEqual(prefs.value,{mode:'zh',ui:'en',sound:true,volume:35,quantumZoom:false,titleWidth:85,cooldownSeconds:60})
  assert.equal(prefs.set('quantumZoom','true'),false)
  assert.ok(prefs.set('quantumZoom',true))
  assert.ok(prefs.set('volume',0))
  assert.ok(prefs.set('sound',false))
  for (const n of [-1,101,0.1,NaN,null,'35',true]) assert.equal(prefs.set('volume',n),false)
  assert.equal(prefs.set('sound','false'),false)
  assert.equal(prefs.set('unknown',1),false)
  assert.deepEqual(preferences(dir,'zh-CN').value,{mode:'zh',ui:'en',sound:false,volume:0,quantumZoom:true,titleWidth:85,cooldownSeconds:60})
  fs.writeFileSync(file,JSON.stringify({sound:false,volume:150,mode:'en',titleWidth:0,cooldownSeconds:-1}))
  assert.deepEqual(preferences(dir,'zh-CN').value,{mode:'en',ui:'zh',sound:false,volume:35,quantumZoom:false,titleWidth:85,cooldownSeconds:60})
})

test('migrate old font scale to window width and prefer an explicit width', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'title-prefs-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const file = path.join(dir,'settings.json')
  for (const [fontScale,width] of [[25,21],[75,64],[100,85],[115,98],[116,85],['75',85]]) {
    fs.writeFileSync(file,JSON.stringify({fontScale,cooldownSeconds:0}))
    const prefs = preferences(dir,'en')
    assert.equal(prefs.value.titleWidth,width)
    assert.equal(prefs.value.cooldownSeconds,0)
  }
  fs.writeFileSync(file,JSON.stringify({titleWidth:70,fontScale:75}))
  const prefs = preferences(dir,'en')
  assert.equal(prefs.value.titleWidth,70)
  assert.equal(prefs.set('fontScale',100),false)
  assert.ok(prefs.set('titleWidth',85))
  assert.equal(Object.hasOwn(JSON.parse(fs.readFileSync(file)),'fontScale'),false)
})

test('old cooldowns round to the nearest ten seconds and new values must match the slider', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'title-prefs-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  for (const [seconds,expected] of [[0,0],[34,30],[35,40],[299,300],[301,60]]) {
    fs.writeFileSync(path.join(dir,'settings.json'),JSON.stringify({cooldownSeconds:seconds}))
    assert.equal(preferences(dir,'en').value.cooldownSeconds,expected)
  }
  const prefs = preferences(dir,'en')
  assert.equal(prefs.set('cooldownSeconds',61),false)
  assert.ok(prefs.set('cooldownSeconds',70))
  assert.ok(prefs.set('titleWidth',86))
  assert.equal(preferences(dir,'en').value.cooldownSeconds,70)
})

test('title preferences validate integer ranges and keep a zero cooldown after restart', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'title-prefs-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  const prefs = preferences(dir,'en')
  for (const [key,min,max] of [['titleWidth',20,98],['cooldownSeconds',0,300]]) {
    for (const invalid of [min-1,max+1,40.5,'50',null,true,NaN]) assert.equal(prefs.set(key,invalid),false)
    assert.ok(prefs.set(key,max))
    assert.ok(prefs.set(key,min))
  }
  const saved = preferences(dir,'en').value
  assert.equal(saved.titleWidth,20)
  assert.equal(saved.cooldownSeconds,0)
})
