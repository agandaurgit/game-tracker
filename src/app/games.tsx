import { lazy, type ComponentType, type LazyExoticComponent } from 'react'

/** A tracker for one game. Add new games here. */
export interface GameModule {
  id: string
  name: string
  tagline: string
  /** Routes of the game, mounted under /<id>/* */
  Routes: LazyExoticComponent<ComponentType>
  /** Optional section shown in the global settings page */
  Settings?: LazyExoticComponent<ComponentType>
}

export const GAMES: GameModule[] = [
  {
    id: 'warframe',
    name: 'Warframe',
    tagline: 'Collection, crafting, relics, market prices and forma planner',
    Routes: lazy(() => import('../games/warframe/WarframeRoutes')),
    Settings: lazy(() => import('../games/warframe/pages/WarframeSettings')),
  },
]
