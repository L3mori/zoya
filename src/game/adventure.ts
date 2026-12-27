import type { BiomeId, HatId, SkinId } from './config'
import { HATS, SKINS } from './config'

export type ChallengeKind =
  | 'gems'
  | 'eat'
  | 'chest'
  | 'hop'
  | 'rings'
  | 'sneak'
  | 'apples'
  | 'grow'
  | 'hearts'
  | 'boss'

export type AiMood = 'cozy' | 'mild' | 'lively' | 'none'

export type LevelDef = {
  id: string
  world: BiomeId
  index: number
  kind: ChallengeKind
  icon: string
  name: string
  goal: number
  timeLimit: number
  star3: number
  star2: number
  aiCount: number
  aiMood: AiMood
  bossName: string
  bossSkin: SkinId
  bossSize: number
}

export type WorldDef = {
  id: BiomeId
  icon: string
  name: string
  starsNeeded: number
  bossIcon: string
}

export const WORLDS: WorldDef[] = [
  { id: 'meadow', icon: '🌿', name: 'Słoneczna Łąka', starsNeeded: 0, bossIcon: '🌼' },
  { id: 'candy', icon: '🍬', name: 'Kraina Słodyczy', starsNeeded: 7, bossIcon: '🍭' },
  { id: 'snow', icon: '❄️', name: 'Śnieżna Wioska', starsNeeded: 14, bossIcon: '⛄' },
]

function level(
  world: BiomeId,
  index: number,
  kind: ChallengeKind,
  icon: string,
  name: string,
  goal: number,
  extras: Partial<LevelDef> = {},
): LevelDef {
  return {
    id: `${world}-${index}`,
    world,
    index,
    kind,
    icon,
    name,
    goal,
    timeLimit: 0,
    star3: 28,
    star2: 48,
    aiCount: 6,
    aiMood: 'cozy',
    bossName: '',
    bossSkin: 'emerald',
    bossSize: 20,
    ...extras,
  }
}

export const LEVELS: LevelDef[] = [
  level('meadow', 1, 'gems', '💎', 'Diamentowy piknik', 4, { star3: 22, star2: 40, aiCount: 5 }),
  level('meadow', 2, 'eat', '😋', 'Małe przekąski', 2, { star3: 26, star2: 46, aiCount: 8 }),
  level('meadow', 3, 'chest', '🎁', 'Ukryta skrzynia', 1, { star3: 24, star2: 44, aiCount: 5 }),
  level('meadow', 4, 'hop', '🟢', 'Skoki na łące', 3, { star3: 22, star2: 40, aiCount: 4 }),
  level('meadow', 5, 'rings', '💫', 'Wyścig przez kółka', 4, { star3: 20, star2: 36, aiCount: 3, aiMood: 'none' }),
  level('meadow', 6, 'sneak', '😴', 'Śpiący olbrzym', 1, { star3: 26, star2: 46, aiCount: 0, aiMood: 'none' }),
  level('meadow', 7, 'boss', '🌼', 'Królowa Stokrotek', 1, {
    star3: 40,
    star2: 70,
    aiCount: 7,
    bossName: 'Królowa Stokrotek',
    bossSkin: 'petal',
    bossSize: 18,
  }),

  level('candy', 1, 'gems', '💎', 'Słodkie diamenty', 8, {
    timeLimit: 55,
    star3: 28,
    star2: 42,
    aiCount: 8,
    aiMood: 'mild',
  }),
  level('candy', 2, 'apples', '🍎', 'Jabłkowa przekąska', 8, { star3: 24, star2: 42, aiCount: 7, aiMood: 'mild' }),
  level('candy', 3, 'eat', '😋', 'Cukierkowe wężyki', 4, { star3: 32, star2: 54, aiCount: 10, aiMood: 'mild' }),
  level('candy', 4, 'chest', '🎁', 'Dwie skrzynie', 2, { star3: 30, star2: 52, aiCount: 7, aiMood: 'mild' }),
  level('candy', 5, 'rings', '💫', 'Lizakowy tor', 6, { star3: 26, star2: 44, aiCount: 4, aiMood: 'none' }),
  level('candy', 6, 'sneak', '😴', 'Śpiący smakołyk', 1, { star3: 28, star2: 50, aiCount: 0, aiMood: 'none' }),
  level('candy', 7, 'boss', '🍭', 'Cukierkowa Królowa', 1, {
    star3: 46,
    star2: 78,
    aiCount: 8,
    aiMood: 'mild',
    bossName: 'Cukierkowa Królowa',
    bossSkin: 'lollipop',
    bossSize: 20,
  }),

  level('snow', 1, 'gems', '💎', 'Śnieżne klejnoty', 10, {
    timeLimit: 50,
    star3: 26,
    star2: 40,
    aiCount: 9,
    aiMood: 'lively',
  }),
  level('snow', 2, 'hearts', '💖', 'Ciepłe serduszka', 6, { star3: 28, star2: 48, aiCount: 8, aiMood: 'mild' }),
  level('snow', 3, 'eat', '😋', 'Śnieżne wężyki', 5, { star3: 36, star2: 60, aiCount: 11, aiMood: 'lively' }),
  level('snow', 4, 'chest', '🎁', 'Lodowe skarby', 3, { star3: 34, star2: 58, aiCount: 8, aiMood: 'mild' }),
  level('snow', 5, 'grow', '🐍', 'Urośnij wysoko', 18, { star3: 32, star2: 54, aiCount: 8, aiMood: 'mild' }),
  level('snow', 6, 'rings', '💫', 'Latarniowy wyścig', 7, { star3: 30, star2: 50, aiCount: 4, aiMood: 'none' }),
  level('snow', 7, 'sneak', '😴', 'Śpiący bałwan', 1, { star3: 30, star2: 52, aiCount: 0, aiMood: 'none' }),
  level('snow', 8, 'boss', '⛄', 'Lodowy Król', 1, {
    star3: 52,
    star2: 86,
    aiCount: 8,
    aiMood: 'lively',
    bossName: 'Lodowy Król',
    bossSkin: 'frost',
    bossSize: 22,
  }),
]

export function levelsFor(world: BiomeId): LevelDef[] {
  return LEVELS.filter((entry) => entry.world === world)
}

export function levelById(id: string): LevelDef | undefined {
  return LEVELS.find((entry) => entry.id === id)
}

export function nextLevel(id: string): LevelDef | undefined {
  const index = LEVELS.findIndex((entry) => entry.id === id)
  return index >= 0 ? LEVELS[index + 1] : undefined
}

export function starsForTime(level: LevelDef, seconds: number): 1 | 2 | 3 {
  if (seconds <= level.star3) return 3
  if (seconds <= level.star2) return 2
  return 1
}

export function totalStars(stars: Record<string, number>): number {
  let sum = 0
  for (const level of LEVELS) sum += Math.max(0, Math.min(3, Math.floor(stars[level.id] || 0)))
  return sum
}

export function bossesBeaten(stars: Record<string, number>): number {
  return LEVELS.filter((level) => level.kind === 'boss' && (stars[level.id] || 0) > 0).length
}

export function worldUnlocked(world: WorldDef, stars: Record<string, number>): boolean {
  return totalStars(stars) >= world.starsNeeded
}

export function levelUnlocked(level: LevelDef, stars: Record<string, number>): boolean {
  const world = WORLDS.find((entry) => entry.id === level.world)
  if (!world || !worldUnlocked(world, stars)) return false
  if (level.index === 1) return true
  const prev = LEVELS.find((entry) => entry.world === level.world && entry.index === level.index - 1)
  return Boolean(prev && (stars[prev.id] || 0) > 0)
}

export function currentLevelId(stars: Record<string, number>): string {
  for (const level of LEVELS) {
    if (levelUnlocked(level, stars) && (stars[level.id] || 0) === 0) return level.id
  }
  return LEVELS[LEVELS.length - 1]?.id ?? 'meadow-1'
}

export function skinUnlockedByStars(id: SkinId, stars: Record<string, number>): boolean {
  const skin = SKINS.find((entry) => entry.id === id)
  if (!skin) return false
  if (skin.stars <= 0 && skin.cost <= 0) return true
  return skin.stars > 0 && totalStars(stars) >= skin.stars
}

export function hatUnlocked(id: HatId, stars: Record<string, number>): boolean {
  const hat = HATS.find((entry) => entry.id === id)
  if (!hat) return false
  if (hat.bosses > 0) return bossesBeaten(stars) >= hat.bosses
  return totalStars(stars) >= hat.stars
}

export function newlyUnlocked(
  before: Record<string, number>,
  after: Record<string, number>,
): { skins: SkinId[]; hats: HatId[]; worlds: BiomeId[] } {
  const skins = SKINS.filter((skin) => skin.stars > 0 && !skinUnlockedByStars(skin.id, before) && skinUnlockedByStars(skin.id, after)).map(
    (skin) => skin.id,
  )
  const hats = HATS.filter((hat) => hat.id !== 'none' && !hatUnlocked(hat.id, before) && hatUnlocked(hat.id, after)).map((hat) => hat.id)
  const worlds = WORLDS.filter((world) => world.starsNeeded > 0 && !worldUnlocked(world, before) && worldUnlocked(world, after)).map(
    (world) => world.id,
  )
  return { skins, hats, worlds }
}
