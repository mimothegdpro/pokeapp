import { buildCardForPokemon, openBoosterPack, PACK_SETS } from './sets';
import { DAILY_QUESTS, getCollectorTitle, getQuestProgress } from './shopData';
import {
  AchievementDef,
  GymLeaderDef,
  MysteryCapsuleDef,
  PokemonCard,
  Rarity,
  SaveData,
  StreakDayDef,
  WeeklyQuestDef,
} from './types';

export function getWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getYesterdayStr(todayStr: string): string {
  const d = new Date(`${todayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export const WEEKLY_QUESTS: WeeklyQuestDef[] = [
  {
    id: 'wq_packs_15',
    title: 'Weekly Pack Marathon',
    description: 'Open 15 booster packs this week.',
    goal: 15,
    rewardCoins: 850,
    rewardXp: 320,
    rewardSealedPackSetId: 'sv151',
    metric: 'packsWeek',
  },
  {
    id: 'wq_boxes_2',
    title: 'Display Case Ripper',
    description: 'Open 2 Booster Boxes this week.',
    goal: 2,
    rewardCoins: 1100,
    rewardXp: 420,
    rewardSealedPackSetId: 'galaxy',
    metric: 'boxesWeek',
  },
  {
    id: 'wq_sells_20',
    title: 'District Wholesaler',
    description: 'Sell 20 cards this week.',
    goal: 20,
    rewardCoins: 750,
    rewardXp: 260,
    metric: 'sellsWeek',
  },
  {
    id: 'wq_grades_4',
    title: 'Slab Specialist',
    description: 'Grade 4 cards in the Grading Lab this week.',
    goal: 4,
    rewardCoins: 900,
    rewardXp: 340,
    rewardSealedPackSetId: 'crz',
    metric: 'gradesWeek',
  },
  {
    id: 'wq_battles_5',
    title: 'Gym Circuit Grinder',
    description: 'Complete 5 Arena or Gym battles this week.',
    goal: 5,
    rewardCoins: 950,
    rewardXp: 380,
    metric: 'battlesWeek',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_packs_25',
    title: 'Cardboard Fever',
    description: 'Open 25 total booster packs.',
    goal: 25,
    rewardCoins: 600,
    rewardXp: 240,
    unlockTitle: 'Pack Addict',
    metric: 'packsOpened',
  },
  {
    id: 'ach_packs_100',
    title: 'Vault Unsealer',
    description: 'Open 100 total booster packs.',
    goal: 100,
    rewardCoins: 2000,
    rewardXp: 700,
    unlockTitle: 'Master Breaker',
    metric: 'packsOpened',
  },
  {
    id: 'ach_boxes_5',
    title: 'Sealed Collector',
    description: 'Open 5 Booster Boxes.',
    goal: 5,
    rewardCoins: 1000,
    rewardXp: 380,
    unlockTitle: 'Box Baron',
    metric: 'boxesOpened',
  },
  {
    id: 'ach_dex_50',
    title: 'Regional Scout',
    description: 'Discover 50 unique Pokémon in your PokéDex.',
    goal: 50,
    rewardCoins: 800,
    rewardXp: 300,
    unlockTitle: 'Dex Scout',
    metric: 'uniqueDex',
  },
  {
    id: 'ach_dex_150',
    title: 'Kanto Professor',
    description: 'Discover 150 unique Pokémon in your PokéDex.',
    goal: 150,
    rewardCoins: 1800,
    rewardXp: 650,
    unlockTitle: 'Dex Professor',
    metric: 'uniqueDex',
  },
  {
    id: 'ach_insane_5',
    title: 'Chroma Chaser',
    description: 'Collect 5 Rainbow, Gold, Prismatic, or Galaxy cards.',
    goal: 5,
    rewardCoins: 1200,
    rewardXp: 450,
    unlockTitle: 'Prismatic Hunter',
    metric: 'insanePulledTotal',
  },
  {
    id: 'ach_graded_5',
    title: 'Acrylic Curator',
    description: 'Hold 5 graded slabs in your collection.',
    goal: 5,
    rewardCoins: 900,
    rewardXp: 320,
    metric: 'gradedCount',
  },
  {
    id: 'ach_gem10_3',
    title: 'Black Label Luck',
    description: 'Hit GEM MINT 10 grade 3 times.',
    goal: 3,
    rewardCoins: 1500,
    rewardXp: 520,
    unlockTitle: 'Gem Mint Legend',
    metric: 'perfectTensTotal',
  },
  {
    id: 'ach_sold_40',
    title: 'Wall Street Trainer',
    description: 'Sell 40 cards to the District buyback desk.',
    goal: 40,
    rewardCoins: 900,
    rewardXp: 300,
    unlockTitle: 'Vault Broker',
    metric: 'totalCardsSold',
  },
  {
    id: 'ach_trades_5',
    title: 'Lounge Regular',
    description: 'Complete 5 NPC trades in the Trade Lounge.',
    goal: 5,
    rewardCoins: 850,
    rewardXp: 340,
    metric: 'tradesDoneTotal',
  },
  {
    id: 'ach_wheel_5',
    title: 'High Roller',
    description: 'Spin the Prize Wheel 5 times.',
    goal: 5,
    rewardCoins: 700,
    rewardXp: 250,
    metric: 'wheelSpinsTotal',
  },
  {
    id: 'ach_gyms_6',
    title: 'District Champion',
    description: 'Defeat all 6 Gym Leaders on the Battle Ladder.',
    goal: 6,
    rewardCoins: 2500,
    rewardXp: 900,
    unlockTitle: 'Gym Champion',
    metric: 'gymClearedCount',
  },
  {
    id: 'ach_mystery_5',
    title: 'Capsule Fiend',
    description: 'Open 5 Mystery Capsules in the Vault.',
    goal: 5,
    rewardCoins: 950,
    rewardXp: 360,
    unlockTitle: 'Vault Gambler',
    metric: 'mysteryOpenedTotal',
  },
];

export const STREAK_REWARDS: StreakDayDef[] = [
  { day: 1, label: 'Day 1', coins: 300, xp: 80 },
  { day: 2, label: 'Day 2', coins: 450, xp: 110 },
  { day: 3, label: 'Day 3', coins: 500, xp: 140, sealedPackSetId: 'base' },
  { day: 4, label: 'Day 4', coins: 700, xp: 180 },
  { day: 5, label: 'Day 5', coins: 850, xp: 220, sealedPackSetId: 'crz' },
  { day: 6, label: 'Day 6', coins: 1100, xp: 280, sealedPackSetId: 'galaxy' },
  {
    day: 7,
    label: 'Day 7',
    coins: 1600,
    xp: 450,
    guaranteedInsanePull: true,
  },
];

export const GYM_LEADERS: GymLeaderDef[] = [
  {
    id: 'gym_brock',
    name: 'Brock',
    city: 'Pewter Gym',
    badgeName: 'Boulder Badge',
    type: 'Fighting',
    accentColor: '#d97706',
    tier: 1,
    rewardCoins: 350,
    firstClearBonus: 300,
    rewardXp: 130,
    signatureDexIds: [95, 74, 76, 112, 141],
    tagline: 'Solid rock defense & heavy Fighting attackers.',
  },
  {
    id: 'gym_misty',
    name: 'Misty',
    city: 'Cerulean Gym',
    badgeName: 'Cascade Badge',
    type: 'Water',
    accentColor: '#0ea5e9',
    tier: 2,
    rewardCoins: 450,
    firstClearBonus: 350,
    rewardXp: 160,
    signatureDexIds: [121, 130, 131, 55, 9],
    tagline: 'Fluid Water strikes built to soak Fire decks.',
  },
  {
    id: 'gym_surge',
    name: 'Lt. Surge',
    city: 'Vermilion Gym',
    badgeName: 'Thunder Badge',
    type: 'Lightning',
    accentColor: '#eab308',
    tier: 3,
    rewardCoins: 580,
    firstClearBonus: 420,
    rewardXp: 190,
    signatureDexIds: [26, 101, 125, 135, 145],
    tagline: 'Fast, shock-heavy Lightning assault squad.',
  },
  {
    id: 'gym_erika',
    name: 'Erika',
    city: 'Celadon Gym',
    badgeName: 'Rainbow Badge',
    type: 'Grass',
    accentColor: '#22c55e',
    tier: 4,
    rewardCoins: 700,
    firstClearBonus: 500,
    rewardXp: 230,
    signatureDexIds: [45, 71, 3, 103, 123],
    tagline: 'High-HP Grass evolutions that outlast trades.',
  },
  {
    id: 'gym_sabrina',
    name: 'Sabrina',
    city: 'Saffron Gym',
    badgeName: 'Marsh Badge',
    type: 'Psychic',
    accentColor: '#a855f7',
    tier: 5,
    rewardCoins: 900,
    firstClearBonus: 650,
    rewardXp: 280,
    signatureDexIds: [65, 94, 150, 196, 282],
    tagline: 'Relentless Psychic powerhouses led by Alakazam & Mewtwo.',
  },
  {
    id: 'gym_cynthia',
    name: 'Cynthia',
    city: 'Champion Court',
    badgeName: 'Master Crest',
    type: 'Dragon',
    accentColor: '#f59e0b',
    tier: 6,
    rewardCoins: 1200,
    firstClearBonus: 1000,
    rewardXp: 400,
    signatureDexIds: [445, 448, 442, 350, 468, 487],
    tagline: 'Champion-tier Dragons & legends. The ultimate ladder test.',
  },
];

export const MYSTERY_CAPSULES: MysteryCapsuleDef[] = [
  {
    id: 'mystery_slab',
    name: 'Mystery Slab Capsule',
    cost: 680,
    subtitle: '1 instant graded Rare+ card (includes NM 8 to GEM 10 slab!)',
    accentColor: '#22d3ee',
    cardCount: 1,
    autoGrade: true,
  },
  {
    id: 'shiny_hunter',
    name: 'Shiny Hunter Capsule',
    cost: 950,
    subtitle: '3 guaranteed Holo+ hits with boosted Rainbow & Prismatic odds',
    accentColor: '#f472b6',
    cardCount: 3,
  },
  {
    id: 'cosmic_vault',
    name: 'Cosmic Vault Capsule',
    cost: 1650,
    subtitle: '1 guaranteed Rainbow, Prismatic Tera, or Galaxy Secret card',
    accentColor: '#a855f7',
    cardCount: 1,
  },
  {
    id: 'god_pack',
    name: 'God Pack Capsule',
    cost: 2400,
    subtitle: 'Guaranteed 10-card GOD PACK · Ultra Rare through Galaxy Secret!',
    accentColor: '#fde047',
    cardCount: 10,
  },
];

export function rollMysteryCapsule(capsule: MysteryCapsuleDef): PokemonCard[] {
  if (
    capsule.id === 'god_pack' ||
    (capsule.id === 'cosmic_vault' && Math.random() < 0.08) ||
    (capsule.id === 'shiny_hunter' && Math.random() < 0.05)
  ) {
    const set = PACK_SETS[Math.floor(Math.random() * PACK_SETS.length)];
    return openBoosterPack(set, { forceGodPack: true });
  }
  const out: PokemonCard[] = [];
  for (let i = 0; i < capsule.cardCount; i++) {
    const set = PACK_SETS[Math.floor(Math.random() * PACK_SETS.length)];
    const pool = set.chaseDexIds.length > 0 ? set.chaseDexIds : set.poolDexIds;
    const dexId = pool[Math.floor(Math.random() * pool.length)] ?? 6;
    const r = Math.random();
    let rarity: Rarity = 'Holo Rare';

    if (capsule.id === 'cosmic_vault') {
      rarity = r < 0.36 ? 'Galaxy Secret' : r < 0.72 ? 'Prismatic Tera' : 'Rainbow Rare';
    } else if (capsule.id === 'shiny_hunter') {
      rarity =
        r < 0.1
          ? 'Galaxy Secret'
          : r < 0.22
          ? 'Prismatic Tera'
          : r < 0.38
          ? 'Rainbow Rare'
          : r < 0.56
          ? 'Hyper Rare'
          : r < 0.76
          ? 'Illustration Rare'
          : 'Ultra Rare';
    } else {
      rarity =
        r < 0.08
          ? 'Galaxy Secret'
          : r < 0.18
          ? 'Prismatic Tera'
          : r < 0.3
          ? 'Rainbow Rare'
          : r < 0.45
          ? 'Hyper Rare'
          : r < 0.65
          ? 'Ultra Rare'
          : 'Holo Rare';
    }
    out.push(buildCardForPokemon(set, dexId, rarity));
  }
  return out;
}

export function getWeeklyQuestProgress(save: SaveData, q: WeeklyQuestDef): number {
  switch (q.metric) {
    case 'packsWeek':
      return save.packsWeek;
    case 'boxesWeek':
      return save.boxesWeek;
    case 'sellsWeek':
      return save.sellsWeek;
    case 'gradesWeek':
      return save.gradesWeek;
    case 'battlesWeek':
      return save.battlesWeek;
  }
}

export function getAchievementProgress(save: SaveData, a: AchievementDef): number {
  switch (a.metric) {
    case 'packsOpened':
      return save.packsOpened;
    case 'boxesOpened':
      return save.boxesOpened;
    case 'uniqueDex':
      return Object.keys(save.ownedDex).length;
    case 'insanePulledTotal':
      return save.insanePulledTotal;
    case 'gradedCount':
      return Object.keys(save.gradedCards).length;
    case 'perfectTensTotal':
      return save.perfectTensTotal;
    case 'totalCardsSold':
      return save.totalCardsSold;
    case 'tradesDoneTotal':
      return save.tradesDoneTotal;
    case 'wheelSpinsTotal':
      return save.wheelSpinsTotal;
    case 'gymClearedCount':
      return save.gymClearedIds.length;
    case 'mysteryOpenedTotal':
      return save.mysteryOpenedTotal;
    case 'battleWins':
      return save.battleWins;
  }
}

export function getAvailableTitles(save: SaveData): string[] {
  const titles = new Set<string>([getCollectorTitle(save.level), 'Rookie Trainer']);
  if (save.level >= 3) titles.add('Shop Regular');
  if (save.level >= 7) titles.add('Rising Collector');
  if (save.level >= 12) titles.add('Holo Specialist');
  if (save.level >= 18) titles.add('Champion Dealer');
  if (save.level >= 25) titles.add('Secret Mythic Curator');
  if (save.level >= 35) titles.add('Grand Vault Master');
  for (const ach of ACHIEVEMENTS) {
    if (ach.unlockTitle && save.claimedAchievementIds.includes(ach.id)) {
      titles.add(ach.unlockTitle);
    }
  }
  return Array.from(titles);
}

export function getNextStreakDay(save: SaveData, todayStr: string): {
  canClaim: boolean;
  nextDay: number;
  displayStreak: number;
} {
  if (save.lastStreakClaimDate === todayStr) {
    return {
      canClaim: false,
      nextDay: Math.max(1, Math.min(7, save.streakCount)),
      displayStreak: Math.max(0, save.streakCount),
    };
  }
  const yesterday = getYesterdayStr(todayStr);
  if (save.lastStreakClaimDate === yesterday && save.streakCount > 0 && save.streakCount < 7) {
    return {
      canClaim: true,
      nextDay: save.streakCount + 1,
      displayStreak: save.streakCount,
    };
  }
  return {
    canClaim: true,
    nextDay: 1,
    displayStreak: save.lastStreakClaimDate === yesterday && save.streakCount >= 7 ? 0 : 0,
  };
}

export function getClaimableQuestSummary(save: SaveData, todayStr: string) {
  let daily = 0;
  for (const q of DAILY_QUESTS) {
    if (!save.claimedQuestIds.includes(q.id) && getQuestProgress(save, q) >= q.goal) {
      daily += 1;
    }
  }
  let weekly = 0;
  for (const w of WEEKLY_QUESTS) {
    if (!save.claimedWeeklyQuestIds.includes(w.id) && getWeeklyQuestProgress(save, w) >= w.goal) {
      weekly += 1;
    }
  }
  let achievements = 0;
  for (const a of ACHIEVEMENTS) {
    if (!save.claimedAchievementIds.includes(a.id) && getAchievementProgress(save, a) >= a.goal) {
      achievements += 1;
    }
  }
  const streak = getNextStreakDay(save, todayStr).canClaim ? 1 : 0;
  return {
    daily,
    weekly,
    achievements,
    streak,
    total: daily + weekly + achievements + streak,
  };
}
