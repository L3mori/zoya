import * as THREE from 'three'
import {
  AI_COUNT,
  AI_NAMES,
  AI_SKINS,
  ARENA,
  BIOMES,
  FEVER_DURATION,
  HATS,
  MISSIONS,
  POWERS,
  SKINS,
  START_SIZE,
  UPGRADE_COSTS,
  UPGRADES,
  aiPersonality,
  aiStartSize,
  evolutionFor,
  evolutionIndex,
  hatById,
  runPhaseFor,
  skinById,
  type BiomeId,
  type HatId,
  type MissionKind,
  type PowerId,
  type RunPhase,
  type SkinId,
  type UpgradeId,
} from './config'
import {
  WORLDS,
  currentLevelId,
  hatUnlocked,
  levelById,
  levelUnlocked,
  levelsFor,
  newlyUnlocked,
  nextLevel,
  starsForTime,
  totalStars,
  worldUnlocked,
  type LevelDef,
} from './adventure'
import { ArenaToys } from './arena'
import { GameAudio } from './audio'
import { Input } from './input'
import { Minimap } from './minimap'
import { Particles } from './particles'
import { PickupField } from './pickups'
import { LevelProps, heartSpots, ringPath } from './props'
import { el } from './dom'
import { Hud } from './hud'
import { clamp, distSq, hex, wrapAngle } from './math'
import { Snake } from './snake'
import { SteerGuide } from './steer'
import { loadSave, writeSave, type SaveData } from './storage'
import { buildWorld, resetWorldMotion, type WorldHandle } from './world'

type Mode = 'home' | 'map' | 'brief' | 'play' | 'pause' | 'over' | 'win' | 'fail'

const STEER_DEADZONE = 1.42
const STEER_SMOOTH = 34
const PLAYER_SPEED = 5.9
const PLAYER_TURN_MAX = 5.35
const PLAYER_KEY_TURN_MAX = 3.15
const TURN_DAMP = 15.5
const TURN_FULL_ANGLE = Math.PI * 0.5
const BOOST_MULT = 1.58

export class Game {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(62, 1, 0.1, 220)
  private canvas: HTMLCanvasElement
  private input: Input
  private audio = new GameAudio()
  private save: SaveData = loadSave()
  private world: WorldHandle | null = null
  private pickups = new PickupField()
  private toys = new ArenaToys()
  private props = new LevelProps()
  private particles = new Particles()
  private guide = new SteerGuide()
  private minimap: Minimap
  private snakes: Snake[] = []
  private player: Snake | null = null
  private boss: Snake | null = null
  private mode: Mode = 'home'
  private camYaw = 0
  private energy = 1
  private roundGems = 0
  private combo = 0
  private comboTimer = 0
  private fever = 0
  private feverTime = 0
  private feverTick = 0
  private padBoost = 0
  private camPunch = 0
  private powers: Record<PowerId, number> = { turbo: 0, magnet: 0, shield: 0, fever: 0 }
  private last = performance.now()
  private attract = 0
  private bossCooldown = 18
  private bossDrop = 0
  private trailTimer = 8
  private runTime = 0
  private phase: RunPhase = 'early'
  private chestPing = 0
  private missionIndex = 0
  private missionProgress = 0
  private tierIndex = 0
  private hemi: THREE.HemisphereLight
  private sun: THREE.DirectionalLight
  private fill: THREE.DirectionalLight
  private raycaster = new THREE.Raycaster()
  private ndc = new THREE.Vector2()
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private hit = new THREE.Vector3()
  private groundTarget = { x: 0, z: 0 }
  private lastComboShown = 1
  private steerSmooth: { x: number; z: number } | null = null
  private steerOmega = 0
  private playSteerTarget: { x: number; z: number } | null = null
  private adventure: LevelDef | null = null
  private briefLevel: LevelDef | null = null
  private mapWorld: BiomeId = 'meadow'
  private goalProgress = 0
  private applesEaten = 0
  private gemsCollected = 0
  private hops = 0
  private ringsPassed = 0
  private heartsGot = 0
  private sleeper: Snake | null = null
  private adventureOver = false
  private lastUnlockIcons = ''
  private now = 0
  private biomeId: BiomeId | null = null
  private worlds = new Map<BiomeId, WorldHandle>()
  private living: Snake[] = []
  private chestBlips: { x: number; z: number }[] = []
  private ringBlips: { x: number; z: number }[] = []
  private heartBlips: { x: number; z: number }[] = []
  private hud = new Hud()

  constructor() {
    this.canvas = el<HTMLCanvasElement>('view')
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.hemi = new THREE.HemisphereLight(0xfff6ea, 0x88aa66, 1.12)
    this.sun = new THREE.DirectionalLight(0xffe2b8, 1.28)
    this.sun.position.set(14, 26, 10)
    this.fill = new THREE.DirectionalLight(0xcfe8ff, 0.38)
    this.fill.position.set(-12, 10, -8)
    this.scene.add(this.hemi, this.sun, this.fill, this.pickups.group, this.toys.group, this.props.group, this.particles.mesh, this.guide.group)
    this.input = new Input(this.canvas, el<HTMLButtonElement>('boost-btn'))
    this.minimap = new Minimap(el<HTMLCanvasElement>('minimap'))
    this.input.onBoostStart = () => {
      this.audio.play('boost')
      if (navigator.vibrate) navigator.vibrate(12)
    }
    this.audio.setMuted(this.save.muted)
    this.bindUi()
    this.applyBiome(this.save.biome)
    this.spawnAttract()
    this.resize()
    window.addEventListener('resize', () => this.resize())
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.mode === 'play') this.setMode('pause')
    })
    this.syncHome()
    this.loop(performance.now())
    ;(window as Window & { __zoya?: Game }).__zoya = this
  }

  private bindUi(): void {
    const unlock = () => this.audio.unlock()
    window.addEventListener('pointerdown', unlock, { once: true })

    el('play-btn').addEventListener('click', () => {
      this.audio.play('click')
      this.startRound()
    })
    el('map-btn').addEventListener('click', () => {
      this.audio.play('click')
      this.openMap()
    })
    el('map-home-btn').addEventListener('click', () => this.goHome())
    el('brief-play').addEventListener('click', () => {
      this.audio.play('click')
      if (this.briefLevel) this.startAdventure(this.briefLevel)
    })
    el('brief-map').addEventListener('click', () => this.openMap())
    el('again-btn').addEventListener('click', () => {
      this.audio.play('click')
      this.startRound()
    })
    el('win-next').addEventListener('click', () => {
      this.audio.play('click')
      const upcoming = this.adventure ? nextLevel(this.adventure.id) : undefined
      if (upcoming && levelUnlocked(upcoming, this.save.stars)) this.openBrief(upcoming)
      else this.openMap()
    })
    el('win-map').addEventListener('click', () => this.openMap())
    el('fail-retry').addEventListener('click', () => {
      this.audio.play('click')
      if (this.adventure) this.startAdventure(this.adventure)
    })
    el('fail-map').addEventListener('click', () => this.openMap())
    el('resume-btn').addEventListener('click', () => this.setMode('play'))
    el('home-btn').addEventListener('click', () => this.leavePlay())
    el('pause-home-btn').addEventListener('click', () => this.leavePlay())
    el('over-home-btn').addEventListener('click', () => this.goHome())
    el('shop-btn').addEventListener('click', () => {
      this.audio.play('click')
      el('shop-screen').hidden = false
      this.renderShop()
    })
    el('shop-close').addEventListener('click', () => {
      this.audio.play('click')
      el('shop-screen').hidden = true
      this.syncHome()
    })
    const toggleMute = () => {
      this.save.muted = !this.save.muted
      this.audio.setMuted(this.save.muted)
      writeSave(this.save)
      this.syncMute()
    }
    el('mute-btn').addEventListener('click', toggleMute)
    el('home-mute').addEventListener('click', toggleMute)

    const biomeRow = el('biome-row')
    for (const biome of BIOMES) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `biome-tile ${biome.id}`
      btn.dataset.biome = biome.id
      btn.textContent = biome.icon
      btn.setAttribute('aria-label', biome.name)
      btn.addEventListener('click', () => {
        this.audio.play('click')
        this.save.biome = biome.id
        writeSave(this.save)
        this.applyBiome(biome.id)
        this.syncHome()
      })
      biomeRow.appendChild(btn)
    }

    const skinGrid = el('skin-grid')
    for (const skin of SKINS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'skin'
      btn.dataset.skin = skin.id
      btn.setAttribute('aria-label', skin.name)
      btn.addEventListener('click', () => this.chooseSkin(skin.id))
      skinGrid.appendChild(btn)
    }

    const hatRow = el('hat-row')
    for (const hat of HATS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'hat'
      btn.dataset.hat = hat.id
      btn.textContent = hat.icon
      btn.setAttribute('aria-label', hat.name)
      btn.addEventListener('click', () => this.chooseHat(hat.id))
      hatRow.appendChild(btn)
    }

    const worldTabs = el('world-tabs')
    for (const world of WORLDS) {
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `biome-tile ${world.id}`
      btn.dataset.world = world.id
      btn.textContent = world.icon
      btn.setAttribute('aria-label', world.name)
      btn.addEventListener('click', () => {
        this.audio.play('click')
        if (!worldUnlocked(world, this.save.stars)) {
          btn.classList.add('locked')
          return
        }
        this.mapWorld = world.id
        this.renderMap()
      })
      worldTabs.appendChild(btn)
    }

    this.syncMute()
  }

  private chooseSkin(id: SkinId): void {
    const skin = skinById(id)
    if (!this.save.unlocked.includes(id)) {
      if (skin.stars > 0) {
        this.audio.play('click')
        return
      }
      if (this.save.gems < skin.cost) {
        this.audio.play('click')
        return
      }
      this.save.gems -= skin.cost
      this.save.unlocked.push(id)
      this.audio.play('unlock')
    } else {
      this.audio.play('click')
    }
    this.save.skin = id
    writeSave(this.save)
    this.syncHome()
  }

  private chooseHat(id: HatId): void {
    if (!this.save.hats.includes(id) && !hatUnlocked(id, this.save.stars)) {
      this.audio.play('click')
      return
    }
    this.audio.play(this.save.hats.includes(id) ? 'click' : 'unlock')
    if (!this.save.hats.includes(id)) this.save.hats.push(id)
    this.save.hat = id
    writeSave(this.save)
    this.syncHome()
  }

  private renderShop(): void {
    el('shop-gems').textContent = String(this.save.gems)
    const list = el('shop-list')
    list.innerHTML = ''
    for (const upgrade of UPGRADES) {
      const level = this.save.upgrades[upgrade.id]
      const maxed = level >= 5
      const cost = maxed ? 0 : UPGRADE_COSTS[level]
      const affordable = !maxed && this.save.gems >= cost
      const card = document.createElement('div')
      card.className = 'shop-card'
      const icon = document.createElement('div')
      icon.className = 'shop-icon'
      icon.textContent = upgrade.icon
      const pips = document.createElement('div')
      pips.className = 'pips'
      pips.textContent = `${'●'.repeat(level)}${'○'.repeat(5 - level)}`
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `price-pill${affordable ? ' ready' : ''}`
      btn.textContent = maxed ? '👑' : `💎 ${cost}`
      btn.disabled = maxed || this.save.gems < cost
      btn.addEventListener('click', () => this.buyUpgrade(upgrade.id))
      card.append(icon, pips, btn)
      list.appendChild(card)
    }
  }

  private buyUpgrade(id: UpgradeId): void {
    const level = this.save.upgrades[id]
    if (level >= 5) return
    const cost = UPGRADE_COSTS[level]
    if (this.save.gems < cost) {
      this.audio.play('click')
      return
    }
    this.save.gems -= cost
    this.save.upgrades[id] = level + 1
    writeSave(this.save)
    this.audio.play('unlock')
    this.renderShop()
    this.syncHome()
  }

  private applyBiome(id: BiomeId): void {
    if (this.world && this.biomeId === id) {
      resetWorldMotion(this.world)
      this.tintBiome(id)
      return
    }
    if (this.world) this.scene.remove(this.world.group)
    let world = this.worlds.get(id)
    if (!world) {
      world = buildWorld(id)
      this.worlds.set(id, world)
    } else {
      resetWorldMotion(world)
    }
    this.world = world
    this.biomeId = id
    this.scene.add(world.group)
    this.scene.background = new THREE.Color(world.sky)
    this.scene.fog = new THREE.Fog(world.fog, world.fogNear, world.fogFar)
    this.tintBiome(id)
  }

  private tintBiome(id: BiomeId): void {
    this.hemi.groundColor = new THREE.Color(id === 'snow' ? 0xddeeff : id === 'candy' ? 0xffc1dc : 0x88aa66)
    this.hemi.color = new THREE.Color(id === 'snow' ? 0xf4fbff : id === 'candy' ? 0xffe6f5 : 0xfff6ea)
  }

  private spawnAttract(): void {
    this.clearSnakes()
    this.pickups.reset()
    this.toys.reset()
    this.props.clear()
    this.boss = null
    this.sleeper = null
    this.phase = 'late'
    for (let i = 0; i < AI_COUNT; i++) this.snakes.push(this.makeAi(i))
  }

  private makeAi(index: number, cozy = false): Snake {
    const snake = new Snake(AI_NAMES[index % AI_NAMES.length], AI_SKINS[index % AI_SKINS.length], false)
    snake.personality = cozy ? (index < 14 ? 'snack' : 'timid') : aiPersonality(index)
    const a = (index / AI_COUNT) * Math.PI * 2
    const r = cozy ? 7 + (index % 6) * 2.4 : 12 + (index % 6) * 5.2
    const size = cozy ? 5 + (index % 3) : aiStartSize(snake.personality, index)
    snake.spawn(Math.cos(a) * r, Math.sin(a) * r, a + 1.2, size)
    this.scene.add(snake.group)
    document.body.appendChild(snake.tag)
    return snake
  }

  private startRound(): void {
    this.audio.unlock()
    this.adventure = null
    this.adventureOver = false
    this.briefLevel = null
    el('shop-screen').hidden = true
    el('map-screen').hidden = true
    this.applyBiome(this.save.biome)
    this.clearSnakes()
    this.pickups.reset(true)
    this.toys.reset(true)
    this.props.clear()
    this.sleeper = null
    this.roundGems = 0
    this.combo = 0
    this.comboTimer = 0
    this.lastComboShown = 1
    this.energy = 1
    this.fever = 0
    this.feverTime = 0
    this.padBoost = 0
    this.camPunch = 0
    this.bossCooldown = 10
    this.bossDrop = 0
    this.trailTimer = 3
    this.runTime = 0
    this.phase = 'early'
    this.chestPing = 0
    this.missionIndex = 0
    this.missionProgress = 0
    this.tierIndex = 0
    this.powers = { turbo: 0, magnet: 0, shield: 0, fever: 0 }
    this.resetSteer()
    this.player = new Snake('Zoya', this.save.skin, true)
    this.player.setHat(this.save.hat)
    this.player.spawn(0, 0, 0, START_SIZE + this.save.upgrades.start * 2)
    this.player.invuln = 4
    this.player.setAura(evolutionFor(this.player.size).aura)
    this.scene.add(this.player.group)
    document.body.appendChild(this.player.tag)
    this.snakes.push(this.player)
    for (let i = 0; i < AI_COUNT; i++) this.snakes.push(this.makeAi(i, true))
    this.boss = null
    this.spawnLootTrails()
    this.setMode('play')
    this.floatBadge('💖')
  }

  private startAdventure(level: LevelDef): void {
    this.audio.unlock()
    this.adventure = level
    this.briefLevel = level
    this.adventureOver = false
    this.goalProgress = 0
    this.applesEaten = 0
    this.gemsCollected = 0
    this.hops = 0
    this.ringsPassed = 0
    this.heartsGot = 0
    el('shop-screen').hidden = true
    el('map-screen').hidden = true
    el('brief-screen').hidden = true
    this.applyBiome(level.world)
    this.clearSnakes()
    this.props.clear()
    this.roundGems = 0
    this.combo = 0
    this.comboTimer = 0
    this.lastComboShown = 1
    this.energy = 1
    this.fever = 0
    this.feverTime = 0
    this.padBoost = 0
    this.camPunch = 0
    this.bossCooldown = 999
    this.bossDrop = 0
    this.trailTimer = 99
    this.runTime = 0
    this.phase = 'mid'
    this.chestPing = 0
    this.missionIndex = 0
    this.missionProgress = 0
    this.tierIndex = 0
    this.powers = { turbo: 0, magnet: 0, shield: 0, fever: 0 }
    this.resetSteer()
    this.setupAdventureToys(level)
    this.player = new Snake('Zoya', this.save.skin, true)
    this.player.setHat(this.save.hat)
    const start = level.kind === 'sneak' ? { x: 0, z: -28, heading: 0 } : { x: 0, z: 0, heading: 0 }
    this.player.spawn(start.x, start.z, start.heading, START_SIZE + this.save.upgrades.start * 2)
    this.player.invuln = 5
    this.player.setAura(evolutionFor(this.player.size).aura)
    this.scene.add(this.player.group)
    document.body.appendChild(this.player.tag)
    this.snakes.push(this.player)
    this.boss = null
    this.sleeper = null
    if (level.kind === 'sneak') this.spawnSleeper(level)
    else if (level.kind === 'boss') this.spawnAdventureBoss(level)
    else this.spawnAdventureAi(level)
    this.setMode('play')
    this.floatBadge(level.icon)
  }

  private setupAdventureToys(level: LevelDef): void {
    this.toys.hideAll()
    if (level.kind === 'gems') {
      this.pickups.resetAdventure({ apples: 18, gold: 6, gems: Math.max(16, level.goal + 8), mega: 2, powers: level.world !== 'meadow' })
      this.pickups.spawnTrail(0, 0, 10, 8, Math.min(8, level.goal + 2))
    } else if (level.kind === 'apples') {
      this.pickups.resetAdventure({ apples: 22, gold: 4, gems: 8, mega: 1, powers: false })
    } else if (level.kind === 'eat' || level.kind === 'grow' || level.kind === 'boss') {
      this.pickups.resetAdventure({ apples: 28, gold: 8, gems: 14, mega: 2, powers: true })
    } else if (level.kind === 'chest') {
      this.pickups.resetAdventure({ apples: 16, gold: 4, gems: 10, mega: 1, powers: false })
      const spots = [
        { x: 18, z: 16 },
        { x: -20, z: 14 },
        { x: 8, z: -22 },
      ].slice(0, level.goal)
      this.toys.placeChestsAt(spots)
      this.chestPing = 3
    } else if (level.kind === 'hop') {
      this.pickups.resetAdventure({ apples: 14, gold: 4, gems: 8, mega: 1, powers: false })
      this.toys.placePadsAt([
        { x: 8, z: 6 },
        { x: -10, z: 12 },
        { x: 14, z: -8 },
        { x: -6, z: -14 },
        { x: 0, z: 18 },
      ])
    } else if (level.kind === 'rings') {
      this.pickups.resetAdventure({ apples: 10, gold: 2, gems: 6, mega: 0, powers: false })
      this.props.placeRings(ringPath(level.goal))
    } else if (level.kind === 'sneak') {
      this.pickups.resetAdventure({ apples: 6, gold: 0, gems: 4, mega: 0, powers: false })
      this.toys.placeChestsAt([{ x: 0, z: 30 }])
      this.chestPing = 3
    } else if (level.kind === 'hearts') {
      this.pickups.resetAdventure({ apples: 12, gold: 3, gems: 8, mega: 1, powers: false })
      this.props.placeHearts(heartSpots(level.goal))
    } else {
      this.pickups.resetAdventure({ apples: 16, gold: 4, gems: 10, mega: 1, powers: false })
    }
  }

  private spawnAdventureAi(level: LevelDef): void {
    if (level.aiMood === 'none' || level.aiCount <= 0) return
    for (let i = 0; i < level.aiCount; i++) {
      const snake = this.makeAi(i, true)
      if (level.aiMood === 'cozy') {
        snake.personality = 'snack'
        snake.size = 5 + (i % 3)
      } else if (level.aiMood === 'mild') {
        snake.personality = i < level.aiCount - 2 ? 'snack' : 'timid'
      } else {
        snake.personality = i < 6 ? 'snack' : i < 9 ? 'timid' : 'hunter'
      }
      this.snakes.push(snake)
    }
  }

  private spawnSleeper(level: LevelDef): void {
    const sleeper = new Snake(level.world === 'snow' ? 'Śpioch' : 'Olbrzym', level.world === 'candy' ? 'lollipop' : level.world === 'snow' ? 'frost' : 'emerald', false)
    sleeper.isBoss = true
    sleeper.personality = 'brute'
    sleeper.spawn(0, 6, Math.PI, level.world === 'meadow' ? 22 : 26)
    sleeper.asleep = true
    sleeper.invuln = 99
    this.scene.add(sleeper.group)
    document.body.appendChild(sleeper.tag)
    this.snakes.push(sleeper)
    this.sleeper = sleeper
    this.boss = sleeper
  }

  private spawnAdventureBoss(level: LevelDef): void {
    const boss = new Snake(level.bossName, level.bossSkin, false)
    boss.isBoss = true
    boss.personality = 'brute'
    boss.spawn(0, 22, Math.PI, level.bossSize)
    boss.invuln = 2
    this.scene.add(boss.group)
    document.body.appendChild(boss.tag)
    this.snakes.push(boss)
    this.boss = boss
    this.bossDrop = 0.4
    this.audio.play('boss')
    this.floatBadge(level.icon)
    this.hud.showBoss(level.icon)
    this.spawnAdventureAi(level)
  }

  private spawnLootTrails(): void {
    const player = this.player
    const trailCount = this.phase === 'early' ? 4 : this.phase === 'late' ? 3 : 3
    if (this.phase === 'early' && player) {
      for (let i = 0; i < trailCount; i++) {
        const a = (i / trailCount) * Math.PI * 2 + 0.4
        const r = 9 + i * 1.6
        this.pickups.spawnTrail(player.x + Math.cos(a) * 3, player.z + Math.sin(a) * 3, player.x + Math.cos(a) * r, player.z + Math.sin(a) * r, 8)
      }
      return
    }
    const chests = this.toys.chests.filter((chest) => chest.alive)
    for (let i = 0; i < Math.min(trailCount, chests.length); i++) {
      const chest = chests[i]
      const a = Math.random() * Math.PI * 2
      const r = 8 + Math.random() * 10
      this.pickups.spawnTrail(chest.x + Math.cos(a) * r, chest.z + Math.sin(a) * r, chest.x, chest.z, this.phase === 'late' ? 11 : 9)
    }
  }

  private goHome(): void {
    this.player = null
    this.boss = null
    this.sleeper = null
    this.adventure = null
    this.briefLevel = null
    this.adventureOver = false
    this.feverTime = 0
    this.applyBiome(this.save.biome)
    this.spawnAttract()
    this.setMode('home')
    this.syncHome()
  }

  private leavePlay(): void {
    if (this.adventure) this.openMap()
    else this.goHome()
  }

  private openMap(): void {
    this.player = null
    this.boss = null
    this.sleeper = null
    this.adventureOver = false
    this.feverTime = 0
    const current = levelById(currentLevelId(this.save.stars))
    this.mapWorld = current?.world ?? 'meadow'
    if (!worldUnlocked(WORLDS.find((world) => world.id === this.mapWorld) ?? WORLDS[0], this.save.stars)) {
      this.mapWorld = 'meadow'
    }
    this.applyBiome(this.mapWorld)
    this.spawnAttract()
    this.setMode('map')
    this.renderMap()
  }

  private openBrief(level: LevelDef): void {
    this.briefLevel = level
    this.adventure = level
    this.applyBiome(level.world)
    this.spawnAttract()
    this.setMode('brief')
    this.renderBrief()
  }

  private renderMap(): void {
    el('map-stars').textContent = String(totalStars(this.save.stars))
    for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('#world-tabs .biome-tile'))) {
      const id = btn.dataset.world as BiomeId
      const world = WORLDS.find((entry) => entry.id === id)
      const locked = !world || !worldUnlocked(world, this.save.stars)
      btn.classList.toggle('selected', id === this.mapWorld)
      btn.classList.toggle('locked', locked)
      btn.textContent = locked ? '🔒' : world?.icon ?? '🌿'
    }
    const map = el('level-map')
    map.innerHTML = ''
    const currentId = currentLevelId(this.save.stars)
    const list = levelsFor(this.mapWorld)
    list.forEach((level, index) => {
      if (index > 0) {
        const path = document.createElement('div')
        path.className = 'level-path'
        map.appendChild(path)
      }
      const unlocked = levelUnlocked(level, this.save.stars)
      const stars = this.save.stars[level.id] || 0
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = `level-node ${level.world}`
      btn.dataset.level = level.id
      btn.setAttribute('aria-label', level.name)
      if (!unlocked) btn.classList.add('locked')
      else if (level.id === currentId) btn.classList.add('current')
      btn.textContent = unlocked ? level.icon : '🔒'
      const starLine = document.createElement('span')
      starLine.className = 'node-stars'
      starLine.textContent = unlocked ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}` : ''
      btn.appendChild(starLine)
      btn.addEventListener('click', () => {
        this.audio.play('click')
        if (!unlocked) return
        this.openBrief(level)
      })
      map.appendChild(btn)
    })
  }

  private renderBrief(): void {
    const level = this.briefLevel
    if (!level) return
    el('brief-icon').textContent = level.icon
    const pips = el('brief-pips')
    pips.innerHTML = ''
    const count = Math.min(level.goal, 10)
    for (let i = 0; i < count; i++) {
      const pip = document.createElement('span')
      pip.textContent = level.icon
      pips.appendChild(pip)
    }
    if (level.timeLimit > 0) {
      const clock = document.createElement('span')
      clock.textContent = '⏱️'
      pips.appendChild(clock)
    }
    const earned = this.save.stars[level.id] || 0
    el('brief-stars').textContent = `${'★'.repeat(earned)}${'☆'.repeat(3 - earned)}`
  }

  private clearSnakes(): void {
    for (const snake of this.snakes) snake.dispose(this.scene)
    this.snakes = []
  }

  private setMode(mode: Mode): void {
    this.mode = mode
    el('home').hidden = mode !== 'home'
    el('map-screen').hidden = mode !== 'map'
    el('brief-screen').hidden = mode !== 'brief'
    el('hud').hidden = mode !== 'play' && mode !== 'pause'
    el('boost-btn').hidden = mode !== 'play'
    el('pause-screen').hidden = mode !== 'pause'
    el('over-screen').hidden = mode !== 'over'
    el('win-screen').hidden = mode !== 'win'
    el('fail-screen').hidden = mode !== 'fail'
    this.minimap.setVisible(mode === 'play' || mode === 'pause')
    if (mode !== 'home') el('shop-screen').hidden = true
    this.input.setEnabled(mode === 'play')
    if (mode !== 'play') {
      this.guide.hide()
      this.resetSteer()
    }
    const hideTags = mode === 'home' || mode === 'map' || mode === 'brief' || mode === 'over' || mode === 'win' || mode === 'fail'
    for (const snake of this.snakes) snake.tag.hidden = hideTags
  }

  private syncHome(): void {
    el('home-best').textContent = String(this.save.best)
    el('home-gems').textContent = String(this.save.gems)
    el('home-stars').textContent = String(totalStars(this.save.stars))
    for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('#biome-row .biome-tile'))) {
      btn.classList.toggle('selected', btn.dataset.biome === this.save.biome)
    }
    for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('#skin-grid .skin'))) {
      const id = btn.dataset.skin as SkinId
      const skin = skinById(id)
      const locked = !this.save.unlocked.includes(id)
      btn.classList.toggle('selected', this.save.skin === id)
      btn.classList.toggle('locked', locked)
      btn.style.background = `radial-gradient(circle at 35% 30%, ${hex(skin.accent)}, ${hex(skin.body)} 46%, ${hex(skin.head)})`
      btn.innerHTML = locked ? `<span class="lock-cost">${skin.stars > 0 ? `⭐ ${skin.stars}` : `💎 ${skin.cost}`}</span>` : ''
    }
    for (const btn of Array.from(document.querySelectorAll<HTMLButtonElement>('#hat-row .hat'))) {
      const id = btn.dataset.hat as HatId
      const hat = hatById(id)
      const locked = !this.save.hats.includes(id)
      btn.classList.toggle('selected', this.save.hat === id)
      btn.classList.toggle('locked', locked)
      btn.innerHTML = locked
        ? `${hat.icon}<span class="lock-cost">${hat.bosses > 0 ? '👑' : `⭐ ${hat.stars}`}</span>`
        : hat.icon
    }
  }

  private syncMute(): void {
    const icon = this.save.muted ? '🔇' : '🔊'
    el('mute-btn').textContent = icon
    el('home-mute').textContent = icon
    el('mute-btn').setAttribute('aria-label', this.save.muted ? 'Włącz dźwięk' : 'Wycisz')
    el('home-mute').setAttribute('aria-label', this.save.muted ? 'Włącz dźwięk' : 'Wycisz')
  }

  private resize(): void {
    const w = window.innerWidth
    const h = window.innerHeight
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    this.now = now
    this.update(dt)
    this.renderer.render(this.scene, this.camera)
    requestAnimationFrame(this.loop)
  }

  private update(dt: number): void {
    if (this.world) {
      for (const cloud of this.world.clouds) {
        cloud.position.x += dt * 0.7
        if (cloud.position.x > 64) cloud.position.x = -64
      }
    }
    this.attract += dt
    const playing = this.mode === 'play'
    if (playing) this.playSteerTarget = this.smoothFingerTarget(dt)
    else this.playSteerTarget = null
    const liveWorld = playing || this.mode === 'home' || this.mode === 'map' || this.mode === 'brief'
    if (liveWorld) {
      const magnetTarget = playing && this.player ? this.player : null
      const range = this.magnetRange()
      this.pickups.update(dt, magnetTarget && (this.powers.magnet > 0 || this.feverTime > 0 || range > 1.5) ? magnetTarget : null, Math.max(range, this.powers.magnet > 0 || this.feverTime > 0 ? 9 : 0), this.now)
      this.toys.update(dt, this.adventure ? true : this.mode !== 'play' || this.phase !== 'early', this.now)
      this.props.update(dt, this.ringsPassed, this.now)
      this.particles.update(dt)
      this.stepSnakes(dt, playing)
      this.resolveCollisions(playing)
      this.rankSnakes()
      if (playing) this.updateEvents(dt)
    }
    this.updateSteerGuide(playing)
    this.updateCamera(dt, playing)
    this.updateHud()
    this.updateTags()
    this.updateMinimap(playing)
  }

  private magnetRange(): number {
    const evo = this.player ? evolutionIndex(this.player.size) : 0
    const power = this.powers.magnet > 0 ? 8 + this.save.upgrades.magnet * 1.4 : 0
    const fever = this.feverTime > 0 ? 7.5 : 0
    const closeZip = 2.6
    return Math.max(power, fever, closeZip, this.save.upgrades.magnet * 1.1 + evo * 0.7)
  }

  private powerDuration(id: PowerId): number {
    return POWERS[id].duration * (1 + this.save.upgrades.shield * 0.12)
  }

  private pointerToGround(clientX: number, clientY: number): { x: number; z: number } | null {
    const w = window.innerWidth
    const h = window.innerHeight
    this.ndc.set((clientX / w) * 2 - 1, -(clientY / h) * 2 + 1)
    this.raycaster.setFromCamera(this.ndc, this.camera)
    const hit = this.raycaster.ray.intersectPlane(this.ground, this.hit)
    if (!hit) return null
    const limit = ARENA - 0.6
    this.groundTarget.x = clamp(hit.x, -limit, limit)
    this.groundTarget.z = clamp(hit.z, -limit, limit)
    return this.groundTarget
  }

  private fingerTarget(): { x: number; z: number } | null {
    if (!this.input.steering) return null
    return this.pointerToGround(this.input.pointerX, this.input.pointerY)
  }

  private resetSteer(): void {
    this.steerSmooth = null
    this.steerOmega = 0
    this.playSteerTarget = null
  }

  private smoothFingerTarget(dt: number): { x: number; z: number } | null {
    const raw = this.fingerTarget()
    if (!raw) {
      this.steerSmooth = null
      return null
    }
    if (!this.steerSmooth) {
      this.steerSmooth = { x: raw.x, z: raw.z }
      return this.steerSmooth
    }
    const blend = 1 - Math.exp(-STEER_SMOOTH * dt)
    this.steerSmooth.x += (raw.x - this.steerSmooth.x) * blend
    this.steerSmooth.z += (raw.z - this.steerSmooth.z) * blend
    return this.steerSmooth
  }

  private turnGain(absDiff: number): number {
    const t = Math.min(1, absDiff / TURN_FULL_ANGLE)
    const eased = t * t * (3 - 2 * t)
    return t * 0.38 + eased * 0.62
  }

  private steerToward(snake: Snake, desired: number, dt: number, maxRate: number): void {
    const diff = wrapAngle(desired - snake.heading)
    const desiredOmega = Math.sign(diff) * maxRate * this.turnGain(Math.abs(diff))
    const damp = 1 - Math.exp(-TURN_DAMP * dt)
    this.steerOmega += (desiredOmega - this.steerOmega) * damp
    const step = this.steerOmega * dt
    if (Math.abs(step) >= Math.abs(diff) && Math.sign(step) === Math.sign(diff)) {
      snake.heading += diff
      this.steerOmega = 0
      return
    }
    snake.heading += step
  }

  private easeSteer(snake: Snake, dt: number): void {
    this.steerOmega *= Math.exp(-TURN_DAMP * dt)
    snake.heading += this.steerOmega * dt
  }

  private updateSteerGuide(playing: boolean): void {
    if (!playing || !this.player?.alive) {
      this.guide.hide()
      return
    }
    const target = this.playSteerTarget
    if (!target) {
      this.guide.hide()
      return
    }
    this.guide.show(this.player.x, 0.55 + this.player.hopY, this.player.z, target.x, target.z)
  }

  private stepSnakes(dt: number, playing: boolean): void {
    this.input.sample()
    if (this.player) {
      const tier = evolutionIndex(this.player.size)
      this.player.chompBonus = tier * 0.1
      this.player.setAura(playing ? evolutionFor(this.player.size).aura : null)
      this.player.fever = this.feverTime > 0
      this.player.shielded = this.powers.shield > 0
      if (this.playSteerTarget) this.player.setLook(this.playSteerTarget.x, this.playSteerTarget.z)
      else this.player.setLook(this.player.x + Math.sin(this.player.heading) * 5, this.player.z + Math.cos(this.player.heading) * 5)
    }
    for (const snake of this.snakes) {
      if (!snake.alive) continue
      if (!snake.isPlayer) {
        snake.setLook(snake.x + Math.sin(snake.heading) * 4, snake.z + Math.cos(snake.heading) * 4)
      }
      if (snake.asleep) {
        snake.boosting = false
        snake.update(dt, 0, ARENA, 1, this.now)
        continue
      }
      if (snake.isPlayer && playing) {
        const target = this.playSteerTarget
        if (target) {
          const dx = target.x - snake.x
          const dz = target.z - snake.z
          if (Math.hypot(dx, dz) >= STEER_DEADZONE) this.steerToward(snake, Math.atan2(dx, dz), dt, PLAYER_TURN_MAX)
          else this.easeSteer(snake, dt)
        } else if (this.input.keyAngle !== null) {
          this.steerToward(snake, this.camYaw + this.input.keyAngle, dt, PLAYER_KEY_TURN_MAX)
        } else {
          this.easeSteer(snake, dt)
        }
        const drain = 0.38 - this.save.upgrades.boost * 0.04
        const regen = 0.22 + this.save.upgrades.boost * 0.035
        const wantBoost = this.input.boosting && this.energy > 0.05
        snake.boosting = wantBoost
        if (wantBoost) this.energy = Math.max(0, this.energy - dt * drain)
        else this.energy = Math.min(1, this.energy + dt * regen)
        if (snake.boosting) this.particles.trail(snake.x, 0.35 + snake.hopY, snake.z, skinById(snake.skin).body)
        if (this.feverTime > 0) {
          this.particles.trail(snake.x, 0.4 + snake.hopY, snake.z, 0xffe066)
        }
      } else {
        this.thinkAi(snake, dt)
      }
      let speed = snake.isPlayer
        ? PLAYER_SPEED
        : snake.isBoss
          ? this.adventure?.kind === 'boss'
            ? this.adventure.world === 'candy'
              ? 4.8
              : 4.4
            : 5.6
          : this.adventure
            ? snake.personality === 'snack'
              ? 4.4
              : snake.personality === 'timid'
                ? 4.8
                : 5.2
            : this.phase === 'early' && this.mode === 'play'
              ? 4.5
              : snake.personality === 'snack'
                ? 5.4
                : this.phase === 'late'
                  ? 6.45
                  : 6.2
      if (snake.isPlayer && this.powers.turbo > 0) speed *= 1.4
      if (snake.isPlayer && this.padBoost > 0) speed *= 1.38
      if (snake.isPlayer && this.feverTime > 0) speed *= 1.08
      snake.update(dt, speed, ARENA, snake.isPlayer ? BOOST_MULT : 1.55, this.now)
    }
    if (playing) {
      for (const key of Object.keys(this.powers) as PowerId[]) {
        this.powers[key] = Math.max(0, this.powers[key] - dt)
      }
      this.comboTimer = Math.max(0, this.comboTimer - dt)
      if (this.comboTimer === 0) {
        this.combo = 0
        this.lastComboShown = 1
      }
      this.padBoost = Math.max(0, this.padBoost - dt)
      this.camPunch = Math.max(0, this.camPunch - dt)
      if (this.feverTime > 0) {
        this.feverTime = Math.max(0, this.feverTime - dt)
        this.feverTick -= dt
        if (this.feverTick <= 0) {
          this.feverTick = 0.28
          this.audio.playFeverTick()
        }
        if (this.feverTime === 0) this.fever = 0
      }
    }
  }

  private thinkAi(snake: Snake, dt: number): void {
    snake.think -= dt
    if (snake.dash > 0) {
      snake.boosting = true
      return
    }
    if (snake.think <= 0) {
      snake.think = 0.22 + Math.random() * 0.3
      let targetX = snake.x + Math.sin(snake.wander) * 8
      let targetZ = snake.z + Math.cos(snake.wander) * 8
      snake.wander += (Math.random() - 0.5) * 1.2

      if (snake.asleep) {
        return
      } else if (snake.isBoss && this.player?.alive) {
        if (this.adventure?.kind === 'boss' && this.adventure.world === 'meadow') {
          snake.wander += 0.04
          targetX = Math.cos(snake.wander) * 14
          targetZ = Math.sin(snake.wander) * 14
        } else if (this.adventure?.kind === 'boss' && this.adventure.world === 'candy' && Math.random() < 0.18) {
          targetX = (Math.random() * 2 - 1) * 24
          targetZ = (Math.random() * 2 - 1) * 24
        } else {
          targetX = this.player.x
          targetZ = this.player.z
        }
      } else if (this.phase === 'late' && (snake.personality === 'hunter' || snake.personality === 'brute')) {
        let best = 18 * 18
        for (const item of this.pickups.items) {
          if (!item.alive) continue
          const d = distSq(item.x, item.z, snake.x, snake.z)
          if (d < best) {
            best = d
            targetX = item.x
            targetZ = item.z
          }
        }
        for (const chest of this.toys.chests) {
          if (!chest.alive) continue
          const d = distSq(chest.x, chest.z, snake.x, snake.z)
          if (d < best) {
            best = d
            targetX = chest.x
            targetZ = chest.z
          }
        }
      } else if (snake.personality === 'hunter' || snake.personality === 'snack') {
        let best = 16 * 16
        for (const item of this.pickups.items) {
          if (!item.alive) continue
          const d = distSq(item.x, item.z, snake.x, snake.z)
          if (d < best) {
            best = d
            targetX = item.x
            targetZ = item.z
          }
        }
        if (snake.personality === 'hunter') {
          for (const chest of this.toys.chests) {
            if (!chest.alive) continue
            const d = distSq(chest.x, chest.z, snake.x, snake.z)
            if (d < best) {
              best = d
              targetX = chest.x
              targetZ = chest.z
            }
          }
        }
      }

      const threat = this.player?.alive ? this.player : null
      for (const other of this.snakes) {
        if (!other.alive || other === snake) continue
        const d = distSq(other.x, other.z, snake.x, snake.z)
        const scareR = snake.personality === 'timid' || snake.personality === 'snack' ? 9 : 6
        const scary = other.size > snake.size + 1 && d < scareR * scareR
        const earlyCalm = (this.phase === 'early' && this.mode === 'play' && !this.adventure) || Boolean(this.adventure && this.adventure.world === 'meadow')
        if (!earlyCalm && (scary || ((snake.personality === 'timid' || snake.personality === 'snack') && threat && threat.size > snake.size + 1 && distSq(threat.x, threat.z, snake.x, snake.z) < 81))) {
          const from = scary ? other : threat
          if (from) {
            targetX = snake.x - (from.x - snake.x)
            targetZ = snake.z - (from.z - snake.z)
          }
        } else if (!earlyCalm && snake.personality !== 'timid' && snake.personality !== 'snack' && other.size + 1 < snake.size && d < 64 && Math.random() < 0.4) {
          targetX = other.x
          targetZ = other.z
        }
      }

      if ((snake.personality === 'brute' || snake.isBoss) && this.player?.alive && !(this.phase === 'early' && this.mode === 'play' && !this.adventure) && !(this.adventure?.world === 'meadow' && this.adventure.kind !== 'boss')) {
        const d = distSq(this.player.x, this.player.z, snake.x, snake.z)
        if (d < 64 && snake.telegraph <= 0 && snake.size > this.player.size) {
          snake.telegraph = 0.7
          snake.think = 0.7
        }
      }
      snake.turnToward(Math.atan2(targetX - snake.x, targetZ - snake.z), 1, 8)
    }
    if (snake.telegraph > 0 && snake.telegraph < 0.08 && snake.dash <= 0) snake.dash = 0.42
    snake.boosting = snake.dash > 0
  }

  private resolveCollisions(playing: boolean): void {
    const reach = 0.48 + (this.player?.chompBonus ?? 0)
    for (const snake of this.snakes) {
      if (!snake.alive) continue
      for (const item of this.pickups.items) {
        if (!item.alive) continue
        const eatR = snake.radius + reach
        if (distSq(item.x, item.z, snake.x, snake.z) < eatR * eatR) {
          item.alive = false
          const comboMult = snake.isPlayer ? this.comboMultiplier() : 1
          const feverMult = snake.isPlayer && this.feverTime > 0 ? 2 : 1
          snake.grow(item.value * feverMult)
          this.particles.burst(item.x, 0.6, item.z, item.kind === 'gem' || item.kind === 'mega' ? 0x5ce1ff : 0xffd24a, item.kind === 'mega' ? 18 : 12)
          if (snake.isPlayer) {
            this.bumpCombo()
            this.addFever(item.kind === 'mega' ? 0.16 : item.kind === 'gem' ? 0.08 : 0.045)
            if (item.kind === 'gem' || item.kind === 'mega') {
              const gained = feverMult * comboMult * (item.kind === 'mega' ? 2 : 1)
              this.roundGems += gained
              this.save.gems += gained
              this.audio.play('gem')
              this.addMission('gems', 1)
              this.gemsCollected += item.kind === 'mega' ? 2 : 1
              this.bumpAdventure('gems', item.kind === 'mega' ? 2 : 1)
              this.floatBadge(item.kind === 'mega' ? '💎' : `+${gained}`, item.x, item.z)
              this.particles.confetti(item.x, 0.8, item.z, item.kind === 'mega' ? 14 : 8)
              if (item.kind === 'mega') this.camPunch = 0.18
            } else {
              this.audio.play('eat')
              if (item.kind === 'apple' || item.kind === 'gold') {
                this.applesEaten += 1
                this.bumpAdventure('apples', 1)
              }
              this.floatBadge('⭐', item.x, item.z)
            }
            if (navigator.vibrate) navigator.vibrate(8)
          }
        }
      }
      if (snake.isPlayer) {
        for (const power of this.pickups.powers) {
          if (!power.alive) continue
          const powerR = snake.radius + 0.75
          if (distSq(power.x, power.z, snake.x, snake.z) < powerR * powerR) {
            power.alive = false
            this.grantPower(power.id)
            this.particles.burst(power.x, 0.8, power.z, POWERS[power.id].color, 16)
            this.floatBadge(POWERS[power.id].icon, power.x, power.z)
          }
        }
        this.touchToys(snake)
      }
    }

    for (const hunter of this.snakes) {
      if (!hunter.alive) continue
      for (const prey of this.snakes) {
        if (!prey.alive || prey === hunter) continue
        if (prey.airborne && prey.isPlayer) continue
        if (!prey.containsPoint(hunter.x, hunter.z, -0.06)) continue
        if (prey.isBoss) {
          if (this.adventure?.kind === 'sneak' && hunter.isPlayer) {
            this.failAdventure()
            continue
          }
          if (hunter.isPlayer && (hunter.size > prey.size || this.powers.shield > 0)) this.defeatBoss(prey)
          continue
        }
        if (hunter.isBoss && prey.isPlayer && this.adventure?.kind === 'sneak') {
          this.failAdventure()
          continue
        }
        if (hunter.isBoss && prey.isPlayer && (prey.invuln > 0 || this.powers.shield > 0 || prey.airborne)) continue
        if (hunter.isBoss && prey.isPlayer && this.adventure?.kind === 'boss' && this.adventure.world === 'meadow') {
          prey.invuln = Math.max(prey.invuln, 1.4)
          continue
        }
        if (hunter.size > prey.size + 0.4) this.eatSnake(hunter, prey)
        else if (prey.size > hunter.size + 0.4 && hunter.invuln <= 0 && !(hunter.isPlayer && this.powers.shield > 0) && !hunter.airborne) {
          if (this.adventure && hunter.isPlayer && this.adventure.world === 'meadow') {
            hunter.invuln = 1.6
            continue
          }
          this.killSnake(hunter)
        }
      }
    }

    if (playing && this.player) this.touchAdventure(this.player)
    if (playing && this.player && !this.player.alive) {
      if (this.adventure) this.failAdventure()
      else this.endRound()
    }
  }

  private touchToys(player: Snake): void {
    if (this.phase === 'early' && !this.adventure) return
    for (const pad of this.toys.pads) {
      if (pad.cool > 0) continue
      if (distSq(pad.x, pad.z, player.x, player.z) < 1.44 && player.launchHop()) {
        pad.cool = 0.7
        this.audio.play('hop')
        this.particles.burst(pad.x, 0.4, pad.z, 0x7dff6a, 10)
        this.addMission('slime', 1)
        this.hops += 1
        this.bumpAdventure('hop', 1)
      }
    }
    for (const ring of this.toys.rings) {
      if (ring.cool > 0) continue
      if (distSq(ring.x, ring.z, player.x, player.z) < 1.5625) {
        ring.cool = 1.4
        this.padBoost = 1.15
        this.audio.play('whoosh')
        this.particles.confetti(ring.x, 0.5, ring.z, 10)
        this.floatBadge('💨', ring.x, ring.z)
      }
    }
    for (const chest of this.toys.chests) {
      if (!chest.alive) continue
      const chestR = player.radius + 0.95
      if (distSq(chest.x, chest.z, player.x, player.z) < chestR * chestR) {
        chest.alive = false
        chest.group.visible = false
        this.pickups.burst(chest.x, chest.z, 16, true)
        const ids: PowerId[] = ['turbo', 'magnet', 'shield', 'fever']
        this.grantPower(ids[Math.floor(Math.random() * ids.length)])
        const gained = this.feverTime > 0 ? 8 : 4
        this.roundGems += gained
        this.save.gems += gained
        this.audio.play('chest')
        this.particles.confetti(chest.x, 0.9, chest.z, 22)
        this.addMission('chest', 1)
        this.bumpAdventure('chest', 1)
        if (this.adventure?.kind === 'sneak') this.bumpAdventure('sneak', 1)
        this.addFever(0.2)
        this.camPunch = 0.2
        this.floatBadge('🎁', chest.x, chest.z)
        this.floatBadge(`+${gained}`, chest.x, chest.z)
      }
    }
  }

  private grantPower(id: PowerId): void {
    if (id === 'turbo') {
      this.energy = 1
      this.powers.turbo = this.powerDuration('turbo')
    } else if (id === 'fever') {
      this.addFever(0.55)
      this.powers.fever = 0.4
    } else {
      this.powers[id] = this.powerDuration(id)
    }
    if (id === 'shield' && this.player) this.player.invuln = Math.max(this.player.invuln, this.powers.shield)
    this.audio.play('power')
  }

  private addFever(amount: number): void {
    if (this.feverTime > 0) return
    this.fever = Math.min(1, this.fever + amount + Math.min(0.06, this.combo * 0.008))
    if (this.fever >= 1) this.startFever()
  }

  private startFever(): void {
    this.fever = 1
    this.feverTime = FEVER_DURATION
    this.feverTick = 0
    this.audio.play('fever')
    this.floatBadge('🌈')
    this.floatBadge('💖')
    this.floatBadge('⭐')
    if (this.player) this.particles.confetti(this.player.x, 1.1, this.player.z, 24)
    if (navigator.vibrate) navigator.vibrate([10, 24, 10, 24, 16])
  }

  private bumpCombo(): void {
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1
    this.comboTimer = 2.4
    this.audio.playCombo(this.combo)
    const mult = this.comboMultiplier()
    if (mult > this.lastComboShown) {
      this.lastComboShown = mult
      this.floatBadge(`x${mult}`)
    }
  }

  private comboMultiplier(): number {
    if (this.combo >= 8) return 4
    if (this.combo >= 5) return 3
    if (this.combo >= 3) return 2
    return 1
  }

  private addMission(kind: MissionKind, amount: number): void {
    if (this.mode !== 'play') return
    const mission = MISSIONS[this.missionIndex % MISSIONS.length]
    if (mission.kind !== kind) return
    this.missionProgress = Math.min(mission.goal, this.missionProgress + amount)
    if (this.missionProgress >= mission.goal) {
      this.save.gems += mission.reward
      this.roundGems += mission.reward
      writeSave(this.save)
      this.audio.play('mission')
      this.floatBadge('✨')
      this.floatBadge(`+${mission.reward}`)
      if (this.player) this.particles.burst(this.player.x, 1, this.player.z, 0xffe066, 18)
      this.missionIndex += 1
      this.missionProgress = 0
    }
  }

  private updateEvents(dt: number): void {
    this.runTime += dt
    this.chestPing = Math.max(0, this.chestPing - dt)
    if (this.adventure) {
      this.updateAdventure(dt)
      return
    }
    const nextPhase = runPhaseFor(this.runTime, this.player?.size ?? 0)
    if (nextPhase !== this.phase) this.enterPhase(nextPhase)
    if (this.player) {
      const nextTier = evolutionIndex(this.player.size)
      if (nextTier > this.tierIndex) {
        this.tierIndex = nextTier
        const tier = evolutionFor(this.player.size)
        this.audio.play('mission')
        this.particles.confetti(this.player.x, 1, this.player.z, 18)
        this.floatBadge(tier.icon)
        this.floatBadge('💖')
        this.floatBadge('⭐')
      }
    }
    this.trailTimer -= dt
    if (this.trailTimer <= 0) {
      this.trailTimer = this.phase === 'early' ? 7 : this.phase === 'late' ? 9 : 11
      this.spawnLootTrails()
    }
    if (this.boss?.alive) {
      this.bossDrop -= dt
      if (this.bossDrop <= 0) {
        this.bossDrop = 1.1
        const tail = this.boss.body[this.boss.body.length - 1] ?? this.boss
        this.pickups.spawn('gold', tail.x, tail.z, 3)
      }
    } else if (this.phase === 'late') {
      this.bossCooldown -= dt
      if (this.bossCooldown <= 0) this.spawnBoss()
    }
  }

  private enterPhase(phase: RunPhase): void {
    this.phase = phase
    this.pickups.setPace(phase)
    const chestsAppeared = this.toys.syncPhase(phase)
    if (phase === 'mid') {
      this.chestPing = 2.2
      this.audio.play('ping')
      this.floatBadge('🎁')
      this.floatBadge('⭐')
      this.spawnLootTrails()
      this.growRivals(1.18)
    } else if (phase === 'late') {
      this.audio.play('ping')
      this.floatBadge('💎')
      this.growRivals(1.28)
      this.bossCooldown = Math.min(this.bossCooldown, 8)
      if (this.player) {
        for (let i = 0; i < 4; i++) this.pickups.spawn('mega')
        this.particles.confetti(this.player.x, 1, this.player.z, 12)
      }
    }
    if (chestsAppeared) this.chestPing = Math.max(this.chestPing, 2.2)
  }

  private growRivals(mult: number): void {
    for (const snake of this.snakes) {
      if (!snake.alive || snake.isPlayer || snake.isBoss) continue
      if (snake.personality === 'snack') continue
      snake.size = Math.max(snake.size, snake.size * mult)
      if (this.phase === 'mid' && snake.personality === 'timid') snake.personality = 'hunter'
      if (this.phase === 'late' && snake.personality === 'hunter' && snake.size > 16) snake.personality = 'brute'
    }
  }

  private spawnBoss(): void {
    const boss = new Snake('Król Węży', 'dragon', false)
    boss.isBoss = true
    boss.personality = 'brute'
    const size = Math.max(26, (this.player?.size ?? 12) + 8)
    boss.spawn(ARENA - 8, 0, Math.PI, size)
    boss.invuln = 2
    this.scene.add(boss.group)
    document.body.appendChild(boss.tag)
    this.snakes.push(boss)
    this.boss = boss
    this.bossDrop = 0.4
    this.audio.play('boss')
    this.floatBadge('👑')
    this.floatBadge('💖')
    this.particles.confetti(boss.x, 1.2, boss.z, 16)
    this.hud.showBoss()
  }

  private defeatBoss(boss: Snake): void {
    boss.alive = false
    boss.group.visible = false
    boss.tag.hidden = true
    this.pickups.burst(boss.x, boss.z, 22, true)
    this.particles.confetti(boss.x, 1.2, boss.z, 28)
    const reward = 14 * this.comboMultiplier() * (this.feverTime > 0 ? 2 : 1)
    this.save.gems += reward
    this.roundGems += reward
    this.player?.grow(10)
    writeSave(this.save)
    this.audio.play('mission')
    this.floatBadge('👑', boss.x, boss.z)
    this.floatBadge(`+${reward}`, boss.x, boss.z)
    this.hud.hideBoss()
    this.boss = null
    this.bossCooldown = 26
    this.camPunch = 0.24
    if (navigator.vibrate) navigator.vibrate([12, 40, 18])
    if (this.adventure?.kind === 'boss') this.winAdventure()
  }

  private eatSnake(hunter: Snake, prey: Snake): void {
    prey.alive = false
    prey.group.visible = false
    prey.tag.hidden = true
    const gain = Math.max(3, Math.floor(prey.size * 0.45))
    const feverMult = hunter.isPlayer && this.feverTime > 0 ? 2 : 1
    hunter.grow(gain * feverMult)
    this.pickups.burst(prey.x, prey.z, Math.min(16, 6 + Math.floor(prey.size / 3)), true)
    this.particles.confetti(prey.x, 0.8, prey.z, 18)
    if (hunter.isPlayer) {
      this.bumpCombo()
      this.addFever(0.12)
      hunter.grow(this.comboMultiplier())
      this.audio.play('chomp')
      this.addMission('eatSmall', 1)
      this.bumpAdventure('eat', 1)
      this.camPunch = 0.16
      this.floatBadge(`+${gain * feverMult}`, prey.x, prey.z)
      if (navigator.vibrate) navigator.vibrate([10, 30, 12])
    }
    if (!prey.isPlayer && !prey.isBoss) {
      window.setTimeout(() => {
        if (!this.adventure && (this.mode === 'home' || this.mode === 'play')) this.respawnAi(prey)
      }, 1800)
    }
  }

  private killSnake(snake: Snake): void {
    if (!snake.alive) return
    snake.alive = false
    snake.group.visible = false
    snake.tag.hidden = true
    this.pickups.burst(snake.x, snake.z, 10, true)
    this.particles.burst(snake.x, 0.8, snake.z, 0xff8fb8, 16)
    if (snake.isPlayer) this.audio.play('hurt')
    else if (!snake.isBoss) {
      window.setTimeout(() => {
        if (!this.adventure && (this.mode === 'home' || this.mode === 'play')) this.respawnAi(snake)
      }, 1800)
    }
  }

  private respawnAi(snake: Snake): void {
    if (snake.alive) return
    const a = Math.random() * Math.PI * 2
    const r = 16 + Math.random() * 28
    const size =
      this.phase === 'early'
        ? 5 + Math.random() * 2.4
        : snake.personality === 'snack'
          ? 5 + Math.random() * 3
          : this.phase === 'late'
            ? 10 + Math.random() * 12
            : 7 + Math.random() * 10
    if (this.phase === 'early') snake.personality = 'snack'
    snake.spawn(Math.cos(a) * r, Math.sin(a) * r, a, size)
  }

  private endRound(): void {
    const size = Math.floor(this.player?.size ?? 0)
    if (size > this.save.best) this.save.best = size
    writeSave(this.save)
    el('over-size').textContent = String(size)
    el('over-gems').textContent = String(this.roundGems)
    el('over-best').textContent = String(this.save.best)
    this.hud.hideBoss()
    this.setMode('over')
    this.syncHome()
  }

  private rankSnakes(): void {
    this.living.length = 0
    for (const snake of this.snakes) {
      if (snake.alive) this.living.push(snake)
    }
    this.living.sort((a, b) => b.size - a.size)
    for (let i = 0; i < this.living.length; i++) this.living[i].rank = i + 1
  }

  private floatBadge(text: string, x?: number, z?: number): void {
    this.hud.floatBadge(text, this.camera, this.player, x, z)
  }

  private updateCamera(dt: number, playing: boolean): void {
    if (playing && this.player?.alive) {
      const yawDiff = wrapAngle(this.player.heading - this.camYaw)
      this.camYaw += yawDiff * Math.min(1, dt * 5.2)
      const grow = Math.min(1, Math.max(0, (this.player.size - 10) / 40))
      const dist = 12.4 + grow * 4.2
      const height = 10.4 + grow * 3.1 + this.player.hopY * 0.45
      const punch = this.camPunch > 0 ? Math.sin(this.camPunch * 28) * 0.18 : 0
      const tx = this.player.x - Math.sin(this.camYaw) * dist
      const tz = this.player.z - Math.cos(this.camYaw) * dist
      const follow = Math.min(1, dt * 6.2)
      this.camera.position.x += (tx - this.camera.position.x) * follow
      this.camera.position.y += (height + punch - this.camera.position.y) * follow
      this.camera.position.z += (tz - this.camera.position.z) * follow
      this.camera.lookAt(this.player.x + Math.sin(this.camYaw) * 3.4, 0.5 + this.player.hopY, this.player.z + Math.cos(this.camYaw) * 3.4)
    } else {
      const yaw = this.attract * 0.1
      this.camYaw = yaw
      this.camera.position.set(Math.sin(yaw) * 38, 22, Math.cos(yaw) * 38)
      this.camera.lookAt(0, 0.5, 0)
    }
  }

  private updateHud(): void {
    this.hud.update({
      playing: this.mode === 'play',
      paused: this.mode === 'pause',
      player: this.player,
      gems: this.save.gems,
      energy: this.energy,
      powers: this.powers,
      feverTime: this.feverTime,
      fever: this.fever,
      comboMult: this.comboMultiplier(),
      missionIndex: this.missionIndex,
      missionProgress: this.missionProgress,
      adventure: this.adventure,
      goalProgress: this.goalProgress,
      runTime: this.runTime,
      bossAlive: Boolean(this.boss?.alive),
    })
  }

  private updateMinimap(playing: boolean): void {
    if (!playing && this.mode !== 'pause') return
    this.chestBlips.length = 0
    for (const chest of this.toys.chests) {
      if (chest.alive) this.chestBlips.push(chest)
    }
    this.ringBlips.length = 0
    for (const ring of this.props.rings) {
      if (!ring.done) this.ringBlips.push(ring)
    }
    this.heartBlips.length = 0
    for (const heart of this.props.hearts) {
      if (heart.alive) this.heartBlips.push(heart)
    }
    this.minimap.draw(
      this.player?.alive ? this.player : null,
      this.player?.heading ?? 0,
      this.chestBlips,
      this.boss?.alive && this.adventure?.kind !== 'sneak' ? this.boss : null,
      this.chestPing > 0 ? 1 : 0,
      {
        rings: this.ringBlips,
        hearts: this.heartBlips,
        sleeper: this.sleeper?.alive ? this.sleeper : null,
      },
      this.now,
    )
  }

  private updateTags(): void {
    this.hud.updateTags(this.snakes, this.player, this.camera)
  }

  private bumpAdventure(kind: LevelDef['kind'], amount: number): void {
    if (!this.adventure || this.adventureOver || this.mode !== 'play') return
    if (this.adventure.kind !== kind) return
    this.goalProgress = Math.min(this.adventure.goal, this.goalProgress + amount)
    if (this.goalProgress >= this.adventure.goal) this.winAdventure()
  }

  private touchAdventure(player: Snake): void {
    if (!this.adventure || this.adventureOver) return
    if (this.adventure.kind === 'rings') {
      const next = this.props.rings[this.ringsPassed]
      if (next && distSq(next.x, next.z, player.x, player.z) < 2.89) {
        next.done = true
        this.ringsPassed += 1
        this.audio.play('whoosh')
        this.particles.confetti(next.x, 0.8, next.z, 12)
        this.floatBadge('💫', next.x, next.z)
        this.bumpAdventure('rings', 1)
      }
    }
    if (this.adventure.kind === 'hearts') {
      for (const heart of this.props.hearts) {
        if (!heart.alive) continue
        const heartR = player.radius + 0.9
        if (distSq(heart.x, heart.z, player.x, player.z) < heartR * heartR) {
          heart.alive = false
          heart.group.visible = false
          this.heartsGot += 1
          this.audio.play('gem')
          this.particles.confetti(heart.x, 0.8, heart.z, 10)
          this.floatBadge('💖', heart.x, heart.z)
          this.bumpAdventure('hearts', 1)
        }
      }
    }
  }

  private updateAdventure(dt: number): void {
    const level = this.adventure
    if (!level || this.adventureOver) return
    if (level.kind === 'grow' && this.player) {
      this.goalProgress = Math.min(level.goal, Math.floor(this.player.size))
      if (this.player.size >= level.goal) this.winAdventure()
    }
    if (level.timeLimit > 0 && this.runTime >= level.timeLimit) {
      this.failAdventure()
      return
    }
    if (this.sleeper?.alive) {
      this.props.showSleeper(this.sleeper.x, this.sleeper.z, this.sleeper.asleep, this.now)
      const chest = this.toys.chests.find((entry) => entry.alive)
      if (chest) this.props.showBeacon(chest.x, chest.z, true)
      if (this.player?.alive) {
        const dist = Math.hypot(this.player.x - this.sleeper.x, this.player.z - this.sleeper.z)
        const wake = level.world === 'meadow' ? 5.2 : level.world === 'candy' ? 6.1 : 6.8
        if (this.sleeper.asleep && dist < wake) {
          this.sleeper.asleep = false
          this.sleeper.invuln = 0
          this.audio.play('boss')
          this.floatBadge('👀')
        }
        if (!this.sleeper.asleep && dist > wake + 6) {
          this.sleeper.asleep = true
          this.sleeper.invuln = 99
          this.floatBadge('💤')
        }
      }
    } else {
      this.props.showSleeper(0, 0, false, this.now)
      this.props.showBeacon(0, 0, false)
    }
    if (level.kind === 'boss' && this.boss?.alive) {
      this.bossDrop -= dt
      if (this.bossDrop <= 0) {
        this.bossDrop = level.world === 'candy' ? 0.7 : 1.05
        const tail = this.boss.body[this.boss.body.length - 1] ?? this.boss
        this.pickups.spawn(level.world === 'snow' ? 'gem' : 'gold', tail.x, tail.z, 3)
        if (level.world === 'candy') this.pickups.spawn('apple', tail.x + 1.2, tail.z, 1)
      }
      if (level.world === 'candy' && Math.random() < dt * 0.35) this.boss.launchHop()
    }
    void dt
  }

  private winAdventure(): void {
    const level = this.adventure
    if (!level || this.adventureOver) return
    this.adventureOver = true
    const before = { ...this.save.stars }
    const earned = starsForTime(level, this.runTime)
    const prev = this.save.stars[level.id] || 0
    this.save.stars[level.id] = Math.max(prev, earned)
    const reward = 3 + earned * 2
    this.save.gems += reward
    this.roundGems += reward
    writeSave(this.save)
    const unlocks = newlyUnlocked(before, this.save.stars)
    const icons = [
      ...unlocks.worlds.map((id) => WORLDS.find((world) => world.id === id)?.icon ?? '🗺️'),
      ...unlocks.skins.map(() => '🐍'),
      ...unlocks.hats.map((id) => hatById(id).icon),
    ]
    this.lastUnlockIcons = icons.join(' ')
    if (unlocks.skins.length) {
      for (const id of unlocks.skins) {
        if (!this.save.unlocked.includes(id)) this.save.unlocked.push(id)
      }
      writeSave(this.save)
    }
    this.audio.play('mission')
    if (this.player) this.particles.confetti(this.player.x, 1.1, this.player.z, 26)
    el('win-stars').textContent = `${'⭐'.repeat(earned)}${'☆'.repeat(3 - earned)}`
    const unlock = el('win-unlock')
    if (this.lastUnlockIcons) {
      unlock.hidden = false
      unlock.textContent = this.lastUnlockIcons
    } else unlock.hidden = true
    this.hud.hideBoss()
    this.setMode('win')
    this.syncHome()
  }

  private failAdventure(): void {
    if (!this.adventure || this.adventureOver) return
    this.adventureOver = true
    this.audio.play('hurt')
    this.hud.hideBoss()
    this.setMode('fail')
  }

  smokeCollect(): void {
    if (!this.player || !this.adventure || this.mode !== 'play') return
    const gem = this.pickups.items.find((item) => item.alive && (item.kind === 'gem' || item.kind === 'mega'))
    if (gem) {
      this.player.x = gem.x
      this.player.z = gem.z
    }
  }

  smokeFinish(): void {
    if (this.adventure && this.mode === 'play') this.winAdventure()
  }

  smokeState(): { mode: Mode; level: string | null; stars: number; gems: number } {
    return {
      mode: this.mode,
      level: this.adventure?.id ?? this.briefLevel?.id ?? null,
      stars: totalStars(this.save.stars),
      gems: this.save.gems,
    }
  }
}
