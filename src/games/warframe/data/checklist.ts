/**
 * Daily and weekly tasks, from the TipsyContent Warframe checklist
 * (https://tipsycontent.com/warframe/checklist), copied in December 2026. A few typos fixed.
 * Daily reset: every day at 00:00 UTC. Weekly reset: Monday at 00:00 UTC.
 * "Other" tasks have no automatic reset (as on the site): uncheck them yourself.
 */
export type TaskReset = 'daily' | 'weekly' | 'other'

export interface ChecklistTask {
  id: string
  title: string
  description: string
  reset: TaskReset
}

export const CHECKLIST: ChecklistTask[] = [
  { id: 'daily-login', title: 'Log in', description: 'Collect the daily login reward.', reset: 'daily' },
  { id: 'daily-crafting-forma', title: 'Crafting (Forma)', description: 'Start building a new Forma (and collect finished ones).', reset: 'daily' },
  { id: 'daily-crafting-other', title: 'Crafting (Other)', description: 'Craft daily resources/items using reusable blueprints.', reset: 'daily' },
  { id: 'daily-syndicates-standing', title: 'Syndicates (Orbiter)', description: 'Gain daily standing cap with your pledged Syndicate(s).', reset: 'daily' },
  {
    id: 'daily-openworld-syndicates',
    title: 'World Syndicate Standing',
    description: 'Gain standing for Cetus, Quills, Fortuna, Vox, Deimos, Cavia, Zariman, Hexis.',
    reset: 'daily',
  },
  { id: 'daily-focus', title: 'Focus', description: 'Farm daily Focus cap (Sanctuary Onslaught is recommended).', reset: 'daily' },
  { id: 'daily-steel-path-incursions', title: 'Steel Path Incursions', description: 'Complete daily Incursions for Steel Essence.', reset: 'daily' },
  { id: 'daily-sortie', title: 'Sortie', description: "Complete today's Sortie missions for rewards.", reset: 'daily' },

  { id: 'weekly-nightwave', title: 'Nightwave', description: 'Complete weekly Nightwave missions.', reset: 'weekly' },
  { id: 'weekly-clem', title: 'Help Clem', description: "Complete Clem's weekly survival mission (Relay).", reset: 'weekly' },
  { id: 'weekly-circuit-normal', title: 'Duviri Circuit (Normal)', description: 'Run for weekly Warframe rewards.', reset: 'weekly' },
  { id: 'weekly-circuit-steelpath', title: 'Duviri Circuit (Steel Path)', description: 'Run for weekly Incarnon Adapters.', reset: 'weekly' },
  { id: 'weekly-acritthis', title: 'Acrithis Wares', description: 'Check Acrithis for weekly Riven mods, Catalysts, and useful items.', reset: 'weekly' },
  { id: 'weekly-Archon-Hunt', title: 'Archon Hunt (Archon Shards)', description: 'Do the weekly Archon Hunt for an Archon Shard and rewards.', reset: 'weekly' },
  { id: 'weekly-ayatan', title: 'Ayatan Treasure Hunt', description: "Complete Maroo's weekly hunt for an Ayatan Sculpture.", reset: 'weekly' },
  { id: 'weekly-teshin', title: 'Teshin Steel Path Honors', description: 'Purchase Umbra Forma, Rivens, and Forma bundles with Steel Essence.', reset: 'weekly' },
  { id: 'iron-wake', title: 'Iron Wake Shop', description: 'Visit Palladino for 2 weekly Rivens and Kuva trade-ins.', reset: 'weekly' },
  { id: 'weekly-kahl-mission', title: 'Kahl Break Narmer', description: "Complete Kahl's weekly mission for Stock (Veilbreaker).", reset: 'weekly' },
  { id: 'weekly-yonta', title: 'Archimedian Yonta', description: 'Buy 35,000 Kuva for weekly Voidplumes.', reset: 'weekly' },
  { id: 'weekly-calendar', title: '1999 Calendar Tasks', description: 'Complete weekly POM-2 terminal tasks for Shards, Arcanes, and Rivens.', reset: 'weekly' },
  { id: 'weekly-bird3', title: 'Bird 3 (Cavia)', description: 'Buy the weekly Archon Shard (requires Rank 5 Cavia).', reset: 'weekly' },
  { id: 'weekly-The-Descendia-normal', title: 'The Descendia (Normal)', description: 'Complete the full tower descent in The Descendia for multiple rewards.', reset: 'weekly' },
  {
    id: 'weekly-The-Descendia-steelpath',
    title: 'The Descendia (Steel Path)',
    description: 'Complete the full tower descent in The Descendia for multiple rewards.',
    reset: 'weekly',
  },
  { id: 'weekly-netracells', title: 'Netracells', description: 'Complete 5 weekly Netracell missions for Shard drops.', reset: 'weekly' },
  { id: 'weekly-deep-archimedea', title: 'Elite Deep Archimedea', description: 'High-end weekly challenge for powerful Archon Shard chances.', reset: 'weekly' },
  { id: 'weekly-temporal-archimedea', title: 'Elite Temporal Archimedea', description: 'Weekly endgame challenge for Archon Shard rewards.', reset: 'weekly' },

  { id: 'baro-kiteer', title: "Baro Ki'Teer", description: "Check Baro's inventory for rare and primed items.", reset: 'other' },
  { id: 'mend-family', title: 'Mend the Family', description: 'Buy Family Tokens from Grandmother (resets with Deimos cycle).', reset: 'other' },
  { id: 'yonta-plumes-daily', title: 'Trade Voidplumes', description: 'Buy daily Voidplumes from Yonta.', reset: 'other' },
  { id: 'loid-voca', title: 'Trade Voca', description: 'Purchase daily Voca from Loid.', reset: 'other' },
]
