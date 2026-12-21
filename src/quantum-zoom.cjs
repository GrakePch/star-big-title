// Keep the ramp and fade at one fifth of the original 60 fps reference.
const SPEED_MULTIPLIER = 5
const RAMP_MS = 110 * 1000 / (60 * SPEED_MULTIPLIER)
const FADE_MS = 27 * 1000 / (60 * SPEED_MULTIPLIER)
const TRAVELING = 'QUANTUM_TRAVEL_STATE_TRAVELING'

class QuantumZoom {
  constructor(overlay) {
    this.overlay = overlay
  }

  cancel() {
    if (this.active) this.overlay.hideAutomatic()
    this.active = null
  }

  // Run after ArrivalDetector.next. Only the detector can commit a cooldown.
  // Return true when this frame's automatic display has already been handled.
  update(frame, arrival, detector, prefs, now) {
    // A completed zoom can precede the stable location by several seconds.
    // A gap in the telemetry or disabling future zooms cannot undo that display.
    if (!detector.current || detector.jump || frame.quantum === TRAVELING) this.expected = null
    if (this.expected) return this.consumeArrival(arrival,detector,now)
    if (!prefs.quantumZoom || frame.menu || !detector.current || detector.jump ||
        !frame.hierarchy?.length || frame.hierarchy.some(p => !p.id)) {
      this.cancel()
      return false
    }
    const gameMs = Number(frame.game_time_unix_ms)
    if (!Number.isSafeInteger(gameMs) || gameMs <= 0) {
      this.cancel()
      return false
    }
    if (frame.quantum !== TRAVELING) {
      if (!this.active) return false
      // Normal exits can skip the zero-ETA sample. Finish the pending title
      // even if its renderer has not acknowledged the last frame yet.
      const exited = frame.quantum === 'QUANTUM_TRAVEL_STATE_IDLE' ||
        frame.quantum === 'QUANTUM_TRAVEL_STATE_COOLDOWN'
      if (!exited || this.active.end - gameMs > 350 || !this.overlay.syncZoom(0)) {
        this.cancel()
        return false
      }
      this.expected = { id:this.active.id, at:now }
      this.active = null
      return this.consumeArrival(arrival,detector,now)
    }

    const { destination, eta_s } = frame
    const eta = Math.round(eta_s * 1000)
    const valid = Number.isFinite(eta_s) && eta >= 0 && destination?.id && destination.display_name?.trim()
    if (this.active) {
      const { id, end, lastGameMs } = this.active
      // ETA can disappear a frame or two before the drive switches to idle.
      const coast = eta_s == null && end - gameMs <= 350
      if ((!valid && !coast) || (destination?.id && destination.id !== id) ||
          gameMs < lastGameMs || (valid && gameMs + eta > end + 300) ||
          detector.coolingDown(this.active.id,now)) {
        this.cancel()
        return false
      }
      if (gameMs === lastGameMs) return true
      this.active.lastGameMs = gameMs
      // A plan normally stays constant to within one millisecond of rounding.
      if (valid && Math.abs(gameMs + eta - end) > 1) this.active.end = gameMs + eta
      // The rounded ETA can reach zero before the game reports the exit.
      this.overlay.syncZoom(Math.max(1,this.active.end - gameMs))
      return true
    }
    // A late or missing target falls back to the ordinary stable arrival.
    if (!valid || eta > RAMP_MS || eta < RAMP_MS - FADE_MS ||
        detector.coolingDown(destination.id,now) ||
        (detector.current.at(-1) === destination.id && !detector.deferred)) return false
    if (!this.overlay.startZoom(destination,prefs.mode,eta)) return false
    this.active = { id:destination.id, end:gameMs + eta, lastGameMs:gameMs }
    return true
  }

  consumeArrival(arrival, detector, now) {
    // Match only this target, even if its parent appears first.
    const expired = now - this.expected.at >= Math.max(5000,detector.cooldownSeconds * 1000)
    const match = arrival?.id === this.expected.id
    if (expired || match) this.expected = null
    return match && !expired
  }
}

module.exports = { QuantumZoom, RAMP_MS, FADE_MS }
