import { SERVER_LABEL, type Server } from '../logic/calendar'
import { useGi } from '../store/store'

export default function GenshinSettings() {
  const server = useGi((s) => s.settings.server)
  const setServer = useGi((s) => s.setServer)
  const reset = useGi((s) => s.reset)
  return (
    <div className="space-y-3 text-sm">
      <label className="flex flex-wrap items-center gap-2">
        Server (daily reset at 04:00 server time)
        <select value={server} onChange={(e) => setServer(e.target.value as Server)} aria-label="server">
          {(Object.keys(SERVER_LABEL) as Server[]).map((s) => (
            <option key={s} value={s}>
              {SERVER_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      <button
        className="btn btn-sm"
        onClick={() => confirm('Erase all Genshin Impact data (characters, inventory, to-do)?') && reset()}
      >
        Reset Genshin data
      </button>
    </div>
  )
}
