import * as THREE from 'three'
import { glow } from './textures'

const BOX = new THREE.BoxGeometry(1, 1, 1)

export type RaceRing = {
  x: number
  z: number
  done: boolean
  group: THREE.Group
}

export type HeartPickup = {
  x: number
  z: number
  alive: boolean
  group: THREE.Group
}

export class LevelProps {
  group = new THREE.Group()
  rings: RaceRing[] = []
  hearts: HeartPickup[] = []
  private zzz: THREE.Sprite
  private beacon: THREE.Group

  constructor() {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.font = '42px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('💤', 32, 34)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    this.zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }))
    this.zzz.scale.set(1.6, 1.6, 1.6)
    this.zzz.visible = false
    this.group.add(this.zzz)

    this.beacon = new THREE.Group()
    const pole = new THREE.Mesh(BOX, glow(0xffe066))
    pole.scale.set(0.16, 2.4, 0.16)
    pole.position.y = 1.2
    const star = new THREE.Mesh(BOX, glow(0xff6fa3))
    star.scale.set(0.7, 0.18, 0.18)
    star.position.y = 2.5
    const starB = new THREE.Mesh(BOX, glow(0xff6fa3))
    starB.scale.set(0.18, 0.18, 0.7)
    starB.position.y = 2.5
    this.beacon.add(pole, star, starB)
    this.beacon.visible = false
    this.group.add(this.beacon)
  }

  clear(): void {
    for (const ring of this.rings) this.group.remove(ring.group)
    for (const heart of this.hearts) this.group.remove(heart.group)
    this.rings = []
    this.hearts = []
    this.zzz.visible = false
    this.beacon.visible = false
  }

  placeRings(spots: { x: number; z: number }[]): void {
    this.clear()
    const idle = glow(0x9ad8ff)
    for (const spot of spots) {
      const group = new THREE.Group()
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.16, 8, 24), idle)
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.9
      const pad = new THREE.Mesh(
        new THREE.CircleGeometry(1.2, 18),
        new THREE.MeshBasicMaterial({ color: 0xfff4a8, transparent: true, opacity: 0.28 }),
      )
      pad.rotation.x = -Math.PI / 2
      pad.position.y = 0.04
      group.add(ring, pad)
      group.position.set(spot.x, 0, spot.z)
      this.group.add(group)
      this.rings.push({ x: spot.x, z: spot.z, done: false, group })
    }
  }

  placeHearts(spots: { x: number; z: number }[]): void {
    for (const heart of this.hearts) this.group.remove(heart.group)
    this.hearts = []
    for (const spot of spots) {
      const group = new THREE.Group()
      const left = new THREE.Mesh(BOX, glow(0xff6fa3))
      left.scale.set(0.38, 0.38, 0.28)
      left.position.set(-0.16, 0.72, 0)
      const right = left.clone()
      right.position.set(0.16, 0.72, 0)
      const tip = new THREE.Mesh(BOX, glow(0xff8fbe))
      tip.scale.set(0.42, 0.42, 0.28)
      tip.position.set(0, 0.48, 0)
      tip.rotation.z = Math.PI / 4
      group.add(left, right, tip)
      group.position.set(spot.x, 0, spot.z)
      this.group.add(group)
      this.hearts.push({ x: spot.x, z: spot.z, alive: true, group })
    }
  }

  showSleeper(x: number, z: number, on: boolean): void {
    this.zzz.visible = on
    if (on) this.zzz.position.set(x, 2.4 + Math.sin(performance.now() / 280) * 0.18, z)
  }

  showBeacon(x: number, z: number, on: boolean): void {
    this.beacon.visible = on
    if (on) {
      this.beacon.position.set(x, 0, z)
      this.beacon.rotation.y += 0.03
    }
  }

  update(dt: number, nextRing: number): void {
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i]
      ring.group.rotation.y += dt * (i === nextRing ? 1.6 : 0.5)
      const mesh = ring.group.children[0] as THREE.Mesh
      const mat = mesh.material as THREE.MeshBasicMaterial
      if (ring.done) mat.color.set(0x7dce4a)
      else if (i === nextRing) mat.color.set(0xffe066)
      else mat.color.set(0x9ad8ff)
      const pulse = i === nextRing ? 1 + Math.sin(performance.now() / 140) * 0.08 : 1
      ring.group.scale.setScalar(pulse)
    }
    for (const heart of this.hearts) {
      heart.group.visible = heart.alive
      if (!heart.alive) continue
      heart.group.position.y = 0.12 + Math.sin(performance.now() / 220 + heart.x) * 0.1
      heart.group.rotation.y += dt * 1.4
    }
    if (this.beacon.visible) this.beacon.rotation.y += dt * 1.2
  }
}

export function ringPath(count: number): { x: number; z: number }[] {
  const spots: { x: number; z: number }[] = []
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (i / count) * Math.PI * 1.65
    const r = 16 + (i % 2) * 5
    spots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r })
  }
  return spots
}

export function heartSpots(count: number): { x: number; z: number }[] {
  const spots: { x: number; z: number }[] = []
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + 0.5
    const r = 10 + (i % 3) * 6
    spots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r })
  }
  return spots
}
