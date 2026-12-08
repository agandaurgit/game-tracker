export interface ItemState {
  owned?: boolean
  mastered?: boolean
  fav?: boolean
  subsumed?: boolean
  formas?: number
  /** Orokin Catalyst / Reactor installed */
  potato?: boolean
}

export interface BuildMod {
  modId: string
  rank: number
}

export interface Build {
  id: string
  itemId: string
  name: string
  mods: Array<BuildMod | null>
  special?: BuildMod | null
  exilus?: BuildMod | null
  potato: boolean
  /** Current polarities of normal slots ('' = none) */
  slotPol: string[]
  specialPol: string
  exilusPol: string
  updatedAt: string
}

export interface WfSettings {
  /** Base URL of a warframe.market proxy (Cloudflare Worker). Empty = call the API directly. */
  proxyUrl: string
}

export interface WfState {
  items: Record<string, ItemState>
  /** Blueprints owned, by recipe id */
  bps: Record<string, number>
  /** Built components / weapon parts owned, by part id */
  parts: Record<string, number>
  /** Resource stock, by resource id */
  resources: Record<string, number>
  /** Relic stock, key "Axi B1|Intact" */
  relics: Record<string, number>
  wishlist: string[]
  builds: Build[]
  settings: WfSettings
}

export const emptyState = (): WfState => ({
  items: {},
  bps: {},
  parts: {},
  resources: {},
  relics: {},
  wishlist: [],
  builds: [],
  settings: { proxyUrl: '' },
})
