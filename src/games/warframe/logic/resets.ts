import type { TaskReset } from '../data/checklist'

const DAY = 86_400_000

/** Start of the current UTC day. */
const dayStart = (now: Date) => Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
/** Start of the current week: Monday 00:00 UTC. */
const weekStart = (now: Date) => dayStart(now) - ((now.getUTCDay() + 6) % 7) * DAY

/**
 * Identifies the current reset period. A task is done while its stored key equals this one,
 * so it unchecks itself at the next reset. "other" tasks never reset by themselves.
 */
export function periodKey(reset: TaskReset, now: Date): string {
  if (reset === 'daily') return `d:${new Date(dayStart(now)).toISOString().slice(0, 10)}`
  if (reset === 'weekly') return `w:${new Date(weekStart(now)).toISOString().slice(0, 10)}`
  return 'manual'
}

/** Seconds until the next daily (00:00 UTC) or weekly (Monday 00:00 UTC) reset. */
export function secondsToReset(reset: 'daily' | 'weekly', now: Date): number {
  const next = reset === 'daily' ? dayStart(now) + DAY : weekStart(now) + 7 * DAY
  return Math.ceil((next - now.getTime()) / 1000)
}
