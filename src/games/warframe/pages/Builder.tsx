import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge, Empty } from '../../../shared/ui'
import { ItemIcon, Pol, itemPath, useDbCtx } from '../components/common'
import type { WfItem, WfMod } from '../data/types'
import { POLARITIES, capacityFn, optimizeFormas, slotLayout, type FormaInput } from '../logic/forma'
import { useWf } from '../store/store'
import type { Build, BuildMod } from '../store/types'

const MOD_TYPES: Record<string, string[]> = {
  Warframes: ['Warframe Mod'],
  Primary: ['Primary Mod'],
  Secondary: ['Secondary Mod'],
  Melee: ['Melee Mod'],
  Companions: ['Companion Mod'],
  'Companion Weapons': ['Primary Mod', 'Secondary Mod', 'Melee Mod', 'Shotgun Mod'],
  Archwing: ['Archwing Mod'],
  'Arch-Gun': ['Arch-Gun Mod'],
  'Arch-Melee': ['Arch-Melee Mod'],
  Necramechs: ['Necramech Mod'],
}

const GENERIC_COMPAT = new Set([
  'WARFRAME', 'ANY', 'PRIMARY', 'Rifle', 'Assault Rifle', 'Sniper', 'Bow', 'Shotgun', 'Pistol', 'Melee', 'COMPANION',
  'BEAST', 'ROBOTIC', 'Sentinel', 'Kavat', 'Kubrow', 'Hound', 'Moa', 'Archwing', 'Archgun', 'Archmelee', 'Necramech',
])

function modTypesFor(item: WfItem): string[] {
  if (item.cat === 'Primary' && item.type === 'Shotgun') return ['Shotgun Mod']
  if (item.cat === 'Modular') {
    if (item.type === 'Zaw Strike') return ['Melee Mod']
    if (item.type === 'Kitgun Chamber') return ['Secondary Mod', 'Primary Mod', 'Shotgun Mod']
    return []
  }
  return MOD_TYPES[item.cat] ?? []
}

function compatible(m: WfMod, item: WfItem, all: boolean): boolean {
  if (all || !m.compat) return true
  return GENERIC_COMPAT.has(m.compat) || item.name.includes(m.compat) || item.type === m.compat
}

const newId = () => Math.random().toString(36).slice(2, 10)

function emptyBuild(item: WfItem, potato: boolean): Build {
  const layout = slotLayout(item.cat)
  const slotPol = Array.from({ length: layout.normal }, (_, i) => item.pol?.[i] ?? '')
  return {
    id: newId(),
    itemId: item.id,
    name: `${item.name} build`,
    mods: Array(layout.normal).fill(null),
    special: null,
    exilus: null,
    potato,
    slotPol,
    specialPol: (layout.special === 'aura' ? item.aura : item.stance) ?? '',
    exilusPol: item.exilus ?? '',
    updatedAt: '',
  }
}

export function Builder() {
  const db = useDbCtx()
  const store = useWf()
  const navigate = useNavigate()
  const { buildId } = useParams()
  const [params, setParams] = useSearchParams()
  const saved = buildId ? store.builds.find((b) => b.id === buildId) : undefined
  const itemId = saved?.itemId ?? params.get('item') ?? ''
  const item = db.itemById.get(itemId)

  const [draft, setDraft] = useState<Build | null>(saved ?? (item ? emptyBuild(item, !!store.items[item.id]?.potato) : null))
  const [pick, setPick] = useState('')
  const [allMods, setAllMods] = useState(false)

  // Reset the draft when the item or build changes.
  const draftKey = saved?.id ?? itemId
  const [lastKey, setLastKey] = useState(draftKey)
  if (draftKey !== lastKey) {
    setLastKey(draftKey)
    setDraft(saved ?? (item ? emptyBuild(item, !!store.items[item.id]?.potato) : null))
  }

  const pickable = useMemo(() => db.items.filter((i) => modTypesFor(i).length > 0), [db.items])

  if (!item || !draft) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-semibold">Build planner</h1>
        <ItemPicker items={pickable} value={pick} onChange={setPick} onPick={(id) => setParams({ item: id })} />
        <SavedBuilds />
      </div>
    )
  }

  const layout = slotLayout(item.cat)
  const types = modTypesFor(item)
  const modById = new Map(db.mods.map((m) => [m.id, m]))
  const pool = db.mods.filter((m) => types.includes(m.type) && compatible(m, item, allMods))
  const normalMods = pool.filter((m) => !m.aura && !m.stance)
  const specialMods = layout.special === 'aura' ? db.mods.filter((m) => m.aura) : layout.special === 'stance' ? db.mods.filter((m) => m.stance) : []
  const exilusMods = normalMods.filter((m) => m.exilus)

  const cost = (bm: BuildMod) => {
    const m = modById.get(bm.modId)!
    return { pol: m.pol, cost: Math.abs(m.drain) + bm.rank }
  }
  const chosen = draft.mods.map((bm, i) => ({ bm, i })).filter((x): x is { bm: BuildMod; i: number } => !!x.bm && modById.has(x.bm.modId))
  const formaGated = item.rank === 40 && item.cat !== 'Necramechs'
  const input: FormaInput = {
    slots: draft.slotPol,
    mods: chosen.map((x) => cost(x.bm)),
    special: layout.special
      ? {
          slotPol: draft.specialPol,
          mod: draft.special && modById.has(draft.special.modId)
            ? { pol: modById.get(draft.special.modId)!.pol, base: Math.abs(modById.get(draft.special.modId)!.drain) + draft.special.rank }
            : undefined,
        }
      : undefined,
    exilus: layout.exilus ? { slotPol: draft.exilusPol, mod: draft.exilus && modById.has(draft.exilus.modId) ? cost(draft.exilus) : undefined } : undefined,
    capacity: capacityFn(item.rank, draft.potato, formaGated),
  }
  const result = optimizeFormas(input)
  const update = (patch: Partial<Build>) => setDraft({ ...draft, ...patch })
  const setMod = (idx: number, bm: BuildMod | null) => update({ mods: draft.mods.map((m, i) => (i === idx ? bm : m)) })
  const isSaved = store.builds.some((b) => b.id === draft.id)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <ItemIcon item={item} size={48} />
        <div>
          <h1 className="text-xl font-semibold">
            <Link to={itemPath(item.id)} className="text-zinc-100">
              {item.name}
            </Link>
          </h1>
          <div className="text-xs text-zinc-400">
            {item.type} · rank {item.rank}
            {formaGated && ' (each forma adds 2 ranks, 30 → 40)'}
          </div>
        </div>
        <button className="btn btn-sm ml-auto" onClick={() => navigate('/warframe/builder')}>
          Change item
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <input value={draft.name} onChange={(e) => update({ name: e.target.value })} className="min-w-48 flex-1" aria-label="Build name" />
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={draft.potato} onChange={(e) => update({ potato: e.target.checked })} /> Reactor / Catalyst
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={allMods} onChange={(e) => setAllMods(e.target.checked)} /> show all mods of this type
            </label>
          </div>

          <ModDatalist id="normal-mods" mods={normalMods} />
          <ModDatalist id="special-mods" mods={specialMods} />
          <ModDatalist id="exilus-mods" mods={exilusMods} />

          {layout.special && (
            <SlotRow
              label={layout.special === 'aura' ? 'Aura' : 'Stance'}
              pol={draft.specialPol}
              onPol={(p) => update({ specialPol: p })}
              bm={draft.special ?? null}
              onMod={(bm) => update({ special: bm })}
              list="special-mods"
              mods={specialMods}
              allowUniversal
            />
          )}
          {layout.exilus && (
            <SlotRow
              label="Exilus"
              pol={draft.exilusPol}
              onPol={(p) => update({ exilusPol: p })}
              bm={draft.exilus ?? null}
              onMod={(bm) => update({ exilus: bm })}
              list="exilus-mods"
              mods={exilusMods}
            />
          )}
          {draft.mods.map((bm, i) => (
            <SlotRow
              key={i}
              label={`Slot ${i + 1}`}
              pol={draft.slotPol[i]}
              onPol={(p) => update({ slotPol: draft.slotPol.map((x, j) => (j === i ? p : x)) })}
              bm={bm}
              onMod={(m) => setMod(i, m)}
              list="normal-mods"
              mods={normalMods}
            />
          ))}
          <p className="text-xs text-zinc-500">
            Slot polarities start from the item's innate polarities; change them to match the polarities you already set with formas.
          </p>
        </div>

        <aside className="space-y-4">
          <div className="card space-y-2" data-testid="forma-result">
            <div className="text-xs uppercase text-zinc-400">Formas needed</div>
            <div className="text-4xl font-bold text-amber-400" data-testid="forma-count">
              {result.feasible ? result.formas : '✕'}
            </div>
            {!result.feasible && <p className="text-sm text-red-300">This build does not fit even with every slot polarized. Lower some ranks or remove a mod.</p>}
            <div className="text-sm">
              Capacity: <b>{result.used}</b> / {result.capacity} ({result.free >= 0 ? `${result.free} free` : `${-result.free} over`})
            </div>
            {formaGated && result.formas > result.polarizations && (
              <p className="text-xs text-zinc-400">{result.formas - result.polarizations} forma(s) only to gain ranks (capacity).</p>
            )}
            <h3 className="pt-2 text-sm font-medium">Polarize</h3>
            <ul className="space-y-1 text-sm">
              {result.special && result.special.from !== result.special.to && (
                <li>
                  {layout.special === 'aura' ? 'Aura' : 'Stance'}: <Pol p={result.special.from} /> → <Pol p={result.special.to} />
                  <span className="text-xs text-zinc-500"> ({layout.special} forma)</span>
                </li>
              )}
              {result.exilus && result.exilus.from !== result.exilus.to && (
                <li>
                  Exilus: <Pol p={result.exilus.from} /> → <Pol p={result.exilus.to} />
                </li>
              )}
              {result.slots.map((s, j) =>
                s.from !== s.to ? (
                  <li key={j}>
                    A slot <Pol p={s.from} /> → <Pol p={s.to} /> for {s.mod !== null ? modById.get(chosen[s.mod].bm.modId)?.name : '—'}
                  </li>
                ) : null,
              )}
              {result.feasible && result.polarizations === 0 && <li className="text-emerald-400">Nothing to polarize.</li>}
            </ul>
            <h3 className="pt-2 text-sm font-medium">Mod placement</h3>
            <ul className="space-y-0.5 text-xs text-zinc-300">
              {result.slots.map((s, j) =>
                s.mod !== null ? (
                  <li key={j} className="flex items-center gap-1">
                    <Pol p={s.to} /> {modById.get(chosen[s.mod].bm.modId)?.name} <span className="ml-auto tabular-nums text-zinc-400">{s.cost}</span>
                  </li>
                ) : null,
              )}
            </ul>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  store.saveBuild(draft)
                  navigate(`/warframe/builder/${draft.id}`, { replace: true })
                }}
              >
                {isSaved ? 'Save changes' : 'Save build'}
              </button>
              {isSaved && (
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    const copy = { ...draft, id: newId(), name: `${draft.name} (copy)` }
                    store.saveBuild(copy)
                    navigate(`/warframe/builder/${copy.id}`)
                  }}
                >
                  Duplicate
                </button>
              )}
              {isSaved && (
                <button
                  className="btn btn-sm text-red-300"
                  onClick={() => {
                    store.deleteBuild(draft.id)
                    navigate(`/warframe/builder?item=${encodeURIComponent(item.id)}`)
                  }}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
          <SavedBuilds itemId={item.id} />
        </aside>
      </div>
    </div>
  )
}

function ModDatalist({ id, mods }: { id: string; mods: WfMod[] }) {
  return (
    <datalist id={id}>
      {mods.map((m) => (
        <option key={m.id} value={m.name} />
      ))}
    </datalist>
  )
}

function SlotRow({
  label,
  pol,
  onPol,
  bm,
  onMod,
  list,
  mods,
  allowUniversal,
}: {
  label: string
  pol: string
  onPol: (p: string) => void
  bm: BuildMod | null
  onMod: (bm: BuildMod | null) => void
  list: string
  mods: WfMod[]
  allowUniversal?: boolean
}) {
  const db = useDbCtx()
  const mod = bm ? db.mods.find((m) => m.id === bm.modId) : undefined
  const [text, setText] = useState(mod?.name ?? '')
  const [lastMod, setLastMod] = useState(mod?.id)
  if (mod?.id !== lastMod) {
    setLastMod(mod?.id)
    setText(mod?.name ?? '')
  }
  const commit = (name: string) => {
    setText(name)
    if (!name) return onMod(null)
    const m = mods.find((x) => x.name.toLowerCase() === name.toLowerCase())
    if (m) onMod({ modId: m.id, rank: m.max })
  }
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-2 text-sm" data-testid="slot-row">
      <span className="w-14 text-xs text-zinc-400">{label}</span>
      <select value={pol} onChange={(e) => onPol(e.target.value)} aria-label={`${label} polarity`} className="w-28">
        <option value="">no polarity</option>
        {POLARITIES.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
        {allowUniversal && <option value="universal">universal</option>}
      </select>
      <input
        list={list}
        value={text}
        placeholder="Type a mod name…"
        onChange={(e) => commit(e.target.value)}
        className="min-w-40 flex-1"
        aria-label={`${label} mod`}
      />
      {mod && bm && (
        <>
          <Pol p={mod.pol} />
          <select value={bm.rank} onChange={(e) => onMod({ ...bm, rank: Number(e.target.value) })} aria-label={`${label} rank`}>
            {Array.from({ length: mod.max + 1 }, (_, r) => (
              <option key={r} value={r}>
                R{r}
              </option>
            ))}
          </select>
          <span className="w-10 text-right text-xs tabular-nums text-zinc-400" title="Base drain at this rank">
            {mod.aura || mod.stance ? `+${Math.abs(mod.drain) + bm.rank}` : Math.abs(mod.drain) + bm.rank}
          </span>
          <button className="btn btn-sm" onClick={() => commit('')} aria-label={`Clear ${label}`}>
            ✕
          </button>
        </>
      )}
    </div>
  )
}

function ItemPicker({ items, value, onChange, onPick }: { items: WfItem[]; value: string; onChange: (v: string) => void; onPick: (id: string) => void }) {
  const hits = value.trim().length >= 2 ? items.filter((i) => i.name.toLowerCase().includes(value.trim().toLowerCase())).slice(0, 20) : []
  return (
    <div className="card space-y-2">
      <input placeholder="Search a warframe or weapon…" value={value} onChange={(e) => onChange(e.target.value)} className="w-full max-w-md" autoFocus />
      <ul className="space-y-1">
        {hits.map((i) => (
          <li key={i.id}>
            <button className="flex items-center gap-2 text-left text-sm hover:text-amber-300" onClick={() => onPick(i.id)}>
              <ItemIcon item={i} size={24} /> {i.name} <span className="text-xs text-zinc-500">{i.type}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function SavedBuilds({ itemId }: { itemId?: string }) {
  const db = useDbCtx()
  const builds = useWf((s) => s.builds)
  const list = builds.filter((b) => !itemId || b.itemId === itemId)
  return (
    <div className="card space-y-2">
      <h2 className="font-semibold">{itemId ? 'Builds for this item' : 'Saved builds'}</h2>
      {!list.length ? (
        <Empty>No saved build yet.</Empty>
      ) : (
        <ul className="space-y-1 text-sm">
          {list.map((b) => (
            <li key={b.id} className="flex items-center gap-2">
              <Link to={`/warframe/builder/${b.id}`}>{b.name}</Link>
              {!itemId && <Badge>{db.itemById.get(b.itemId)?.name ?? '?'}</Badge>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
