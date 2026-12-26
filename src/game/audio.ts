type SoundName = 'eat' | 'gem' | 'chomp' | 'power' | 'boost' | 'hurt' | 'click' | 'unlock' | 'mission' | 'hop' | 'chest' | 'boss'

export class GameAudio {
  private ctx: AudioContext | null = null
  muted = false

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      this.ctx = new Ctor()
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
  }

  play(name: SoundName): void {
    if (this.muted) return
    this.unlock()
    const ctx = this.ctx
    if (!ctx) return
    const now = ctx.currentTime
    if (name === 'eat') this.tone(ctx, now, 660, 0.08, 'triangle', 0.08)
    else if (name === 'gem') {
      this.tone(ctx, now, 880, 0.07, 'sine', 0.07)
      this.tone(ctx, now + 0.06, 1174, 0.09, 'sine', 0.06)
    } else if (name === 'chomp') {
      this.tone(ctx, now, 220, 0.09, 'square', 0.05)
      this.tone(ctx, now + 0.05, 330, 0.1, 'triangle', 0.07)
    } else if (name === 'power') {
      this.tone(ctx, now, 523, 0.08, 'sine', 0.07)
      this.tone(ctx, now + 0.08, 659, 0.08, 'sine', 0.07)
      this.tone(ctx, now + 0.16, 784, 0.12, 'sine', 0.07)
    } else if (name === 'boost') this.tone(ctx, now, 180, 0.12, 'sawtooth', 0.03)
    else if (name === 'hurt') {
      this.tone(ctx, now, 392, 0.12, 'triangle', 0.07)
      this.tone(ctx, now + 0.1, 262, 0.16, 'triangle', 0.06)
    } else if (name === 'click') this.tone(ctx, now, 520, 0.05, 'square', 0.04)
    else if (name === 'unlock') {
      this.tone(ctx, now, 587, 0.08, 'sine', 0.07)
      this.tone(ctx, now + 0.09, 880, 0.12, 'sine', 0.07)
    } else if (name === 'mission') {
      this.tone(ctx, now, 659, 0.08, 'sine', 0.07)
      this.tone(ctx, now + 0.08, 784, 0.08, 'sine', 0.07)
      this.tone(ctx, now + 0.16, 988, 0.14, 'sine', 0.08)
    } else if (name === 'hop') this.tone(ctx, now, 420, 0.1, 'triangle', 0.06)
    else if (name === 'chest') {
      this.tone(ctx, now, 523, 0.08, 'triangle', 0.07)
      this.tone(ctx, now + 0.07, 784, 0.12, 'sine', 0.07)
    } else if (name === 'boss') {
      this.tone(ctx, now, 196, 0.16, 'triangle', 0.06)
      this.tone(ctx, now + 0.12, 247, 0.18, 'triangle', 0.06)
    }
  }

  playCombo(step: number): void {
    if (this.muted) return
    this.unlock()
    const ctx = this.ctx
    if (!ctx) return
    this.tone(ctx, ctx.currentTime, 520 + Math.min(8, step) * 55, 0.08, 'sine', 0.07)
  }

  private tone(
    ctx: AudioContext,
    when: number,
    freq: number,
    dur: number,
    type: OscillatorType,
    gainValue: number,
  ): void {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, when)
    gain.gain.setValueAtTime(0.0001, when)
    gain.gain.exponentialRampToValueAtTime(gainValue, when + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(when)
    osc.stop(when + dur + 0.02)
  }
}
