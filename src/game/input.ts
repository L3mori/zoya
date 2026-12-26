export class Input {
  stickAngle: number | null = null
  keyAngle: number | null = null
  mouseAngle: number | null = null
  boosting = false
  private keys = new Set<string>()
  private joyId: number | null = null
  private joyOrigin = { x: 0, y: 0 }
  private mouseSteer = false
  private mouse = { x: 0, y: 0 }
  private canvas: HTMLCanvasElement
  private joystick: HTMLElement
  private knob: HTMLElement
  private boostBtn: HTMLButtonElement
  onBoostStart: (() => void) | null = null

  constructor(
    canvas: HTMLCanvasElement,
    joystick: HTMLElement,
    knob: HTMLElement,
    boostBtn: HTMLButtonElement,
  ) {
    this.canvas = canvas
    this.joystick = joystick
    this.knob = knob
    this.boostBtn = boostBtn
    this.bind()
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
      if (event.pointerType === 'touch') this.startJoy(event)
      else {
        this.mouseSteer = true
        this.mouse.x = event.clientX
        this.mouse.y = event.clientY
      }
    })
    window.addEventListener('pointermove', (event) => {
      if (this.joyId === event.pointerId) this.moveJoy(event)
      if (this.mouseSteer && event.pointerType !== 'touch') {
        this.mouse.x = event.clientX
        this.mouse.y = event.clientY
      }
    })
    window.addEventListener('pointerup', (event) => {
      if (this.joyId === event.pointerId) this.endJoy()
      if (event.pointerType !== 'touch') this.mouseSteer = false
    })
    window.addEventListener('pointercancel', (event) => {
      if (this.joyId === event.pointerId) this.endJoy()
    })

    const startBoost = (event: Event) => {
      event.preventDefault()
      this.setBoost(true)
    }
    const endBoost = () => this.setBoost(false)
    this.boostBtn.addEventListener('pointerdown', startBoost)
    this.boostBtn.addEventListener('pointerup', endBoost)
    this.boostBtn.addEventListener('pointercancel', endBoost)
  }

  sample(playerScreen: { x: number; y: number } | null): void {
    let dx = 0
    let dy = 0
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1
    this.keyAngle = dx !== 0 || dy !== 0 ? Math.atan2(dx, -dy) : null

    if (this.mouseSteer && playerScreen && this.joyId === null) {
      const mx = this.mouse.x - playerScreen.x
      const my = this.mouse.y - playerScreen.y
      this.mouseAngle = mx * mx + my * my > 36 ? Math.atan2(mx, -my) : null
    } else if (!this.mouseSteer) {
      this.mouseAngle = null
    }
  }

  desiredOffset(): number | null {
    if (this.stickAngle !== null) return this.stickAngle
    if (this.keyAngle !== null) return this.keyAngle
    return this.mouseAngle
  }

  private startJoy(event: PointerEvent): void {
    if (event.clientX > window.innerWidth * 0.62) return
    this.joyId = event.pointerId
    this.joyOrigin.x = event.clientX
    this.joyOrigin.y = event.clientY
    this.joystick.hidden = false
    this.joystick.style.left = `${event.clientX}px`
    this.joystick.style.top = `${event.clientY}px`
    this.knob.style.transform = 'translate(0px, 0px)'
    this.canvas.setPointerCapture(event.pointerId)
  }

  private moveJoy(event: PointerEvent): void {
    const dx = event.clientX - this.joyOrigin.x
    const dy = event.clientY - this.joyOrigin.y
    const max = 42
    const len = Math.hypot(dx, dy) || 1
    const clamped = Math.min(max, len)
    this.knob.style.transform = `translate(${(dx / len) * clamped}px, ${(dy / len) * clamped}px)`
    this.stickAngle = len > 10 ? Math.atan2(dx, -dy) : this.stickAngle
  }

  private endJoy(): void {
    this.joyId = null
    this.stickAngle = null
    this.joystick.hidden = true
    this.knob.style.transform = 'translate(0px, 0px)'
  }

  private setBoost(on: boolean): void {
    if (on && !this.boosting) this.onBoostStart?.()
    this.boosting = on
    this.boostBtn.classList.toggle('held', on)
  }
}
