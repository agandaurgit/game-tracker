import { useEffect, useState } from 'react'
import { formatDuration } from '../../../shared/ui'
import { applyOrder, moveKey } from '../../../shared/order'
import { CHECKLIST, type ChecklistTask, type TaskReset } from '../data/checklist'
import { periodKey, secondsToReset } from '../logic/resets'
import { useWf } from '../store/store'

const SECTIONS: Array<[TaskReset, string, string]> = [
  ['daily', 'Daily', 'Resets every day at 00:00 UTC'],
  ['weekly', 'Weekly', 'Resets every Monday at 00:00 UTC'],
  ['other', 'Other', 'No automatic reset: uncheck them yourself'],
]

/** Current time, refreshed every second (for the countdowns and resets). */
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(t)
  }, [intervalMs])
  return now
}

const clock = (s: number) => {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const hms = `${String(h % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
  return h >= 24 ? `${Math.floor(h / 24)}d ${hms}` : hms
}

export const isDone = (done: Record<string, string>, t: ChecklistTask, now: Date) => done[t.id] === periodKey(t.reset, now)

export function Todo() {
  const now = useNow()
  const checklist = useWf((s) => s.checklist)
  const { toggleTask, uncheckTasks, hideTask, setTaskOrder } = useWf.getState()
  const [showHidden, setShowHidden] = useState(false)

  const ordered = applyOrder(
    CHECKLIST.map((t) => ({ ...t, key: t.id })),
    checklist.order,
  )
  const allKeys = ordered.map((t) => t.key)
  const hiddenCount = checklist.hidden.length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold">To-Do</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {hiddenCount > 0 && (
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
              Show hidden tasks ({hiddenCount})
            </label>
          )}
          {checklist.order.length > 0 && (
            <button className="btn btn-sm" onClick={() => setTaskOrder([])}>
              Reset order
            </button>
          )}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {SECTIONS.map(([reset, label, hint]) => {
          const tasks = ordered.filter((t) => t.reset === reset)
          const visible = tasks.filter((t) => showHidden || !checklist.hidden.includes(t.id))
          const active = tasks.filter((t) => !checklist.hidden.includes(t.id))
          const doneCount = active.filter((t) => isDone(checklist.done, t, now)).length
          return (
            <section key={reset} className="space-y-2" data-testid={`tasks-${reset}`}>
              <div className="card space-y-1 text-center">
                <h2 className="font-semibold">{label}</h2>
                {reset !== 'other' ? (
                  <div className="font-display text-2xl tabular-nums text-void-700" data-testid={`timer-${reset}`}>
                    {clock(secondsToReset(reset, now))}
                  </div>
                ) : (
                  <button className="btn btn-sm" onClick={() => uncheckTasks(tasks.map((t) => t.id))}>
                    Uncheck all
                  </button>
                )}
                <div className="text-xs text-oro-500">{hint}</div>
                <div className="text-sm">
                  <span className="font-semibold">{doneCount}</span> / {active.length} done
                </div>
              </div>
              <ul className="space-y-1.5">
                {visible.map((t) => {
                  const done = isDone(checklist.done, t, now)
                  const hidden = checklist.hidden.includes(t.id)
                  return (
                    <li key={t.id} data-testid="task" className={`card flex items-start gap-2 p-2 ${done || hidden ? 'opacity-50' : ''}`}>
                      <input
                        type="checkbox"
                        className="mt-1"
                        checked={done}
                        aria-label={t.title}
                        onChange={() => toggleTask(t.id, periodKey(t.reset, now))}
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`font-semibold ${done ? 'line-through' : ''}`}>{t.title}</div>
                        <div className="text-xs text-oro-400">{t.description}</div>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <button className="btn btn-sm" aria-label={`move ${t.title} up`} onClick={() => setTaskOrder(moveKey(allKeys, t.key, -1))}>
                          ↑
                        </button>
                        <button className="btn btn-sm" aria-label={`move ${t.title} down`} onClick={() => setTaskOrder(moveKey(allKeys, t.key, 1))}>
                          ↓
                        </button>
                        <button
                          className="btn btn-sm"
                          aria-label={hidden ? `show ${t.title}` : `hide ${t.title}`}
                          title={hidden ? 'Show this task again' : 'Hide this task'}
                          onClick={() => hideTask(t.id, !hidden)}
                        >
                          {hidden ? '👁' : '✕'}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          )
        })}
      </div>
      <p className="text-xs text-oro-500">
        Tasks from the{' '}
        <a href="https://tipsycontent.com/warframe/checklist" target="_blank" rel="noreferrer">
          TipsyContent Warframe checklist
        </a>
        . Next daily reset in {formatDuration(secondsToReset('daily', now))}.
      </p>
    </div>
  )
}
