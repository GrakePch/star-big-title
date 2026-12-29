const test = require('node:test')
const assert = require('node:assert/strict')
const { ArrivalDetector, titleText } = require('../src/titles.cjs')
const { QuantumZoom } = require('../src/quantum-zoom.cjs')

const sequence = (detector = new ArrivalDetector()) => {
  return (at, names, extra, announce) => detector.next({
    game:'GAME_STATE_IN_GAME', sequence:String(at),
    hierarchy:names.map(id => ({ id, display_name:id })), ...extra,
  }, at, announce)?.id
}

const traveling = { quantum:'QUANTUM_TRAVEL_STATE_TRAVELING' }

function approach() {
  const detector = new ArrivalDetector()
  const destination = { id:'Stanton4',display_name:'microTech' }
  const overlay = {
    starts:[], stops:0, times:[],
    startZoom(place,mode,ms) { this.starts.push([place.id,mode,Math.round(ms)]); return true },
    syncZoom(ms) { this.times.push(ms); return true },
    hideAutomatic() { this.stops++ },
  }
  const zoom = new QuantumZoom(overlay)
  const prefs = { quantumZoom:true, mode:'both' }
  const origin = { id:'StantonSolarSystem',display_name:'Stanton System' }
  function feed(now,eta,extra={}) {
    const frame = { game:'GAME_STATE_IN_GAME',hierarchy:[origin],game_time_unix_ms:String(1800000000000+now),
      quantum:'QUANTUM_TRAVEL_STATE_IDLE',
      ...(eta !== undefined ? {...traveling,destination,eta_s:eta} : {}), ...extra }
    const arrival = detector.next(frame,now)
    return zoom.update(frame,arrival,detector,prefs,now) ? 'zoom' : arrival?.id
  }
  feed(0)
  return {feed,detector,overlay,prefs,target:{hierarchy:[origin,destination]}}
}

test('zoom leaves the 500 ms arrival and cooldown intact even when the target arrives late', () => {
  const {feed,overlay,detector,target} = approach()
  assert.equal(feed(50,3),undefined)
  assert.equal(feed(100,2.9),undefined)
  assert.equal(feed(2633,.367),undefined)
  assert.equal(feed(2634,.366),'zoom')
  assert.equal(feed(2700,.3),'zoom')
  assert.equal(feed(2950,.05),'zoom')
  assert.equal(feed(3000,null),'zoom')
  assert.equal(feed(3050),undefined)
  assert.deepEqual(overlay.starts,[['Stanton4','both',366]])
  assert.deepEqual(overlay.times,[300,50,1,0])
  assert.equal(overlay.stops,0)
  assert.equal(feed(4700,undefined,target),undefined)
  assert.equal(feed(5199,undefined,target),undefined)
  assert.equal(detector.recent.size,0)
  assert.equal(feed(5200,undefined,target),'zoom')
  assert.equal(detector.recent.get('Stanton4'),5200)
  feed(5300)
  feed(5800)
  assert.equal(feed(6000,.36),undefined)
  assert.equal(overlay.starts.length,1)
})

test('a finished zoom still counts while waiting for the location to stabilize', () => {
  for (const extra of [{hierarchy:[]},{game_time_unix_ms:null},{menu:true},{disabled:true}]) {
    const {feed,detector,target,prefs} = approach()
    feed(2640,.36)
    feed(2900,.1)
    feed(3000)
    if (extra.disabled) prefs.quantumZoom = false
    feed(3100,undefined,extra)
    feed(3200,undefined,target)
    assert.equal(detector.recent.size,0)
    assert.equal(feed(3700,undefined,target),'zoom',JSON.stringify(extra))
    assert.equal(detector.recent.get('Stanton4'),3700)
  }
})

test('zoom cancels on interrupted travel, changed target, invalid telemetry or disabled setting', () => {
  for (const extra of [{quantum:null},{destination:{id:'new',display_name:'New'}},{menu:true},
      {hierarchy:[]},{game:'GAME_STATE_LOADING'},{eta_s:null},{eta_s:5},{disabled:true}]) {
    const {feed,overlay,detector,prefs} = approach()
    feed(100,.366)
    if (extra.disabled) prefs.quantumZoom = false
    assert.equal(feed(115,.351,extra),undefined)
    assert.equal(overlay.stops,1)
    assert.equal(detector.recent.size,0)
  }
})

test('a parent title does not cause the zoomed destination to repeat inside the cooldown', () => {
  for (const [seconds,expected] of [[60,'zoom'],[10,'Stanton4']]) {
    const {feed,detector,target} = approach()
    detector.cooldownSeconds = seconds
    feed(2640,.36)
    feed(2900,.1)
    feed(3000)
    const parent = {hierarchy:[target.hierarchy[0],{id:'StantonStar',display_name:'Stanton'}]}
    feed(4000,undefined,parent)
    assert.equal(feed(4500,undefined,parent),'StantonStar')
    feed(20000,undefined,target)
    assert.equal(feed(20500,undefined,target),expected)
    assert.equal(detector.recent.get('Stanton4'),20500)
  }
})

test('missing or late prediction data leaves normal display available, as does a different arrival', () => {
  for (const extra of [{destination:null},{eta_s:NaN},{eta_s:.276},{game_time_unix_ms:null},{disabled:true}]) {
    const {feed,overlay,target,prefs} = approach()
    if (extra.disabled) prefs.quantumZoom = false
    feed(100,.36,extra)
    feed(200,undefined,target)
    assert.equal(feed(700,undefined,target),'Stanton4')
    assert.equal(overlay.starts.length,0)
  }
  const {feed} = approach()
  feed(2640,.36)
  feed(2900,.1)
  feed(3000)
  const other = {hierarchy:[{id:'Other',display_name:'Other'}]}
  feed(3100,undefined,other)
  assert.equal(feed(3600,undefined,other),'Other')
})

test('zoom follows the frame clock through a stall and finishes on exit without a zero ETA sample', () => {
  const {feed,overlay,detector,target} = approach()
  const time = ms => ({game_time_unix_ms:String(1800000000000+ms)})
  feed(1540,.36,time(1540))
  feed(1700,.176,time(1724))
  for (let t=1750;t<=3000;t+=50) feed(t,.176,time(1724))
  assert.deepEqual(overlay.times,[176])
  feed(3050,.162,time(1738))
  feed(3100,null,time(1790))
  feed(3150,null,time(1850))
  assert.deepEqual(overlay.times,[176,162,110,50])
  assert.equal(feed(3200,undefined,time(1910)),undefined)
  assert.equal(overlay.times.at(-1),0)
  assert.equal(overlay.stops,0)
  assert.equal(detector.recent.size,0)
  feed(3300,undefined,target)
  assert.equal(feed(3800,undefined,target),'zoom')
})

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

test('preview tracks location without starting an arrival cooldown', () => {
  const detector = new ArrivalDetector()
  const feed = sequence(detector)
  feed(0,['A'])
  feed(500,['B'],{},false)
  assert.equal(feed(1000,['B'],{},false),undefined)
  assert.deepEqual(detector.current,['B'])
  assert.equal(feed(1100,['B']),undefined)
  feed(1500,['A'])
  assert.equal(feed(2000,['A']),'A')
  feed(2500,['B'])
  assert.equal(feed(3000,['B']),'B')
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

test('known IDs use dictionary titles for any localized display name', () => {
  for (const display_name of ['Magda\u00a0', '玛格达', '马格达', '玛格达（Magda）', '']) {
    const place = { id:'Stanton1c', display_name }
    assert.deepEqual(titleText(place), { title:'MAGDA', subtitle:'玛格达', key:'Stanton1c' })
    assert.deepEqual(titleText(place,'en'), { title:'MAGDA', subtitle:'', key:'Stanton1c' })
    assert.deepEqual(titleText(place,'zh'), { title:'玛格达', subtitle:'', key:'Stanton1c' })
  }
})

test('unknown IDs use the display name as a single title', () => {
  const place = { id:'missing', display_name:'  玛格达\u00a0（Magda）  ' }
  for (const language of ['en', 'zh', 'both']) {
    assert.deepEqual(titleText(place,language), { title:'玛格达 （MAGDA）', subtitle:'', key:null })
  }
  assert.deepEqual(titleText({ ...place, display_name:'Magda' }), { title:'MAGDA', subtitle:'', key:null })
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

test('quantum travel to an orbital marker announces the OM on exit even when hierarchy stays on the planet or retreats from a landing zone', () => {
  const detector = new ArrivalDetector(60)
  const stanton = { id: 'StantonSolarSystem', display_name: 'Stanton System' }
  const star = { id: 'StantonStar', display_name: 'Stanton' }
  const arccorp = { id: 'Stanton3', display_name: 'ArcCorp' }
  const area18 = { id: 'Stanton3_Area18', display_name: 'Area18' }
  const om1 = { id: 'Stanton3_OM1', display_name: 'OM-1' }
  const om3 = { id: 'Stanton3_OM3', display_name: 'OM-3' }
  const feed = (at, hierarchy, extra = {}) => detector.next({ game: 'GAME_STATE_IN_GAME', hierarchy, ...extra }, at)

  // Start at Area18, jump to OM-1 (hierarchy retreats to ArcCorp)
  feed(0, [stanton, star, arccorp, area18])
  assert.equal(feed(500, [stanton, star, arccorp], { quantum: 'QUANTUM_TRAVEL_STATE_TRAVELING', destination: om1, remaining_distance_m: 12000 }), undefined)
  assert.equal(feed(1100, [stanton, star, arccorp], { quantum: 'QUANTUM_TRAVEL_STATE_COOLDOWN' })?.id, 'Stanton3_OM1')

  // Jump from OM-1 to OM-3 (hierarchy stays ArcCorp throughout)
  assert.equal(feed(2000, [stanton, star, arccorp], { quantum: 'QUANTUM_TRAVEL_STATE_TRAVELING', destination: om3, remaining_distance_m: 8000 }), undefined)
  assert.equal(feed(2600, [stanton, star, arccorp], { quantum: 'QUANTUM_TRAVEL_STATE_IDLE' })?.id, 'Stanton3_OM3')

  // Aborted jump far away (>150 km into IDLE) does not announce
  const om4 = { id: 'Stanton3_OM4', display_name: 'OM-4' }
  assert.equal(feed(3000, [stanton, star, arccorp], { quantum: 'QUANTUM_TRAVEL_STATE_TRAVELING', destination: om4, remaining_distance_m: 450000 }), undefined)
  assert.equal(feed(3500, [stanton, star, arccorp], { quantum: 'QUANTUM_TRAVEL_STATE_IDLE' }), undefined)

  // Subtitle uses current planet + system context
  const formatted = titleText(om1, 'en', [stanton, star, arccorp])
  assert.equal(formatted.title, 'OM-1')
  assert.equal(formatted.subtitle, 'ARCCORP | STANTON SYSTEM')
})
