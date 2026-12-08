import type { ReactNode } from 'react'

export function ProgressBar({ value, max, label }: { value: number; max: number; label?: ReactNode }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div>
      {label && (
        <div className="mb-1 flex justify-between text-xs text-oro-400">
          <span>{label}</span>
          <span>
            {value.toLocaleString()} / {max.toLocaleString()} ({pct.toFixed(0)}%)
          </span>
        </div>
      )}
      <div className="h-2 overflow-hidden rounded-full border border-gold-500/40 bg-oro-800">
        <div
          className="h-full rounded-full"
          style={{
            width: `${pct}%`,
            backgroundImage: 'linear-gradient(90deg, var(--color-gold-500), var(--color-gold-300) 60%, var(--color-void-400))',
            boxShadow: pct > 0 ? '0 0 6px rgb(95 227 240 / 0.6)' : undefined,
          }}
        />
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
    zinc: 'border-oro-700 bg-oro-800 text-oro-300',
    amber: 'border-gold-500 bg-gold-200 text-gold-800',
    red: 'border-red-300 bg-red-50 text-red-800',
    green: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    blue: 'border-void-500/50 bg-void-300/25 text-void-700',
    violet: 'border-violet-300 bg-violet-50 text-violet-800',
  }
  return <span className={`badge ${tones[tone]}`}>{children}</span>
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="card">
      <div className="font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-700">{label}</div>
      <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-oro-100">{value}</div>
      {hint && <div className="mt-1 text-xs text-oro-500">{hint}</div>}
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded border border-dashed border-gold-500/50 bg-oro-900/60 p-6 text-center text-sm text-oro-400">{children}</div>
}

export function formatDuration(seconds: number): string {
  if (!seconds) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return [d && `${d}d`, h && `${h}h`, !d && m && `${m}m`].filter(Boolean).join(' ') || '<1m'
}
