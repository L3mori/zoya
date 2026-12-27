import * as THREE from 'three'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const MAX = 260
const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3()
const _c = new THREE.Color()

type Bit = {
  alive: boolean
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  max: number
  color: number
  scale: number
}

export class Particles {
  mesh: THREE.InstancedMesh
  private bits: Bit[] = []

  constructor() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff })
    this.mesh = new THREE.InstancedMesh(BOX, mat, MAX)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
    for (let i = 0; i < MAX; i++) {
      this.bits.push({
        alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, color: 0xffffff, scale: 0.2,
      })
    }
  }

  burst(x: number, y: number, z: number, color: number, count: number): void {
    let spawned = 0
    for (const bit of this.bits) {
      if (bit.alive) continue
      bit.alive = true
      bit.x = x
      bit.y = y
      bit.z = z
      bit.vx = (Math.random() - 0.5) * 6
      bit.vy = 2 + Math.random() * 4
      bit.vz = (Math.random() - 0.5) * 6
      bit.max = 0.45 + Math.random() * 0.35
      bit.life = bit.max
      bit.color = color
      bit.scale = 0.16 + Math.random() * 0.12
      spawned += 1
      if (spawned >= count) break
    }
  }

  confetti(x: number, y: number, z: number, count: number): void {
    const colors = [0xff6b9a, 0xffe066, 0x5ce1ff, 0x7dce4a, 0xc77dff, 0xff8a3d]
    for (let i = 0; i < count; i++) {
      this.burst(x, y, z, colors[i % colors.length], 1)
    }
  }

  trail(x: number, y: number, z: number, color: number): void {
    this.burst(x, y, z, color, 1)
  }

  update(dt: number): void {
    let n = 0
    let any = false
    for (const bit of this.bits) {
      if (!bit.alive) continue
      any = true
      bit.life -= dt
      if (bit.life <= 0) {
        bit.alive = false
        continue
      }
      bit.vy -= 9 * dt
      bit.x += bit.vx * dt
      bit.y += bit.vy * dt
      bit.z += bit.vz * dt
      const t = bit.life / bit.max
      _p.set(bit.x, bit.y, bit.z)
      _s.setScalar(bit.scale * t)
      _m.compose(_p, _q, _s)
      this.mesh.setMatrixAt(n, _m)
      this.mesh.setColorAt(n, _c.set(bit.color))
      n += 1
    }
    if (!any && this.mesh.count === 0) return
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true
  }
}
