export type Server = 'europe' | 'america' | 'asia'

/** Server time offsets from UTC (no daylight saving in Genshin). Daily reset is 04:00 server time. */
export const SERVER_OFFSET: Record<Server, number> = { europe: 1, america: -5, asia: 8 }
export const SERVER_LABEL: Record<Server, string> = { europe: 'Europe (UTC+1)', america: 'America (UTC-5)', asia: 'Asia / TW-HK-MO (UTC+8)' }
const RESET_HOUR = 4

/** The "game date" (shifted so that the day starts at the 04:00 reset). */
const shifted = (now: Date, server: Server) => new Date(now.getTime() + (SERVER_OFFSET[server] - RESET_HOUR) * 3_600_000)

/** Current game weekday: 0 = Monday … 6 = Sunday. */
export function gameDay(now: Date, server: Server): number {
  return (shifted(now, server).getUTCDay() + 6) % 7
}

/** "2026-12-08": changes at each daily reset; used to reset daily checkboxes. */
export function gameDate(now: Date, server: Server): string {
  return shifted(now, server).toISOString().slice(0, 10)
}

/** Time until the next daily reset, in seconds. */
export function secondsToReset(now: Date, server: Server): number {
  const s = shifted(now, server)
  const next = Date.UTC(s.getUTCFullYear(), s.getUTCMonth(), s.getUTCDate() + 1)
  return Math.round((next - s.getTime()) / 1000)
}

/** Talent books and weapon materials are available on their days, and every day on Sunday. */
export const availableOn = (days: number[] | undefined, day: number) => day === 6 || !!days?.includes(day)
