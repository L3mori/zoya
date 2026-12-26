import * as THREE from 'three'
import { ARENA } from './config'
import { glow, lambert, texGold, texWood } from './textures'

const BOX = new THREE.BoxGeometry(1, 1, 1)

export type Chest = {
  x: number
  z: number
  alive: boolean
  group: THREE.Group
}

export type SlimePad = {
  x: number
  z: number
  mesh: THREE.Mesh
  cool: number
}

export class ArenaToys {
  group = new THREE.Group()
  chests: Chest[] = []
  pads: SlimePad[] = []

  constructor() {
    const chestMat = lambert(texGold())
    const lidMat = lambert(texWood(), 0xffe08a)
    const slimeMat = glow(0x5dff6a)
    const slimeTop = glow(0xb8ff7a)
    for (let i = 0; i < 4; i++) {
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
      this.chests.push({ x: 0, z: 0, alive: false, group })
    }
    for (let i = 0; i < 6; i++) {
      const mesh = new THREE.Mesh(BOX, slimeMat)
      mesh.scale.set(1.35, 0.28, 1.35)
      const top = new THREE.Mesh(BOX, slimeTop)
      top.scale.set(0.7, 0.2, 0.7)
      top.position.y = 0.7
      mesh.add(top)
      this.group.add(mesh)
      this.pads.push({ x: 0, z: 0, mesh, cool: 0 })
    }
  }

  reset(): void {
    for (const chest of this.chests) this.placeChest(chest)
    for (const pad of this.pads) this.placePad(pad)
  }

  update(dt: number): void {
    for (const chest of this.chests) {
      if (!chest.alive) {
        chest.group.visible = false
        if (Math.random() < dt * 0.06) this.placeChest(chest)
        continue
      }
      chest.group.visible = true
      chest.group.position.set(chest.x, Math.sin(performance.now() / 320 + chest.x) * 0.08, chest.z)
      chest.group.rotation.y += dt * 0.6
    }
    for (const pad of this.pads) {
      pad.cool = Math.max(0, pad.cool - dt)
      pad.mesh.position.set(pad.x, 0.16 + Math.sin(performance.now() / 240 + pad.z) * 0.04, pad.z)
      pad.mesh.scale.y = 0.28 + Math.sin(performance.now() / 180) * 0.03
    }
  }

  private placeChest(chest: Chest): void {
    const spot = randomSpot()
    chest.x = spot.x
    chest.z = spot.z
    chest.alive = true
    chest.group.visible = true
  }

  private placePad(pad: SlimePad): void {
    const spot = randomSpot()
    pad.x = spot.x
    pad.z = spot.z
    pad.cool = 0
  }
}

function randomSpot(): { x: number; z: number } {
  const r = ARENA - 4
  return { x: (Math.random() * 2 - 1) * r, z: (Math.random() * 2 - 1) * r }
}
