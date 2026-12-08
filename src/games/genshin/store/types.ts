import type { Server } from '../logic/calendar'

export type CharStatus = 'none' | 'tracked' | 'interested'

export interface WeaponState {
  id: string
  level: number
  ascended: boolean
  refine: number
}

export interface CharState {
  owned: boolean
  level: number
  ascended: boolean
  cons: number
  talents: [number, number, number]
  weapon?: WeaponState
  status: CharStatus
  target: {
    level: number
    ascended: boolean
    talents: [number, number, number]
    /** planned weapon (defaults to the current one) */
    weaponId?: string
    weaponLevel: number
    weaponAscended: boolean
  }
  /** wanted artifact sets; undefined = use the suggestion */
  sets?: string[]
  artifactsDone: boolean
  friendship: number
  note: string
  /** Traveler only */
  element?: string
}

export interface FreeTask {
  id: string
  text: string
  done: boolean
}

export interface GiState {
  chars: Record<string, CharState>
  inventory: Record<number, number>
  todo: {
    /** user order of task keys (auto and free tasks) */
    order: string[]
    /** auto task key -> game date it was checked (daily checkbox) */
    done: Record<string, string>
    free: FreeTask[]
  }
  settings: { server: Server }
}

export const defaultChar = (): CharState => ({
  owned: false,
  level: 1,
  ascended: false,
  cons: 0,
  talents: [1, 1, 1],
  status: 'none',
  target: { level: 90, ascended: false, talents: [8, 8, 8], weaponLevel: 90, weaponAscended: false },
  artifactsDone: false,
  friendship: 1,
  note: '',
})

export const emptyGiState = (): GiState => ({
  chars: {},
  inventory: {},
  todo: { order: [], done: {}, free: [] },
  settings: { server: 'europe' },
})

export const charOf = (s: GiState, id: string): CharState => {
  const c = s.chars[id]
  if (!c) return defaultChar()
  const d = defaultChar()
  return { ...d, ...c, target: { ...d.target, ...c.target } }
}
