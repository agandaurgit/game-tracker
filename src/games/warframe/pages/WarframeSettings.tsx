import { useState } from 'react'
import { downloadJson, exportBackup } from '../../../shared/storage'
import { DEFAULT_PROXY, clearMarketCache, testConnection } from '../logic/market'
import { useWf, WF_STORAGE_KEY } from '../store/store'
import proxyCode from '../../../../worker/deno-proxy.ts?raw'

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
          warframe.market refuses requests coming straight from a web page, so prices go through a small personal proxy hosted for free
          on Deno Deploy. You only set it up once. (A Cloudflare Worker does not work: warframe.market blocks it with HTTP 403.)
        </p>
        {DEFAULT_PROXY && (
          <p className="text-oro-400">
            Built-in proxy: <code>{DEFAULT_PROXY}</code> (used when the field below is empty).
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <input
            className="min-w-72 flex-1"
            placeholder="https://wfm-proxy.<your-org>.deno.net"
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
            Open{' '}
            <a href="https://console.deno.com" target="_blank" rel="noreferrer">
              console.deno.com
            </a>{' '}
            and sign in with GitHub (free).
          </li>
          <li>
            On the <b>Applications</b> page, click <b>New Playground</b> (the “Hello World” one).
          </li>
          <li>
            In the editor, delete everything, paste the code below, then click <b>Deploy</b>.
            <div className="mt-2 flex items-center gap-2">
              <button
                className="btn btn-sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(proxyCode)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
              >
                {copied ? '✓ Copied' : 'Copy proxy code'}
              </button>
              <span className="text-xs text-oro-500">{proxyCode.split('\n').length} lines</span>
            </div>
            <pre className="mt-2 max-h-40 overflow-auto rounded border border-oro-800 bg-oro-900 p-2 text-[11px] leading-snug">{proxyCode}</pre>
          </li>
          <li>
            Optional: rename the app (e.g. <code>wfm-proxy</code>) in its settings. Recommended: in its <b>Environment Variables</b>, add{' '}
            <code>ALLOWED_ORIGIN</code> = <code>{origin}</code> so only this site can use it, then deploy again.
          </li>
          <li>
            Copy the app URL shown on its page (it ends with <code>.deno.net</code> or <code>.deno.dev</code>). Opening it should show{' '}
            <code>{'{"ok":true,...}'}</code>. Paste it in the field above, click <b>Save</b>, then <b>Test</b>.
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
