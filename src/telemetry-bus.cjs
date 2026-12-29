const { EventEmitter } = require('node:events')

class TelemetryBus extends EventEmitter {
  constructor() {
    super()
    this.latest = null
  }

  publish(frame, first = false) {
    this.latest = frame
    this.emit('frame', frame, first)
  }

  publishArrival(place, hierarchy) {
    this.emit('arrival', { place, hierarchy })
  }

  onFrame(listener) {
    this.on('frame', listener)
    return () => this.off('frame', listener)
  }

  onArrival(listener) {
    this.on('arrival', listener)
    return () => this.off('arrival', listener)
  }

  reset() {
    this.latest = null
    this.emit('reset')
  }
}

module.exports = { TelemetryBus }
