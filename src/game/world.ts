import * as THREE from 'three'
import type { BiomeId } from './config'
import { ARENA } from './config'
import {
  lambert,
  glow,
  solid,
  texCandy,
  texCloud,
  texDirt,
  texFence,
  texGrass,
  texIce,
  texLeaves,
  texSnow,
  texStone,
  texWood,
} from './textures'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const _m = new THREE.Matrix4()
const _p = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _s = new THREE.Vector3(1, 1, 1)
const _c = new THREE.Color()

export type WorldHandle = {
  group: THREE.Group
  clouds: THREE.Group[]
  sky: number
  fog: number
}

function addInstanced(
  group: THREE.Group,
  material: THREE.Material | THREE.Material[],
  count: number,
  place: (index: number, set: (x: number, y: number, z: number, sx: number, sy: number, sz: number, color?: number) => void) => void,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(BOX, material, count)
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage)
  let i = 0
  const set = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color?: number) => {
    _p.set(x, y, z)
    _s.set(sx, sy, sz)
    _m.compose(_p, _q, _s)
    mesh.setMatrixAt(i, _m)
    if (color !== undefined) mesh.setColorAt(i, _c.set(color))
    i += 1
  }
  for (let n = 0; n < count; n++) place(n, set)
  mesh.count = i
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  group.add(mesh)
  return mesh
}

export function buildWorld(biome: BiomeId): WorldHandle {
  const group = new THREE.Group()
  const size = ARENA * 2
  const groundCount = size * size

  let top: THREE.Material
  let side: THREE.Material
  let sky = 0x7ec8ff
  let fog = 0xb9e4ff
  if (biome === 'snow') {
    top = lambert(texSnow())
    side = lambert(texIce())
    sky = 0xd7efff
    fog = 0xeaf6ff
  } else if (biome === 'candy') {
    top = lambert(texCandy('pink'))
    side = lambert(texCandy('mint'))
    sky = 0xffd6ef
    fog = 0xffe6f5
  } else {
    top = lambert(texGrass())
    side = lambert(texDirt())
  }

  addInstanced(group, [side, side, top, lambert(texDirt()), side, side], groundCount, (index, set) => {
    const x = (index % size) - ARENA
    const z = Math.floor(index / size) - ARENA
    let color = 0xffffff
    if (biome === 'candy') {
      const palette = [0xffc1dc, 0xb8f2d8, 0xffe29a]
      color = palette[(x + z + 64) % 3]
    } else if (biome === 'meadow' && (x * 13 + z * 7) % 17 === 0) {
      color = 0xe7ffd0
    }
    set(x + 0.5, -0.5, z + 0.5, 1, 1, 1, color)
  })

  const fenceMat = lambert(texFence())
  const posts = size * 4
  addInstanced(group, fenceMat, posts, (index, set) => {
    const edge = Math.floor(index / size)
    const t = (index % size) - ARENA + 0.5
    if (edge === 0) set(t, 0.55, -ARENA, 0.28, 1.3, 0.28)
    else if (edge === 1) set(t, 0.55, ARENA, 0.28, 1.3, 0.28)
    else if (edge === 2) set(-ARENA, 0.55, t, 0.28, 1.3, 0.28)
    else set(ARENA, 0.55, t, 0.28, 1.3, 0.28)
  })

  const wood = lambert(texWood())
  const leaf = lambert(biome === 'snow' ? texLeaves('#d9f2e6') : biome === 'candy' ? texCandy('pink') : texLeaves())
  const treeCount = 28
  addInstanced(group, wood, treeCount * 3, (index, set) => {
    const tree = Math.floor(index / 3)
    const part = index % 3
    const spot = treeSpot(tree)
    set(spot.x, 0.5 + part, spot.z, 0.45, 1, 0.45)
  })
  addInstanced(group, leaf, treeCount * 5, (index, set) => {
    const tree = Math.floor(index / 5)
    const part = index % 5
    const spot = treeSpot(tree)
    if (biome === 'candy') {
      const candy = [0xff8fbe, 0xffffff, 0xff8fbe, 0x9be7c4, 0xffe29a][part]
      set(spot.x, 3.3, spot.z, 1.3 - part * 0.08, 0.35, 1.3 - part * 0.08, candy)
    } else if (biome === 'snow') {
      set(spot.x, 2.4 + part * 0.55, spot.z, 1.8 - part * 0.28, 0.7, 1.8 - part * 0.28)
    } else {
      const ox = part === 1 ? 0.7 : part === 2 ? -0.7 : 0
      const oz = part === 3 ? 0.7 : part === 4 ? -0.7 : 0
      set(spot.x + ox, 3.15, spot.z + oz, 1.15, 1.15, 1.15)
    }
  })

  if (biome === 'meadow') {
    const stem = solid(0x3f9a3a)
    const petal = solid(0xffffff)
    addInstanced(group, stem, 40, (index, set) => {
      const spot = flowerSpot(index)
      set(spot.x, 0.25, spot.z, 0.12, 0.5, 0.12)
    })
    addInstanced(group, petal, 40, (index, set) => {
      const spot = flowerSpot(index)
      set(spot.x, 0.55, spot.z, 0.38, 0.16, 0.38, index % 2 ? 0xfff4a8 : 0xffffff)
    })
  } else if (biome === 'snow') {
    const post = lambert(texWood())
    const lamp = glow(0xffe08a)
    addInstanced(group, post, 10, (index, set) => {
      const spot = flowerSpot(index + 3)
      set(spot.x, 0.9, spot.z, 0.18, 1.8, 0.18)
    })
    addInstanced(group, lamp, 10, (index, set) => {
      const spot = flowerSpot(index + 3)
      set(spot.x, 1.9, spot.z, 0.38, 0.38, 0.38)
    })
    addInstanced(group, lambert(texStone()), 16, (index, set) => {
      const spot = flowerSpot(index + 20)
      set(spot.x, 0.28, spot.z, 0.7, 0.55, 0.7)
    })
  } else {
    addInstanced(group, glow(0xffffff), 50, (index, set) => {
      const spot = flowerSpot(index)
      const colors = [0xff6b9a, 0x7c5cff, 0x4fc3f7, 0xffe066]
      set(spot.x, 0.12, spot.z, 0.16, 0.16, 0.16, colors[index % 4])
    })
  }

  const clouds: THREE.Group[] = []
  const cloudMat = lambert(texCloud())
  for (let i = 0; i < 7; i++) {
    const cloud = new THREE.Group()
    const bits = [
      [0, 0, 0, 2.2, 0.8, 1.4],
      [1.3, 0.1, 0.2, 1.4, 0.7, 1.1],
      [-1.2, 0, -0.1, 1.5, 0.7, 1.2],
    ]
    for (const bit of bits) {
      const mesh = new THREE.Mesh(BOX, cloudMat)
      mesh.position.set(bit[0], bit[1], bit[2])
      mesh.scale.set(bit[3], bit[4], bit[5])
      cloud.add(mesh)
    }
    cloud.position.set(-20 + i * 7, 11 + (i % 3), -16 + (i % 4) * 8)
    group.add(cloud)
    clouds.push(cloud)
  }

  return { group, clouds, sky, fog }
}

function treeSpot(index: number): { x: number; z: number } {
  const a = index * 2.399
  const r = 8 + (index % 7) * 2.4
  return { x: Math.cos(a) * r, z: Math.sin(a) * r }
}

function flowerSpot(index: number): { x: number; z: number } {
  const a = index * 1.7 + 0.4
  const r = 4 + (index % 9) * 2.2
  return { x: Math.sin(a) * r * 0.9, z: Math.cos(a * 1.3) * r }
}

export function disposeWorld(world: WorldHandle, scene: THREE.Scene): void {
  scene.remove(world.group)
  world.group.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.isMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const mat of mats) mat.dispose()
    }
  })
}
