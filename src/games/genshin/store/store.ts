import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { STORAGE_PREFIX } from '../../../shared/storage'
import { charOf, emptyGiState, type CharState, type FreeTask, type GiState } from './types'

export { charOf }

export const GI_STORAGE_KEY = `${STORAGE_PREFIX}genshin:v1`

interface Actions {
  setChar: (id: string, patch: Partial<CharState>) => void
  setTarget: (id: string, patch: Partial<CharState['target']>) => void
  setInventory: (id: number, n: number) => void
  setTodoOrder: (order: string[]) => void
  toggleDone: (key: string, date: string) => void
  addFree: (text: string) => void
  updateFree: (id: string, patch: Partial<FreeTask>) => void
  removeFree: (id: string) => void
  setServer: (server: GiState['settings']['server']) => void
  reset: () => void
}

export type GiStore = GiState & Actions

export const useGi = create<GiStore>()(
  persist(
    (set) => ({
      ...emptyGiState(),
      setChar: (id, patch) => set((s) => ({ chars: { ...s.chars, [id]: { ...charOf(s, id), ...patch } } })),
      setTarget: (id, patch) =>
        set((s) => {
          const c = charOf(s, id)
          return { chars: { ...s.chars, [id]: { ...c, target: { ...c.target, ...patch } } } }
        }),
      setInventory: (id, n) =>
        set((s) => {
          const inventory = { ...s.inventory }
          if (n > 0) inventory[id] = n
          else delete inventory[id]
          return { inventory }
        }),
      setTodoOrder: (order) => set((s) => ({ todo: { ...s.todo, order } })),
      toggleDone: (key, date) =>
        set((s) => {
          const done = { ...s.todo.done }
          if (done[key] === date) delete done[key]
          else done[key] = date
          return { todo: { ...s.todo, done } }
        }),
      addFree: (text) =>
        set((s) => {
          const id = `free:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
          return { todo: { ...s.todo, free: [...s.todo.free, { id, text, done: false }], order: [id, ...s.todo.order] } }
        }),
      updateFree: (id, patch) => set((s) => ({ todo: { ...s.todo, free: s.todo.free.map((f) => (f.id === id ? { ...f, ...patch } : f)) } })),
      removeFree: (id) => set((s) => ({ todo: { ...s.todo, free: s.todo.free.filter((f) => f.id !== id), order: s.todo.order.filter((k) => k !== id) } })),
      setServer: (server) => set((s) => ({ settings: { ...s.settings, server } })),
      reset: () => set(emptyGiState()),
    }),
    {
      name: GI_STORAGE_KEY,
      version: 1,
      merge: (persisted, current) => ({ ...current, ...emptyGiState(), ...(persisted as Partial<GiState>) }),
    },
  ),
)

export const giSnapshot = (s: GiStore): GiState => ({ chars: s.chars, inventory: s.inventory, todo: s.todo, settings: s.settings })
