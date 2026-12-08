/** All tracker data lives in localStorage under keys starting with this prefix. */
export const STORAGE_PREFIX = 'gt:'

export interface Backup {
  app: 'game-tracker'
  exportedAt: string
  data: Record<string, unknown>
}

/** Keys that are caches, never exported. */
const isCacheKey = (k: string) => k.startsWith(`${STORAGE_PREFIX}cache:`)

export function exportBackup(filter?: (key: string) => boolean): Backup {
  const data: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)!
    if (!key.startsWith(STORAGE_PREFIX) || isCacheKey(key)) continue
    if (filter && !filter(key)) continue
    try {
      data[key] = JSON.parse(localStorage.getItem(key)!)
    } catch {
      data[key] = localStorage.getItem(key)
    }
  }
  return { app: 'game-tracker', exportedAt: new Date().toISOString(), data }
}

export function importBackup(backup: unknown): number {
  if (!backup || typeof backup !== 'object' || (backup as Backup).app !== 'game-tracker') {
    throw new Error('This file is not a Game Tracker backup.')
  }
  const { data } = backup as Backup
  let n = 0
  for (const [key, value] of Object.entries(data)) {
    if (!key.startsWith(STORAGE_PREFIX)) continue
    localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value))
    n++
  }
  return n
}

export function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function readJsonFile(file: File): Promise<unknown> {
  return file.text().then((t) => JSON.parse(t))
}
