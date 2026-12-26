export class Input {
  keyAngle: number | null = null
  boosting = false
  steering = false
  pointerX = 0
  pointerY = 0
  enabled = false
  onBoostStart: (() => void) | null = null

  private keys = new Set<string>()
  private steerId: number | null = null
  private mouseHover = false
  private canvas: HTMLCanvasElement
  private boostBtn: HTMLButtonElement

  constructor(canvas: HTMLCanvasElement, boostBtn: HTMLButtonElement) {
    this.canvas = canvas
    this.boostBtn = boostBtn
    this.bind()
  }

  setEnabled(on: boolean): void {
    this.enabled = on
    if (!on) this.endSteer()
  }

  sample(): void {
    let dx = 0
    let dy = 0
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1
    this.keyAngle = dx !== 0 || dy !== 0 ? Math.atan2(dx, -dy) : null
  }

  private bind(): void {
    window.addEventListener('keydown', (event) => {
      this.keys.add(event.key.toLowerCase())
      if (event.key === ' ' || event.code === 'Space') {
        event.preventDefault()
        this.setBoost(true)
      }
    })
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase())
      if (event.key === ' ' || event.code === 'Space') this.setBoost(false)
    })

    this.canvas.addEventListener('pointerdown', (event) => {
      if (!this.enabled) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      event.preventDefault()
      this.beginSteer(event)
    })

    window.addEventListener('pointermove', (event) => {
      if (!this.enabled) return
      if (this.steerId === event.pointerId) {
        this.pointerX = event.clientX
        this.pointerY = event.clientY
        this.steering = true
        return
      }
      if (event.pointerType === 'mouse' && this.steerId === null && !this.isUiTarget(event)) {
        this.mouseHover = true
        this.pointerX = event.clientX
        this.pointerY = event.clientY
        this.steering = true
      }
    })

    window.addEventListener('pointerup', (event) => {
      if (this.steerId === event.pointerId) this.endSteer(event.pointerType === 'mouse')
    })
    window.addEventListener('pointercancel', (event) => {
      if (this.steerId === event.pointerId) this.endSteer(false)
    })

    this.canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && this.steerId === null) {
        this.mouseHover = false
        this.steering = false
      }
    })

    const startBoost = (event: PointerEvent) => {
      event.preventDefault()
      event.stopPropagation()
      this.boostBtn.setPointerCapture(event.pointerId)
      this.setBoost(true)
    }
    const endBoost = (event: PointerEvent) => {
      event.preventDefault()
      event.stopPropagation()
      this.setBoost(false)
    }
    this.boostBtn.addEventListener('pointerdown', startBoost)
    this.boostBtn.addEventListener('pointerup', endBoost)
    this.boostBtn.addEventListener('pointercancel', endBoost)
    this.boostBtn.addEventListener('lostpointercapture', () => this.setBoost(false))
  }

  private beginSteer(event: PointerEvent): void {
    if (this.steerId !== null && this.steerId !== event.pointerId) return
    this.steerId = event.pointerId
    this.pointerX = event.clientX
    this.pointerY = event.clientY
    this.steering = true
    this.mouseHover = event.pointerType === 'mouse'
    try {
      this.canvas.setPointerCapture(event.pointerId)
    } catch {
      /* Safari may reject capture on some pointer types */
    }
  }

  private endSteer(keepMouseHover = false): void {
    this.steerId = null
    if (keepMouseHover && this.mouseHover && this.enabled) {
      this.steering = true
      return
    }
    this.mouseHover = false
    this.steering = false
  }

  private isUiTarget(event: PointerEvent): boolean {
    const target = event.target as HTMLElement | null
    return Boolean(target?.closest('button, .overlay, .icon-btn, .boost-btn'))
  }

  private setBoost(on: boolean): void {
    if (on && !this.boosting) this.onBoostStart?.()
    this.boosting = on
    this.boostBtn.classList.toggle('held', on)
  }
}
