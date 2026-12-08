export type Category =
  | 'Warframes'
  | 'Primary'
  | 'Secondary'
  | 'Melee'
  | 'Companions'
  | 'Companion Weapons'
  | 'Archwing'
  | 'Arch-Gun'
  | 'Arch-Melee'
  | 'Necramechs'
  | 'Modular'

export const CATEGORIES: Category[] = [
  'Warframes',
  'Primary',
  'Secondary',
  'Melee',
  'Companions',
  'Companion Weapons',
  'Archwing',
  'Arch-Gun',
  'Arch-Melee',
  'Necramechs',
  'Modular',
]

export type Polarity =
  | 'madurai'
  | 'vazarin'
  | 'naramon'
  | 'zenurik'
  | 'unairu'
  | 'penjaga'
  | 'umbra'
  | 'any'
  | 'universal'

/** A masterable piece of equipment. */
export interface WfItem {
  id: string
  name: string
  cat: Category
  type: string
  mr: number
  rank: number
  xp: number
  prime: boolean
  vaulted?: boolean
  tradable: boolean
  img?: string
  wiki?: string
  pol?: string[]
  aura?: string
  stance?: string
  exilus?: string
  /** Main blueprint (recipe id) */
  bp?: string
  /** warframe.market slug of the set */
  slug?: string
  released?: string
}

export interface WfRecipe {
  result: string
  name: string
  num: number
  credits: number
  time: number
  ing: Array<[string, number]>
  tradable: boolean
  ducats?: number
  slug?: string
  relics?: Array<[string, string]>
}

/** A crafted component (Neuroptics, Barrel, ...). */
export interface WfPart {
  name: string
  ducats?: number
  tradable: boolean
  slug?: string
  relics?: Array<[string, string]>
  /** Blueprint that crafts this part, when it has one */
  bp?: string
  img?: string
}

export interface WfResource {
  name: string
  img?: string
}

export interface WfRelic {
  vaulted: boolean
  slug?: string
  rewards: Array<[string, string]>
}

export interface WfMod {
  id: string
  name: string
  pol: string
  drain: number
  max: number
  type: string
  compat?: string
  exilus?: boolean
  aura?: boolean
  stance?: boolean
  rarity?: string
  tradable: boolean
}

export interface WfDb {
  version: string
  generatedAt: string
  items: WfItem[]
  recipes: Record<string, WfRecipe>
  parts: Record<string, WfPart>
  resources: Record<string, WfResource>
  relics: Record<string, WfRelic>
}
