import { ARENA } from './config'

export type MinimapBlip = {
  x: number
  z: number
}

export class Minimap {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Minimap canvas unsupported')
    this.ctx = ctx
  }

  setVisible(on: boolean): void {
    this.canvas.hidden = !on
  }

  draw(
    player: MinimapBlip | null,
    heading: number,
    chests: MinimapBlip[],
    boss: MinimapBlip | null,
    chestPulse = 0,
    extras: { rings?: MinimapBlip[]; hearts?: MinimapBlip[]; sleeper?: MinimapBlip | null } = {},
  ): void {
    const ctx = this.ctx
    const w = this.canvas.width
    const h = this.canvas.height
    const cx = w / 2
    const cy = h / 2
    const radius = w * 0.46
    ctx.clearRect(0, 0, w, h)
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx, cy, radius, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = 'rgba(255,255,255,0.42)'
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2)
    ctx.stroke()

    const toMap = (x: number, z: number) => ({
      x: cx + (x / ARENA) * (radius - 10),
      y: cy + (z / ARENA) * (radius - 10),
    })

    for (const chest of chests) {
      const p = toMap(chest.x, chest.z)
      const pulse = 4.2 + chestPulse * (1.6 + Math.sin(performance.now() / 90) * 1.2)
      ctx.fillStyle = '#ffd24a'
      ctx.shadowColor = '#ffe58a'
      ctx.shadowBlur = 8 + chestPulse * 10
      ctx.beginPath()
      ctx.arc(p.x, p.y, pulse, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.shadowBlur = 0

    for (const ring of extras.rings ?? []) {
      const p = toMap(ring.x, ring.z)
      ctx.strokeStyle = '#ffe066'
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2)
      ctx.stroke()
    }
    for (const heart of extras.hearts ?? []) {
      const p = toMap(heart.x, heart.z)
      ctx.fillStyle = '#ff6fa3'
      ctx.beginPath()
      ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2)
      ctx.fill()
    }
    if (extras.sleeper) {
      const p = toMap(extras.sleeper.x, extras.sleeper.z)
      ctx.font = '13px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('😴', p.x, p.y)
    }

    if (boss) {
      const p = toMap(boss.x, boss.z)
      ctx.font = '14px sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('👑', p.x, p.y)
    }

    if (player) {
      const p = toMap(player.x, player.z)
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(Math.PI - heading)
      ctx.fillStyle = '#ff5f9a'
      ctx.beginPath()
      ctx.moveTo(0, -7)
      ctx.lineTo(5, 6)
      ctx.lineTo(-5, 6)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }
}
