import { useState } from 'react'
import { downloadJson, exportBackup } from '../../../shared/storage'
import { DEFAULT_PROXY, clearMarketCache, testConnection } from '../logic/market'
import { useWf, WF_STORAGE_KEY } from '../store/store'
import { PriceSourceNote } from '../components/common'

export default function WarframeSettings() {
  const proxyUrl = useWf((s) => s.settings.proxyUrl)
  const setSettings = useWf((s) => s.setSettings)
  const reset = useWf((s) => s.reset)
  const [draft, setDraft] = useState(proxyUrl)
  const [test, setTest] = useState<string | null>(null)

  return (
    <div className="space-y-5 text-sm">
      <div className="space-y-2">
        <h3 className="font-medium">warframe.market prices</h3>
        <p className="text-oro-400">
          warframe.market refuses requests coming straight from a web page. Prices are therefore read every 6 hours by an automatic job of
          the GitHub repository and published as a snapshot that this site loads. Nothing to set up.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <PriceSourceNote />
          <button
            className="btn btn-sm"
            onClick={async () => {
              setTest('Testing…')
              setTest((await testConnection('')).message)
            }}
          >
            Test
          </button>
          <button className="btn btn-sm" onClick={() => (clearMarketCache(), setTest('Price cache cleared.'))}>
            Clear price cache
          </button>
        </div>
        {test && <p className="text-gold-700">{test}</p>}
      </div>

      <details className="rounded border border-oro-700 p-3">
        <summary className="cursor-pointer font-medium">Advanced: live prices through your own proxy</summary>
        <div className="mt-3 space-y-2">
          <p className="text-oro-400">
            Only if you host a proxy that warframe.market accepts (Cloudflare Workers are blocked). The code is in{' '}
            <code>worker/deno-proxy.ts</code> of the repository. The snapshot stays the fallback when the proxy fails.
          </p>
          {DEFAULT_PROXY && (
            <p className="text-oro-400">
              Built-in proxy: <code>{DEFAULT_PROXY}</code> (used when the field below is empty).
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <input className="min-w-72 flex-1" placeholder="https://your-proxy.example" value={draft} onChange={(e) => setDraft(e.target.value.trim())} aria-label="Proxy URL" />
            <button className="btn btn-primary" onClick={() => setSettings({ proxyUrl: draft })} disabled={draft === proxyUrl}>
              Save
            </button>
            <button
              className="btn"
              disabled={!(draft || DEFAULT_PROXY)}
              onClick={async () => {
                setTest('Testing…')
                setTest((await testConnection(draft || DEFAULT_PROXY)).message)
              }}
            >
              Test proxy
            </button>
          </div>
        </div>
      </details>

      <div className="flex flex-wrap gap-2">
        <button className="btn" onClick={() => downloadJson(`warframe-tracker-${new Date().toISOString().slice(0, 10)}.json`, exportBackup((k) => k === WF_STORAGE_KEY))}>
          ⬇ Export Warframe data only
        </button>
        <button
          className="btn text-red-700"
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
