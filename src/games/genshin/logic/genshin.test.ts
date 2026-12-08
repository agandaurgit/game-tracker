import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CHAR_XP, MORA, type GiDb } from '../data/types'
import { defaultChar, emptyGiState, type CharState, type GiState } from '../store/types'
import { gameDate, gameDay } from './calendar'
import { charXpAt, levelCosts, talentCosts } from './costs'
import { resolveMissing } from './inventory'
import { buildPlanning, indexDb } from './planner'
import { resinOptions, weeklyPlan } from './resin'
import { applyOrder, buildTasks, defaultSort } from './todo'

const db = indexDb(JSON.parse(readFileSync('public/data/genshin/db.json', 'utf8')) as GiDb)
const furina = db.charById.get('furina')!
const byName = (n: string) => Object.values(db.materials).find((m) => m.name === n)!.id

describe('costs', () => {
  it('character XP to 90 and Mora', () => {
    expect(charXpAt(90)).toBe(8_362_650)
    const n = levelCosts(furina.asc, { level: 1, ascended: false }, { level: 90, ascended: false }, 'char')
    expect(n.get(CHAR_XP)).toBe(8_362_650)
    // 420,000 for ascensions + 1 Mora per 5 XP
    expect(n.get(MORA)).toBe(420_000 + 1_672_530)
    expect(n.get(byName('Lakelight Lily'))).toBe(168)
    expect(n.get(byName('Water That Failed To Transcend'))).toBe(46)
    expect(n.get(byName('Varunada Lazurite Gemstone'))).toBe(6)
  })

  it('one talent from 1 to 10', () => {
    const n = talentCosts(furina.talent, 1, 10)
    expect(n.get(byName('Teachings of Justice'))).toBe(3)
    expect(n.get(byName('Guide to Justice'))).toBe(21)
    expect(n.get(byName('Philosophies of Justice'))).toBe(38)
    expect(n.get(MORA)).toBe(1_652_500)
    expect(n.get(byName('Crown of Insight'))).toBe(1)
  })

  it('no cost when already at target', () => {
    expect(levelCosts(furina.asc, { level: 80, ascended: true }, { level: 80, ascended: false }, 'char').size).toBe(0)
  })
})

describe('data', () => {
  it('boss drops are boss materials only (no Mora or EXP)', () => {
    for (const b of db.bosses) for (const id of b.drops) expect(['boss', 'weekly']).toContain(db.materials[id]?.type)
    expect(db.bosses.find((b) => b.name === 'Hydro Tulpa')!.kind).toBe('world')
    expect(db.bosses.find((b) => b.name === 'All-Devouring Narwhal')!.kind).toBe('weekly')
  })
})

describe('inventory', () => {
  it('converts lower tiers 3 → 1', () => {
    const teach = byName('Teachings of Justice')
    const guide = byName('Guide to Justice')
    const needs = new Map([
      [teach, 3],
      [guide, 6],
    ])
    expect(resolveMissing(needs, { [teach]: 12, [guide]: 3 }, db).size).toBe(0)
    expect(resolveMissing(needs, { [teach]: 9, [guide]: 3 }, db).get(guide)).toBe(1)
  })
  it('counts XP books by value', () => {
    expect(resolveMissing(new Map([[CHAR_XP, 50_000]]), { 104003: 2, 104002: 1 }, db).get(CHAR_XP)).toBe(5_000)
  })
})

describe('calendar', () => {
  it('days change at 04:00 server time (Europe UTC+1)', () => {
    // Tuesday 2026-12-08 03:30 in Europe server time: still Monday's game day
    expect(gameDay(new Date('2026-12-08T02:30:00Z'), 'europe')).toBe(0)
    expect(gameDay(new Date('2026-12-08T03:00:00Z'), 'europe')).toBe(1)
    expect(gameDate(new Date('2026-12-08T02:30:00Z'), 'europe')).toBe('2026-12-07')
    expect(gameDay(new Date('2026-12-08T03:00:00Z'), 'america')).toBe(0)
  })
})

describe('planning, resin and to-do', () => {
  const chars: Record<string, CharState> = {
    furina: { ...defaultChar(), owned: true, level: 80, ascended: true, status: 'tracked', target: { ...defaultChar().target, talents: [1, 9, 9] } },
    neuvillette: { ...defaultChar(), status: 'interested' },
  }
  const state: GiState = { ...emptyGiState(), chars }
  const p = buildPlanning(db, state)

  it('ranks resin options, combining tracked and interested characters', () => {
    const tue = resinOptions(db, p, 1)
    const art = tue.find((o) => o.name === 'Denouement of Sin')!
    expect(art.detail).toMatch(/Golden Troupe/)
    expect(art.helps.map((e) => e.id).sort()).toEqual(['furina', 'neuvillette'])
    expect(art.score).toBe(1.5)
    const books = tue.find((o) => o.name === 'Pale Forgotten Glory')!
    expect(books.helps.map((e) => e.id)).toEqual(['furina'])
    expect(books.runs).toBeGreaterThan(0)
    // Monday: Justice books are not available, but Neuvillette's Equity are
    expect(resinOptions(db, p, 0).find((o) => o.name === 'Pale Forgotten Glory')!.helps.map((e) => e.id)).toEqual(['neuvillette'])
    expect(weeklyPlan(db, p)).toHaveLength(7)
  })

  it('choosing a set changes the ranking', () => {
    const s2: GiState = { ...state, chars: { ...chars, neuvillette: { ...chars.neuvillette, sets: ['heart-of-depth'] } } }
    const opts = resinOptions(db, buildPlanning(db, s2), 1)
    expect(opts.find((o) => o.name === 'Denouement of Sin')!.score).toBe(1)
    expect(opts.find((o) => o.name === 'Peak of Vindagnyr')!.helps.map((e) => e.id)).toEqual(['neuvillette'])
  })

  it('builds to-do tasks, tracked first', () => {
    const tasks = defaultSort(buildTasks(db, p), 1)
    expect(tasks[0].priority).toBe('tracked')
    expect(tasks.find((t) => t.key === `fam:${byName('Teachings of Justice')}`)!.items).toMatch(/Philosophies of Justice ×\d+/)
    expect(tasks.some((t) => t.kind === 'weekly')).toBe(true)
    const ordered = applyOrder(tasks, [tasks[2].key])
    expect(ordered[0].key).toBe(tasks[2].key)
  })
})
