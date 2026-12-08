import { describe, expect, it } from 'vitest'
import { computeNeeds, computeSurplus } from './crafting'
import { buildIndexes } from '../data/db'
import type { WfDb } from '../data/types'
import { emptyState } from '../store/types'

const raw: WfDb = {
  version: 't',
  generatedAt: '',
  items: [
    { id: 'AshP', name: 'Ash Prime', cat: 'Warframes', type: 'Warframe', mr: 0, rank: 30, xp: 6000, prime: true, tradable: false, bp: 'AshP_BP' },
    { id: 'Bronco', name: 'Bronco Prime', cat: 'Secondary', type: 'Pistol', mr: 0, rank: 30, xp: 3000, prime: true, tradable: false, bp: 'Bronco_BP' },
    { id: 'AkBronco', name: 'Akbronco Prime', cat: 'Secondary', type: 'Pistol', mr: 0, rank: 30, xp: 3000, prime: true, tradable: false, bp: 'AkBronco_BP' },
    { id: 'Kuva', name: 'Kuva Bramma', cat: 'Primary', type: 'Bow', mr: 0, rank: 40, xp: 4000, prime: false, tradable: false },
  ],
  recipes: {
    AshP_BP: { result: 'AshP', name: 'Ash Prime Blueprint', num: 1, credits: 25000, time: 259200, ing: [['NeuroP', 1], ['ChassisP', 1], ['SystemsP', 1], ['Cell', 1]], tradable: true },
    NeuroP_BP: { result: 'NeuroP', name: 'Ash Prime Neuroptics Blueprint', num: 1, credits: 15000, time: 43200, ing: [['Rubedo', 750], ['Sensor', 2]], tradable: true },
    ChassisP_BP: { result: 'ChassisP', name: 'Ash Prime Chassis Blueprint', num: 1, credits: 15000, time: 43200, ing: [['Rubedo', 400]], tradable: true },
    SystemsP_BP: { result: 'SystemsP', name: 'Ash Prime Systems Blueprint', num: 1, credits: 15000, time: 43200, ing: [['Cell', 1]], tradable: true },
    Bronco_BP: { result: 'Bronco', name: 'Bronco Prime Blueprint', num: 1, credits: 15000, time: 43200, ing: [['BroncoBarrel', 1], ['Cell', 10]], tradable: true },
    AkBronco_BP: { result: 'AkBronco', name: 'Akbronco Prime Blueprint', num: 1, credits: 25000, time: 86400, ing: [['Bronco', 1], ['Bronco', 1], ['Link', 1]], tradable: true },
  },
  parts: {
    NeuroP: { name: 'Ash Prime Neuroptics', tradable: true, bp: 'NeuroP_BP' },
    ChassisP: { name: 'Ash Prime Chassis', tradable: true, bp: 'ChassisP_BP' },
    SystemsP: { name: 'Ash Prime Systems', tradable: true, bp: 'SystemsP_BP' },
    BroncoBarrel: { name: 'Bronco Prime Barrel', tradable: true },
    Link: { name: 'Akbronco Prime Link', tradable: true },
  },
  resources: { Rubedo: { name: 'Rubedo' }, Sensor: { name: 'Neural Sensors' }, Cell: { name: 'Orokin Cell' } },
  relics: {},
}
const db = buildIndexes(raw, [])

describe('computeNeeds', () => {
  it('expands a prime warframe down to resources', () => {
    const { perItem, resources, credits } = computeNeeds(db, emptyState(), ['AshP'])
    const n = perItem[0]
    expect([...n.blueprints.keys()].sort()).toEqual(['AshP_BP', 'ChassisP_BP', 'NeuroP_BP', 'SystemsP_BP'])
    expect(n.resources.get('Rubedo')).toBe(1150)
    expect(n.resources.get('Cell')).toBe(2)
    expect(credits).toBe(70000)
    expect(resources.get('Rubedo')).toEqual({ need: 1150, have: 0, missing: 1150 })
    expect(n.time).toBe(259200 + 43200)
  })

  it('skips parts already built and blueprints owned', () => {
    const s = emptyState()
    s.parts = { NeuroP: 1 }
    s.bps = { AshP_BP: 1, ChassisP_BP: 1 }
    s.resources = { Rubedo: 1000, Cell: 5 }
    const { perItem, resources } = computeNeeds(db, s, ['AshP'])
    expect([...perItem[0].blueprints.keys()]).toEqual(['SystemsP_BP'])
    expect(perItem[0].resources.get('Rubedo')).toBe(400)
    expect(resources.get('Rubedo')?.missing).toBe(0)
    expect(perItem[0].readyToBuild).toBe(false)
    s.bps.SystemsP_BP = 1
    expect(computeNeeds(db, s, ['AshP']).perItem[0].readyToBuild).toBe(true)
  })

  it('handles equipment used as ingredient', () => {
    const s = emptyState()
    s.items = { Bronco: { owned: true } }
    const n = computeNeeds(db, s, ['AkBronco']).perItem[0]
    // one Bronco owned, the second must be built
    expect(n.items.get('Bronco')).toBe(1)
    expect(n.parts.get('BroncoBarrel')).toBe(1)
    expect(n.parts.get('Link')).toBe(1)
    expect(n.blueprints.get('Bronco_BP')).toBe(1)
  })

  it('serves stock to the first target of the list', () => {
    const s = emptyState()
    s.parts = { BroncoBarrel: 1 }
    const { perItem } = computeNeeds(db, s, ['Bronco', 'AkBronco'])
    expect(perItem[0].parts.size).toBe(0)
    expect(perItem[1].parts.get('BroncoBarrel')).toBe(2)
  })

  it('flags items without recipe', () => {
    expect(computeNeeds(db, emptyState(), ['Kuva']).perItem[0].notCraftable).toBe(true)
  })
})

describe('computeSurplus', () => {
  it('everything is surplus once the item is owned', () => {
    const s = emptyState()
    s.parts = { NeuroP: 2 }
    s.bps = { ChassisP_BP: 1 }
    // Ash Prime not owned yet: one Neuroptics and the Chassis blueprint are reserved for it
    expect(computeSurplus(db, s)).toEqual([{ id: 'NeuroP', kind: 'part', count: 1 }])
    s.items = { AshP: { owned: true } }
    const sur = computeSurplus(db, s)
    expect(sur).toContainEqual({ id: 'NeuroP', kind: 'part', count: 2 })
    expect(sur).toContainEqual({ id: 'ChassisP_BP', kind: 'bp', count: 1 })
  })
})
