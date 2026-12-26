import * as THREE from 'three'
import type { AiPersonality, SkinId } from './config'
import { MAX_SEGMENTS, skinById } from './config'
import { solid } from './textures'

const BOX = new THREE.BoxGeometry(1, 1, 1)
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
  hopY = 0
  hopVy = 0
  hopCooldown = 0
  telegraph = 0
  dash = 0
  chompBonus = 0
  body: Point[] = []
  group = new THREE.Group()
  tag: HTMLDivElement
  private history: Point[] = []
  private mesh: THREE.InstancedMesh
  private head: THREE.Group
  private extras: THREE.Group
  private crown: THREE.Mesh
  private mouth: THREE.Mesh
  private wingL: THREE.Mesh | null = null
  private wingR: THREE.Mesh | null = null
  private aura: THREE.Mesh
  private materials: THREE.Material[] = []

  constructor(name: string, skin: SkinId, isPlayer: boolean) {
    this.name = name
    this.skin = skin
    this.isPlayer = isPlayer
    const mat = solid(0xffffff)
    this.materials.push(mat)
    this.mesh = new THREE.InstancedMesh(BOX, mat, MAX_SEGMENTS)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.group.add(this.mesh)

    this.head = new THREE.Group()
    const look = skinById(skin)
    const headMat = solid(look.head)
    this.materials.push(headMat)
    const headMesh = new THREE.Mesh(BOX, headMat)
    headMesh.scale.setScalar(1.05)
    this.head.add(headMesh)

    const eyeWhite = solid(0xffffff)
    const pupil = solid(0x243044)
    this.materials.push(eyeWhite, pupil)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(BOX, eyeWhite)
      eye.scale.set(0.28, 0.28, 0.12)
      eye.position.set(side * 0.24, 0.16, 0.52)
      const dot = new THREE.Mesh(BOX, pupil)
      dot.scale.set(0.12, 0.14, 0.08)
      dot.position.set(side * 0.24, 0.16, 0.6)
      this.head.add(eye, dot)
    }

    this.mouth = new THREE.Mesh(BOX, solid(0xff5f7a))
    this.materials.push(this.mouth.material as THREE.Material)
    this.mouth.scale.set(0.42, 0.12, 0.16)
    this.mouth.position.set(0, -0.18, 0.56)
    this.head.add(this.mouth)

    this.extras = new THREE.Group()
    this.head.add(this.extras)
    this.buildExtras()

    const crownMat = solid(0xffd24a)
    this.materials.push(crownMat)
    this.crown = new THREE.Mesh(BOX, crownMat)
    this.crown.scale.set(0.7, 0.22, 0.7)
    this.crown.position.set(0, 0.72, 0)
    this.crown.visible = false
    this.head.add(this.crown)
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xffd0e4, transparent: true, opacity: 0.28 })
    this.materials.push(auraMat)
    this.aura = new THREE.Mesh(BOX, auraMat)
    this.aura.scale.set(1.45, 0.18, 1.45)
    this.aura.position.set(0, -0.42, 0)
    this.aura.visible = false
    this.head.add(this.aura)
    this.group.add(this.head)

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
    this.invuln = this.isPlayer ? 3 : 1.2
    this.chomp = 0
    this.hopY = 0
    this.hopVy = 0
    this.hopCooldown = 0
    this.telegraph = 0
    this.dash = 0
    this.history = []
    this.body = []
    for (let i = 0; i < 24; i++) this.history.push({ x, z: z - i * 0.2 })
    this.group.visible = true
    this.tag.hidden = false
    this.rebuildBody()
  }

  get radius(): number {
    return 0.42 + Math.min(this.size, 40) * 0.006 + this.chompBonus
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

  get segmentCount(): number {
    return Math.max(6, Math.min(MAX_SEGMENTS, 6 + Math.floor(this.size * 0.72)))
  }

  grow(amount: number): void {
    this.size += amount
    this.chomp = 0.22
  }

  turnToward(target: number, dt: number, rate: number): void {
    let diff = target - this.heading
    while (diff > Math.PI) diff -= Math.PI * 2
    while (diff < -Math.PI) diff += Math.PI * 2
    const max = rate * dt
    this.heading += Math.max(-max, Math.min(max, diff))
  }

  update(dt: number, speed: number, arena: number, boostMult = 1.55): void {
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
    const step = speed * boost * dt
    this.x += Math.sin(this.heading) * step
    this.z += Math.cos(this.heading) * step
    const limit = arena - 1.4
    if (this.x > limit || this.x < -limit || this.z > limit || this.z < -limit) {
      this.x = Math.max(-limit, Math.min(limit, this.x))
      this.z = Math.max(-limit, Math.min(limit, this.z))
      const inward = Math.atan2(-this.x, -this.z)
      this.turnToward(inward, dt, 6)
    }
    this.history.push({ x: this.x, z: this.z })
    if (this.history.length > 700) this.history.splice(0, this.history.length - 700)
    this.rebuildBody()
    this.syncVisual(dt)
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

  private rebuildBody(): void {
    const count = this.segmentCount
    const spacing = 0.58 + Math.min(this.size, 36) * 0.004
    this.body = []
    let remaining = spacing
    let i = this.history.length - 1
    let cx = this.x
    let cz = this.z
    for (let s = 0; s < count; s++) {
      while (remaining > 0 && i > 0) {
        const prev = this.history[i - 1]
        const dx = prev.x - cx
        const dz = prev.z - cz
        const dist = Math.hypot(dx, dz)
        if (dist >= remaining) {
          const t = remaining / (dist || 1)
          cx += dx * t
          cz += dz * t
          remaining = 0
        } else {
          remaining -= dist
          cx = prev.x
          cz = prev.z
          i -= 1
        }
      }
      this.body.push({ x: cx, z: cz })
      remaining = spacing
    }
  }

  private syncVisual(dt: number): void {
    const look = skinById(this.skin)
    const scale = 0.7 + Math.min(this.size, 42) * 0.007
    const count = this.body.length
    this.mesh.count = count
    for (let i = 0; i < count; i++) {
      const part = this.body[i]
      const next = this.body[Math.max(0, i - 1)]
      const yaw = Math.atan2(next.x - part.x, next.z - part.z)
      _p.set(part.x, scale * 0.55 + this.hopY, part.z)
      _e.set(0, yaw, 0)
      _q.setFromEuler(_e)
      const pulse = this.isPlayer && this.invuln > 0 && Math.sin(performance.now() / 70) > 0 ? 0.82 : 1
      _s.setScalar(scale * pulse)
      _m.compose(_p, _q, _s)
      this.mesh.setMatrixAt(i, _m)
      this.mesh.setColorAt(i, this.segmentColor(i, look.body, look.accent))
    }
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true

    this.head.position.set(this.x, scale * 0.62 + this.hopY, this.z)
    this.head.rotation.y = this.heading
    const glow = this.telegraph > 0 ? 1.18 + Math.sin(performance.now() / 50) * 0.08 : 1
    this.head.scale.setScalar(scale * 1.12 * glow * (this.isBoss ? 1.18 : 1))
    this.mouth.scale.y = this.chomp > 0 ? 0.28 : 0.12
    this.crown.visible = this.rank === 1 || this.isBoss
    this.aura.rotation.y += 0.04
    this.aura.visible = this.aura.visible && this.alive
    this.group.visible = this.alive
    if (this.wingL && this.wingR) {
      const flap = Math.sin(performance.now() / 80) * 0.5
      this.wingL.rotation.z = 0.6 + flap
      this.wingR.rotation.z = -0.6 - flap
    }
    void dt
  }

  private segmentColor(index: number, body: number, accent: number): THREE.Color {
    if (this.skin === 'rainbow') {
      _c.setHSL((index * 0.08 + performance.now() / 4000) % 1, 0.75, 0.58)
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
          const bit = new THREE.Mesh(BOX, gill)
          bit.scale.set(0.12, 0.28, 0.12)
          bit.position.set(side * 0.62, 0.1 - i * 0.08, 0.1 - i * 0.12)
          this.extras.add(bit)
        }
      }
    } else if (this.skin === 'bee') {
      const wingMat = new THREE.MeshLambertMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.85 })
      this.materials.push(wingMat)
      this.wingL = new THREE.Mesh(BOX, wingMat)
      this.wingR = new THREE.Mesh(BOX, wingMat)
      this.wingL.scale.set(0.5, 0.08, 0.28)
      this.wingR.scale.set(0.5, 0.08, 0.28)
      this.wingL.position.set(-0.55, 0.35, -0.05)
      this.wingR.position.set(0.55, 0.35, -0.05)
      this.extras.add(this.wingL, this.wingR)
    } else if (this.skin === 'dragon') {
      const horn = solid(look.accent)
      this.materials.push(horn)
      for (const side of [-1, 1]) {
        const bit = new THREE.Mesh(BOX, horn)
        bit.scale.set(0.16, 0.42, 0.16)
        bit.position.set(side * 0.28, 0.62, -0.1)
        this.extras.add(bit)
      }
    } else if (this.skin === 'bunny') {
      const ear = solid(look.accent)
      this.materials.push(ear)
      for (const side of [-1, 1]) {
        const bit = new THREE.Mesh(BOX, ear)
        bit.scale.set(0.18, 0.7, 0.16)
        bit.position.set(side * 0.26, 0.78, -0.05)
        this.extras.add(bit)
      }
    } else if (this.skin === 'emerald') {
      const leaf = solid(look.accent)
      this.materials.push(leaf)
      const bit = new THREE.Mesh(BOX, leaf)
      bit.scale.set(0.34, 0.12, 0.34)
      bit.position.set(0, 0.62, 0)
      this.extras.add(bit)
    }
  }
}
