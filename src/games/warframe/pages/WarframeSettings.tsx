import { useState } from 'react'
import { downloadJson, exportBackup } from '../../../shared/storage'
import { DEFAULT_PROXY, clearMarketCache, testConnection } from '../logic/market'
import { useWf, WF_STORAGE_KEY } from '../store/store'
import workerCode from '../../../../worker/market-proxy.js?raw'

export default function WarframeSettings() {
  const proxyUrl = useWf((s) => s.settings.proxyUrl)
  const setSettings = useWf((s) => s.setSettings)
  const reset = useWf((s) => s.reset)
  const [draft, setDraft] = useState(proxyUrl)
  const [test, setTest] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const origin = location.origin

  return (
    <div className="space-y-5 text-sm">
      <div className="space-y-2">
        <h3 className="font-medium">warframe.market prices</h3>
        <p className="text-oro-400">
          warframe.market refuses requests coming straight from a web page, so prices go through a small personal proxy (a free Cloudflare
          Worker). You only set it up once.
        </p>
        {DEFAULT_PROXY && (
          <p className="text-oro-400">
            Built-in proxy: <code>{DEFAULT_PROXY}</code> (used when the field below is empty).
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            className="min-w-72 flex-1"
            placeholder="https://wfm-proxy.<your-account>.workers.dev"
            value={draft}
            onChange={(e) => setDraft(e.target.value.trim())}
            aria-label="Proxy URL"
          />
          <button className="btn btn-primary" onClick={() => setSettings({ proxyUrl: draft })} disabled={draft === proxyUrl}>
            Save
          </button>
          <button
            className="btn"
            onClick={async () => {
              setTest('Testing…')
              const r = await testConnection(draft || DEFAULT_PROXY)
              setTest(r.message)
            }}
          >
            Test
          </button>
          <button className="btn" onClick={() => (clearMarketCache(), setTest('Price cache cleared.'))}>
            Clear price cache
          </button>
        </div>
        {test && <p className="text-gold-700">{test}</p>}
      </div>

      <details className="rounded border border-oro-700 p-3">
        <summary className="cursor-pointer font-medium">How to create the proxy (free, about 5 minutes)</summary>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-oro-300">
          <li>
            Create a free account on{' '}
            <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noreferrer">
              dash.cloudflare.com
            </a>
            .
          </li>
          <li>
            Open <b>Compute (Workers)</b> → <b>Workers &amp; Pages</b> → <b>Create</b> → <b>Start with Hello World</b>, name it{' '}
            <code>wfm-proxy</code>, then <b>Deploy</b>.
          </li>
          <li>
            Click <b>Edit code</b>, delete everything, paste the code below and click <b>Deploy</b>.
            <div className="mt-2 flex items-center gap-2">
              <button
                className="btn btn-sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(workerCode)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
              >
                {copied ? '✓ Copied' : 'Copy worker code'}
              </button>
              <span className="text-xs text-oro-500">{workerCode.split('\n').length} lines</span>
            </div>
            <pre className="mt-2 max-h-40 overflow-auto rounded border border-oro-800 bg-oro-900 p-2 text-[11px] leading-snug">{workerCode}</pre>
          </li>
          <li>
            Recommended: in the Worker's <b>Settings → Variables and Secrets</b>, add a text variable <code>ALLOWED_ORIGIN</code> ={' '}
            <code>{origin}</code> so only this site can use it, then deploy again.
          </li>
          <li>
            Copy the Worker URL shown on its page (like <code>https://wfm-proxy.&lt;your-account&gt;.workers.dev</code>), paste it in the field
            above, click <b>Save</b>, then <b>Test</b>.
          </li>
          <li>
            Optional, to use it on every device without typing it again: in the GitHub repository, <b>Settings → Secrets and variables → Actions
            → Variables</b>, add <code>WFM_PROXY_URL</code> with the same URL, then re-run the <b>Build and deploy</b> workflow.
          </li>
        </ol>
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
