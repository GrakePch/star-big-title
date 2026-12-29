const grpc = require('@grpc/grpc-js')
const loader = require('@grpc/proto-loader')
const path = require('node:path')

const sdk = path.resolve(__dirname, '../sdk')
const definition = loader.loadSync('sc/game/telemetry/v1/api.proto', {
  includeDirs: [sdk], keepCase: true, longs: String, enums: String, defaults: true,
})
const { GameTelemetryService } = grpc.loadPackageDefinition(definition).sc.game.telemetry.v1

function place(value) {
  return value ? { id: value.id, display_name: value.display_name } : null
}

function projectVehicle(ship) {
  if (!ship) return null
  const fl = ship.flight || {}
  const st = fl.state || {}
  const cfg = fl.settings || {}
  const ins = fl.instruments || {}
  const qt = ship.quantum_travel || null
  return {
    name: ship.name || '',
    class_name: ship.class_name || '',
    manufacturer: ship.manufacturer || '',
    type: ship.type || null,
    health: typeof ship.health === 'number' ? ship.health : null,
    master_mode: ship.master_mode || null,
    power: ship.power || null,
    annunciators: ship.annunciators || null,
    shields: ship.shields ? {
      level: ship.shields.level,
      faces: Array.isArray(ship.shields.faces) ? ship.shields.faces : [],
    } : null,
    quantum_travel: qt ? {
      state: qt.state || null,
      active: qt.state === 'QUANTUM_TRAVEL_STATE_TRAVELING',
      spool_ratio: qt.spool_ratio ?? 0,
      calibration_ratio: qt.calibration_ratio ?? 0,
      destination: place(qt.destination),
      eta_seconds: qt.eta_seconds ?? null,
    } : null,
    flight: {
      is_landed: Boolean(st.is_landed),
      gear: st.gear ?? null,
      vtol: st.vtol ?? null,
      ifcs_coupled: cfg.ifcs_coupled || null,
      ifcs_cruise_mode: cfg.ifcs_cruise_mode || null,
      ifcs_g_safe: cfg.ifcs_g_safe || null,
      speed: typeof ins.speed === 'number' ? ins.speed : null,
      heading: typeof ins.heading === 'number' ? ins.heading : null,
      altitude: typeof ins.altitude === 'number' ? ins.altitude : null,
      radar_altitude: typeof ins.radar_altitude === 'number' ? ins.radar_altitude : null,
      vsi: typeof ins.vertical_speed_indicator === 'number' ? ins.vertical_speed_indicator : null,
      hydrogen_fuel: typeof ins.hydrogen_fuel === 'number' ? ins.hydrogen_fuel : null,
      quantum_fuel: typeof ins.quantum_fuel === 'number' ? ins.quantum_fuel : null,
      boost: ins.boost || null,
      in_quantum: qt?.state === 'QUANTUM_TRAVEL_STATE_TRAVELING',
    },
  }
}

function axisMag(axis) {
  if (!axis) return 0
  return Math.max(Number(axis.resistance) || 0, Number(axis.damping) || 0)
}
function axesMax(axes) {
  if (!axes) return 0
  return Math.max(axisMag(axes.x), axisMag(axes.y), axisMag(axes.z))
}

function project(raw) {
  const actor = raw.actor?.state
  const loc = actor?.location
  const ship = raw.vehicle?.state
  const qt = ship?.quantum_travel
  const ffb = raw.force_feedback
  const wpns = raw.weapons?.settings
  return {
    sequence: raw.header?.sequence ?? null,
    game_time_unix_ms: raw.header?.game_time_unix_ms ?? null,
    game: raw.game?.state ?? null,
    menu: raw.game?.menu_open ?? null,
    locomotion: actor?.locomotion ?? null,
    availability: !raw.actor ? 'NO_ACTOR' : !actor ? 'NO_STATE' : !loc ? 'NO_LOCATION'
      : loc.hierarchy.length ? 'KNOWN' : 'EMPTY',
    hierarchy: loc?.hierarchy.map(place) ?? null,
    quantum: qt?.state ?? null,
    destination: place(qt?.destination),
    eta_s: qt?.eta_seconds ?? null,
    speed_m_s: ship?.flight?.instruments?.speed ?? null,
    game_events: raw.events?.events.map(event => event.type) ?? [],
    vehicle: projectVehicle(ship),
    force_feedback: ffb
      ? {
          angular: axesMax(ffb.angular),
          linear: axesMax(ffb.linear),
          gunfire: typeof ffb.gunfire === 'number' ? ffb.gunfire : 0,
        }
      : null,
    weapons: wpns
      ? { gimbals_locked: Boolean(wpns.gimbals_locked) }
      : null,
  }
}

module.exports = { grpc, GameTelemetryService, project, place }
