const locations = require('./data/locations.json')
const titleOptions = require('./title-options.cjs')
const STABLE_MS = 500
const EXIT_TIMEOUT_MS = 30000
const EXIT_SPEED = 500
const clean = value => (value || '').trim().replace(/\s+/g, ' ')
const isSystem = id => /SolarSystem$/i.test(id)
const isGateway = place => /^RR_JP_/i.test(place.id) || /\bGateway$/i.test(clean(place.display_name))

function titleText(place, language = 'both') {
  const name = clean(place.display_name)
  const entry = Object.hasOwn(locations, place.id) ? locations[place.id] : null
  // The DataCore snapshot can be older than the game. Never guess by a similar name.
  const match = entry && [entry.en, entry.zh].some(label =>
    clean(label).toLowerCase() === name.toLowerCase())
  let primary = match ? (language === 'zh' ? entry.zh : entry.en) : name
  if (isSystem(place.id)) primary = primary.replace(/\s+System$/i, '')
  return {
    title: clean(primary).toUpperCase(),
    subtitle: match && language === 'both' ? clean(entry.zh) : '',
    key: match ? entry.key : null,
  }
}

class ArrivalDetector {
  constructor(cooldownSeconds = titleOptions.cooldownSeconds.default) {
    this.cooldownSeconds = cooldownSeconds
    this.recent = new Map()
  }

  announce(place, now) {
    if (now - (this.recent.get(place.id) ?? -Infinity) < this.cooldownSeconds * 1000) return
    this.recent.set(place.id, now)
    return place
  }

  atExit(path) {
    if (!this.exit || this.exit.system.id !== path[0].id) return false
    const leaf = path.at(-1)
    return path.length === 1 || /Star$/i.test(leaf.id) ||
      (isGateway(leaf) && (!this.exit.gateway || this.exit.gateway === leaf.id))
  }

  replayPlace(path) {
    if (!path?.length) return
    if (this.atExit(path) && clean(this.exit.system.display_name)) return this.exit.system
    return path.findLast(place => place.display_name?.trim())
  }

  trackExit(frame, ids, now) {
    const system = frame.hierarchy[0]
    if (this.jump?.id !== system.id) {
      this.jump = { id:system.id, start:now, fast:0 }
    }
    const jump = this.jump
    const speed = frame.speed_m_s
    const fast = !frame.menu && frame.quantum !== 'QUANTUM_TRAVEL_STATE_TRAVELING' &&
      Number.isFinite(speed) && speed > EXIT_SPEED && speed < 1e30
    jump.fast = fast ? jump.fast + 1 : 0
    const elapsed = now - jump.start
    const expired = elapsed >= EXIT_TIMEOUT_MS
    if (!expired && (elapsed < STABLE_MS || jump.fast < 2 || !clean(system.display_name))) return

    // Consume the arrival hierarchy even on timeout. Never backfill the gateway.
    this.current = ids
    this.jump = null
    this.exit = { system, gateway:frame.hierarchy.find(isGateway)?.id }
    if (!expired) return this.announce(system, now)
  }

  next(frame, now) {
    // Only uninterrupted frames can confirm a candidate or release a deferred title.
    const previous = this.pending
    const deferred = this.deferred
    this.pending = null
    this.deferred = false
    if (frame.game !== 'GAME_STATE_IN_GAME' || frame.availability === 'NO_ACTOR' ||
        frame.game_events?.some(k => /_ACTOR_(DEAD|RESPAWN|SPAWN)$/.test(k))) {
      this.current = null
      this.jump = this.exit = null
      return
    }
    const path = frame.hierarchy
    if (!path?.length || path.some(p => !p.id)) {
      if (this.jump) this.jump.fast = 0
      return
    }
    const ids = path.map(p => p.id)
    // The system changes inside the tunnel. Keep the origin until exit so a
    // transient switch back to it simply cancels the candidate.
    const origin = this.current?.[0]
    if (origin !== ids[0] && isSystem(origin) && isSystem(ids[0])) {
      return this.trackExit(frame, ids, now)
    }
    this.jump = null
    if (!this.current || frame.menu) {
      this.current = ids
      if (!this.atExit(path)) this.exit = null
      return
    }
    const place = path.at(-1)
    if (!clean(place.display_name)) return
    const samePrefix = ids.every((x, i) => x === this.current[i])
    if (samePrefix && ids.length === this.current.length) {
      if (!deferred) return
    } else {
      // Even in quantum, stable retreats change the baseline for the next arrival.
      const key = JSON.stringify(ids)
      const since = previous?.key === key ? previous.since : now
      if (now - since < STABLE_MS) {
        this.pending = { key, since }
        return
      }
      this.current = ids
      if (this.atExit(path)) {
        if (isGateway(place)) this.exit.gateway = place.id
        return
      }
      this.exit = null
      if (samePrefix) return
    }
    // A destination can already be stable before the drive reports arrival.
    if (frame.quantum === 'QUANTUM_TRAVEL_STATE_TRAVELING') {
      this.deferred = true
      return
    }
    return this.announce(place, now)
  }
}

module.exports = { ArrivalDetector, titleText }
