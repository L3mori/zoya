import type { BiomeId, HatId, SkinId, UpgradeId } from './config'
import { HATS, SKINS, isHatId, isSkinId } from './config'
import { hatUnlocked, skinUnlockedByStars, totalStars } from './adventure'

const KEY = 'zoya-save-v1'

export type UpgradeLevels = Record<UpgradeId, number>

export type SaveData = {
  gems: number
  best: number
  skin: SkinId
  biome: BiomeId
  unlocked: SkinId[]
  muted: boolean
  upgrades: UpgradeLevels
  stars: Record<string, number>
  hat: HatId
  hats: HatId[]
}

const DEFAULT_UPGRADES: UpgradeLevels = { start: 0, boost: 0, magnet: 0, shield: 0 }

const DEFAULTS: SaveData = {
  gems: 0,
  best: 0,
  skin: 'axolotl',
  biome: 'meadow',
  unlocked: ['axolotl', 'bee', 'rainbow'],
  muted: false,
  upgrades: { ...DEFAULT_UPGRADES },
  stars: {},
  hat: 'none',
  hats: ['none'],
}

function isBiome(value: unknown): value is BiomeId {
  return value === 'meadow' || value === 'snow' || value === 'candy'
}

function clampLevel(value: unknown): number {
  return Math.max(0, Math.min(5, Math.floor(Number(value) || 0)))
}

function readUpgrades(value: unknown): UpgradeLevels {
  const raw = value && typeof value === 'object' ? (value as Partial<UpgradeLevels>) : {}
  return {
    start: clampLevel(raw.start),
    boost: clampLevel(raw.boost),
    magnet: clampLevel(raw.magnet),
    shield: clampLevel(raw.shield),
  }
}

function readStars(value: unknown): Record<string, number> {
  const stars: Record<string, number> = {}
  if (!value || typeof value !== 'object') return stars
  for (const [id, raw] of Object.entries(value as Record<string, unknown>)) {
    const n = Math.max(0, Math.min(3, Math.floor(Number(raw) || 0)))
    if (n > 0) stars[id] = n
  }
  return stars
}

function grantAdventureUnlocks(data: SaveData): void {
  for (const skin of SKINS) {
    if (skin.stars > 0 && skinUnlockedByStars(skin.id, data.stars) && !data.unlocked.includes(skin.id)) {
      data.unlocked.push(skin.id)
    }
  }
  for (const hat of HATS) {
    if (hatUnlocked(hat.id, data.stars) && !data.hats.includes(hat.id)) data.hats.push(hat.id)
  }
  if (!data.hats.includes('none')) data.hats.unshift('none')
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      return {
        ...DEFAULTS,
        unlocked: [...DEFAULTS.unlocked],
        upgrades: { ...DEFAULT_UPGRADES },
        stars: {},
        hats: ['none'],
      }
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const unlocked = Array.isArray(parsed.unlocked) ? parsed.unlocked.filter(isSkinId) : [...DEFAULTS.unlocked]
    for (const skin of DEFAULTS.unlocked) {
      if (!unlocked.includes(skin)) unlocked.push(skin)
    }
    const stars = readStars(parsed.stars)
    const hats: HatId[] = Array.isArray(parsed.hats) ? parsed.hats.filter(isHatId) : ['none']
    const data: SaveData = {
      gems: Math.max(0, Math.floor(Number(parsed.gems) || 0)),
      best: Math.max(0, Math.floor(Number(parsed.best) || 0)),
      skin: 'axolotl',
      biome: isBiome(parsed.biome) ? parsed.biome : 'meadow',
      unlocked,
      muted: Boolean(parsed.muted),
      upgrades: readUpgrades(parsed.upgrades),
      stars,
      hat: 'none',
      hats,
    }
    grantAdventureUnlocks(data)
    data.skin = isSkinId(parsed.skin) && data.unlocked.includes(parsed.skin) ? parsed.skin : 'axolotl'
    data.hat = isHatId(parsed.hat) && data.hats.includes(parsed.hat) ? parsed.hat : 'none'
    return data
  } catch {
    return {
      ...DEFAULTS,
      unlocked: [...DEFAULTS.unlocked],
      upgrades: { ...DEFAULT_UPGRADES },
      stars: {},
      hats: ['none'],
    }
  }
}

export function writeSave(data: SaveData): void {
  grantAdventureUnlocks(data)
  localStorage.setItem(KEY, JSON.stringify(data))
}

export function starCount(data: SaveData): number {
  return totalStars(data.stars)
}
