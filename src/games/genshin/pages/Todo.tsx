import { useMemo, useState } from 'react'
import { Badge, Empty } from '../../../shared/ui'
import { CharLink, DayChips, useGameDay, useGiDbCtx, usePlanning } from '../components/common'
import { availableOn } from '../logic/calendar'
import { applyOrder, buildTasks, defaultSort, type AutoTask } from '../logic/todo'
import { useGi } from '../store/store'
import type { FreeTask } from '../store/types'

type Row = { key: string; auto?: AutoTask; free?: FreeTask }

export function Todo() {
  const db = useGiDbCtx()
  const p = usePlanning()
  const { day, date } = useGameDay()
  const todo = useGi((s) => s.todo)
  const { setTodoOrder, toggleDone, addFree, updateFree, removeFree } = useGi.getState()
  const [text, setText] = useState('')
  const [hideOther, setHideOther] = useState(false)

  const rows: Row[] = useMemo(() => {
    const auto = defaultSort(buildTasks(db, p), day).map((t) => ({ key: t.key, auto: t }))
    const free = todo.free.map((f) => ({ key: f.id, free: f }))
    return applyOrder([...free, ...auto], todo.order)
  }, [db, p, day, todo])

  const visible = rows.filter((r) => !hideOther || !r.auto?.days || availableOn(r.auto.days, day))
  const move = (key: string, dir: -1 | 1) => {
    const keys = rows.map((r) => r.key)
    const i = keys.indexOf(key)
    const j = i + dir
    if (j < 0 || j >= keys.length) return
    ;[keys[i], keys[j]] = [keys[j], keys[i]]
    setTodoOrder(keys)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold">Farming To-Do</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" checked={hideOther} onChange={(e) => setHideOther(e.target.checked)} />
            Only what can be farmed today
          </label>
          {todo.order.length > 0 && (
            <button className="btn btn-sm" onClick={() => setTodoOrder([])}>
              Reset order
            </button>
          )}
        </div>
      </div>
      <p className="text-xs text-oro-500">
        Built from your tracked characters (first) and interested ones, minus your inventory. Checkboxes reset at the daily reset. Use the arrows to set your own priorities.
      </p>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) addFree(text.trim())
          setText('')
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add your own task…" className="max-w-md flex-1" aria-label="new task" />
        <button className="btn btn-primary" type="submit">
          Add
        </button>
      </form>
      {!visible.length ? (
        <Empty>Nothing to farm. Mark characters as Tracked or Interested on the Characters page.</Empty>
      ) : (
        <ol className="space-y-2">
          {visible.map((r) => {
            const t = r.auto
            const done = t ? todo.done[t.key] === date : !!r.free?.done
            const today = !t?.days || availableOn(t.days, day)
            return (
              <li key={r.key} data-testid="todo-item" className={`card flex items-start gap-3 p-2 ${done ? 'opacity-50' : ''} ${!today ? 'bg-oro-800/50' : ''}`}>
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={done}
                  aria-label={`done ${t?.title ?? r.free?.text}`}
                  onChange={() => (t ? toggleDone(t.key, date) : updateFree(r.key, { done: !r.free!.done }))}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  {t ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-semibold ${done ? 'line-through' : ''}`}>{t.title}</span>
                        <Badge tone={t.priority === 'tracked' ? 'amber' : 'blue'}>{t.priority}</Badge>
                        {t.where && <span className="text-xs text-oro-500">{t.where}</span>}
                        <DayChips days={t.days} today={day} />
                        {!today && <span className="text-xs text-oro-500">not today</span>}
                      </div>
                      <div className="text-sm text-oro-300">{t.items}</div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        {t.chars.map((e) => (
                          <span key={e.id} className={e.status === 'tracked' ? 'font-semibold' : 'opacity-80'}>
                            <CharLink id={e.id} size={18} />
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <input
                      value={r.free!.text}
                      onChange={(e) => updateFree(r.key, { text: e.target.value })}
                      className={`w-full border-transparent bg-transparent ${done ? 'line-through' : ''}`}
                      aria-label="task text"
                    />
                  )}
                </div>
                <div className="flex shrink-0 gap-1">
                  <button className="btn btn-sm" onClick={() => move(r.key, -1)} aria-label="move up">
                    ↑
                  </button>
                  <button className="btn btn-sm" onClick={() => move(r.key, 1)} aria-label="move down">
                    ↓
                  </button>
                  {r.free && (
                    <button className="btn btn-sm" onClick={() => removeFree(r.key)} aria-label="delete task">
                      ✕
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
