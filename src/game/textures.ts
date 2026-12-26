import * as THREE from 'three'

type Painter = (set: (x: number, y: number, color: string) => void) => void

const cache = new Map<string, THREE.CanvasTexture>()

function hex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`
}

function paint(key: string, painter: Painter, size = 16): THREE.CanvasTexture {
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unsupported')
  ctx.imageSmoothingEnabled = false
  const set = (x: number, y: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, 1, 1)
  }
  painter(set)
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  cache.set(key, texture)
  return texture
}

function fillNoise(set: (x: number, y: number, color: string) => void, base: string, spots: string[], seed: number): void {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const n = (x * 17 + y * 31 + seed * 13) % 11
      set(x, y, n < 2 ? spots[n % spots.length] : base)
    }
  }
}

export function texGrass(): THREE.CanvasTexture {
  return paint('grass', (set) => fillNoise(set, '#6fbf4a', ['#5aa83c', '#86d45c', '#4e9634'], 1))
}

export function texDirt(): THREE.CanvasTexture {
  return paint('dirt', (set) => fillNoise(set, '#8b5a32', ['#734824', '#a06a3c', '#6a3f1e'], 2))
}

export function texStone(): THREE.CanvasTexture {
  return paint('stone', (set) => fillNoise(set, '#9aa3ad', ['#868e98', '#b0b7bf', '#747c86'], 3))
}

export function texSnow(): THREE.CanvasTexture {
  return paint('snow', (set) => fillNoise(set, '#f4fbff', ['#e4f1fa', '#ffffff', '#d5e8f4'], 4))
}

export function texIce(): THREE.CanvasTexture {
  return paint('ice', (set) => fillNoise(set, '#b9e7ff', ['#9ad8f7', '#d7f4ff', '#7ec8ea'], 5))
}

export function texCandy(kind: 'pink' | 'mint' | 'butter'): THREE.CanvasTexture {
  const palette = {
    pink: ['#ffb3d1', '#ff9ac2', '#ffd0e4'],
    mint: ['#b8f2d8', '#97e6c4', '#d8fff0'],
    butter: ['#ffe29a', '#ffd36b', '#fff1c4'],
  }[kind]
  return paint(`candy-${kind}`, (set) => {
    fillNoise(set, palette[0], [palette[1], palette[2]], kind.length)
    set(3, 4, '#ffffff')
    set(11, 9, '#ffffff')
    set(7, 13, '#ff6b9a')
  })
}

export function texWood(): THREE.CanvasTexture {
  return paint('wood', (set) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) set(x, y, x % 4 === 0 ? '#6b4224' : '#8a5a32')
    }
  })
}

export function texLeaves(color = '#3f9a3a'): THREE.CanvasTexture {
  return paint(`leaves-${color}`, (set) => fillNoise(set, color, ['#2f7d2c', '#57b84e', '#246624'], 6))
}

export function texGem(): THREE.CanvasTexture {
  return paint('gem', (set) => {
    fillNoise(set, '#5ce1ff', ['#2ec4ea', '#b8f6ff', '#1aa7d4'], 7)
    set(5, 4, '#ffffff')
    set(6, 5, '#ffffff')
  })
}

export function texGold(): THREE.CanvasTexture {
  return paint('gold', (set) => fillNoise(set, '#ffd24a', ['#f0b429', '#ffe58a', '#d99a12'], 8))
}

export function texApple(): THREE.CanvasTexture {
  return paint('apple', (set) => {
    fillNoise(set, '#ef4b4b', ['#d63a3a', '#ff6d6d'], 9)
    set(8, 2, '#3f9a3a')
    set(8, 3, '#6b4224')
  })
}

export function texFence(): THREE.CanvasTexture {
  return paint('fence', (set) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) set(x, y, y < 3 || y > 12 ? '#c48a4a' : '#a56d34')
    }
  })
}

export function texCloud(): THREE.CanvasTexture {
  return paint('cloud', (set) => fillNoise(set, '#ffffff', ['#f2f7ff', '#e7eef8'], 10))
}

export function texGround(biome: 'meadow' | 'snow' | 'candy'): THREE.CanvasTexture {
  const key = `ground-${biome}`
  const hit = cache.get(key)
  if (hit) return hit
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unsupported')
  const tile = 32
  const palettes = {
    meadow: ['#7dce58', '#86d864', '#74c44e', '#8ee06c', '#6fbf4a'],
    snow: ['#f4fbff', '#eaf6ff', '#ffffff', '#e4f1fa', '#f7fcff'],
    candy: ['#ffc1dc', '#b8f2d8', '#ffe29a', '#ffd0ea', '#c9f7e4'],
  }[biome]
  for (let y = 0; y < size; y += tile) {
    for (let x = 0; x < size; x += tile) {
      const i = ((x / tile) * 3 + (y / tile) * 5) % palettes.length
      ctx.fillStyle = palettes[i]
      ctx.fillRect(x, y, tile, tile)
      ctx.fillStyle = 'rgba(255,255,255,0.16)'
      ctx.fillRect(x, y, tile, 2)
      ctx.fillRect(x, y, 2, tile)
      ctx.fillStyle = 'rgba(40,80,40,0.06)'
      ctx.fillRect(x, y + tile - 2, tile, 2)
      ctx.fillRect(x + tile - 2, y, 2, tile)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearFilter
  texture.generateMipmaps = false
  texture.colorSpace = THREE.SRGBColorSpace
  texture.repeat.set(28, 28)
  texture.needsUpdate = true
  cache.set(key, texture)
  return texture
}

export function texIcon(icon: string, bg: string): THREE.CanvasTexture {
  const key = `icon-${icon}-${bg}`
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unsupported')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.arc(32, 32, 30, 0, Math.PI * 2)
  ctx.fill()
  ctx.font = '36px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(icon, 32, 35)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  cache.set(key, texture)
  return texture
}

export function lambert(map: THREE.CanvasTexture, color = 0xffffff): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ map, color })
}

export function solid(color: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color })
}

export function glow(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color })
}

export { hex }
