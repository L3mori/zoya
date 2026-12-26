import type { BiomeId, SkinId, UpgradeId } from './config'
import { SKINS } from './config'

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
}

function isSkin(value: unknown): value is SkinId {
  return SKINS.some((skin) => skin.id === value)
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

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULTS, unlocked: [...DEFAULTS.unlocked], upgrades: { ...DEFAULT_UPGRADES } }
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const unlocked = Array.isArray(parsed.unlocked)
      ? parsed.unlocked.filter(isSkin)
      : [...DEFAULTS.unlocked]
    for (const skin of DEFAULTS.unlocked) {
      if (!unlocked.includes(skin)) unlocked.push(skin)
    }
    const skin = isSkin(parsed.skin) && unlocked.includes(parsed.skin) ? parsed.skin : 'axolotl'
    return {
      gems: Math.max(0, Math.floor(Number(parsed.gems) || 0)),
      best: Math.max(0, Math.floor(Number(parsed.best) || 0)),
      skin,
      biome: isBiome(parsed.biome) ? parsed.biome : 'meadow',
      unlocked,
      muted: Boolean(parsed.muted),
      upgrades: readUpgrades(parsed.upgrades),
    }
  } catch {
    return { ...DEFAULTS, unlocked: [...DEFAULTS.unlocked], upgrades: { ...DEFAULT_UPGRADES } }
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(KEY, JSON.stringify(data))
}
