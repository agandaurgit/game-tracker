import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { STORAGE_PREFIX } from '../../../shared/storage'
import { emptyState, type Build, type ItemState, type WfSettings, type WfState } from './types'

export const WF_STORAGE_KEY = `${STORAGE_PREFIX}warframe:v1`

const setCount = (rec: Record<string, number>, id: string, n: number) => {
  const next = { ...rec }
  if (n > 0) next[id] = n
  else delete next[id]
  return next
}

interface Actions {
  setItem: (id: string, patch: Partial<ItemState>) => void
  setItems: (ids: string[], patch: Partial<ItemState>) => void
  setBp: (id: string, n: number) => void
  setPart: (id: string, n: number) => void
  setResource: (id: string, n: number) => void
  setRelic: (key: string, n: number) => void
  addWish: (id: string) => void
  removeWish: (id: string) => void
  moveWish: (from: number, to: number) => void
  saveBuild: (b: Build) => void
  deleteBuild: (id: string) => void
  setSettings: (patch: Partial<WfSettings>) => void
  reset: () => void
}

export type WfStore = WfState & Actions

export const useWf = create<WfStore>()(
  persist(
    (set) => ({
      ...emptyState(),
      setItem: (id, patch) =>
        set((s) => {
          const cur = { ...s.items[id], ...patch }
          // Mastered implies owned at some point: keep "owned" as the user's choice.
          const items = { ...s.items }
          if (Object.values(cur).some(Boolean)) items[id] = cur
          else delete items[id]
          return { items }
        }),
      setItems: (ids, patch) =>
        set((s) => {
          const items = { ...s.items }
          for (const id of ids) items[id] = { ...items[id], ...patch }
          return { items }
        }),
      setBp: (id, n) => set((s) => ({ bps: setCount(s.bps, id, n) })),
      setPart: (id, n) => set((s) => ({ parts: setCount(s.parts, id, n) })),
      setResource: (id, n) => set((s) => ({ resources: setCount(s.resources, id, n) })),
      setRelic: (key, n) => set((s) => ({ relics: setCount(s.relics, key, n) })),
      addWish: (id) => set((s) => (s.wishlist.includes(id) ? s : { wishlist: [...s.wishlist, id] })),
      removeWish: (id) => set((s) => ({ wishlist: s.wishlist.filter((w) => w !== id) })),
      moveWish: (from, to) =>
        set((s) => {
          const w = [...s.wishlist]
          const [x] = w.splice(from, 1)
          w.splice(Math.max(0, Math.min(w.length, to)), 0, x)
          return { wishlist: w }
        }),
      saveBuild: (b) =>
        set((s) => ({ builds: [...s.builds.filter((x) => x.id !== b.id), { ...b, updatedAt: new Date().toISOString() }] })),
      deleteBuild: (id) => set((s) => ({ builds: s.builds.filter((b) => b.id !== id) })),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      reset: () => set(emptyState()),
    }),
    {
      name: WF_STORAGE_KEY,
      version: 1,
      merge: (persisted, current) => ({ ...current, ...emptyState(), ...(persisted as Partial<WfState>) }),
    },
  ),
)

/** Plain state snapshot (without actions), handy for pure logic functions. */
export const wfSnapshot = (s: WfStore): WfState => ({
  items: s.items,
  bps: s.bps,
  parts: s.parts,
  resources: s.resources,
  relics: s.relics,
  wishlist: s.wishlist,
  builds: s.builds,
  settings: s.settings,
})
