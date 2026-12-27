import * as THREE from 'three'
import { ARENA, type RunPhase } from './config'
import { glow, lambert, texGold, texWood } from './textures'

const BOX = new THREE.BoxGeometry(1, 1, 1)

export type Chest = {
  x: number
  z: number
  alive: boolean
  fresh: number
  group: THREE.Group
}

export type SlimePad = {
  x: number
  z: number
  mesh: THREE.Mesh
  cool: number
}

export type BoostRing = {
  x: number
  z: number
  mesh: THREE.Group
  cool: number
}

export class ArenaToys {
  group = new THREE.Group()
  chests: Chest[] = []
  pads: SlimePad[] = []
  rings: BoostRing[] = []
  persist = false

  constructor() {
    const chestMat = lambert(texGold())
    const lidMat = lambert(texWood(), 0xffe08a)
    const slimeMat = glow(0x5dff6a)
    const slimeTop = glow(0xb8ff7a)
    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group()
      const base = new THREE.Mesh(BOX, chestMat)
      base.scale.set(0.9, 0.55, 0.7)
      base.position.y = 0.32
      const lid = new THREE.Mesh(BOX, lidMat)
      lid.scale.set(0.96, 0.22, 0.76)
      lid.position.y = 0.68
      const gem = new THREE.Mesh(BOX, glow(0x5ce1ff))
      gem.scale.setScalar(0.18)
      gem.position.set(0, 0.42, 0.38)
      group.add(base, lid, gem)
      this.group.add(group)
      this.chests.push({ x: 0, z: 0, alive: false, fresh: 0, group })
    }
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(BOX, slimeMat)
      mesh.scale.set(1.35, 0.28, 1.35)
      const top = new THREE.Mesh(BOX, slimeTop)
      top.scale.set(0.7, 0.2, 0.7)
      top.position.y = 0.7
      mesh.add(top)
      this.group.add(mesh)
      this.pads.push({ x: 0, z: 0, mesh, cool: 0 })
    }
    const ringMat = glow(0x4fc3f7)
    const chevMat = glow(0xfff4a8)
    for (let i = 0; i < 7; i++) {
      const mesh = new THREE.Group()
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 8, 22), ringMat)
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.08
      mesh.add(ring)
      for (let c = 0; c < 3; c++) {
        const chev = new THREE.Mesh(BOX, chevMat)
        chev.scale.set(0.42, 0.08, 0.16)
        chev.position.set(0, 0.1, -0.28 + c * 0.28)
        mesh.add(chev)
      }
      const pad = new THREE.Mesh(new THREE.CircleGeometry(1.05, 18), new THREE.MeshBasicMaterial({
        color: 0x7ad7ff,
        transparent: true,
        opacity: 0.35,
      }))
      pad.rotation.x = -Math.PI / 2
      pad.position.y = 0.03
      mesh.add(pad)
      this.group.add(mesh)
      this.rings.push({ x: 0, z: 0, mesh, cool: 0 })
    }
  }

  reset(early = false): void {
    this.persist = false
    for (const chest of this.chests) {
      if (early) this.hideChest(chest)
      else this.placeChest(chest)
    }
    for (const pad of this.pads) {
      if (early) this.hidePad(pad)
      else this.placePad(pad)
    }
    for (const ring of this.rings) {
      if (early) this.hideRing(ring)
      else this.placeRing(ring)
    }
  }

  hideAll(): void {
    this.persist = true
    for (const chest of this.chests) this.hideChest(chest)
    for (const pad of this.pads) this.hidePad(pad)
    for (const ring of this.rings) this.hideRing(ring)
  }

  placeChestsAt(spots: { x: number; z: number }[]): void {
    this.persist = true
    for (let i = 0; i < this.chests.length; i++) {
      const chest = this.chests[i]
      const spot = spots[i]
      if (!spot) {
        this.hideChest(chest)
        continue
      }
      chest.x = spot.x
      chest.z = spot.z
      chest.alive = true
      chest.fresh = 2.4
      chest.group.visible = true
      chest.group.scale.setScalar(1)
    }
  }

  placePadsAt(spots: { x: number; z: number }[]): void {
    this.persist = true
    for (let i = 0; i < this.pads.length; i++) {
      const pad = this.pads[i]
      const spot = spots[i]
      if (!spot) {
        this.hidePad(pad)
        continue
      }
      pad.x = spot.x
      pad.z = spot.z
      pad.cool = 0
      pad.mesh.visible = true
    }
  }

  placeBoostRingsAt(spots: { x: number; z: number }[]): void {
    this.persist = true
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i]
      const spot = spots[i]
      if (!spot) {
        this.hideRing(ring)
        continue
      }
      ring.x = spot.x
      ring.z = spot.z
      ring.cool = 0
      ring.mesh.visible = true
    }
  }

  syncPhase(phase: RunPhase): boolean {
    let chestsAppeared = false
    const toysOn = phase !== 'early'
    for (const chest of this.chests) {
      if (!toysOn) this.hideChest(chest)
      else if (!chest.alive) {
        this.placeChest(chest)
        chestsAppeared = true
      }
    }
    for (const pad of this.pads) {
      if (!toysOn) this.hidePad(pad)
      else if (pad.mesh.visible === false) this.placePad(pad)
    }
    for (const ring of this.rings) {
      if (!toysOn) this.hideRing(ring)
      else if (!ring.mesh.visible && ring.cool <= 0) this.placeRing(ring)
    }
    return chestsAppeared
  }

  update(dt: number, toysOn = true): void {
    for (const chest of this.chests) {
      chest.fresh = Math.max(0, chest.fresh - dt)
      if (!chest.alive) {
        chest.group.visible = false
        if (toysOn && !this.persist && Math.random() < dt * 0.05) this.placeChest(chest)
        continue
      }
      chest.group.visible = true
      const ping = chest.fresh > 0 ? 1 + Math.sin(performance.now() / 90) * 0.12 : 1
      chest.group.scale.setScalar(ping)
      chest.group.position.set(chest.x, Math.sin(performance.now() / 320 + chest.x) * 0.08, chest.z)
      chest.group.rotation.y += dt * 0.6
    }
    for (const pad of this.pads) {
      pad.cool = Math.max(0, pad.cool - dt)
      pad.mesh.visible = toysOn
      if (!toysOn) continue
      pad.mesh.position.set(pad.x, 0.16 + Math.sin(performance.now() / 240 + pad.z) * 0.04, pad.z)
      pad.mesh.scale.y = 0.28 + Math.sin(performance.now() / 180) * 0.03
    }
    for (const ring of this.rings) {
      ring.cool = Math.max(0, ring.cool - dt)
      if (!toysOn) {
        ring.mesh.visible = false
        continue
      }
      ring.mesh.position.set(ring.x, 0.02 + Math.sin(performance.now() / 260 + ring.x) * 0.03, ring.z)
      ring.mesh.rotation.y += dt * 0.8
      ring.mesh.visible = ring.cool <= 0
    }
  }

  private hideChest(chest: Chest): void {
    chest.alive = false
    chest.fresh = 0
    chest.group.visible = false
    chest.group.scale.setScalar(1)
  }

  private hidePad(pad: SlimePad): void {
    pad.mesh.visible = false
  }

  private hideRing(ring: BoostRing): void {
    ring.mesh.visible = false
  }

  private placeChest(chest: Chest): void {
    const spot = randomSpot(10)
    chest.x = spot.x
    chest.z = spot.z
    chest.alive = true
    chest.fresh = 1.6
    chest.group.visible = true
    chest.group.scale.setScalar(1)
  }

  private placePad(pad: SlimePad): void {
    const spot = randomSpot(8)
    pad.x = spot.x
    pad.z = spot.z
    pad.cool = 0
    pad.mesh.visible = true
  }

  private placeRing(ring: BoostRing): void {
    const spot = randomSpot(8)
    ring.x = spot.x
    ring.z = spot.z
    ring.cool = 0
    ring.mesh.visible = true
  }
}

function randomSpot(minR: number): { x: number; z: number } {
  const r = ARENA - 5
  for (let i = 0; i < 8; i++) {
    const x = (Math.random() * 2 - 1) * r
    const z = (Math.random() * 2 - 1) * r
    if (Math.hypot(x, z) >= minR) return { x, z }
  }
  return { x: minR + 4, z: 0 }
}
