import * as THREE from 'three'
import type { PickupKind, PowerId } from './config'
import { ARENA, POWERS } from './config'
import { glow, lambert, solid, texApple, texGem, texGold } from './textures'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _e = new THREE.Euler()

export type Pickup = {
  kind: PickupKind
  x: number
  z: number
  value: number
  alive: boolean
  spin: number
}

export type PowerPickup = {
  id: PowerId
  x: number
  z: number
  alive: boolean
  mesh: THREE.Mesh
}

const CAP: Record<PickupKind, number> = {
  apple: 36,
  gold: 14,
  gem: 28,
  block: 64,
}

export class PickupField {
  items: Pickup[] = []
  powers: PowerPickup[] = []
  group = new THREE.Group()
  private meshes: Record<PickupKind, THREE.InstancedMesh>

  constructor() {
    this.meshes = {
      apple: new THREE.InstancedMesh(BOX, lambert(texApple()), CAP.apple),
      gold: new THREE.InstancedMesh(BOX, lambert(texGold()), CAP.gold),
      gem: new THREE.InstancedMesh(BOX, lambert(texGem()), CAP.gem),
      block: new THREE.InstancedMesh(BOX, solid(0xffffff), CAP.block),
    }
    for (const mesh of Object.values(this.meshes)) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.count = 0
      this.group.add(mesh)
    }
    const ids: PowerId[] = ['speed', 'magnet', 'shield', 'growth']
    for (const id of ids) {
      const mesh = new THREE.Mesh(BOX, glow(POWERS[id].color))
      mesh.scale.setScalar(0.85)
      this.group.add(mesh)
      this.powers.push({ id, x: 0, z: 0, alive: false, mesh })
    }
  }

  reset(): void {
    this.items = []
    for (let i = 0; i < 28; i++) this.spawn('apple')
    for (let i = 0; i < 8; i++) this.spawn('gold')
    for (let i = 0; i < 8; i++) this.spawn('gem')
    for (const power of this.powers) this.placePower(power)
  }

  spawn(kind: PickupKind, x?: number, z?: number, value?: number): void {
    const live = this.items.filter((item) => item.alive && item.kind === kind).length
    if (live >= CAP[kind]) return
    const spot = x === undefined || z === undefined ? randomSpot() : { x, z }
    this.items.push({
      kind,
      x: spot.x,
      z: spot.z,
      value: value ?? (kind === 'gem' ? 5 : kind === 'gold' ? 3 : kind === 'block' ? 2 : 1),
      alive: true,
      spin: Math.random() * Math.PI,
    })
  }

  burst(x: number, z: number, count: number, colorBlocks: boolean): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2
      const r = 0.6 + (i % 4) * 0.35
      this.spawn(colorBlocks && i % 3 === 0 ? 'gem' : 'block', x + Math.cos(a) * r, z + Math.sin(a) * r, 2)
    }
  }

  update(dt: number, magnet: { x: number; z: number } | null, magnetRange = 8): void {
    for (const item of this.items) {
      if (!item.alive) continue
      item.spin += dt * 2.4
      if (magnet) {
        const dx = magnet.x - item.x
        const dz = magnet.z - item.z
        const dist = Math.hypot(dx, dz)
        if (dist < magnetRange && dist > 0.05) {
          item.x += (dx / dist) * 10 * dt
          item.z += (dz / dist) * 10 * dt
        }
      }
    }
    for (const power of this.powers) {
      if (!power.alive) {
        power.mesh.visible = false
        continue
      }
      power.mesh.visible = true
      power.mesh.position.set(power.x, 0.85 + Math.sin(performance.now() / 280) * 0.12, power.z)
      power.mesh.rotation.y += dt * 1.8
      power.mesh.rotation.x += dt * 0.7
    }
    this.sync()
    if (this.items.filter((item) => item.alive && item.kind === 'apple').length < 18) this.spawn('apple')
    if (this.items.filter((item) => item.alive && item.kind === 'gold').length < 5) this.spawn('gold')
    if (this.items.filter((item) => item.alive && item.kind === 'gem').length < 5) this.spawn('gem')
    for (const power of this.powers) {
      if (!power.alive && Math.random() < dt * 0.08) this.placePower(power)
    }
    if (this.items.length > 220) this.items = this.items.filter((item) => item.alive)
  }

  private placePower(power: PowerPickup): void {
    const spot = randomSpot()
    power.x = spot.x
    power.z = spot.z
    power.alive = true
  }

  private sync(): void {
    const buckets: Record<PickupKind, Pickup[]> = { apple: [], gold: [], gem: [], block: [] }
    for (const item of this.items) if (item.alive) buckets[item.kind].push(item)
    for (const kind of Object.keys(buckets) as PickupKind[]) {
      const mesh = this.meshes[kind]
      const list = buckets[kind]
      mesh.count = Math.min(list.length, CAP[kind])
      for (let i = 0; i < mesh.count; i++) {
        const item = list[i]
        const y = kind === 'gem' ? 0.7 : 0.45
        _p.set(item.x, y, item.z)
        _e.set(kind === 'block' ? 0 : 0.4, item.spin, 0)
        _q.setFromEuler(_e)
        const sc = kind === 'gold' ? 0.48 : kind === 'gem' ? 0.42 : 0.38
        _s.setScalar(sc)
        _m.compose(_p, _q, _s)
        mesh.setMatrixAt(i, _m)
        if (kind === 'block') mesh.setColorAt(i, new THREE.Color().setHSL((i * 0.13) % 1, 0.7, 0.6))
      }
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
  }
}

function randomSpot(): { x: number; z: number } {
  const r = ARENA - 3
  return { x: (Math.random() * 2 - 1) * r, z: (Math.random() * 2 - 1) * r }
}
