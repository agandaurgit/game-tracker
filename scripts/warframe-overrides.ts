/** Corrections for gaps in the community data. */

/** Items that give mastery in game but are not flagged `masterable` in @wfcd/items. */
export function isMasterableOverride(uniqueName: string): boolean | undefined {
  // Amp prisms (the part that gives mastery when building an amp)
  if (/OperatorAmplifiers\/.*(Barrel\/.*BarrelPart[A-Z]|SentAmpTrainingBarrel)$/.test(uniqueName)) return true
  // Infested kitgun chambers
  if (/InfKitGun\/Barrels\/.*InfModularBarrel(Egg|Beam)Part$/.test(uniqueName)) return true
  return undefined
}

/** Items whose max rank is 40 although the data does not say so. */
export const RANK_40_OVERRIDES = new Set<string>([
  '/Lotus/Powersuits/EntratiMech/ThanoTech',
  '/Lotus/Powersuits/EntratiMech/NechroTech',
])
