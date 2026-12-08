import { useState } from 'react'
import { downloadJson, exportBackup } from '../../../shared/storage'
import { clearMarketCache, testConnection } from '../logic/market'
import { useWf, WF_STORAGE_KEY } from '../store/store'

export default function WarframeSettings() {
  const proxyUrl = useWf((s) => s.settings.proxyUrl)
  const setSettings = useWf((s) => s.setSettings)
  const reset = useWf((s) => s.reset)
  const [draft, setDraft] = useState(proxyUrl)
  const [test, setTest] = useState<string | null>(null)

  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-2">
        <h3 className="font-medium">warframe.market access</h3>
        <p className="text-zinc-400">
          Prices are read directly from warframe.market. If your browser blocks these requests (error “Network or CORS error”), deploy the
          small proxy described in <code>worker/README.md</code> of the repository and paste its URL here.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            className="min-w-72 flex-1"
            placeholder="Proxy URL (empty = direct), e.g. https://wfm-proxy.you.workers.dev"
            value={draft}
            onChange={(e) => setDraft(e.target.value.trim())}
          />
          <button className="btn btn-primary" onClick={() => setSettings({ proxyUrl: draft })} disabled={draft === proxyUrl}>
            Save
          </button>
          <button
            className="btn"
            onClick={async () => {
              setTest('Testing…')
              const r = await testConnection(draft)
              setTest(r.message)
            }}
          >
            Test
          </button>
          <button className="btn" onClick={() => (clearMarketCache(), setTest('Price cache cleared.'))}>
            Clear price cache
          </button>
        </div>
        {test && <p className="text-amber-300">{test}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => downloadJson(`warframe-tracker-${new Date().toISOString().slice(0, 10)}.json`, exportBackup((k) => k === WF_STORAGE_KEY))}>
          ⬇ Export Warframe data only
        </button>
        <button
          className="btn text-red-300"
          onClick={() => {
            if (confirm('Erase all your Warframe tracker data in this browser? Export a backup first if you want to keep it.')) reset()
          }}
        >
          Reset Warframe data
        </button>
      </div>
    </div>
  )
}
