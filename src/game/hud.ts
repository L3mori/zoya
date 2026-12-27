import * as THREE from 'three'
import type { LevelDef } from './adventure'
import { FEVER_DURATION, MISSIONS, POWERS, evolutionFor, type PowerId } from './config'
import { el } from './dom'
import { setHidden, setText, setWidth } from './math'
import type { Snake } from './snake'

const _proj = new THREE.Vector3()

export type HudSnapshot = {
  playing: boolean
  paused: boolean
  player: Snake | null
  gems: number
  energy: number
  powers: Record<PowerId, number>
  feverTime: number
  fever: number
  comboMult: number
  missionIndex: number
  missionProgress: number
  adventure: LevelDef | null
  goalProgress: number
  runTime: number
  bossAlive: boolean
}

export class Hud {
  private hudSize = el('hud-size')
  private hudGems = el('hud-gems')
  private hudTier = el('tier-pill')
  private hudBoost = el<HTMLButtonElement>('boost-btn')
  private hudPower = el('power-pill')
  private hudCombo = el('combo')
  private hudMission = el('mission')
  private hudMissionIcon = el('mission-icon')
  private hudMissionProgress = el('mission-progress')
  private hudMissionFill = el('mission-fill')
  private hudGoalPips = el('goal-pips')
  private hudTimer = el('timer-pill')
  private hudTimerValue = el('timer-value')
  readonly bossBanner = el('boss-banner')
  private hudFever = el('fever')
  private hudFeverFill = el('fever-fill')
  private floatLayer = el('float-layer')
  private screenPoint = { x: 0, y: 0 }
  private lastHudSize = ''
  private lastHudGems = ''
  private lastHudTier = ''
  private lastHudEnergy = ''
  private lastHudPower = ''
  private lastHudCombo = ''
  private lastMissionIcon = ''
  private lastMissionProgress = ''
  private lastMissionFill = ''
  private lastGoalPips = ''
  private lastTimer = ''
  private lastFeverFill = ''
  private lastBossHidden: boolean | null = null
  private lastFeverHot: boolean | null = null
  private lastTimerHot: boolean | null = null

  showBoss(icon?: string): void {
    this.bossBanner.hidden = false
    if (icon) this.bossBanner.textContent = icon
    this.lastBossHidden = false
  }

  hideBoss(): void {
    this.bossBanner.hidden = true
    this.lastBossHidden = true
  }

  update(state: HudSnapshot): void {
    if (!state.playing && !state.paused) return
    const size = String(Math.floor(state.player?.size ?? 0))
    const gems = String(state.gems)
    const tier = evolutionFor(state.player?.size ?? 0).icon
    const energy = state.energy.toFixed(3)
    if (size !== this.lastHudSize) {
      setText(this.hudSize, size)
      this.lastHudSize = size
    }
    if (gems !== this.lastHudGems) {
      setText(this.hudGems, gems)
      this.lastHudGems = gems
    }
    if (tier !== this.lastHudTier) {
      setText(this.hudTier, tier)
      this.lastHudTier = tier
    }
    if (energy !== this.lastHudEnergy) {
      this.hudBoost.style.setProperty('--energy', energy)
      this.lastHudEnergy = energy
    }
    const active = (Object.keys(state.powers) as PowerId[]).find((id) => state.powers[id] > 0)
    const powerText = state.feverTime > 0 ? '🌈' : active ? POWERS[active].icon : ''
    if (powerText !== this.lastHudPower) {
      if (powerText) {
        setHidden(this.hudPower, false)
        setText(this.hudPower, powerText)
      } else setHidden(this.hudPower, true)
      this.lastHudPower = powerText
    }
    const comboText = state.comboMult > 1 ? `x${state.comboMult}` : ''
    if (comboText !== this.lastHudCombo) {
      if (comboText) {
        setHidden(this.hudCombo, false)
        setText(this.hudCombo, comboText)
      } else setHidden(this.hudCombo, true)
      this.lastHudCombo = comboText
    }
    const mission = MISSIONS[state.missionIndex % MISSIONS.length]
    if (state.adventure) {
      const goal = state.adventure.goal
      const progress = state.adventure.kind === 'grow' ? Math.min(goal, Math.floor(state.player?.size ?? 0)) : state.goalProgress
      setHidden(this.hudMission, false)
      if (state.adventure.icon !== this.lastMissionIcon) {
        setText(this.hudMissionIcon, state.adventure.icon)
        this.lastMissionIcon = state.adventure.icon
      }
      const progressText = `${progress}/${goal}`
      if (progressText !== this.lastMissionProgress) {
        setText(this.hudMissionProgress, progressText)
        this.lastMissionProgress = progressText
      }
      const fill = `${Math.min(100, (progress / goal) * 100)}%`
      if (fill !== this.lastMissionFill) {
        setWidth(this.hudMissionFill, fill)
        this.lastMissionFill = fill
      }
      this.renderGoalPips(state.adventure, progress, goal)
      if (state.adventure.timeLimit > 0) {
        const left = Math.max(0, Math.ceil(state.adventure.timeLimit - state.runTime))
        setHidden(this.hudTimer, false)
        const timerText = String(left)
        if (timerText !== this.lastTimer) {
          setText(this.hudTimerValue, timerText)
          this.lastTimer = timerText
        }
        const hot = left <= 8
        if (hot !== this.lastTimerHot) {
          this.hudTimer.classList.toggle('hot', hot)
          this.lastTimerHot = hot
        }
      } else setHidden(this.hudTimer, true)
    } else {
      setHidden(this.hudMission, false)
      setHidden(this.hudGoalPips, true)
      setHidden(this.hudTimer, true)
      if (mission.icon !== this.lastMissionIcon) {
        setText(this.hudMissionIcon, mission.icon)
        this.lastMissionIcon = mission.icon
      }
      const progressText = `${state.missionProgress}/${mission.goal}`
      if (progressText !== this.lastMissionProgress) {
        setText(this.hudMissionProgress, progressText)
        this.lastMissionProgress = progressText
      }
      const fill = `${(state.missionProgress / mission.goal) * 100}%`
      if (fill !== this.lastMissionFill) {
        setWidth(this.hudMissionFill, fill)
        this.lastMissionFill = fill
      }
    }
    const bossHidden = !state.bossAlive || state.adventure?.kind === 'sneak'
    if (bossHidden !== this.lastBossHidden) {
      setHidden(this.bossBanner, bossHidden)
      this.lastBossHidden = bossHidden
    }
    const feverFill = `${(state.feverTime > 0 ? state.feverTime / FEVER_DURATION : state.fever) * 100}%`
    if (feverFill !== this.lastFeverFill) {
      setWidth(this.hudFeverFill, feverFill)
      this.lastFeverFill = feverFill
    }
    const feverHot = state.feverTime > 0
    if (feverHot !== this.lastFeverHot) {
      this.hudFever.classList.toggle('hot', feverHot)
      this.lastFeverHot = feverHot
    }
  }

  updateTags(snakes: Snake[], player: Snake | null, camera: THREE.Camera): void {
    const playerSize = player?.size ?? 0
    for (const snake of snakes) {
      if (!snake.alive || snake.tag.hidden) {
        if (snake.tagStamp !== 'off') {
          snake.tag.style.display = 'none'
          snake.tagStamp = 'off'
        }
        continue
      }
      if (!this.project(camera, snake.x, 1.35 + snake.hopY, snake.z)) {
        if (snake.tagStamp !== 'off') {
          snake.tag.style.display = 'none'
          snake.tagStamp = 'off'
        }
        continue
      }
      const text = snake.asleep ? '💤' : snake.isBoss ? `👑 ${Math.floor(snake.size)}` : String(Math.floor(snake.size))
      let cls = 'snake-tag'
      if (snake.isPlayer) cls += ' you'
      else if (snake.isBoss) cls += ' boss'
      else if (player && snake.size + 0.4 < playerSize) cls += ' smaller'
      else if (player && snake.size > playerSize + 0.4) cls += ' bigger'
      const stamp = `${this.screenPoint.x}|${this.screenPoint.y}|${text}|${cls}`
      if (stamp === snake.tagStamp) continue
      snake.tag.style.display = 'block'
      snake.tag.style.left = `${this.screenPoint.x}px`
      snake.tag.style.top = `${this.screenPoint.y}px`
      snake.tag.textContent = text
      snake.tag.className = cls
      snake.tagStamp = stamp
    }
  }

  floatBadge(text: string, camera: THREE.Camera, player: Snake | null, x?: number, z?: number): void {
    const node = document.createElement('div')
    node.className = 'float-badge'
    node.textContent = text
    let left = window.innerWidth * 0.5
    let top = window.innerHeight * 0.38
    if (x !== undefined && z !== undefined) {
      if (this.project(camera, x, 1.4, z)) {
        left = this.screenPoint.x
        top = this.screenPoint.y
      }
    } else if (player) {
      if (this.project(camera, player.x, 1.6 + player.hopY, player.z)) {
        left = this.screenPoint.x
        top = this.screenPoint.y
      }
    }
    node.style.left = `${left}px`
    node.style.top = `${top}px`
    this.floatLayer.appendChild(node)
    window.setTimeout(() => node.remove(), 1000)
  }

  private renderGoalPips(level: LevelDef, progress: number, goal: number): void {
    const row = this.hudGoalPips
    row.hidden = false
    const count = Math.min(goal, 10)
    const filled = Math.round((progress / goal) * count)
    const key = `${level.icon}|${filled}|${count}`
    if (key === this.lastGoalPips) return
    this.lastGoalPips = key
    row.innerHTML = ''
    for (let i = 0; i < count; i++) {
      const pip = document.createElement('span')
      pip.textContent = i < filled ? level.icon : '⚪'
      row.appendChild(pip)
    }
  }

  private project(camera: THREE.Camera, x: number, y: number, z: number): boolean {
    _proj.set(x, y, z).project(camera)
    if (_proj.z > 1) return false
    this.screenPoint.x = (_proj.x * 0.5 + 0.5) * window.innerWidth
    this.screenPoint.y = (-_proj.y * 0.5 + 0.5) * window.innerHeight
    return true
  }
}
