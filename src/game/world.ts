import * as THREE from 'three'
import type { BiomeId } from './config'
import { ARENA } from './config'
import {
  glow,
  lambert,
  solid,
  texCloud,
  texFence,
  texGround,
  texLeaves,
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
  cloudHome: { x: number; y: number; z: number }[]
  sky: number
  fog: number
  fogNear: number
  fogFar: number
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

function skyDome(top: number, horizon: number): THREE.Mesh {
  const geo = new THREE.SphereGeometry(160, 20, 12)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(top) },
      horizonColor: { value: new THREE.Color(horizon) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vWorld;
      void main() {
        float h = clamp(normalize(vWorld).y * 0.85 + 0.18, 0.0, 1.0);
        gl_FragColor = vec4(mix(horizonColor, topColor, h), 1.0);
      }
    `,
  })
  return new THREE.Mesh(geo, mat)
}

export function buildWorld(biome: BiomeId): WorldHandle {
  const group = new THREE.Group()
  const size = ARENA * 2

  let sky = 0x7ec8ff
  let fog = 0xc9ecff
  let horizon = 0xd8f3ff
  if (biome === 'snow') {
    sky = 0xb9dcff
    fog = 0xeaf6ff
    horizon = 0xf4fbff
  } else if (biome === 'candy') {
    sky = 0xffc6e6
    fog = 0xffe6f5
    horizon = 0xfff0f8
  }

  group.add(skyDome(sky, horizon))

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size + 18, size + 18),
    lambert(texGround(biome)),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = 0
  group.add(ground)

  const rim = new THREE.Mesh(
    new THREE.RingGeometry(ARENA + 0.4, ARENA + 8, 48),
    new THREE.MeshLambertMaterial({ color: biome === 'snow' ? 0xd7eefc : biome === 'candy' ? 0xffd0ea : 0x5aa83c }),
  )
  rim.rotation.x = -Math.PI / 2
  rim.position.y = 0.01
  group.add(rim)

  const fenceMat = lambert(texFence())
  const posts = size * 4
  addInstanced(group, fenceMat, posts, (index, set) => {
    const edge = Math.floor(index / size)
    const t = (index % size) - ARENA + 0.5
    if (edge === 0) set(t, 0.42, -ARENA, 0.22, 0.95, 0.22)
    else if (edge === 1) set(t, 0.42, ARENA, 0.22, 0.95, 0.22)
    else if (edge === 2) set(-ARENA, 0.42, t, 0.22, 0.95, 0.22)
    else set(ARENA, 0.42, t, 0.22, 0.95, 0.22)
  })

  const wood = lambert(texWood())
  const leaf = lambert(biome === 'snow' ? texLeaves('#d9f2e6') : biome === 'candy' ? texLeaves('#ff9ac2') : texLeaves('#6fbf4a'))
  const treeCount = 42
  addInstanced(group, wood, treeCount * 3, (index, set) => {
    const tree = Math.floor(index / 3)
    const part = index % 3
    const spot = treeSpot(tree)
    set(spot.x, 0.45 + part * 0.85, spot.z, 0.38, 0.9, 0.38)
  })
  addInstanced(group, leaf, treeCount * 5, (index, set) => {
    const tree = Math.floor(index / 5)
    const part = index % 5
    const spot = treeSpot(tree)
    if (biome === 'candy') {
      const candy = [0xff8fbe, 0xffffff, 0xff8fbe, 0x9be7c4, 0xffe29a][part]
      set(spot.x, 2.85, spot.z, 1.15 - part * 0.07, 0.3, 1.15 - part * 0.07, candy)
    } else if (biome === 'snow') {
      set(spot.x, 2.15 + part * 0.48, spot.z, 1.55 - part * 0.24, 0.58, 1.55 - part * 0.24)
    } else {
      const ox = part === 1 ? 0.62 : part === 2 ? -0.62 : 0
      const oz = part === 3 ? 0.62 : part === 4 ? -0.62 : 0
      set(spot.x + ox, 2.75, spot.z + oz, 1.02, 1.02, 1.02)
    }
  })

  if (biome === 'meadow') {
    addMeadowLandmarks(group)
  } else if (biome === 'snow') {
    addSnowLandmarks(group)
  } else {
    addCandyLandmarks(group)
  }

  const clouds: THREE.Group[] = []
  const cloudHome: { x: number; y: number; z: number }[] = []
  const cloudMat = lambert(texCloud())
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group()
    const bits = [
      [0, 0, 0, 2.4, 0.85, 1.5],
      [1.4, 0.1, 0.2, 1.5, 0.72, 1.15],
      [-1.3, 0, -0.1, 1.6, 0.72, 1.25],
    ]
    for (const bit of bits) {
      const mesh = new THREE.Mesh(BOX, cloudMat)
      mesh.position.set(bit[0], bit[1], bit[2])
      mesh.scale.set(bit[3], bit[4], bit[5])
      cloud.add(mesh)
    }
    const home = { x: -48 + i * 12, y: 14 + (i % 3), z: -36 + (i % 5) * 14 }
    cloud.position.set(home.x, home.y, home.z)
    group.add(cloud)
    clouds.push(cloud)
    cloudHome.push(home)
  }

  return { group, clouds, cloudHome, sky, fog, fogNear: 42, fogFar: 118 }
}

export function resetWorldMotion(world: WorldHandle): void {
  for (let i = 0; i < world.clouds.length; i++) {
    const home = world.cloudHome[i]
    world.clouds[i].position.set(home.x, home.y, home.z)
  }
}

function addMeadowLandmarks(group: THREE.Group): void {
  const stem = solid(0x3f9a3a)
  const petal = solid(0xffffff)
  addInstanced(group, stem, 56, (index, set) => {
    const spot = flowerSpot(index)
    set(spot.x, 0.22, spot.z, 0.1, 0.44, 0.1)
  })
  addInstanced(group, petal, 56, (index, set) => {
    const spot = flowerSpot(index)
    set(spot.x, 0.48, spot.z, 0.34, 0.14, 0.34, index % 2 ? 0xfff4a8 : 0xffd0e4)
  })
  const pondMat = new THREE.MeshLambertMaterial({ color: 0x6ec8f0, transparent: true, opacity: 0.82 })
  const lily = solid(0x7dce4a)
  for (let i = 0; i < 5; i++) {
    const spot = landmarkSpot(i, 18)
    const pond = new THREE.Mesh(new THREE.CircleGeometry(2.4 + (i % 2) * 0.5, 20), pondMat)
    pond.rotation.x = -Math.PI / 2
    pond.position.set(spot.x, 0.03, spot.z)
    group.add(pond)
    const pad = new THREE.Mesh(BOX, lily)
    pad.scale.set(0.55, 0.06, 0.55)
    pad.position.set(spot.x + 0.5, 0.08, spot.z - 0.3)
    group.add(pad)
  }
}

function addSnowLandmarks(group: THREE.Group): void {
  const post = lambert(texWood())
  const lamp = glow(0xffe08a)
  addInstanced(group, post, 12, (index, set) => {
    const spot = flowerSpot(index + 3)
    set(spot.x, 0.8, spot.z, 0.16, 1.6, 0.16)
  })
  addInstanced(group, lamp, 12, (index, set) => {
    const spot = flowerSpot(index + 3)
    set(spot.x, 1.7, spot.z, 0.34, 0.34, 0.34)
  })
  addInstanced(group, lambert(texStone()), 18, (index, set) => {
    const spot = flowerSpot(index + 20)
    set(spot.x, 0.24, spot.z, 0.62, 0.48, 0.62)
  })
  const ice = new THREE.MeshLambertMaterial({ color: 0xb9f0ff, transparent: true, opacity: 0.88 })
  const glowIce = glow(0xd7f7ff)
  for (let i = 0; i < 8; i++) {
    const spot = landmarkSpot(i + 2, 22)
    const crystal = new THREE.Mesh(BOX, i % 2 ? ice : glowIce)
    crystal.scale.set(0.42, 1.6 + (i % 3) * 0.35, 0.42)
    crystal.position.set(spot.x, crystal.scale.y * 0.5, spot.z)
    crystal.rotation.y = i * 0.4
    group.add(crystal)
    const tip = new THREE.Mesh(BOX, glowIce)
    tip.scale.set(0.22, 0.42, 0.22)
    tip.position.set(spot.x, crystal.scale.y + 0.18, spot.z)
    group.add(tip)
  }
}

function addCandyLandmarks(group: THREE.Group): void {
  addInstanced(group, glow(0xffffff), 64, (index, set) => {
    const spot = flowerSpot(index)
    const colors = [0xff6b9a, 0x7c5cff, 0x4fc3f7, 0xffe066]
    set(spot.x, 0.1, spot.z, 0.14, 0.14, 0.14, colors[index % 4])
  })
  const stick = solid(0xfff4e8)
  const gum = [0xff8fbe, 0x9be7c4, 0xffe29a, 0xc77dff]
  for (let i = 0; i < 7; i++) {
    const spot = landmarkSpot(i, 20)
    const pole = new THREE.Mesh(BOX, stick)
    pole.scale.set(0.16, 2.4, 0.16)
    pole.position.set(spot.x, 1.2, spot.z)
    group.add(pole)
    const pop = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 10), solid(gum[i % gum.length]))
    pop.position.set(spot.x, 2.55, spot.z)
    group.add(pop)
    const swirl = new THREE.Mesh(BOX, glow(0xffffff))
    swirl.scale.set(0.18, 0.18, 0.18)
    swirl.position.set(spot.x + 0.28, 2.62, spot.z)
    group.add(swirl)
  }
  for (let i = 0; i < 6; i++) {
    const spot = landmarkSpot(i + 8, 16)
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1.5 + (i % 3) * 0.25, 12, 10), solid(gum[i % gum.length]))
    hill.scale.y = 0.55
    hill.position.set(spot.x, 0.2, spot.z)
    group.add(hill)
  }
}

function treeSpot(index: number): { x: number; z: number } {
  const a = index * 2.399
  const r = 14 + (index % 9) * 4.1
  return { x: Math.cos(a) * r, z: Math.sin(a) * r }
}

function flowerSpot(index: number): { x: number; z: number } {
  const a = index * 1.7 + 0.4
  const r = 6 + (index % 11) * 3.6
  return { x: Math.sin(a) * r * 0.92, z: Math.cos(a * 1.3) * r }
}

function landmarkSpot(index: number, radius: number): { x: number; z: number } {
  const a = index * 2.15 + 0.7
  const r = radius + (index % 4) * 6.5
  return { x: Math.cos(a) * r, z: Math.sin(a) * r }
}
