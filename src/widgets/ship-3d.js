import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

const SKIP_MAT_RE = /decal|rtt_text|_text_|graphic|stencil|warnin|vent_alpha|_alpha_\d|(^|_)pom(_|$)/i
const SKIP_NODE_RE = /decal|stencil|serial|sponsor|nameplate|_text|screen_|rtt_|glow|light_?beam|lens_flare|physicsgrid|physics_?proxy|collision|nodraw|occluder|trigger/i
const GEAR_NODE_RE = /^(hardpoint|helper)_(landing_?gear|lg_)|landing_?gear\w*\.?c(df|ga)(_\d+)?$/i

const DEG = Math.PI / 180

function softClamp(value, maxVal) {
  if (!maxVal) return 0
  return maxVal * Math.tanh(value / maxVal)
}

const HOLO_VERT = `
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    vY = (modelMatrix * vec4(position, 1.0)).y;
    gl_Position = projectionMatrix * mv;
  }
`

const HOLO_FRAG = `
  uniform vec3 uColor;
  uniform float uBase;
  uniform float uRim;
  uniform float uPow;
  uniform float uAlpha;
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  varying float vY;
  void main() {
    float fres = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    float rim = pow(clamp(fres, 0.0, 1.0), uPow);
    float scan = 0.88 + 0.12 * sin(vY * 90.0 - uTime * 2.4);
    vec3 col = uColor * (uBase + rim * uRim) * scan;
    float a = clamp((uBase + rim * 1.15) * uAlpha * scan, 0.0, 1.0);
    gl_FragColor = vec4(col, a);
  }
`

function createHoloMaterial(hex, base, rim, pow, alpha) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hex) },
      uBase: { value: base },
      uRim: { value: rim },
      uPow: { value: pow },
      uAlpha: { value: alpha },
      uTime: { value: 0 },
    },
    vertexShader: HOLO_VERT,
    fragmentShader: HOLO_FRAG,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  })
}

function disposeObject(root) {
  if (!root) return
  root.traverse(obj => {
    if (obj.geometry && !obj.geometry.userData?.shared) obj.geometry.dispose()
  })
}

export class TopDownShip3D {
  constructor(container, opts = {}) {
    this.container = container
    this.maxRollDeg = opts.maxRollDeg ?? 12
    this.maxYawDeg = opts.maxYawDeg ?? 10
    this.maxPitchDeg = opts.maxPitchDeg ?? 10

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' })
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    this.container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40)
    this.camera.position.set(0, 5.2, 0.001)
    this.camera.up.set(0, 0, -1)
    this.camera.lookAt(0, 0, 0)

    this.pivot = new THREE.Group()
    this.scene.add(this.pivot)

    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide })
    this.holoMat = createHoloMaterial(0x38bdf8, 0.06, 2.4, 1.5, 0.72)
    this.glassMat = createHoloMaterial(0x7dd3fc, 0.08, 1.6, 1.8, 0.55)
    this.wireMat = new THREE.LineBasicMaterial({ color: 0x60c8ff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })

    this.loader = new GLTFLoader()
    this.loader.setMeshoptDecoder(MeshoptDecoder)

    this.cache = new Map()
    this.model = null
    this.gearParts = []
    this.gearUp = null
    this.activeSlug = ''
    this.hasModel = false
    this.motion = null
    this.springs = {}
    this.lastTime = 0
    this.raf = 0

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth || 100)
    const h = Math.max(1, this.container.clientHeight || 100)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.kick()
  }

  setAccentColor(hex) {
    this.customAccentHex = hex || null
    this.setHull(this.lastHullRatio ?? null)
  }

  setHull(ratio) {
    this.lastHullRatio = ratio
    let holoHex = this.customAccentHex ? new THREE.Color(this.customAccentHex).getHex() : 0x38bdf8
    let wireHex = this.customAccentHex ? new THREE.Color(this.customAccentHex).offsetHSL(0, 0, 0.08).getHex() : 0x60c8ff
    if (typeof ratio === 'number') {
      if (ratio < 0.3) { holoHex = 0xef6461; wireHex = 0xff7b78 }
      else if (ratio < 0.6) { holoHex = 0xe2a44b; wireHex = 0xf4be6c }
    }
    this.holoMat.uniforms.uColor.value.setHex(holoHex)
    this.wireMat.color.setHex(wireHex)
    this.kick()
  }

  setGear(isUp) {
    if (isUp === this.gearUp) return
    this.gearUp = isUp
    for (const part of this.gearParts) part.visible = !isUp
    this.kick()
  }

  updateMotion(flight) {
    const now = performance.now()
    if (!flight) { this.motion = null; return }
    const m = this.motion || (this.motion = {
      hdg: flight.heading, hdgAt: now, turnRaw: 0, turnAt: 0,
      spPrev: flight.speed, spAt: now, accSm: 0, accAt: 0, climbRaw: 0, fwd: 0, still: true,
    })
    if (typeof flight.heading === 'number' && typeof m.hdg === 'number' && flight.heading !== m.hdg) {
      const dh = ((flight.heading - m.hdg + 540) % 360) - 180
      const dt = (now - m.hdgAt) / 1000
      if (dt > 0.025 && dt < 3) { m.turnRaw = dh / dt; m.turnAt = now }
      m.hdgAt = now
    }
    if (typeof flight.heading === 'number') m.hdg = flight.heading
    const sp = Math.max(0, Number(flight.speed) || 0)
    const vsi = Number(flight.vsi) || 0
    const horiz = Math.sqrt(Math.max(0, sp * sp - vsi * vsi))
    m.climbRaw = sp > 4 ? Math.atan2(vsi, Math.max(1, horiz)) : 0
    const fwdRaw = Math.max(0, Math.min(1, (horiz - 12) / 50))
    m.fwd = fwdRaw * fwdRaw * (3 - 2 * fwdRaw)
    if (typeof m.spPrev === 'number' && sp !== m.spPrev) {
      const dt = (now - m.spAt) / 1000
      if (dt > 0.025 && dt < 3) {
        m.accSm = (m.accSm || 0) * 0.72 + ((sp - m.spPrev) / dt) * 0.28
        m.accAt = now
      }
      m.spAt = now
    }
    m.spPrev = sp
    const gearDown = typeof flight.gear === 'string' && /DEPLOYED|DEPLOYING/i.test(flight.gear)
    this.setGear(!gearDown)
    m.still = (Boolean(flight.is_landed) || gearDown) && sp < 2 && (now - m.turnAt) > 1200
    m.directRollDeg = typeof flight.roll_deg === 'number' ? flight.roll_deg : null
    m.directYawDeg = typeof flight.yaw_deg === 'number' ? flight.yaw_deg : null
    m.directPitchDeg = typeof flight.pitch_deg === 'number' ? flight.pitch_deg : null
    this.kick()
  }

  stepSpring(key, target, dt, omega = 4.2, zeta = 0.88) {
    const s = this.springs[key] || (this.springs[key] = { x: 0, v: 0 })
    let rem = dt
    while (rem > 1e-4) {
      const h = Math.min(0.02, rem)
      s.v += (omega * omega * (target - s.x) - 2 * zeta * omega * s.v) * h
      s.x += s.v * h
      rem -= h
    }
    return s.x
  }

  async loadGlbBytes(buffer, slug) {
    if (!buffer) return false
    if (MeshoptDecoder.ready) await MeshoptDecoder.ready
    const key = slug || 'custom'
    this.activeSlug = key
    let baseScene = this.cache.get(key)
    if (!baseScene) {
      const arrayBuf = buffer instanceof ArrayBuffer
        ? buffer
        : buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
      const gltf = await this.loader.parseAsync(arrayBuf, '')
      gltf.scene.traverse(obj => { if (obj.geometry) obj.geometry.userData.shared = true })
      baseScene = gltf.scene
      this.cache.set(key, baseScene)
      if (this.cache.size > 4) {
        const oldestKey = this.cache.keys().next().value
        if (oldestKey !== key) {
          const oldScene = this.cache.get(oldestKey)
          this.cache.delete(oldestKey)
          oldScene?.traverse(o => { if (o.geometry) o.geometry.dispose() })
        }
      }
    }
    if (this.activeSlug !== key) return false
    this.clearModel()
    this.model = this.prepareModel(baseScene.clone(true))
    this.pivot.add(this.model)
    this.hasModel = true
    this.springs = {}
    this.kick()
    return true
  }

  prepareModel(root) {
    const meshes = []
    root.traverse(node => {
      if (!node.isMesh) return
      if (SKIP_NODE_RE.test(node.name || '') || (node.parent && SKIP_NODE_RE.test(node.parent.name || ''))) {
        node.visible = false; return
      }
      if (node.material && SKIP_MAT_RE.test(node.material.name || '') && !/internal_pom|internal_structure/i.test(node.material.name || '')) {
        node.visible = false; return
      }
      meshes.push(node)
    })
    for (const mesh of meshes) {
      const isGlass = Boolean(mesh.material?.userData?.glass)
      if (mesh.material) mesh.material.dispose()
      mesh.material = this.depthMat
      mesh.renderOrder = 0
      const holoOverlay = new THREE.Mesh(mesh.geometry, isGlass ? this.glassMat : this.holoMat)
      holoOverlay.renderOrder = isGlass ? 2 : 1
      mesh.add(holoOverlay)
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), this.wireMat)
      edges.renderOrder = 3
      mesh.add(edges)
    }
    this.gearParts = []
    root.traverse(node => { if (GEAR_NODE_RE.test(node.name || '')) this.gearParts.push(node) })
    if (this.gearUp !== null) for (const part of this.gearParts) part.visible = !this.gearUp
    root.updateMatrixWorld(true)

    const xs = [], ys = [], zs = []
    const v = new THREE.Vector3()
    for (const mesh of meshes) {
      const pos = mesh.geometry?.attributes?.position
      if (!pos) continue
      const idx = mesh.geometry.index
      const count = idx ? idx.count : pos.count
      const step = Math.max(1, Math.floor(count / 2400))
      for (let i = 0; i < count; i += step) {
        v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrixWorld)
        xs.push(v.x); ys.push(v.y); zs.push(v.z)
      }
    }
    const wrapper = new THREE.Group()
    if (xs.length > 0) {
      xs.sort((a, b) => a - b); ys.sort((a, b) => a - b); zs.sort((a, b) => a - b)
      const lo = arr => arr[Math.floor(arr.length * 0.005)]
      const hi = arr => arr[Math.min(arr.length - 1, Math.ceil(arr.length * 0.995))]
      const box = new THREE.Box3(new THREE.Vector3(lo(xs), lo(ys), lo(zs)), new THREE.Vector3(hi(xs), hi(ys), hi(zs)))
      const size = box.getSize(new THREE.Vector3())
      const center = box.getCenter(new THREE.Vector3())
      root.position.sub(center)
      wrapper.scale.setScalar(2.22 / (Math.hypot(size.x, size.y, size.z) || 1))
    }
    wrapper.add(root)
    return wrapper
  }

  clearModel() {
    if (this.model) { this.pivot.remove(this.model); disposeObject(this.model); this.model = null }
    this.hasModel = false
    this.gearParts = []
  }

  kick() { if (!this.raf) this.raf = requestAnimationFrame(ts => this.renderFrame(ts)) }

  renderFrame(ts) {
    this.raf = 0
    if (document.hidden || !this.hasModel || !this.model) return
    const dt = Math.min(0.08, (ts - (this.lastTime || ts)) / 1000)
    this.lastTime = ts
    const now = performance.now()
    const m = this.motion
    let targetRoll = 0, targetYaw = 0, targetPitch = 0
    if (m && !m.still) {
      if (m.directRollDeg !== null || m.directYawDeg !== null || m.directPitchDeg !== null) {
        targetRoll = softClamp(m.directRollDeg || 0, this.maxRollDeg) * DEG
        targetYaw = softClamp(m.directYawDeg || 0, this.maxYawDeg) * DEG
        targetPitch = softClamp(m.directPitchDeg || 0, this.maxPitchDeg) * DEG
      } else {
        const turnFade = Math.max(0, Math.min(1, 1.0 - (now - (m.turnAt || 0)) / 1000))
        const turnRate = (m.turnRaw || 0) * turnFade
        targetRoll = softClamp(turnRate * 0.28, this.maxRollDeg) * DEG
        targetYaw = softClamp(turnRate * 0.20, this.maxYawDeg) * DEG
        const accFade = Math.max(0, Math.min(1, 1.2 - (now - (m.accAt || 0)) / 1000))
        const accPitchDeg = softClamp(((m.accSm || 0) * accFade) * 0.14, 4.5)
        const climbPitchDeg = (m.climbRaw / DEG) * (0.35 + 0.65 * m.fwd) * 0.35
        targetPitch = softClamp(climbPitchDeg + accPitchDeg, this.maxPitchDeg) * DEG
      }
    }
    const roll = this.stepSpring('roll', targetRoll, dt, 4.2, 0.86)
    const yaw = this.stepSpring('yaw', targetYaw, dt, 3.8, 0.88)
    const pitch = this.stepSpring('pitch', targetPitch, dt, 3.8, 0.88)
    this.model.rotation.set(pitch, -yaw, -roll, 'YXZ')
    this.holoMat.uniforms.uTime.value = ts / 1000
    this.glassMat.uniforms.uTime.value = ts / 1000
    this.renderer.render(this.scene, this.camera)
    this.raf = requestAnimationFrame(t => this.renderFrame(t))
  }
}

window.TopDownShip3D = TopDownShip3D
