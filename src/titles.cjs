const locations = require('./data/locations.json')
const titleOptions = require('./title-options.cjs')
const STABLE_MS = 500
const EXIT_TIMEOUT_MS = 30000
const EXIT_SPEED = 500
const clean = value => (value || '').trim().replace(/\s+/g, ' ')
const isSystem = id => /SolarSystem$/i.test(id)
const isGateway = place => /^RR_JP_/i.test(place.id) || /\bGateway$/i.test(clean(place.display_name))
const isOrbitalMarker = place => Boolean(place && (/^OM[-_\s]?[1-6]\b/i.test(clean(place.display_name)) || /\bOM[-_]?[1-6]\b/i.test(place.id || '') || /Orbital\s*Marker/i.test(clean(place.display_name))))

function titleText(place, language = 'both', hierarchy = null) {
  const entry = Object.hasOwn(locations, place.id) ? locations[place.id] : null
  const primary = entry ? (language === 'zh' ? entry.zh : entry.en) : place.display_name
  let subtitle = entry && language === 'both' ? clean(entry.zh) : ''
  let segments
  if (isOrbitalMarker(place) && Array.isArray(hierarchy) && hierarchy.length) {
    const ctx = hierarchy
      .filter(h => h && clean(h.display_name) && !/Star$/i.test(h.id || ''))
      .map(h => clean(h.display_name).toUpperCase())
      .reverse()
    if (ctx.length) {
      subtitle = ctx.join(' | ')
      segments = ctx
    }
  }
  const out = {
    title: clean(primary).toUpperCase(),
    subtitle,
    key: entry?.key ?? null,
  }
  if (segments) out.segments = segments
  return out
}

class ArrivalDetector {
  constructor(cooldownSeconds = titleOptions.cooldownSeconds.default) {
    this.cooldownSeconds = cooldownSeconds
    this.recent = new Map()
  }

  coolingDown(id, now) {
    return now - (this.recent.get(id) ?? -Infinity) < this.cooldownSeconds * 1000
  }

  announce(place, now) {
    if (this.coolingDown(place.id, now)) return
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

  trackExit(frame, ids, now, announce) {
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
    if (!expired && announce) return this.announce(system, now)
  }

  next(frame, now, announce = true) {
    // Only uninterrupted frames can confirm a candidate or release a deferred title.
    const previous = this.pending
    const deferred = this.deferred
    this.pending = null
    this.deferred = false
    if (frame.game !== 'GAME_STATE_IN_GAME' || frame.availability === 'NO_ACTOR' ||
        frame.game_events?.some(k => /_ACTOR_(DEAD|RESPAWN|SPAWN)$/.test(k))) {
      this.current = null
      this.jump = this.exit = this.qtOm = null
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
      return this.trackExit(frame, ids, now, announce)
    }
    this.jump = null
    if (frame.quantum === 'QUANTUM_TRAVEL_STATE_TRAVELING' && isOrbitalMarker(frame.destination) && clean(frame.destination.display_name)) {
      this.qtOm = {
        place: { id: frame.destination.id, display_name: clean(frame.destination.display_name) },
        remaining: typeof frame.remaining_distance_m === 'number' ? frame.remaining_distance_m : null,
      }
    }
    if (!this.current || frame.menu) {
      if (frame.menu) this.qtOm = null
      this.current = ids
      if (!this.atExit(path)) this.exit = null
      return
    }
    const place = path.at(-1)
    if (!clean(place.display_name)) return
    const samePrefix = ids.every((x, i) => x === this.current[i])
    const checkOmExit = () => {
      if (!this.qtOm || frame.quantum === 'QUANTUM_TRAVEL_STATE_TRAVELING') return
      const om = this.qtOm
      this.qtOm = null
      const finished = frame.quantum === 'QUANTUM_TRAVEL_STATE_COOLDOWN' || om.remaining === null || om.remaining <= 150000
      if (finished && announce) return this.announce(om.place, now)
    }
    if (samePrefix && ids.length === this.current.length) {
      if (!deferred) return checkOmExit()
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
      if (samePrefix) return checkOmExit()
    }
    // A destination can already be stable before the drive reports arrival.
    if (frame.quantum === 'QUANTUM_TRAVEL_STATE_TRAVELING') {
      this.deferred = true
      return
    }
    this.qtOm = null
    if (announce) return this.announce(place, now)
  }
}

module.exports = { ArrivalDetector, titleText }
