import { useRef, useState } from 'react'
import { downloadJson, exportBackup, importBackup, readJsonFile } from '../shared/storage'
import { GAMES } from './games'

export function SettingsPage() {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<string | null>(null)

  const doExport = () => {
    const date = new Date().toISOString().slice(0, 10)
    downloadJson(`game-tracker-backup-${date}.json`, exportBackup())
  }
  const doImport = async (file: File) => {
    try {
      const n = importBackup(await readJsonFile(file))
      setMsg(`Imported ${n} entr${n > 1 ? 'ies' : 'y'}. Reloading…`)
      setTimeout(() => location.reload(), 800)
    } catch (e) {
      setMsg(`Import failed: ${(e as Error).message}`)
    }
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Settings</h1>
      <section className="card space-y-3">
        <h2 className="font-semibold">Backup</h2>
        <p className="text-sm text-zinc-400">
          Everything is saved in this browser. Export a JSON file regularly, and import it on another device to continue there.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={doExport}>
            ⬇ Export all data
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            ⬆ Import a backup
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            data-testid="import-file"
            onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])}
          />
        </div>
        {msg && <p className="text-sm text-amber-300">{msg}</p>}
      </section>
      {GAMES.filter((g) => g.Settings).map((g) => {
        const S = g.Settings!
        return (
          <section key={g.id} className="card space-y-3">
            <h2 className="font-semibold">{g.name}</h2>
            <S />
          </section>
        )
      })}
    </main>
  )
}
