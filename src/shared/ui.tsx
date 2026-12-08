import type { ReactNode } from 'react'

export function ProgressBar({ value, max, label }: { value: number; max: number; label?: ReactNode }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div>
      {label && (
        <div className="mb-1 flex justify-between text-xs text-zinc-400">
          <span>{label}</span>
          <span>
            {value.toLocaleString()} / {max.toLocaleString()} ({pct.toFixed(0)}%)
          </span>
        </div>
      )}
      <div className="h-2 overflow-hidden rounded bg-zinc-800">
        <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max,
  label,
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  label?: string
}) {
  const clamp = (v: number) => Math.max(min, max === undefined ? v : Math.min(max, v))
  return (
    <span className="inline-flex items-center">
      <button className="btn btn-sm rounded-r-none" onClick={() => onChange(clamp(value - 1))} aria-label={`decrease ${label ?? ''}`}>
        −
      </button>
      <input
        type="number"
        className="w-14 rounded-none text-center"
        value={value}
        min={min}
        max={max}
        aria-label={label}
        onChange={(e) => onChange(clamp(Number(e.target.value) || 0))}
      />
      <button className="btn btn-sm rounded-l-none" onClick={() => onChange(clamp(value + 1))} aria-label={`increase ${label ?? ''}`}>
        +
      </button>
    </span>
  )
}

export function Badge({ children, tone = 'zinc' }: { children: ReactNode; tone?: 'zinc' | 'amber' | 'red' | 'green' | 'blue' | 'violet' }) {
  const tones = {
    zinc: 'bg-zinc-700 text-zinc-200',
    amber: 'bg-amber-500/20 text-amber-300',
    red: 'bg-red-500/20 text-red-300',
    green: 'bg-emerald-500/20 text-emerald-300',
    blue: 'bg-sky-500/20 text-sky-300',
    violet: 'bg-violet-500/20 text-violet-300',
  }
  return <span className={`badge ${tones[tone]}`}>{children}</span>
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card">
      <div className="text-xs uppercase text-zinc-400">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
      {hint && <div className="mt-1 text-xs text-zinc-500">{hint}</div>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded border border-dashed border-zinc-700 p-6 text-center text-sm text-zinc-400">{children}</div>
}

export function formatDuration(seconds: number): string {
  if (!seconds) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return [d && `${d}d`, h && `${h}h`, !d && m && `${m}m`].filter(Boolean).join(' ') || '<1m'
}
