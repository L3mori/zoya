export type BiomeId = 'meadow' | 'snow' | 'candy'
export type SkinId =
  | 'axolotl'
  | 'bee'
  | 'rainbow'
  | 'dragon'
  | 'emerald'
  | 'bunny'
  | 'petal'
  | 'lollipop'
  | 'frost'
  | 'sunshine'
export type HatId = 'none' | 'daisy' | 'bow' | 'beanie' | 'party' | 'crown'
export type PowerId = 'turbo' | 'magnet' | 'shield' | 'fever'
export type PickupKind = 'apple' | 'gold' | 'gem' | 'mega' | 'block'
export type UpgradeId = 'start' | 'boost' | 'magnet' | 'shield'
export type AiPersonality = 'snack' | 'timid' | 'hunter' | 'brute'
export type MissionKind = 'eatSmall' | 'gems' | 'slime' | 'chest'
export type RunPhase = 'early' | 'mid' | 'late'

export const ARENA = 56
export const AI_COUNT = 18
export const START_SIZE = 10
export const MAX_SEGMENTS = 46
export const SNAKE_SCALE = 0.66
export const FEVER_DURATION = 7
export const FEVER_FILL = 1

export const BIOMES: {
  id: BiomeId
  name: string
  blurb: string
  icon: string
}[] = [
  { id: 'meadow', name: 'Słoneczna Łąka', blurb: 'Trawa, dęby i stokrotki', icon: '🌿' },
  { id: 'candy', name: 'Kraina Słodyczy', blurb: 'Pastele i lizaki', icon: '🍬' },
  { id: 'snow', name: 'Śnieżna Wioska', blurb: 'Śnieg, świerki i latarenki', icon: '❄️' },
]

export const SKINS: {
  id: SkinId
  name: string
  cost: number
  stars: number
  body: number
  head: number
  accent: number
}[] = [
  { id: 'axolotl', name: 'Różowy Aksolotl', cost: 0, stars: 0, body: 0xff8fb8, head: 0xff6fa3, accent: 0xffd0e4 },
  { id: 'bee', name: 'Miodowa Pszczółka', cost: 0, stars: 0, body: 0xffd24a, head: 0xffc107, accent: 0x3b2a12 },
  { id: 'rainbow', name: 'Tęczowy Klocek', cost: 0, stars: 0, body: 0xff6b6b, head: 0x7c5cff, accent: 0xffffff },
  { id: 'dragon', name: 'Diamentowy Smok', cost: 25, stars: 0, body: 0x5ad7ff, head: 0x2bb8f0, accent: 0xe8fbff },
  { id: 'emerald', name: 'Szmaragdowy Przyjaciel', cost: 40, stars: 0, body: 0x3dcc7a, head: 0x22a85c, accent: 0xc8ffd8 },
  { id: 'bunny', name: 'Jagodowy Króliczek', cost: 60, stars: 0, body: 0xc77dff, head: 0xa855f7, accent: 0xffd6f5 },
  { id: 'petal', name: 'Stokrotkowa Wstążka', cost: 0, stars: 6, body: 0xffc1dc, head: 0xff8fbe, accent: 0xfff4a8 },
  { id: 'lollipop', name: 'Lizakowy Wir', cost: 0, stars: 14, body: 0xff6b9a, head: 0x7c5cff, accent: 0xffe066 },
  { id: 'frost', name: 'Lodowa Iskierka', cost: 0, stars: 22, body: 0xb9f0ff, head: 0x7ad7ff, accent: 0xffffff },
  { id: 'sunshine', name: 'Słoneczna Gwiazdka', cost: 0, stars: 30, body: 0xffe066, head: 0xffb000, accent: 0xfff4c4 },
]

export const HATS: {
  id: HatId
  name: string
  icon: string
  stars: number
  bosses: number
}[] = [
  { id: 'none', name: 'Bez czapki', icon: '🐍', stars: 0, bosses: 0 },
  { id: 'daisy', name: 'Wianek', icon: '🌼', stars: 3, bosses: 0 },
  { id: 'bow', name: 'Kokarda', icon: '🎀', stars: 8, bosses: 0 },
  { id: 'beanie', name: 'Czapka', icon: '🧢', stars: 15, bosses: 0 },
  { id: 'party', name: 'Impreza', icon: '🎉', stars: 20, bosses: 0 },
  { id: 'crown', name: 'Korona', icon: '👑', stars: 0, bosses: 3 },
]

export const POWERS: Record<PowerId, { name: string; color: number; duration: number; icon: string }> = {
  turbo: { name: 'Turbo', color: 0x4fc3f7, duration: 4.5, icon: '⚡' },
  magnet: { name: 'Magnes', color: 0xff8a3d, duration: 8, icon: '🧲' },
  shield: { name: 'Bańka', color: 0x9be7ff, duration: 8, icon: '🛡️' },
  fever: { name: 'Tęcza', color: 0xff6b9a, duration: 7, icon: '⭐' },
}

export const AI_NAMES = [
  'Pikuś', 'Misia', 'Fasolka', 'Lila', 'Słonko', 'Kokosik',
  'Nutka', 'Brzoskwinka', 'Jagódka', 'Bąbelek', 'Klonik', 'Zygzak',
  'Kropeczka', 'Kamyk', 'Groszek', 'Malinka', 'Ptyś', 'Iskierka',
  'Tuptuś', 'Chmurka',
]

export const AI_SKINS: SkinId[] = ['axolotl', 'bee', 'rainbow', 'dragon', 'emerald', 'bunny']

export function skinById(id: SkinId) {
  return SKINS.find((skin) => skin.id === id) ?? SKINS[0]
}

export function hatById(id: HatId) {
  return HATS.find((hat) => hat.id === id) ?? HATS[0]
}

export function isSkinId(value: unknown): value is SkinId {
  return SKINS.some((skin) => skin.id === value)
}

export function isHatId(value: unknown): value is HatId {
  return HATS.some((hat) => hat.id === value)
}

export function biomeById(id: BiomeId) {
  return BIOMES.find((biome) => biome.id === id) ?? BIOMES[0]
}

export const UPGRADE_COSTS = [6, 10, 16, 24, 34]

export const UPGRADES: { id: UpgradeId; name: string; blurb: string; icon: string }[] = [
  { id: 'start', name: 'Rozmiar startowy', blurb: 'Zaczynasz z większym wężem', icon: '🐍+' },
  { id: 'boost', name: 'Energia turbo', blurb: 'Pędź dłużej i szybciej łap oddech', icon: '⚡' },
  { id: 'magnet', name: 'Zasięg magnesu', blurb: 'Klejnoty przylatują z dalsza', icon: '🧲' },
  { id: 'shield', name: 'Czas tarczy', blurb: 'Moce i tarcza trwają dłużej', icon: '✨' },
]

export const EVOLUTIONS = [
  { min: 0, name: 'Mały Wąż', aura: 0xffd0e4, icon: '🐍' },
  { min: 18, name: 'Zwinny Łowca', aura: 0x7dce4a, icon: '⚡' },
  { min: 30, name: 'Kryształowy Smok', aura: 0x5ce1ff, icon: '💎' },
  { min: 45, name: 'Król Areny', aura: 0xffd24a, icon: '👑' },
]

export const MISSIONS: { kind: MissionKind; goal: number; text: string; reward: number; icon: string }[] = [
  { kind: 'eatSmall', goal: 3, text: 'Zjedz 3 mniejsze węże', reward: 6, icon: '🐍' },
  { kind: 'gems', goal: 15, text: 'Zbierz 15 diamentów', reward: 8, icon: '💎' },
  { kind: 'slime', goal: 3, text: 'Podskocz 3 razy na bloku szlamu', reward: 5, icon: '🟢' },
  { kind: 'chest', goal: 1, text: 'Otwórz skrzynię skarbów', reward: 7, icon: '🎁' },
]

export function evolutionFor(size: number) {
  let current = EVOLUTIONS[0]
  for (const tier of EVOLUTIONS) {
    if (size >= tier.min) current = tier
  }
  return current
}

export function evolutionIndex(size: number): number {
  let index = 0
  for (let i = 0; i < EVOLUTIONS.length; i++) {
    if (size >= EVOLUTIONS[i].min) index = i
  }
  return index
}

export function aiPersonality(index: number): AiPersonality {
  if (index < 8) return 'snack'
  if (index < 13) return 'timid'
  if (index < 16) return 'hunter'
  return 'brute'
}

export function aiStartSize(personality: AiPersonality, index: number): number {
  if (personality === 'snack') return 5 + (index % 3)
  if (personality === 'timid') return 8 + (index % 4)
  if (personality === 'hunter') return 12 + (index % 5)
  return 16 + (index % 5) * 1.4
}

export function runPhaseFor(time: number, size: number): RunPhase {
  if (time < 26 && size < 18) return 'early'
  if (time < 72 && size < 32) return 'mid'
  return 'late'
}
