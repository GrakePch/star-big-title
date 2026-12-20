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

// Only forward fields used for arrival detection and stream health.
function project(raw) {
  const actor = raw.actor?.state
  const loc = actor?.location
  const ship = raw.vehicle?.state
  const qt = ship?.quantum_travel
  return {
    sequence: raw.header?.sequence ?? null,
    game_time_unix_ms: raw.header?.game_time_unix_ms ?? null,
    game: raw.game?.state ?? null, menu: raw.game?.menu_open ?? null,
    availability: !raw.actor ? 'NO_ACTOR' : !actor ? 'NO_STATE' : !loc ? 'NO_LOCATION'
      : loc.hierarchy.length ? 'KNOWN' : 'EMPTY',
    hierarchy: loc?.hierarchy.map(place) ?? null,
    quantum: qt?.state ?? null,
    destination: place(qt?.destination),
    eta_s: qt?.eta_seconds ?? null,
    speed_m_s: ship?.flight?.instruments?.speed ?? null,
    game_events: raw.events?.events.map(event => event.type) ?? [],
  }
}

module.exports = { grpc, GameTelemetryService, project, place }
