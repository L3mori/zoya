export type BiomeId = 'meadow' | 'snow' | 'candy'
export type SkinId = 'axolotl' | 'bee' | 'rainbow' | 'dragon' | 'emerald' | 'bunny'
export type PowerId = 'speed' | 'magnet' | 'shield' | 'growth'
export type PickupKind = 'apple' | 'gold' | 'gem' | 'block'
export type UpgradeId = 'start' | 'boost' | 'magnet' | 'shield'
export type AiPersonality = 'timid' | 'hunter' | 'brute'
export type MissionKind = 'eatSmall' | 'gems' | 'slime' | 'chest'

export const ARENA = 28
export const AI_COUNT = 12
export const START_SIZE = 10
export const MAX_SEGMENTS = 46

export const BIOMES: {
  id: BiomeId
  name: string
  blurb: string
}[] = [
  { id: 'meadow', name: 'Słoneczna Łąka', blurb: 'Trawa, dęby i stokrotki' },
  { id: 'snow', name: 'Śnieżna Wioska', blurb: 'Śnieg, świerki i latarenki' },
  { id: 'candy', name: 'Kraina Słodyczy', blurb: 'Pastele i lizaki' },
]

export const SKINS: {
  id: SkinId
  name: string
  cost: number
  body: number
  head: number
  accent: number
}[] = [
  { id: 'axolotl', name: 'Różowy Aksolotl', cost: 0, body: 0xff8fb8, head: 0xff6fa3, accent: 0xffd0e4 },
  { id: 'bee', name: 'Miodowa Pszczółka', cost: 0, body: 0xffd24a, head: 0xffc107, accent: 0x3b2a12 },
  { id: 'rainbow', name: 'Tęczowy Klocek', cost: 0, body: 0xff6b6b, head: 0x7c5cff, accent: 0xffffff },
  { id: 'dragon', name: 'Diamentowy Smok', cost: 25, body: 0x5ad7ff, head: 0x2bb8f0, accent: 0xe8fbff },
  { id: 'emerald', name: 'Szmaragdowy Przyjaciel', cost: 40, body: 0x3dcc7a, head: 0x22a85c, accent: 0xc8ffd8 },
  { id: 'bunny', name: 'Jagodowy Króliczek', cost: 60, body: 0xc77dff, head: 0xa855f7, accent: 0xffd6f5 },
]

export const POWERS: Record<PowerId, { name: string; color: number; duration: number }> = {
  speed: { name: 'Przyspieszenie', color: 0x4fc3f7, duration: 7 },
  magnet: { name: 'Magnes', color: 0xff8a3d, duration: 8 },
  shield: { name: 'Gwiezdna Tarcza', color: 0xffe066, duration: 8 },
  growth: { name: 'Podwójny wzrost', color: 0xc77dff, duration: 9 },
}

export const AI_NAMES = [
  'Pikuś', 'Misia', 'Fasolka', 'Lila', 'Słonko', 'Kokosik',
  'Nutka', 'Brzoskwinka', 'Jagódka', 'Bąbelek', 'Klonik', 'Zygzak',
  'Kropeczka', 'Kamyk',
]

export function gemWord(count: number): string {
  const abs = Math.abs(Math.floor(count))
  const mod10 = abs % 10
  const mod100 = abs % 100
  if (abs === 1) return 'klejnot'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'klejnoty'
  return 'klejnotów'
}

export const AI_SKINS: SkinId[] = ['axolotl', 'bee', 'rainbow', 'dragon', 'emerald', 'bunny']

export function skinById(id: SkinId) {
  return SKINS.find((skin) => skin.id === id) ?? SKINS[0]
}

export function biomeById(id: BiomeId) {
  return BIOMES.find((biome) => biome.id === id) ?? BIOMES[0]
}

export const UPGRADE_COSTS = [6, 10, 16, 24, 34]

export const UPGRADES: { id: UpgradeId; name: string; blurb: string }[] = [
  { id: 'start', name: 'Rozmiar startowy', blurb: 'Zaczynasz z większym wężem' },
  { id: 'boost', name: 'Energia turbo', blurb: 'Pędź dłużej i szybciej łap oddech' },
  { id: 'magnet', name: 'Zasięg magnesu', blurb: 'Klejnoty przylatują z dalsza' },
  { id: 'shield', name: 'Czas tarczy', blurb: 'Moce i tarcza trwają dłużej' },
]

export const EVOLUTIONS = [
  { min: 0, name: 'Mały Wąż', aura: 0xffd0e4 },
  { min: 18, name: 'Zwinny Łowca', aura: 0x7dce4a },
  { min: 30, name: 'Kryształowy Smok', aura: 0x5ce1ff },
  { min: 45, name: 'Król Areny', aura: 0xffd24a },
]

export const MISSIONS: { kind: MissionKind; goal: number; text: string; reward: number }[] = [
  { kind: 'eatSmall', goal: 3, text: 'Zjedz 3 mniejsze węże', reward: 6 },
  { kind: 'gems', goal: 15, text: 'Zbierz 15 diamentów', reward: 8 },
  { kind: 'slime', goal: 3, text: 'Podskocz 3 razy na bloku szlamu', reward: 5 },
  { kind: 'chest', goal: 1, text: 'Otwórz skrzynię skarbów', reward: 7 },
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
