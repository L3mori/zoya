import * as THREE from 'three'

const BOX = new THREE.BoxGeometry(1, 1, 1)
const DOTS = 14

export class SteerGuide {
  group = new THREE.Group()
  private ring: THREE.Mesh
  private glow: THREE.Mesh
  private star: THREE.Group
  private dots: THREE.Mesh[] = []
  private pulse = 0

  constructor() {
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfff4a8,
      transparent: true,
      opacity: 0.95,
    })
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.09, 8, 28), ringMat)
    this.ring.rotation.x = Math.PI / 2
    this.ring.position.y = 0.08

    const glowMat = new THREE.MeshBasicMaterial({
      color: 0xff8fbe,
      transparent: true,
      opacity: 0.28,
    })
    this.glow = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 8, 28), glowMat)
    this.glow.rotation.x = Math.PI / 2
    this.glow.position.y = 0.05

    this.star = new THREE.Group()
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffe066 })
    const core = new THREE.Mesh(BOX, starMat)
    core.scale.set(0.28, 0.12, 0.28)
    const armA = new THREE.Mesh(BOX, starMat)
    armA.scale.set(0.72, 0.1, 0.18)
    const armB = new THREE.Mesh(BOX, starMat)
    armB.scale.set(0.18, 0.1, 0.72)
    this.star.add(core, armA, armB)
    this.star.position.y = 0.16

    const marker = new THREE.Group()
    marker.add(this.glow, this.ring, this.star)
    this.group.add(marker)

    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xfff7c2,
      transparent: true,
      opacity: 0.9,
    })
    for (let i = 0; i < DOTS; i++) {
      const dot = new THREE.Mesh(BOX, dotMat)
      dot.scale.setScalar(0.16)
      this.dots.push(dot)
      this.group.add(dot)
    }

    this.group.visible = false
  }

  hide(): void {
    this.group.visible = false
  }

  show(headX: number, headY: number, headZ: number, targetX: number, targetZ: number): void {
    this.group.visible = true
    this.pulse += 0.12
    const beat = 1 + Math.sin(this.pulse) * 0.12
    this.ring.scale.setScalar(beat)
    this.glow.scale.setScalar(1.05 + Math.sin(this.pulse * 0.8) * 0.1)
    this.star.rotation.y += 0.08

    const marker = this.ring.parent
    if (marker) marker.position.set(targetX, 0, targetZ)

    const dx = targetX - headX
    const dz = targetZ - headZ
    const dist = Math.hypot(dx, dz) || 1
    const nx = dx / dist
    const nz = dz / dist
    for (let i = 0; i < this.dots.length; i++) {
      const t = (i + 1) / (this.dots.length + 1)
      const wobble = Math.sin(this.pulse * 1.6 + i * 0.7) * 0.08
      const sparkle = 0.12 + ((i + Math.floor(this.pulse * 4)) % 3) * 0.03
      this.dots[i].position.set(
        headX + dx * t + -nz * wobble,
        headY * (1 - t) + 0.22 + Math.sin(this.pulse + i) * 0.06,
        headZ + dz * t + nx * wobble,
      )
      this.dots[i].scale.setScalar(sparkle)
      this.dots[i].rotation.y = this.pulse + i
      this.dots[i].visible = dist > 0.45
    }
  }
}
