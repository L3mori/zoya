import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public', 'icons')
mkdirSync(outDir, { recursive: true })

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type)
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])))
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    const row = y * (size * 4 + 1)
    raw[row] = 0
    rgba.copy(raw, row + 1, y * size * 4, (y + 1) * size * 4)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return png
}

function setPx(rgba, size, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= size || y >= size) return
  const i = (y * size + x) * 4
  rgba[i] = r
  rgba[i + 1] = g
  rgba[i + 2] = b
  rgba[i + 3] = a
}

function fillRect(rgba, size, x, y, w, h, r, g, b) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(rgba, size, xx, yy, r, g, b)
  }
}

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const px = Math.max(1, Math.floor(size / 32))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const t = y / size
      const r = Math.round(79 + t * 40)
      const g = Math.round(195 - t * 20)
      const b = Math.round(247 - t * 10)
      setPx(rgba, size, x, y, r, g, b)
    }
  }

  const margin = px * 3
  fillRect(rgba, size, margin, margin, size - margin * 2, size - margin * 2, 126, 214, 92)
  fillRect(rgba, size, margin + px, margin + px, size - (margin + px) * 2, size - (margin + px) * 2, 92, 184, 74)

  const blocks = [
    [8, 18, 255, 143, 184],
    [11, 16, 255, 122, 170],
    [14, 14, 255, 111, 163],
    [17, 13, 255, 143, 184],
    [20, 14, 255, 168, 196],
  ]
  for (const [bx, by, r, g, b] of blocks) {
    fillRect(rgba, size, bx * px, by * px, px * 3, px * 3, r, g, b)
    fillRect(rgba, size, bx * px, by * px, px * 3, px, 255, 196, 214)
  }

  fillRect(rgba, size, 20 * px, 12 * px, px * 5, px * 5, 255, 122, 170)
  fillRect(rgba, size, 21 * px, 13 * px, px * 2, px * 2, 255, 255, 255)
  fillRect(rgba, size, 24 * px, 13 * px, px * 2, px * 2, 255, 255, 255)
  fillRect(rgba, size, 22 * px, 14 * px, px, px, 40, 40, 60)
  fillRect(rgba, size, 25 * px, 14 * px, px, px, 40, 40, 60)
  fillRect(rgba, size, 22 * px, 16 * px, px * 3, px, 255, 90, 130)
  fillRect(rgba, size, 19 * px, 11 * px, px, px * 2, 255, 176, 206)
  fillRect(rgba, size, 25 * px, 11 * px, px, px * 2, 255, 176, 206)

  fillRect(rgba, size, 6 * px, 7 * px, px * 2, px * 2, 255, 220, 80)
  fillRect(rgba, size, 24 * px, 6 * px, px * 2, px * 2, 120, 230, 255)
  return encodePng(size, rgba)
}

writeFileSync(join(outDir, 'icon-192.png'), drawIcon(192))
writeFileSync(join(outDir, 'icon-512.png'), drawIcon(512))
writeFileSync(join(outDir, 'apple-touch-icon.png'), drawIcon(180))
console.log('Wrote Zoya icons')
