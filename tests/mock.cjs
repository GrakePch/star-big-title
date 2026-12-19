const { grpc, GameTelemetryService } = require('../src/telemetry.cjs')
const pass = 'test-only-SECRET'

async function serve(onStream, port = 0) {
  const server = new grpc.Server()
  server.addService(GameTelemetryService.service, {
    telemetryStream(call) {
      if (call.metadata.get('authorization')[0] !== 'Bearer ' + pass) {
        return call.emit('error', { code: grpc.status.UNAUTHENTICATED, details: 'denied' })
      }
      onStream(call)
    },
  })
  const bound = await new Promise((resolve, reject) => server.bindAsync(
    '127.0.0.1:' + port, grpc.ServerCredentials.createInsecure(), (err, p) => err ? reject(err) : resolve(p)))
  return { address: '127.0.0.1:' + bound, close: () => server.forceShutdown() }
}

function frame(sequence, names, state = 2) {
  const hierarchy = names?.map(n => ({ id: 'mock_' + n, display_name: n }))
  return {
    header: { sequence: String(sequence), game_time_unix_ms: String(1800000000000 + sequence * 50) },
    game: { state: 3 },
    actor: { state: { player_name: 'PRIVATE_HANDLE', locomotion: 3, location: hierarchy && {
      hierarchy, jurisdiction: { id:'juris', display_name:'UEE' }, armistice_zone:true,
    } } },
    vehicle: { state: { flight:{ instruments:{ speed: 192.75, altitude: 4837 } },
      quantum_travel: { state, ...(state === 4 ? {
        destination:{ id:'mock_Hurston', display_name:'Hurston' }, eta_seconds: 2, remaining_distance_m:12345,
      } : {}) } } },
  }
}
module.exports = { serve, pass, frame }
