const { performance } = require('node:perf_hooks')
const { grpc, GameTelemetryService, project } = require('./telemetry.cjs')

function validPassphrase(value) {
  return typeof value === 'string' && /^[\x20-\x7e]{1,128}$/.test(value) && !!value.trim()
}

function subscribe(secret, { onFrame, onWaiting, onError, mapFrame = project },
  address = '127.0.0.1:2942', retryMs = 3000, watchdogMs = 10000) {
  let retry, closeStream, stopped = false
  function connect() {
    const client = new GameTelemetryService(address, grpc.credentials.createInsecure(),
      { 'grpc.enable_http_proxy': 0, 'grpc.enable_retries': 0 })
    const meta = new grpc.Metadata()
    meta.set('authorization', 'Bearer ' + secret)
    const stream = client.telemetryStream({}, meta)
    let lastSequence, closed = false, first = true
    let lastProgress = performance.now()
    const watchdog = setInterval(() => {
      if (performance.now() - lastProgress > watchdogMs) disconnected(null, 'stalled')
    }, Math.min(1000, watchdogMs))
    closeStream = () => {
      if (closed) return
      closed = true
      clearInterval(watchdog)
      stream.cancel()
      client.close()
    }
    function disconnected(code, reason) {
      if (closed) return
      closeStream()
      if (code === grpc.status.UNAUTHENTICATED || code === grpc.status.PERMISSION_DENIED) return onError('auth')
      if (code === grpc.status.UNIMPLEMENTED) return onError('unsupported')
      onWaiting(reason)
      if (!stopped) retry = setTimeout(connect, retryMs)
    }
    stream.on('error', error => disconnected(error.code, 'grpc ' + error.code))
    stream.on('end', () => disconnected(null, 'end'))
    stream.on('data', raw => {
      if (closed) return
      const sample = mapFrame(raw)
      if (sample.sequence == null || sample.sequence !== lastSequence) {
        lastSequence = sample.sequence
        lastProgress = performance.now()
      }
      onFrame(sample, first)
      first = false
    })
  }
  connect()
  return () => {
    stopped = true
    clearTimeout(retry)
    closeStream()
  }
}

module.exports = { subscribe, validPassphrase }
