import { describe, expect, it } from 'vitest'
import { masteryForRank, rankForMastery } from './mastery'

describe('mastery ranks', () => {
  it('matches known thresholds', () => {
    expect(masteryForRank(1)).toBe(2500)
    expect(masteryForRank(30)).toBe(2250000)
    expect(masteryForRank(31)).toBe(2397500)
    expect(rankForMastery(2499)).toBe(0)
    expect(rankForMastery(2250000)).toBe(30)
    expect(rankForMastery(2397500 + 147500)).toBe(32)
  })
})
