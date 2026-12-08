import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Empty, Stepper } from '../../../shared/ui'
import { DayChips, ElementBadge, formatAmount, GiIcon, MatIcon, matName, StatusSelect, useGameDay, useGiDbCtx, usePlanning, WikiLink } from '../components/common'
import { CHAR_XP, ELEMENTS, MORA, WEAPON_XP } from '../data/types'
import { RECOMMENDED_SETS } from '../data/recommended-sets'
import { ASC_LEVELS, ascPhase, levelCap, maxLevel } from '../logic/costs'
import { resolveMissing } from '../logic/inventory'
import { charNeeds, talentTable } from '../logic/planner'
import { useGi } from '../store/store'
import { charOf } from '../store/types'

/** Current level: number plus "ascended" when sitting at a level cap. */
function LevelInput({ level, ascended, max = 90, onChange, label }: { level: number; ascended: boolean; max?: number; onChange: (l: number, a: boolean) => void; label: string }) {
  const atCap = ASC_LEVELS.includes(level) && level < max
  return (
    <span className="inline-flex items-center gap-2">
      <input
        type="number"
        min={1}
        max={max}
        value={level}
        aria-label={label}
        onChange={(e) => onChange(Math.max(1, Math.min(max, Number(e.target.value) || 1)), ascended)}
        className="w-16"
      />
      <span className="text-xs text-oro-500">/ {levelCap(ascPhase(level, ascended))}</span>
      {atCap && (
        <label className="inline-flex items-center gap-1 text-xs">
          <input type="checkbox" checked={ascended} onChange={(e) => onChange(level, e.target.checked)} aria-label={`${label} ascended`} />
          ascended
        </label>
      )}
    </span>
  )
}

/** Target level as "level/cap" states (e.g. 80/90 = level 80, ascended). */
function TargetSelect({ level, ascended, max = 90, onChange, label }: { level: number; ascended: boolean; max?: number; onChange: (l: number, a: boolean) => void; label: string }) {
  const states: Array<[number, boolean]> = []
  for (const l of ASC_LEVELS.filter((x) => x < max)) states.push([l, false], [l, true])
  states.push([max, false])
  const value = `${level}${ascended && level < max ? '+' : ''}`
  return (
    <select
      value={value}
      aria-label={label}
      onChange={(e) => {
        const v = e.target.value
        onChange(Number(v.replace('+', '')), v.endsWith('+'))
      }}
    >
      {states.map(([l, a]) => (
        <option key={`${l}${a}`} value={`${l}${a ? '+' : ''}`}>
          {l}/{a ? levelCap(ascPhase(l, true)) : l}
        </option>
      ))}
    </select>
  )
}

export function CharacterDetail() {
  const { id = '' } = useParams()
  const db = useGiDbCtx()
  const store = useGi()
  const planning = usePlanning()
  const { day } = useGameDay()
  const char = db.charById.get(id)
  const s = charOf(store, id)

  const needs = useMemo(() => (char ? charNeeds(db, id, s) : new Map<number, number>()), [db, id, s, char])
  const missingAlone = useMemo(() => resolveMissing(needs, store.inventory, db), [needs, store.inventory, db])
  if (!char) return <Empty>Unknown character.</Empty>

  const set = (patch: Parameters<typeof store.setChar>[1]) => store.setChar(id, patch)
  const target = (patch: Parameters<typeof store.setTarget>[1]) => store.setTarget(id, patch)
  const weapons = db.weapons.filter((w) => w.type === char.weapon)
  const curWeapon = s.weapon ? db.weaponById.get(s.weapon.id) : undefined
  const targetWeaponId = s.target.weaponId ?? s.weapon?.id
  const targetWeapon = targetWeaponId ? db.weaponById.get(targetWeaponId) : undefined
  const sets = s.sets ?? RECOMMENDED_SETS[id] ?? []
  const hasTalents = !!talentTable(char, s)
  const rows = [...needs.entries()].sort(([a], [b]) => {
    const order = (x: number) => (x === CHAR_XP ? -3 : x === WEAPON_XP ? -2 : x === MORA ? -1 : (db.materials[x]?.sort ?? 0))
    return order(a) - order(b)
  })
  const sharedMissing = (mid: number) => planning.missingAll.get(mid) ?? 0

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <GiIcon src={char.icon} rarity={char.rarity} size={72} />
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">{char.name}</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm text-oro-400">
            <span>{char.rarity}★</span>
            <ElementBadge element={char.element} />
            <span>{char.weapon}</span>
            {char.region && <span>· {char.region}</span>}
            <WikiLink name={char.name === 'Traveler' ? 'Traveler' : char.name} />
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={s.owned} onChange={(e) => set({ owned: e.target.checked })} aria-label="owned" />
            Owned
          </label>
          <StatusSelect value={s.status} onChange={(status) => set({ status })} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-semibold">Current</h2>
          <div className="grid grid-cols-[110px_1fr] items-center gap-x-3 gap-y-2 text-sm">
            {char.travelerTalents && (
              <>
                <span>Element</span>
                <select value={s.element ?? ''} onChange={(e) => set({ element: e.target.value })} aria-label="traveler element">
                  <option value="">Choose…</option>
                  {ELEMENTS.filter((e) => char.travelerTalents![e]).map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </select>
              </>
            )}
            <span>Level</span>
            <LevelInput level={s.level} ascended={s.ascended} onChange={(level, ascended) => set({ level, ascended })} label="level" />
            <span>Constellations</span>
            <Stepper value={s.cons} min={0} max={6} onChange={(cons) => set({ cons })} label="constellations" />
            {hasTalents && (
              <>
                <span>Talents</span>
                <span className="flex flex-wrap gap-2">
                  {['Normal', 'Skill', 'Burst'].map((t, i) => (
                    <label key={t} className="inline-flex items-center gap-1 text-xs">
                      {t}
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={s.talents[i]}
                        aria-label={`${t} talent`}
                        onChange={(e) => {
                          const v = [...s.talents] as [number, number, number]
                          v[i] = Math.max(1, Math.min(10, Number(e.target.value) || 1))
                          set({ talents: v })
                        }}
                        className="w-14"
                      />
                    </label>
                  ))}
                </span>
              </>
            )}
            <span>Friendship</span>
            <Stepper value={s.friendship} min={1} max={10} onChange={(friendship) => set({ friendship })} label="friendship" />
          </div>
          <h3 className="pt-2 text-sm font-semibold">Weapon</h3>
          <div className="grid grid-cols-[110px_1fr] items-center gap-x-3 gap-y-2 text-sm">
            <span>Equipped</span>
            <span className="flex items-center gap-2">
              {curWeapon && <GiIcon src={curWeapon.icon} rarity={curWeapon.rarity} size={28} />}
              <select
                value={s.weapon?.id ?? ''}
                aria-label="weapon"
                onChange={(e) => set({ weapon: e.target.value ? { id: e.target.value, level: s.weapon?.level ?? 1, ascended: s.weapon?.ascended ?? false, refine: s.weapon?.refine ?? 1 } : undefined })}
                className="min-w-0 flex-1"
              >
                <option value="">None</option>
                {weapons.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.rarity}★ {w.name}
                  </option>
                ))}
              </select>
            </span>
            {s.weapon && curWeapon && (
              <>
                <span>Weapon level</span>
                <LevelInput
                  level={s.weapon.level}
                  ascended={s.weapon.ascended}
                  max={maxLevel(curWeapon.asc.length)}
                  onChange={(level, ascended) => set({ weapon: { ...s.weapon!, level, ascended } })}
                  label="weapon level"
                />
                <span>Refinement</span>
                <Stepper value={s.weapon.refine} min={1} max={5} onChange={(refine) => set({ weapon: { ...s.weapon!, refine } })} label="refinement" />
              </>
            )}
          </div>
        </section>

        <section className="card space-y-3">
          <h2 className="font-semibold">Targets</h2>
          <div className="grid grid-cols-[110px_1fr] items-center gap-x-3 gap-y-2 text-sm">
            <span>Level</span>
            <TargetSelect level={s.target.level} ascended={s.target.ascended} onChange={(level, ascended) => target({ level, ascended })} label="target level" />
            {hasTalents && (
              <>
                <span>Talents</span>
                <span className="flex flex-wrap gap-2">
                  {['Normal', 'Skill', 'Burst'].map((t, i) => (
                    <label key={t} className="inline-flex items-center gap-1 text-xs">
                      {t}
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={s.target.talents[i]}
                        aria-label={`target ${t} talent`}
                        onChange={(e) => {
                          const v = [...s.target.talents] as [number, number, number]
                          v[i] = Math.max(1, Math.min(10, Number(e.target.value) || 1))
                          target({ talents: v })
                        }}
                        className="w-14"
                      />
                    </label>
                  ))}
                </span>
              </>
            )}
            <span>Weapon</span>
            <select value={targetWeaponId ?? ''} onChange={(e) => target({ weaponId: e.target.value || undefined })} aria-label="target weapon" className="min-w-0">
              <option value="">{s.weapon ? 'Same as equipped' : 'None'}</option>
              {weapons.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.rarity}★ {w.name}
                </option>
              ))}
            </select>
            {targetWeapon && (
              <>
                <span>Weapon level</span>
                <TargetSelect
                  level={Math.min(s.target.weaponLevel, maxLevel(targetWeapon.asc.length))}
                  ascended={s.target.weaponAscended}
                  max={maxLevel(targetWeapon.asc.length)}
                  onChange={(weaponLevel, weaponAscended) => target({ weaponLevel, weaponAscended })}
                  label="target weapon level"
                />
              </>
            )}
          </div>
          <h3 className="pt-2 text-sm font-semibold">Artifact sets</h3>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {sets.map((sid) => (
              <span key={sid} className="inline-flex items-center gap-1 rounded border border-gold-500/40 bg-oro-800 px-2 py-0.5">
                {db.sets.find((x) => x.id === sid)?.name ?? sid}
                <button className="text-oro-500 hover:text-red-700" aria-label={`remove ${sid}`} onClick={() => set({ sets: sets.filter((x) => x !== sid) })}>
                  ×
                </button>
              </span>
            ))}
            <select value="" onChange={(e) => e.target.value && set({ sets: [...sets, e.target.value] })} aria-label="add artifact set" className="text-xs">
              <option value="">+ Add a set…</option>
              {db.sets
                .filter((x) => !sets.includes(x.id))
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
            {s.sets === undefined && RECOMMENDED_SETS[id] && <Badge tone="blue">suggested</Badge>}
            {s.sets !== undefined && RECOMMENDED_SETS[id] && (
              <button className="btn btn-sm" onClick={() => set({ sets: undefined })}>
                Use suggestion
              </button>
            )}
          </div>
          <label className="inline-flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={s.artifactsDone} onChange={(e) => set({ artifactsDone: e.target.checked })} />
            Artifacts done (exclude from the resin optimizer)
          </label>
          <h3 className="pt-2 text-sm font-semibold">Note</h3>
          <textarea value={s.note} onChange={(e) => set({ note: e.target.value })} rows={2} className="w-full" aria-label="note" />
        </section>
      </div>

      <section className="card space-y-2">
        <h2 className="font-semibold">Materials to reach the targets</h2>
        {!rows.length ? (
          <p className="text-sm text-emerald-700">Nothing left to farm for these targets.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead>
                <tr>
                  <th className="th">Material</th>
                  <th className="th text-right">Needed</th>
                  <th className="th text-right" title="Missing for this character alone, with your inventory">
                    Missing
                  </th>
                  <th className="th">Where</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([mid, n]) => {
                  const m = db.materials[mid]
                  const miss = missingAlone.get(mid) ?? 0
                  return (
                    <tr key={mid} className="border-t border-oro-800">
                      <td className="td">
                        <span className="inline-flex items-center gap-2">
                          <MatIcon id={mid} />
                          {matName(db, mid)}
                        </span>
                      </td>
                      <td className="td text-right tabular-nums">{formatAmount(mid, n)}</td>
                      <td className={`td text-right tabular-nums ${miss ? 'text-red-700' : 'text-emerald-700'}`} title={sharedMissing(mid) > miss ? `${formatAmount(mid, sharedMissing(mid))} missing for all planned characters` : undefined}>
                        {miss ? formatAmount(mid, miss) : '✓'}
                      </td>
                      <td className="td text-xs text-oro-400">
                        <span className="inline-flex flex-wrap items-center gap-2">
                          {m?.source ?? (m?.type === 'local' ? m.typeText.replace('Local Specialty ', '') : '')}
                          <DayChips days={m?.days} today={day} />
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-oro-500">
          XP between level caps and weapon XP are approximate. Enter your materials in the <Link to="/genshin/inventory">Inventory</Link>.
        </p>
      </section>
    </div>
  )
}
