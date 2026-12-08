/** A material id and an amount. Negative ids are pseudo materials (see PSEUDO). */
export type Cost = [id: number, count: number]

export const MORA = 202
/** Pseudo materials: experience points, converted from books/ores in the inventory. */
export const CHAR_XP = -1
export const WEAPON_XP = -2

export const ELEMENTS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo'] as const
export const WEAPON_TYPES = ['Sword', 'Claymore', 'Polearm', 'Bow', 'Catalyst'] as const
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export type MatType =
  | 'mora'
  | 'charXp'
  | 'weaponXp'
  | 'gem'
  | 'boss'
  | 'weekly'
  | 'book'
  | 'crown'
  | 'weaponMat'
  | 'local'
  | 'common'
  | 'other'

export interface GiChar {
  /** slug of the name, e.g. "furina"; "traveler" for Aether/Lumine */
  id: string
  name: string
  rarity: number
  /** element name; "None" for the Traveler (chosen by the player) */
  element: string
  weapon: string
  region: string
  icon?: string
  /** ascension costs, phase 1..6 */
  asc: Cost[][]
  /** talent costs, index 0 = level 1→2 … index 8 = level 9→10; null when not available */
  talent: Cost[][] | null
  /** Traveler only: talent costs per element */
  travelerTalents?: Record<string, Cost[][]>
  version?: string
}

export interface GiWeapon {
  id: string
  name: string
  rarity: number
  type: string
  icon?: string
  /** ascension costs, phase 1..4 (1-2★) or 1..6 */
  asc: Cost[][]
}

export interface GiMaterial {
  id: number
  name: string
  rarity: number
  type: MatType
  typeText: string
  icon: string
  /** 0 = Monday … 6 = Sunday (talent books and weapon materials) */
  days?: number[]
  /** domain or boss that drops it */
  source?: string
  /** crafting family (3 of tier n make 1 of tier n+1), with tier 0 = lowest */
  family?: string
  tier?: number
  sort: number
}

export interface GiDomain {
  id: string
  name: string
  kind: 'talent' | 'weapon' | 'artifact'
  region: string
  /** talent and weapon domains: lowest-tier material of each family, with its days */
  mats?: Array<{ family: string; days: number[] }>
  /** artifact domains: the two 5★ sets */
  sets?: string[]
}

export interface GiBoss {
  id: string
  name: string
  kind: 'world' | 'weekly'
  /** boss materials it drops (used by characters) */
  drops: number[]
  /** gem families it drops */
  gems: string[]
}

export interface GiSet {
  id: string
  name: string
  icon?: string
  bonus2: string
  bonus4: string
}

export interface GiDb {
  version: string
  generatedAt: string
  chars: GiChar[]
  weapons: GiWeapon[]
  materials: Record<number, GiMaterial>
  /** family id -> material ids from lowest to highest tier */
  families: Record<string, number[]>
  domains: GiDomain[]
  bosses: GiBoss[]
  sets: GiSet[]
}
