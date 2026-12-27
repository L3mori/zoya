import * as THREE from 'three'
import type { PickupKind, PowerId } from './config'
import { ARENA, POWERS, type RunPhase } from './config'
import { glow, lambert, solid, texApple, texGem, texGold, texIcon } from './textures'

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
  mesh: THREE.Group
}

const CAP: Record<PickupKind, number> = {
  apple: 48,
  gold: 18,
  gem: 40,
  mega: 8,
  block: 80,
}

export class PickupField {
  items: Pickup[] = []
  powers: PowerPickup[] = []
  group = new THREE.Group()
  private meshes: Record<PickupKind, THREE.InstancedMesh>
  private powerRate = 0.08
  private gemFloor = 8
  private megaFloor = 3
  private powersOn = true

  constructor() {
    this.meshes = {
      apple: new THREE.InstancedMesh(BOX, lambert(texApple()), CAP.apple),
      gold: new THREE.InstancedMesh(BOX, lambert(texGold()), CAP.gold),
      gem: new THREE.InstancedMesh(BOX, lambert(texGem()), CAP.gem),
      mega: new THREE.InstancedMesh(BOX, glow(0x7af0ff), CAP.mega),
      block: new THREE.InstancedMesh(BOX, solid(0xffffff), CAP.block),
    }
    for (const mesh of Object.values(this.meshes)) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.frustumCulled = false
      mesh.count = 0
      this.group.add(mesh)
    }
    const ids: PowerId[] = ['turbo', 'magnet', 'shield', 'fever']
    for (const id of ids) {
      const mesh = new THREE.Group()
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), glow(POWERS[id].color))
      const icon = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texIcon(POWERS[id].icon, '#ffffff'),
        transparent: true,
        depthWrite: false,
      }))
      icon.scale.set(0.72, 0.72, 0.72)
      icon.position.y = 0.02
      mesh.add(orb, icon)
      this.group.add(mesh)
      this.powers.push({ id, x: 0, z: 0, alive: false, mesh })
    }
  }

  reset(early = false): void {
    this.items = []
    this.setPace(early ? 'early' : 'late')
    for (let i = 0; i < 40; i++) this.spawn('apple')
    for (let i = 0; i < 10; i++) this.spawn('gold')
    for (let i = 0; i < (early ? 18 : 12); i++) this.spawn('gem')
    for (let i = 0; i < (early ? 1 : 4); i++) this.spawn('mega')
    for (const power of this.powers) {
      if (early) {
        power.alive = false
        power.mesh.visible = false
      } else this.placePower(power)
    }
  }

  resetAdventure(opts: { apples: number; gold: number; gems: number; mega: number; powers: boolean }): void {
    this.items = []
    this.setPace(opts.powers ? 'mid' : 'early')
    for (let i = 0; i < opts.apples; i++) this.spawn('apple')
    for (let i = 0; i < opts.gold; i++) this.spawn('gold')
    for (let i = 0; i < opts.gems; i++) this.spawn('gem')
    for (let i = 0; i < opts.mega; i++) this.spawn('mega')
    if (!opts.powers) {
      for (const power of this.powers) {
        power.alive = false
        power.mesh.visible = false
      }
    }
  }

  setPace(phase: RunPhase): void {
    if (phase === 'early') {
      this.powerRate = 0
      this.gemFloor = 12
      this.megaFloor = 1
      this.powersOn = false
      for (const power of this.powers) {
        power.alive = false
        power.mesh.visible = false
      }
      return
    }
    this.powersOn = true
    this.powerRate = phase === 'late' ? 0.14 : 0.11
    this.gemFloor = phase === 'late' ? 10 : 9
    this.megaFloor = phase === 'late' ? 5 : 3
    for (const power of this.powers) {
      if (!power.alive) this.placePower(power)
    }
  }

  spawn(kind: PickupKind, x?: number, z?: number, value?: number): void {
    const live = this.items.filter((item) => item.alive && item.kind === kind).length
    if (live >= CAP[kind]) return
    const spot = x === undefined || z === undefined ? randomSpot() : { x, z }
    this.items.push({
      kind,
      x: spot.x,
      z: spot.z,
      value: value ?? (kind === 'mega' ? 8 : kind === 'gem' ? 5 : kind === 'gold' ? 3 : kind === 'block' ? 2 : 1),
      alive: true,
      spin: Math.random() * Math.PI,
    })
  }

  spawnTrail(fromX: number, fromZ: number, toX: number, toZ: number, count = 10): void {
    const dx = toX - fromX
    const dz = toZ - fromZ
    const dist = Math.hypot(dx, dz) || 1
    const nx = -dz / dist
    const nz = dx / dist
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1)
      const curve = Math.sin(t * Math.PI) * 3.4
      this.spawn(i === count ? 'mega' : 'gem', fromX + dx * t + nx * curve, fromZ + dz * t + nz * curve)
    }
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
        const zip = dist < 2.4 ? 18 : 11
        if (dist < magnetRange && dist > 0.05) {
          item.x += (dx / dist) * zip * dt
          item.z += (dz / dist) * zip * dt
        }
      }
    }
    for (const power of this.powers) {
      if (!power.alive) {
        power.mesh.visible = false
        continue
      }
      power.mesh.visible = true
      power.mesh.position.set(power.x, 0.95 + Math.sin(performance.now() / 280) * 0.14, power.z)
      power.mesh.rotation.y += dt * 1.4
    }
    this.sync()
    if (this.items.filter((item) => item.alive && item.kind === 'apple').length < 26) this.spawn('apple')
    if (this.items.filter((item) => item.alive && item.kind === 'gold').length < 6) this.spawn('gold')
    if (this.items.filter((item) => item.alive && item.kind === 'gem').length < this.gemFloor) this.spawn('gem')
    if (this.items.filter((item) => item.alive && item.kind === 'mega').length < this.megaFloor) this.spawn('mega')
    if (this.powersOn) {
      for (const power of this.powers) {
        if (!power.alive && Math.random() < dt * this.powerRate) this.placePower(power)
      }
    }
    if (this.items.length > 280) this.items = this.items.filter((item) => item.alive)
  }

  private placePower(power: PowerPickup): void {
    const spot = randomSpot()
    power.x = spot.x
    power.z = spot.z
    power.alive = true
  }

  private sync(): void {
    const buckets: Record<PickupKind, Pickup[]> = { apple: [], gold: [], gem: [], mega: [], block: [] }
    for (const item of this.items) if (item.alive) buckets[item.kind].push(item)
    for (const kind of Object.keys(buckets) as PickupKind[]) {
      const mesh = this.meshes[kind]
      const list = buckets[kind]
      mesh.count = Math.min(list.length, CAP[kind])
      for (let i = 0; i < mesh.count; i++) {
        const item = list[i]
        const y = kind === 'mega' ? 0.95 : kind === 'gem' ? 0.7 : 0.45
        _p.set(item.x, y + (kind === 'mega' ? Math.sin(performance.now() / 220 + i) * 0.12 : 0), item.z)
        _e.set(kind === 'block' ? 0 : 0.4, item.spin, 0)
        _q.setFromEuler(_e)
        const sc = kind === 'mega' ? 0.72 : kind === 'gold' ? 0.48 : kind === 'gem' ? 0.42 : 0.38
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
  const r = ARENA - 4
  return { x: (Math.random() * 2 - 1) * r, z: (Math.random() * 2 - 1) * r }
}
