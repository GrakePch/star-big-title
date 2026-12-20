const test = require('node:test')
const assert = require('node:assert/strict')
const { ArrivalDetector, titleText } = require('../src/titles.cjs')

const sequence = (detector = new ArrivalDetector()) => {
  return (at, names, extra) => detector.next({
    game:'GAME_STATE_IN_GAME', sequence:String(at),
    hierarchy:names.map(id => ({ id, display_name:id })), ...extra,
  }, at)?.id
}

const traveling = { quantum:'QUANTUM_TRAVEL_STATE_TRAVELING' }

test('a stable system in quantum allows a return from Daymar to Crusader without a named target', () => {
  const feed = sequence()
  const system = ['Stanton System']
  const planet = [...system,'Stanton','Crusader']
  feed(0,[...planet,'Daymar'])
  assert.equal(feed(10,system,traveling),undefined)
  assert.equal(feed(510,system,traveling),undefined)
  assert.equal(feed(4954,system),undefined)
  assert.equal(feed(5056,planet),undefined)
  assert.equal(feed(5555,planet),undefined)
  assert.equal(feed(5556,planet),'Crusader')
})

test('release a stable in-flight arrival once on exit, without consuming cooldown in transit', () => {
  const feed = sequence()
  feed(0,['A'])
  assert.equal(feed(100,['B'],traveling),undefined)
  assert.equal(feed(600,['B'],traveling),undefined)
  assert.equal(feed(800,['B'],traveling),undefined)
  assert.equal(feed(900,['B'],{quantum:'QUANTUM_TRAVEL_STATE_COOLDOWN'}),'B')
  assert.equal(feed(901,['B']),undefined)
  feed(1000,['C'])
  assert.equal(feed(1500,['C']),'C')
  feed(60399,['B'])
  assert.equal(feed(60899,['B']),undefined)
})

test('never replay an intermediate title after the route changes or telemetry is interrupted', () => {
  const feed = sequence()
  feed(0,['A'])
  feed(10,['B'],traveling)
  assert.equal(feed(510,['B'],traveling),undefined)
  assert.equal(feed(520,['C']),undefined)
  assert.equal(feed(1020,['C']),'C')
  feed(1100,['B'])
  assert.equal(feed(1600,['B']),'B')
  feed(1700,['D'],traveling)
  assert.equal(feed(2200,['D'],traveling),undefined)
  assert.equal(feed(2300,[]),undefined)
  assert.equal(feed(2400,['D']),undefined)
})

test('ignore brief system retreats and transient Hurston before a moon', () => {
  const feed = sequence()
  const system = ['Stanton System']
  const planet = [...system,'Stanton','Hurston']
  const moon = [...planet,'Ita']
  assert.equal(feed(0,moon),undefined)
  assert.equal(feed(10,system),undefined)
  assert.equal(feed(271,planet),undefined)
  assert.equal(feed(771,planet),undefined)
  assert.equal(feed(800,system),undefined)
  assert.equal(feed(1300,system),undefined)
  assert.equal(feed(1400,planet),undefined)
  assert.equal(feed(1899,planet),undefined)
  assert.equal(feed(1900,moon),undefined)
  assert.equal(feed(2399,moon),undefined)
  assert.equal(feed(2400,moon),'Ita')
})

test('cooldown is per ID, expires at 60s and never fires on a stationary frame', () => {
  const feed = sequence()
  feed(0,['A'])
  function arrive(at, id) {
    assert.equal(feed(at-500,[id]),undefined)
    return feed(at,[id])
  }
  assert.equal(arrive(1000,'B'),'B')
  assert.equal(arrive(2000,'C'),'C')
  assert.equal(arrive(60999,'B'),undefined)
  assert.equal(arrive(62000,'C'),'C')
  assert.equal(arrive(63000,'B'),'B')
  assert.equal(feed(123000,['B']),undefined)
})

test('cooldown changes preserve recent arrivals and zero only affects re-entry', () => {
  const detector = new ArrivalDetector(3)
  const feed = sequence(detector)
  function arrive(at,id) {
    assert.equal(feed(at-500,[id]),undefined)
    return feed(at,[id])
  }
  feed(0,['A'])
  assert.equal(arrive(1000,'B'),'B')
  assert.equal(arrive(1700,'C'),'C')
  assert.equal(arrive(2400,'B'),undefined)
  assert.equal(arrive(3200,'D'),'D')
  assert.equal(arrive(4000,'B'),'B')
  detector.cooldownSeconds = 0
  assert.equal(feed(4100,['B']),undefined)
  assert.equal(arrive(5000,'D'),'D')
  assert.equal(arrive(6000,'B'),'B')
  detector.cooldownSeconds = 120
  assert.equal(arrive(67000,'D'),undefined)
  assert.equal(arrive(68000,'B'),undefined)
})

test('require continuous valid hierarchy for 500 ms but no sequence change', () => {
  const feed = sequence()
  feed(0,['A'])
  feed(1,['B'])
  feed(400,[])
  assert.equal(feed(501,['B']),undefined)
  assert.equal(feed(1000,['B']),undefined)
  assert.equal(feed(1001,['B'],{sequence:'501'}),'B')
  feed(1100,['C'])
  assert.equal(feed(1400,['C'],traveling),undefined)
  assert.equal(feed(1600,['C'],{sequence:undefined}),'C')
  assert.equal(feed(2100,['C']),undefined)
  assert.equal(feed(2200,['D'],{menu:true}),undefined)
  assert.equal(feed(2900,['D']),undefined)
  assert.equal(feed(3000,['E'],{game:'GAME_STATE_LOADING'}),undefined)
  assert.equal(feed(3100,['E']),undefined)
  assert.equal(feed(3700,['E']),undefined)
})

test('strict ID and label match, NBSP, bilingual, unknown or stale data', () => {
  const place = { id:'Stanton1c', display_name:'Magda\u00a0' }
  assert.deepEqual(titleText(place), { title:'MAGDA', subtitle:'玛格达', key:'Stanton1c' })
  assert.equal(titleText(place,'en').subtitle,'')
  assert.equal(titleText(place,'zh').title,'玛格达')
  assert.equal(titleText({ ...place, display_name:'玛格达' }).title,'MAGDA')
  assert.equal(titleText({ ...place, display_name:'Renamed' }).key,null)
  assert.equal(titleText({ ...place, id:'missing' }).key,null)
})

const origin = ['NyxSolarSystem','NyxStar','RR_JP_NyxCastra']
const target = ['StantonSolarSystem','StantonStar','RR_JP_StantonMagnus']
const fast = { speed_m_s:1282 }

test('wormhole exits and manual replays show the full system name, distinct from the star', () => {
  for (const [name,zh] of [['Nyx','尼克斯'],['Stanton','斯坦顿'],['Pyro','派罗']]) {
    const detector = new ArrivalDetector()
    const system = {id:name+'SolarSystem', display_name:name+' System'}
    const star = {id:name+'Star', display_name:name}
    const hierarchy = [system,star,{id:'RR_JP_Exit',display_name:'Exit Gateway'}]
    const feed = (time,path) => detector.next({game:'GAME_STATE_IN_GAME',hierarchy:path,...fast},time)
    feed(0,[{id:'OriginSolarSystem',display_name:'Origin System'}])
    assert.equal(feed(100,hierarchy),undefined)
    const arrival = feed(600,hierarchy)
    for (const place of [arrival,detector.replayPlace(hierarchy),detector.replayPlace([system,star])]) {
      assert.equal(place.id,system.id)
      assert.equal(titleText(place,'en').title,name.toUpperCase()+' SYSTEM')
      assert.equal(titleText(place,'zh').title,zh+'星系')
      assert.equal(titleText(place).title,name.toUpperCase()+' SYSTEM')
      assert.equal(titleText(place).subtitle,zh+'星系')
    }
    assert.equal(titleText(star).title,name.toUpperCase())
    assert.equal(titleText(star).subtitle,zh)
  }
})

test('manual replay uses the deepest named place and tolerates missing locations', () => {
  const detector = new ArrivalDetector()
  assert.equal(detector.replayPlace(null),undefined)
  assert.equal(detector.replayPlace([]),undefined)
  assert.equal(detector.replayPlace([{id:'unknown',display_name:'  '}]),undefined)
  const hierarchy = [{id:'A',display_name:'A'},{id:'B',display_name:' '}]
  assert.equal(detector.replayPlace(hierarchy).id,'A')
})

test('jump allows in-tunnel replay but automatic arrival still needs two valid speeds above 500', () => {
  const detector = new ArrivalDetector()
  const hierarchy = target.map(id => ({ id, display_name:id }))
  const feed = (at, speed, extra) => detector.next({
    game:'GAME_STATE_IN_GAME', hierarchy, speed_m_s:speed, ...extra,
  }, at)
  feed(0,0,{hierarchy:origin.map(id => ({id,display_name:id}))})
  assert.equal(feed(10,0),undefined)
  assert.equal(feed(510,0),undefined)
  assert.equal(detector.replayPlace(hierarchy).id,target.at(-1))
  assert.equal(feed(550,1282),undefined)
  assert.equal(feed(600,500),undefined)
  assert.equal(feed(650,1200),undefined)
  assert.equal(feed(700,3.402823e38),undefined)
  assert.equal(feed(750,1100),undefined)
  assert.equal(feed(800,1300,{hierarchy:[]}),undefined)
  assert.equal(feed(850,1200),undefined)
  assert.equal(feed(900,1200,{menu:true}),undefined)
  assert.equal(feed(950,1200),undefined)
  assert.equal(feed(1000,1200,traveling),undefined)
  assert.equal(feed(1050,1200),undefined)
  assert.equal(feed(1100,1150).id,target[0])
  assert.equal(detector.replayPlace(hierarchy).id,target[0])
  assert.equal(feed(1200,1100),undefined)
})

test('jump timeout consumes the gateway but does not block subsequent normal travel', () => {
  const feed = sequence()
  feed(0,origin)
  feed(10,target)
  assert.equal(feed(30009,target,fast),undefined)
  assert.equal(feed(30010,target,fast),undefined)
  assert.equal(feed(30900,target,fast),undefined)
  const other = [...target.slice(0,2),'RR_JP_StantonPyro']
  feed(31000,other)
  assert.equal(feed(31500,other),other.at(-1))
})

test('no late gateway when the hierarchy fills in after exit, or false jump after a brief flip', () => {
  const feed = sequence()
  feed(0,origin)
  feed(50,target,fast)
  assert.equal(feed(100,target,fast),undefined)
  assert.equal(feed(150,origin,fast),undefined)
  assert.equal(feed(650,origin,fast),undefined)
  const root = target.slice(0,1)
  feed(800,root,fast)
  assert.equal(feed(1300,root,fast),target[0])
  feed(1400,target)
  assert.equal(feed(1900,target),undefined)
  const planet = [...target.slice(0,2),'Stanton2']
  feed(2000,planet)
  assert.equal(feed(2500,planet),'Stanton2')
})
