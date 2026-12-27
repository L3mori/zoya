import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { AiPersonality, HatId, SkinId } from './config'
import { MAX_SEGMENTS, SNAKE_SCALE, skinById } from './config'
import { wrapAngle } from './math'
import { solid } from './textures'

const ROUND = new RoundedBoxGeometry(1, 1, 1, 2, 0.22)
const SPHERE = new THREE.SphereGeometry(1, 10, 8)
const HISTORY_CAP = 900
const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _c = new THREE.Color()
const _e = new THREE.Euler()

type Point = { x: number; z: number }

let nextId = 1

export class Snake {
  id = nextId++
  name: string
  isPlayer: boolean
  skin: SkinId
  alive = true
  x = 0
  z = 0
  heading = 0
  size = 10
  boosting = false
  invuln = 0
  chomp = 0
  rank = 99
  wander = Math.random() * Math.PI * 2
  think = 0
  personality: AiPersonality = 'hunter'
  isBoss = false
  asleep = false
  hat: HatId = 'none'
  hopY = 0
  hopVy = 0
  hopCooldown = 0
  telegraph = 0
  dash = 0
  chompBonus = 0
  fever = false
  shielded = false
  lookX = 0
  lookZ = 1
  body: Point[] = []
  group = new THREE.Group()
  tag: HTMLDivElement
  tagStamp = ''
  private histX = new Float32Array(HISTORY_CAP)
  private histZ = new Float32Array(HISTORY_CAP)
  private histStart = 0
  private histLen = 0
  private bodySlots: Point[] = Array.from({ length: MAX_SEGMENTS }, () => ({ x: 0, z: 0 }))
  private look = skinById('axolotl')
  private mesh: THREE.InstancedMesh
  private head: THREE.Group
  private extras: THREE.Group
  private crown: THREE.Mesh
  private mouth: THREE.Mesh
  private wingL: THREE.Mesh | null = null
  private wingR: THREE.Mesh | null = null
  private aura: THREE.Mesh
  private shadow: THREE.Mesh
  private bubble: THREE.Mesh
  private pupils: THREE.Mesh[] = []
  private materials: THREE.Material[] = []

  constructor(name: string, skin: SkinId, isPlayer: boolean) {
    this.name = name
    this.skin = skin
    this.look = skinById(skin)
    this.isPlayer = isPlayer
    const mat = solid(0xffffff)
    this.materials.push(mat)
    this.mesh = new THREE.InstancedMesh(ROUND, mat, MAX_SEGMENTS)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.group.add(this.mesh)

    this.head = new THREE.Group()
    const look = skinById(skin)
    const headMat = solid(look.head)
    this.materials.push(headMat)
    const headMesh = new THREE.Mesh(ROUND, headMat)
    headMesh.scale.setScalar(1.08)
    this.head.add(headMesh)

    const eyeWhite = solid(0xffffff)
    const pupil = solid(0x243044)
    const cheek = solid(0xff8fb8)
    this.materials.push(eyeWhite, pupil, cheek)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(SPHERE, eyeWhite)
      eye.scale.set(0.2, 0.22, 0.12)
      eye.position.set(side * 0.26, 0.18, 0.5)
      const dot = new THREE.Mesh(SPHERE, pupil)
      dot.scale.set(0.09, 0.11, 0.07)
      dot.position.set(side * 0.26, 0.18, 0.58)
      const blush = new THREE.Mesh(SPHERE, cheek)
      blush.scale.set(0.1, 0.06, 0.05)
      blush.position.set(side * 0.38, -0.02, 0.42)
      this.head.add(eye, dot, blush)
      this.pupils.push(dot)
    }

    this.mouth = new THREE.Mesh(ROUND, solid(0xff5f7a))
    this.materials.push(this.mouth.material as THREE.Material)
    this.mouth.scale.set(0.4, 0.1, 0.14)
    this.mouth.position.set(0, -0.2, 0.54)
    this.head.add(this.mouth)

    this.extras = new THREE.Group()
    this.head.add(this.extras)
    this.buildExtras()

    const crownMat = solid(0xffd24a)
    this.materials.push(crownMat)
    this.crown = new THREE.Mesh(ROUND, crownMat)
    this.crown.scale.set(0.62, 0.18, 0.62)
    this.crown.position.set(0, 0.7, 0)
    this.crown.visible = false
    this.head.add(this.crown)
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xffd0e4, transparent: true, opacity: 0.28 })
    this.materials.push(auraMat)
    this.aura = new THREE.Mesh(ROUND, auraMat)
    this.aura.scale.set(1.45, 0.16, 1.45)
    this.aura.position.set(0, -0.42, 0)
    this.aura.visible = false
    this.head.add(this.aura)
    this.group.add(this.head)

    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x243044, transparent: true, opacity: 0.18, depthWrite: false })
    this.materials.push(shadowMat)
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), shadowMat)
    this.shadow.rotation.x = -Math.PI / 2
    this.group.add(this.shadow)

    const bubbleMat = new THREE.MeshBasicMaterial({
      color: 0xb8f0ff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
    this.materials.push(bubbleMat)
    this.bubble = new THREE.Mesh(SPHERE, bubbleMat)
    this.bubble.visible = false
    this.group.add(this.bubble)

    this.tag = document.createElement('div')
    this.tag.className = 'snake-tag'
  }

  spawn(x: number, z: number, heading: number, size: number): void {
    this.alive = true
    this.x = x
    this.z = z
    this.heading = heading
    this.size = size
    this.boosting = false
    this.asleep = false
    this.invuln = this.isPlayer ? 3 : 1.2
    this.chomp = 0
    this.hopY = 0
    this.hopVy = 0
    this.hopCooldown = 0
    this.telegraph = 0
    this.dash = 0
    this.fever = false
    this.shielded = false
    this.lookX = x + Math.sin(heading) * 4
    this.lookZ = z + Math.cos(heading) * 4
    this.histStart = 0
    this.histLen = 0
    this.body.length = 0
    for (let i = 0; i < 24; i++) this.pushHistory(x, z - i * 0.14)
    this.group.visible = true
    this.tag.hidden = false
    this.tagStamp = ''
    this.rebuildBody()
  }

  get radius(): number {
    return (0.3 + Math.min(this.size, 40) * 0.004 + this.chompBonus * 0.7) * (this.isBoss ? 1.12 : 1)
  }

  get airborne(): boolean {
    return this.hopY > 0.35
  }

  launchHop(): boolean {
    if (this.hopY > 0.08 || this.hopCooldown > 0) return false
    this.hopVy = 9.2
    this.hopY = 0.08
    this.hopCooldown = 0.55
    return true
  }

  setAura(color: number | null): void {
    const mat = this.aura.material as THREE.MeshBasicMaterial
    if (color === null) {
      this.aura.visible = false
      return
    }
    mat.color.set(color)
    this.aura.visible = true
  }

  setLook(x: number, z: number): void {
    this.lookX = x
    this.lookZ = z
  }

  setHat(hat: HatId): void {
    this.hat = hat
    this.buildExtras()
  }

  get segmentCount(): number {
    return Math.max(6, Math.min(MAX_SEGMENTS, 6 + Math.floor(this.size * 0.72)))
  }

  grow(amount: number): void {
    this.size += amount
    this.chomp = 0.24
  }

  turnToward(target: number, dt: number, rate: number): void {
    const diff = wrapAngle(target - this.heading)
    const max = rate * dt
    this.heading += Math.max(-max, Math.min(max, diff))
  }

  update(dt: number, speed: number, arena: number, boostMult = 1.55, now = 0): void {
    if (!this.alive) return
    this.invuln = Math.max(0, this.invuln - dt)
    this.chomp = Math.max(0, this.chomp - dt)
    this.hopCooldown = Math.max(0, this.hopCooldown - dt)
    this.telegraph = Math.max(0, this.telegraph - dt)
    this.dash = Math.max(0, this.dash - dt)
    if (this.hopY > 0 || this.hopVy > 0) {
      this.hopVy -= 18 * dt
      this.hopY += this.hopVy * dt
      if (this.hopY <= 0) {
        this.hopY = 0
        this.hopVy = 0
      }
    }
    const boost = (this.boosting && this.size > 8) || this.dash > 0 ? boostMult : 1
    const step = this.asleep ? 0 : speed * boost * dt
    this.x += Math.sin(this.heading) * step
    this.z += Math.cos(this.heading) * step
    const limit = arena - 1.4
    if (this.x > limit || this.x < -limit || this.z > limit || this.z < -limit) {
      this.x = Math.max(-limit, Math.min(limit, this.x))
      this.z = Math.max(-limit, Math.min(limit, this.z))
      const inward = Math.atan2(-this.x, -this.z)
      this.turnToward(inward, dt, 6)
    }
    this.pushHistory(this.x, this.z)
    this.rebuildBody()
    this.syncVisual(now)
  }

  containsPoint(px: number, pz: number, pad: number): boolean {
    const r = this.radius + pad
    if ((px - this.x) ** 2 + (pz - this.z) ** 2 < r * r) return true
    for (const part of this.body) {
      if ((px - part.x) ** 2 + (pz - part.z) ** 2 < r * r) return true
    }
    return false
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group)
    this.tag.remove()
    this.mesh.dispose()
    for (const mat of this.materials) mat.dispose()
  }

  private pushHistory(x: number, z: number): void {
    if (this.histLen < HISTORY_CAP) {
      const i = (this.histStart + this.histLen) % HISTORY_CAP
      this.histX[i] = x
      this.histZ[i] = z
      this.histLen += 1
      return
    }
    this.histX[this.histStart] = x
    this.histZ[this.histStart] = z
    this.histStart = (this.histStart + 1) % HISTORY_CAP
  }

  private historyX(index: number): number {
    return this.histX[(this.histStart + index) % HISTORY_CAP]
  }

  private historyZ(index: number): number {
    return this.histZ[(this.histStart + index) % HISTORY_CAP]
  }

  private rebuildBody(): void {
    const count = this.segmentCount
    const spacing = (0.4 + Math.min(this.size, 36) * 0.0028) * (this.isBoss ? 1.08 : 1)
    this.body.length = 0
    let remaining = spacing
    let i = this.histLen - 1
    let cx = this.x
    let cz = this.z
    for (let s = 0; s < count; s++) {
      while (remaining > 0 && i > 0) {
        const dx = this.historyX(i - 1) - cx
        const dz = this.historyZ(i - 1) - cz
        const dist = Math.hypot(dx, dz)
        if (dist >= remaining) {
          const t = remaining / (dist || 1)
          cx += dx * t
          cz += dz * t
          remaining = 0
        } else {
          remaining -= dist
          cx = this.historyX(i - 1)
          cz = this.historyZ(i - 1)
          i -= 1
        }
      }
      const slot = this.bodySlots[s]
      slot.x = cx
      slot.z = cz
      this.body.push(slot)
      remaining = spacing
    }
  }

  private syncVisual(now: number): void {
    const look = this.look
    const scale = (0.48 + Math.min(this.size, 42) * 0.0046) * (SNAKE_SCALE / 0.66)
    const count = this.body.length
    this.mesh.count = count
    for (let i = 0; i < count; i++) {
      const part = this.body[i]
      const next = this.body[Math.max(0, i - 1)]
      const yaw = Math.atan2(next.x - part.x, next.z - part.z)
      const taper = 1 - (i / Math.max(1, count - 1)) * 0.46
      _p.set(part.x, scale * 0.52 * taper + this.hopY, part.z)
      _e.set(0, yaw, 0)
      _q.setFromEuler(_e)
      const pulse = this.isPlayer && this.invuln > 0 && Math.sin(now / 70) > 0 ? 0.82 : 1
      const bodyScale = scale * taper * pulse
      _s.set(bodyScale, bodyScale * 0.92, bodyScale)
      _m.compose(_p, _q, _s)
      this.mesh.setMatrixAt(i, _m)
      this.mesh.setColorAt(i, this.segmentColor(i, look.body, look.accent, now))
    }
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true

    const chomp = this.chomp > 0 ? this.chomp / 0.24 : 0
    this.head.position.set(this.x, scale * 0.6 + this.hopY, this.z)
    this.head.rotation.y = this.heading
    const glow = this.telegraph > 0 ? 1.18 + Math.sin(now / 50) * 0.08 : 1
    const headScale = scale * 1.14 * glow * (this.isBoss ? 1.16 : 1)
    this.head.scale.set(headScale * (1 + chomp * 0.12), headScale * (1 - chomp * 0.16), headScale * (1 + chomp * 0.1))
    this.mouth.scale.y = this.chomp > 0 ? 0.26 : 0.1
    this.crown.visible = this.rank === 1 || this.isBoss
    this.aura.rotation.y += 0.04
    this.aura.visible = this.aura.visible && this.alive
    this.group.visible = this.alive
    this.shadow.position.set(this.x, 0.03, this.z)
    this.shadow.scale.setScalar(scale * (1.15 + Math.min(this.size, 30) * 0.01))
    this.bubble.visible = this.shielded && this.alive
    this.bubble.position.set(this.x, 0.55 + this.hopY, this.z)
    this.bubble.scale.setScalar(scale * 2.4 + 0.4)
    this.aimPupils()
    if (this.asleep) {
      for (const pupil of this.pupils) pupil.scale.set(0.09, 0.03, 0.07)
    } else {
      for (const pupil of this.pupils) pupil.scale.set(0.09, 0.11, 0.07)
    }
    if (this.wingL && this.wingR) {
      const flap = Math.sin(now / 80) * 0.5
      this.wingL.rotation.z = 0.6 + flap
      this.wingR.rotation.z = -0.6 - flap
    }
  }

  private aimPupils(): void {
    const dx = this.lookX - this.x
    const dz = this.lookZ - this.z
    const fx = Math.sin(this.heading)
    const fz = Math.cos(this.heading)
    const rx = Math.cos(this.heading)
    const rz = -Math.sin(this.heading)
    const localX = dx * rx + dz * rz
    const localZ = dx * fx + dz * fz
    const ox = Math.max(-0.06, Math.min(0.06, localX * 0.02))
    const oz = Math.max(-0.02, Math.min(0.04, localZ * 0.01))
    for (let i = 0; i < this.pupils.length; i++) {
      const side = i === 0 ? -1 : 1
      this.pupils[i].position.set(side * 0.26 + ox, 0.18, 0.58 + oz)
    }
  }

  private segmentColor(index: number, body: number, accent: number, now: number): THREE.Color {
    if (this.fever || this.skin === 'rainbow') {
      _c.setHSL((index * 0.08 + now / 1800) % 1, 0.78, 0.6)
      return _c
    }
    if (this.skin === 'bee') {
      _c.set(index % 2 === 0 ? body : accent)
      return _c
    }
    _c.set(index % 3 === 0 ? accent : body)
    return _c
  }

  private buildExtras(): void {
    while (this.extras.children.length) {
      const child = this.extras.children.pop()
      if (child) this.extras.remove(child)
    }
    this.wingL = null
    this.wingR = null
    const look = skinById(this.skin)
    if (this.skin === 'axolotl') {
      const gill = solid(look.accent)
      this.materials.push(gill)
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const bit = new THREE.Mesh(ROUND, gill)
          bit.scale.set(0.12, 0.28, 0.12)
          bit.position.set(side * 0.62, 0.1 - i * 0.08, 0.1 - i * 0.12)
          this.extras.add(bit)
        }
      }
    } else if (this.skin === 'bee') {
      const wingMat = new THREE.MeshLambertMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85 })
      this.materials.push(wingMat)
      this.wingL = new THREE.Mesh(ROUND, wingMat)
      this.wingR = new THREE.Mesh(ROUND, wingMat)
      this.wingL.scale.set(0.5, 0.08, 0.28)
      this.wingR.scale.set(0.5, 0.08, 0.28)
      this.wingL.position.set(-0.55, 0.35, -0.05)
      this.wingR.position.set(0.55, 0.35, -0.05)
      this.extras.add(this.wingL, this.wingR)
    } else if (this.skin === 'dragon') {
      const horn = solid(look.accent)
      this.materials.push(horn)
      for (const side of [-1, 1]) {
        const bit = new THREE.Mesh(ROUND, horn)
        bit.scale.set(0.16, 0.42, 0.16)
        bit.position.set(side * 0.28, 0.62, -0.1)
        this.extras.add(bit)
      }
    } else if (this.skin === 'bunny') {
      const ear = solid(look.accent)
      this.materials.push(ear)
      for (const side of [-1, 1]) {
        const bit = new THREE.Mesh(ROUND, ear)
        bit.scale.set(0.18, 0.7, 0.16)
        bit.position.set(side * 0.26, 0.78, -0.05)
        this.extras.add(bit)
      }
    } else if (this.skin === 'emerald') {
      const leaf = solid(look.accent)
      this.materials.push(leaf)
      const bit = new THREE.Mesh(ROUND, leaf)
      bit.scale.set(0.34, 0.12, 0.34)
      bit.position.set(0, 0.62, 0)
      this.extras.add(bit)
    } else if (this.skin === 'petal') {
      const petal = solid(look.accent)
      this.materials.push(petal)
      for (let i = 0; i < 5; i++) {
        const bit = new THREE.Mesh(ROUND, petal)
        const a = (i / 5) * Math.PI * 2
        bit.scale.set(0.16, 0.08, 0.22)
        bit.position.set(Math.cos(a) * 0.42, 0.58, Math.sin(a) * 0.42)
        this.extras.add(bit)
      }
    } else if (this.skin === 'lollipop') {
      const swirl = solid(look.accent)
      this.materials.push(swirl)
      const bit = new THREE.Mesh(ROUND, swirl)
      bit.scale.set(0.22, 0.22, 0.22)
      bit.position.set(0.34, 0.42, 0.2)
      this.extras.add(bit)
    } else if (this.skin === 'frost') {
      const ice = solid(look.accent)
      this.materials.push(ice)
      for (const side of [-1, 1]) {
        const bit = new THREE.Mesh(ROUND, ice)
        bit.scale.set(0.12, 0.38, 0.12)
        bit.position.set(side * 0.22, 0.64, -0.08)
        this.extras.add(bit)
      }
    } else if (this.skin === 'sunshine') {
      const ray = solid(look.accent)
      this.materials.push(ray)
      for (let i = 0; i < 4; i++) {
        const bit = new THREE.Mesh(ROUND, ray)
        const a = (i / 4) * Math.PI * 2 + 0.4
        bit.scale.set(0.1, 0.28, 0.1)
        bit.position.set(Math.cos(a) * 0.38, 0.62, Math.sin(a) * 0.38)
        this.extras.add(bit)
      }
    }
    this.addHat()
  }

  private addHat(): void {
    if (this.hat === 'none') return
    if (this.hat === 'daisy') {
      const petal = solid(0xfff4a8)
      const heart = solid(0xffd24a)
      this.materials.push(petal, heart)
      for (let i = 0; i < 6; i++) {
        const bit = new THREE.Mesh(ROUND, petal)
        const a = (i / 6) * Math.PI * 2
        bit.scale.set(0.16, 0.08, 0.2)
        bit.position.set(Math.cos(a) * 0.38, 0.7, Math.sin(a) * 0.38)
        this.extras.add(bit)
      }
      const core = new THREE.Mesh(ROUND, heart)
      core.scale.set(0.2, 0.1, 0.2)
      core.position.set(0, 0.72, 0)
      this.extras.add(core)
    } else if (this.hat === 'bow') {
      const silk = solid(0xff6fa3)
      this.materials.push(silk)
      for (const side of [-1, 1]) {
        const bit = new THREE.Mesh(ROUND, silk)
        bit.scale.set(0.28, 0.16, 0.14)
        bit.position.set(side * 0.28, 0.7, 0)
        this.extras.add(bit)
      }
      const knot = new THREE.Mesh(ROUND, silk)
      knot.scale.set(0.12, 0.12, 0.12)
      knot.position.set(0, 0.7, 0)
      this.extras.add(knot)
    } else if (this.hat === 'beanie') {
      const wool = solid(0x7ad7ff)
      this.materials.push(wool)
      const cap = new THREE.Mesh(ROUND, wool)
      cap.scale.set(0.7, 0.28, 0.7)
      cap.position.set(0, 0.68, 0)
      const pom = new THREE.Mesh(ROUND, solid(0xffffff))
      this.materials.push(pom.material as THREE.Material)
      pom.scale.set(0.18, 0.18, 0.18)
      pom.position.set(0, 0.9, 0)
      this.extras.add(cap, pom)
    } else if (this.hat === 'party') {
      const cone = solid(0xffe066)
      this.materials.push(cone)
      const bit = new THREE.Mesh(ROUND, cone)
      bit.scale.set(0.28, 0.55, 0.28)
      bit.position.set(0, 0.86, 0)
      this.extras.add(bit)
    } else if (this.hat === 'crown') {
      const gold = solid(0xffd24a)
      this.materials.push(gold)
      const band = new THREE.Mesh(ROUND, gold)
      band.scale.set(0.62, 0.14, 0.62)
      band.position.set(0, 0.68, 0)
      this.extras.add(band)
      for (const side of [-1, 0, 1]) {
        const spike = new THREE.Mesh(ROUND, gold)
        spike.scale.set(0.12, 0.28, 0.12)
        spike.position.set(side * 0.22, 0.86, 0)
        this.extras.add(spike)
      }
    }
  }
}
