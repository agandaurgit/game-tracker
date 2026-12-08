import { useMemo, useState } from 'react'
import { Stepper } from '../../../shared/ui'
import { formatAmount, MatIcon, useGiDbCtx, usePlanning } from '../components/common'
import { CHAR_XP, MORA, WEAPON_XP, type GiMaterial, type MatType } from '../data/types'
import { CHAR_BOOKS, WEAPON_ORES } from '../logic/costs'
import { useGi } from '../store/store'

const GROUPS: Array<[string, MatType[]]> = [
  ['EXP & Mora', ['mora', 'charXp', 'weaponXp']],
  ['Talent books', ['book', 'crown']],
  ['Weapon materials', ['weaponMat']],
  ['Gems', ['gem']],
  ['World boss', ['boss']],
  ['Weekly boss', ['weekly']],
  ['Local specialties', ['local']],
  ['Enemy drops', ['common']],
  ['Other', ['other']],
]

export function Inventory() {
  const db = useGiDbCtx()
  const inventory = useGi((s) => s.inventory)
  const setInventory = useGi((s) => s.setInventory)
  const p = usePlanning()
  const [group, setGroup] = useState(0)
  const [onlyNeeded, setOnlyNeeded] = useState(true)

  /** a family counts as needed when any of its tiers is */
  const needed = useMemo(() => {
    const ids = new Set<number>()
    for (const id of p.needsAll.keys()) {
      const fam = db.materials[id]?.family
      if (fam) db.families[fam].forEach((x) => ids.add(x))
      else ids.add(id)
    }
    if (p.needsAll.has(CHAR_XP)) CHAR_BOOKS.forEach((x) => ids.add(x))
    if (p.needsAll.has(WEAPON_XP)) WEAPON_ORES.forEach((x) => ids.add(x))
    return ids
  }, [p, db])

  const [, types] = GROUPS[group]
  const mats: GiMaterial[] = Object.values(db.materials)
    .filter((m) => types.includes(m.type) && (!onlyNeeded || needed.has(m.id) || (inventory[m.id] ?? 0) > 0))
    .sort((a, b) => (a.family && a.family === b.family ? (a.tier ?? 0) - (b.tier ?? 0) : a.sort - b.sort || a.id - b.id))

  const missingXp = (id: number) => (CHAR_BOOKS.includes(id) ? p.missingAll.get(CHAR_XP) : WEAPON_ORES.includes(id) ? p.missingAll.get(WEAPON_XP) : undefined)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold">Inventory</h1>
        <label className="inline-flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={onlyNeeded} onChange={(e) => setOnlyNeeded(e.target.checked)} />
          Only materials needed by tracked / interested characters
        </label>
      </div>
      <div className="flex flex-wrap gap-1">
        {GROUPS.map(([label], i) => (
          <button key={label} className={`btn btn-sm ${i === group ? 'btn-primary' : ''}`} onClick={() => setGroup(i)}>
            {label}
          </button>
        ))}
      </div>
      <p className="text-xs text-oro-500">Lower tiers are converted automatically (3 → 1) when computing what is missing.</p>
      {!mats.length ? (
        <p className="text-sm text-oro-400">Nothing needed in this category.</p>
      ) : (
        <div className="overflow-x-auto rounded-md border border-gold-500/40 bg-oro-900/85">
          <table className="w-full min-w-[520px]">
            <thead className="bg-oro-800/70">
              <tr>
                <th className="th">Material</th>
                <th className="th">You have</th>
                <th className="th text-right">Needed</th>
                <th className="th text-right">Missing</th>
              </tr>
            </thead>
            <tbody>
              {mats.map((m) => {
                const need = p.needsAll.get(m.id)
                const miss = p.missingAll.get(m.id)
                const xpMiss = missingXp(m.id)
                return (
                  <tr key={m.id} className={`border-t border-oro-800 ${m.family && m.tier ? '' : 'border-t-oro-700'}`}>
                    <td className="td">
                      <span className="inline-flex items-center gap-2">
                        <MatIcon id={m.id} />
                        {m.name}
                      </span>
                    </td>
                    <td className="td">
                      <Stepper value={inventory[m.id] ?? 0} onChange={(n) => setInventory(m.id, n)} label={m.name} />
                    </td>
                    <td className="td text-right tabular-nums text-oro-400">{need ? need.toLocaleString('en-US') : ''}</td>
                    <td className={`td text-right tabular-nums ${miss || xpMiss ? 'text-red-700' : ''}`}>
                      {miss ? miss.toLocaleString('en-US') : xpMiss && m.id === (CHAR_BOOKS.includes(m.id) ? CHAR_BOOKS[0] : WEAPON_ORES[0]) ? formatAmount(CHAR_BOOKS.includes(m.id) ? CHAR_XP : WEAPON_XP, xpMiss) : ''}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      {GROUPS[group][1].includes('mora') && p.needsAll.get(MORA) && (
        <p className="text-sm text-oro-400">Mora needed for all planned characters: {p.needsAll.get(MORA)!.toLocaleString('en-US')}</p>
      )}
    </div>
  )
}
