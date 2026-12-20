import { buildCardForPokemon, getBestRarityRank, getSellValue, PACK_SETS } from './sets';
import {
  GradedInfo,
  NpcTradeOffer,
  PokemonCard,
  QuestDef,
  Rarity,
  SaveData,
  ShopStationId,
  ShopUpgradeDef,
  WheelReward,
} from './types';

export interface ShopStationMeta {
  id: ShopStationId;
  label: string;
  shortLabel: string;
  actionLabel: string;
  subtitle: string;
  color: string;
  zone: 'shop' | 'city';
  /** World X/Z position of the interaction spot in front of the station */
  spotX: number;
  spotZ: number;
  /** Facing angle (radians, 0 = looking -Z) */
  lookAtX: number;
  lookAtZ: number;
}

export const SHOP_STATIONS: ShopStationMeta[] = [
  {
    id: 'boutique',
    label: 'Booster Boutique',
    shortLabel: 'Packs',
    actionLabel: 'Open Booster Boutique',
    subtitle: 'All 12 sets, booster boxes & permanent shop upgrades',
    color: '#f59e0b',
    zone: 'shop',
    spotX: 0,
    spotZ: 0.9,
    lookAtX: 0,
    lookAtZ: -2.8,
  },
  {
    id: 'singles',
    label: 'Singles & Buyback',
    shortLabel: 'Singles',
    actionLabel: 'Browse Singles & Sell',
    subtitle: 'Buy daily rare singles or sell cards for bonus coins',
    color: '#38bdf8',
    zone: 'shop',
    spotX: -4.2,
    spotZ: 1.6,
    lookAtX: -6.8,
    lookAtZ: 1.6,
  },
  {
    id: 'grading',
    label: 'Grading Lab',
    shortLabel: 'Grade',
    actionLabel: 'Open Grading Lab',
    subtitle: 'Encapsulate cards in slabs to boost value up to 4.2×',
    color: '#22d3ee',
    zone: 'shop',
    spotX: 4.2,
    spotZ: 1.6,
    lookAtX: 6.8,
    lookAtZ: 1.6,
  },
  {
    id: 'wheel',
    label: 'Prize Wheel',
    shortLabel: 'Wheel',
    actionLabel: 'Spin Prize Wheel',
    subtitle: 'Daily free spin for coins, free packs & secret pulls',
    color: '#f472b6',
    zone: 'shop',
    spotX: -4.4,
    spotZ: -3.2,
    lookAtX: -6.4,
    lookAtZ: -4.9,
  },
  {
    id: 'trade',
    label: 'Trade Lounge',
    shortLabel: 'Trade',
    actionLabel: 'Talk to Milo (Trades)',
    subtitle: 'Swap owned prints for daily rare & secret chase cards',
    color: '#a78bfa',
    zone: 'shop',
    spotX: 4.4,
    spotZ: -3.2,
    lookAtX: 6.4,
    lookAtZ: -4.9,
  },
  {
    id: 'arena',
    label: 'Battle Stadium',
    shortLabel: 'Battle',
    actionLabel: 'Enter Battle Stadium',
    subtitle: 'Challenge the 6-Gym Leader Ladder in 3D combat',
    color: '#ef4444',
    zone: 'city',
    spotX: 0,
    spotZ: 28.4,
    lookAtX: 0,
    lookAtZ: 34.0,
  },
  {
    id: 'capsules',
    label: 'Capsule Arcade',
    shortLabel: 'Capsules',
    actionLabel: 'Open Mystery Arcade',
    subtitle: 'Instant graded slabs, shiny packs & cosmic secret capsules',
    color: '#f472b6',
    zone: 'city',
    spotX: -14.2,
    spotZ: 17.5,
    lookAtX: -19.5,
    lookAtZ: 17.5,
  },
  {
    id: 'quests',
    label: 'Quest Plaza Kiosk',
    shortLabel: 'Quests',
    actionLabel: 'Open Quests & Streaks',
    subtitle: 'Daily, weekly quests, trophies & 7-day login streak',
    color: '#fbbf24',
    zone: 'city',
    spotX: -9.8,
    spotZ: 10.6,
    lookAtX: -11.4,
    lookAtZ: 8.6,
  },
  {
    id: 'vault',
    label: 'Vault Bank',
    shortLabel: 'Vault',
    actionLabel: 'Open Sealed Vault',
    subtitle: 'Sealed pack storage, Hall of Fame & collector titles',
    color: '#34d399',
    zone: 'city',
    spotX: 9.8,
    spotZ: 10.6,
    lookAtX: 11.4,
    lookAtZ: 8.6,
  },
];

export const SHOP_UPGRADES: ShopUpgradeDef[] = [
  {
    id: 'lucky_charm',
    name: 'Lucky Charm',
    cost: 1200,
    description: 'Boosts Rainbow, Prismatic & Galaxy odds and speeds up pity luck (+1 per pack).',
  },
  {
    id: 'trade_permit',
    name: 'Trade Permit',
    cost: 900,
    description: 'Increases all card sell payouts from 70% to 85% market value.',
  },
  {
    id: 'slab_discount',
    name: 'Lab Membership',
    cost: 750,
    description: 'Cuts Grading Lab fee in half and boosts Gem Mint 10 odds.',
  },
  {
    id: 'wheel_pass',
    name: 'Prize Wheel VIP',
    cost: 1100,
    description: 'Doubles coin rewards on the Prize Wheel and lowers extra spin cost.',
  },
];

export const DAILY_QUESTS: QuestDef[] = [
  {
    id: 'q_visit_shop',
    title: 'Explore the 3D Shop',
    description: 'Walk inside PokéVault District today.',
    goal: 1,
    rewardCoins: 200,
    rewardXp: 80,
    metric: 'shopVisited',
  },
  {
    id: 'q_open_3',
    title: 'Pack Hunter',
    description: 'Open 3 booster packs today.',
    goal: 3,
    rewardCoins: 300,
    rewardXp: 120,
    metric: 'packsToday',
  },
  {
    id: 'q_open_box',
    title: 'Box Breaker',
    description: 'Crack open 1 Booster Box today.',
    goal: 1,
    rewardCoins: 450,
    rewardXp: 180,
    metric: 'boxesToday',
  },
  {
    id: 'q_sell_5',
    title: 'Market Mover',
    description: 'Sell 5 cards today.',
    goal: 5,
    rewardCoins: 280,
    rewardXp: 100,
    metric: 'sellsToday',
  },
  {
    id: 'q_grade_1',
    title: 'Slab Collector',
    description: 'Grade 1 card in the Grading Lab today.',
    goal: 1,
    rewardCoins: 350,
    rewardXp: 150,
    metric: 'gradesToday',
  },
  {
    id: 'q_battle_1',
    title: 'Arena Challenger',
    description: 'Finish 1 battle in the Arena today.',
    goal: 1,
    rewardCoins: 300,
    rewardXp: 140,
    metric: 'battlesToday',
  },
  {
    id: 'q_insane_1',
    title: 'Secret Chaser',
    description: 'Pull your first Rainbow, Gold, Prismatic, or Galaxy card.',
    goal: 1,
    rewardCoins: 500,
    rewardXp: 250,
    metric: 'insaneTotal',
  },
];

export const WHEEL_REWARDS: WheelReward[] = [
  { id: 'w1', label: '250 Coins', color: '#f59e0b', coins: 250, xp: 40 },
  { id: 'w2', label: 'Secret Pull!', color: '#a855f7', freeInsanePull: true, xp: 140 },
  { id: 'w3', label: '150 Coins', color: '#38bdf8', coins: 150, xp: 25 },
  { id: 'w4', label: 'Free Galaxy Pack', color: '#6366f1', freePackSetId: 'galaxy', xp: 80 },
  { id: 'w5', label: '500 Coins', color: '#10b981', coins: 500, xp: 60 },
  { id: 'w6', label: 'Free Crown Pack', color: '#f472b6', freePackSetId: 'crz', xp: 80 },
  { id: 'w7', label: '100 Coins', color: '#64748b', coins: 100, xp: 20 },
  { id: 'w8', label: 'JACKPOT 1000c', color: '#eab308', coins: 1000, xp: 160 },
];

export function getXpForLevel(level: number): number {
  return 120 + (level - 1) * 85;
}

export function applyXpGain(currentLevel: number, currentXp: number, gain: number): {
  level: number;
  xp: number;
  leveledUp: number;
  coinBonus: number;
} {
  let level = Math.max(1, currentLevel);
  let xp = Math.max(0, currentXp) + Math.max(0, gain);
  let leveledUp = 0;
  let coinBonus = 0;
  while (level < 50 && xp >= getXpForLevel(level)) {
    xp -= getXpForLevel(level);
    level += 1;
    leveledUp += 1;
    coinBonus += 150 + level * 25;
  }
  return { level, xp, leveledUp, coinBonus };
}

export function getCollectorTitle(level: number): string {
  if (level >= 35) return 'Grand Vault Master';
  if (level >= 25) return 'Secret Mythic Curator';
  if (level >= 18) return 'Champion Dealer';
  if (level >= 12) return 'Holo Specialist';
  if (level >= 7) return 'Rising Collector';
  if (level >= 3) return 'Shop Regular';
  return 'Rookie Trainer';
}

export function getGradeMultiplier(grade?: 8 | 9 | 9.5 | 10): number {
  switch (grade) {
    case 10: return 4.2;
    case 9.5: return 2.8;
    case 9: return 1.9;
    case 8: return 1.45;
    default: return 1;
  }
}

export function getGradeLabel(grade: 8 | 9 | 9.5 | 10): string {
  if (grade === 10) return 'GEM 10';
  if (grade === 9.5) return 'MINT 9.5';
  if (grade === 9) return 'MINT 9';
  return 'NM 8';
}

export function getGradeColor(grade: 8 | 9 | 9.5 | 10): string {
  if (grade === 10) return '#fde047';
  if (grade === 9.5) return '#67e8f9';
  if (grade === 9) return '#a7f3d0';
  return '#cbd5e1';
}

export function rollGrade(hasMembership: boolean): GradedInfo {
  const r = Math.random();
  let grade: 8 | 9 | 9.5 | 10;
  if (hasMembership) {
    grade = r < 0.34 ? 10 : r < 0.66 ? 9.5 : r < 0.9 ? 9 : 8;
  } else {
    grade = r < 0.16 ? 10 : r < 0.42 ? 9.5 : r < 0.78 ? 9 : 8;
  }
  const certNum = Math.floor(100000 + Math.random() * 899999);
  return {
    grade,
    certId: `PV-${certNum}`,
    gradedAt: new Date().toISOString().slice(0, 10),
  };
}

export function getEffectiveCardValue(card: PokemonCard, graded?: GradedInfo): number {
  return Math.round(card.marketValue * getGradeMultiplier(graded?.grade));
}

export function getEffectiveSellPrice(
  card: PokemonCard,
  ownedUpgrades: string[],
  graded?: GradedInfo
): number {
  const base = getEffectiveCardValue(card, graded);
  if (ownedUpgrades.includes('trade_permit')) {
    return Math.max(1, Math.round(base * 0.85));
  }
  return getSellValue(base);
}

export function getGradingCost(card: PokemonCard, ownedUpgrades: string[]): number {
  const base = Math.max(40, Math.min(280, Math.round(card.marketValue * 0.45)));
  return ownedUpgrades.includes('slab_discount') ? Math.round(base * 0.5) : base;
}

export function getQuestProgress(save: SaveData, q: QuestDef): number {
  switch (q.metric) {
    case 'shopVisited': return save.shopVisited ? 1 : 0;
    case 'packsToday': return save.packsToday;
    case 'boxesToday': return save.boxesToday;
    case 'sellsToday': return save.sellsToday;
    case 'gradesToday': return save.gradesToday;
    case 'battlesToday': return save.battlesToday;
    case 'insaneTotal': return save.insanePulledTotal;
  }
}

// Seeded deterministic PRNG from date string so daily shop rotates cleanly
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface DailySingleListing {
  id: string;
  card: PokemonCard;
  buyPrice: number;
  tag: string;
}

export function getDailySinglesListings(dateStr: string): DailySingleListing[] {
  const rand = seededRand(hashString(`singles-${dateStr}`));
  const tiers: Array<{ rarity: Rarity; tag: string; markup: number }> = [
    { rarity: 'Holo Rare', tag: 'Showcase Holo', markup: 1.05 },
    { rarity: 'Ultra Rare', tag: 'Hot Pull', markup: 1.1 },
    { rarity: 'Illustration Rare', tag: 'Art Pick', markup: 1.15 },
    { rarity: 'Hyper Rare', tag: 'Gold Vault', markup: 1.2 },
    { rarity: 'Rainbow Rare', tag: 'Rainbow Pick', markup: 1.25 },
    { rarity: 'Prismatic Tera', tag: 'Daily Grail', markup: 1.3 },
    { rarity: 'Galaxy Secret', tag: 'Cosmic Mythic', markup: 1.35 },
  ];

  const out: DailySingleListing[] = [];
  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const set = PACK_SETS[Math.floor(rand() * PACK_SETS.length)];
    const pool = set.chaseDexIds.length > 0 ? set.chaseDexIds : set.poolDexIds;
    const dexId = pool[Math.floor(rand() * pool.length)];
    const card = buildCardForPokemon(set, dexId, t.rarity);
    out.push({
      id: `single-${dateStr}-${i}`,
      card,
      buyPrice: Math.round(card.marketValue * t.markup),
      tag: t.tag,
    });
  }
  return out;
}

export function getDailyFeaturedBundle(dateStr: string) {
  const rand = seededRand(hashString(`bundle-${dateStr}`));
  const paidSets = PACK_SETS.filter((s) => s.boxCost > 0);
  const set = paidSets[Math.floor(rand() * paidSets.length)] ?? PACK_SETS[1];
  const discountedBoxCost = Math.round(set.boxCost * 0.72);
  return {
    set,
    originalCost: set.boxCost,
    discountedCost: discountedBoxCost,
    savingsPct: 28,
  };
}

export function getDailyTrades(dateStr: string): NpcTradeOffer[] {
  const rand = seededRand(hashString(`trades-${dateStr}`));
  const specs: Array<{
    traderName: string;
    traderRole: string;
    wantCount: number;
    wantMinRarity: Rarity;
    wantText: string;
    rewardRarity: Rarity;
    rewardCoins: number;
  }> = [
    {
      traderName: 'Milo',
      traderRole: 'Shop Regular',
      wantCount: 3,
      wantMinRarity: 'Common',
      wantText: 'Any 3 owned cards (non-favorite)',
      rewardRarity: 'Holo Rare',
      rewardCoins: 60,
    },
    {
      traderName: 'Sora',
      traderRole: 'Holo Trader',
      wantCount: 2,
      wantMinRarity: 'Rare',
      wantText: '2 Rare or higher cards (non-favorite)',
      rewardRarity: 'Illustration Rare',
      rewardCoins: 100,
    },
    {
      traderName: 'Kento',
      traderRole: 'High Roller',
      wantCount: 2,
      wantMinRarity: 'Holo Rare',
      wantText: '2 Holo Rare or higher cards (non-favorite)',
      rewardRarity: 'Rainbow Rare',
      rewardCoins: 160,
    },
    {
      traderName: 'Vex',
      traderRole: 'Vault Broker',
      wantCount: 2,
      wantMinRarity: 'Ultra Rare',
      wantText: '2 Ultra Rare+ cards (non-favorite)',
      rewardRarity: 'Galaxy Secret',
      rewardCoins: 240,
    },
  ];

  return specs.map((s, i) => {
    const set = PACK_SETS[Math.floor(rand() * PACK_SETS.length)];
    const pool = set.chaseDexIds.length > 0 ? set.chaseDexIds : set.poolDexIds;
    const dexId = pool[Math.floor(rand() * pool.length)];
    return {
      id: `trade-${dateStr}-${i}`,
      traderName: s.traderName,
      traderRole: s.traderRole,
      wantText: s.wantText,
      wantCount: s.wantCount,
      wantMinRarity: s.wantMinRarity,
      rewardCard: buildCardForPokemon(set, dexId, s.rewardRarity),
      rewardCoins: s.rewardCoins,
    };
  });
}

export function findTradeEligibleCards(
  ownedCounts: Record<string, number>,
  favoriteUids: string[],
  minRarity: Rarity,
  countNeeded: number,
  reconstruct: (uid: string) => PokemonCard | null
): Array<{ uid: string; card: PokemonCard; qty: number }> {
  const minRank = getBestRarityRank(minRarity);
  const candidates: Array<{ uid: string; card: PokemonCard; available: number }> = [];
  for (const [uid, cnt] of Object.entries(ownedCounts)) {
    if (cnt <= 0) continue;
    // Prefer duplicates first; never auto-take favorites
    if (favoriteUids.includes(uid)) continue;
    const card = reconstruct(uid);
    if (!card) continue;
    if (getBestRarityRank(card.rarity) >= minRank) {
      candidates.push({ uid, card, available: cnt });
    }
  }
  // Prefer lowest-value eligible duplicates first so players never lose a chase hit unnecessarily
  candidates.sort(
    (a, b) =>
      (b.available > 1 ? 1 : 0) - (a.available > 1 ? 1 : 0) ||
      getBestRarityRank(a.card.rarity) - getBestRarityRank(b.card.rarity) ||
      a.card.marketValue - b.card.marketValue
  );

  const picked: Array<{ uid: string; card: PokemonCard; qty: number }> = [];
  let remaining = countNeeded;
  for (const c of candidates) {
    if (remaining <= 0) break;
    // Use extras before touching last copy when possible
    const useQty = Math.min(remaining, c.available > 1 ? c.available - 1 : 1);
    picked.push({ uid: c.uid, card: c.card, qty: useQty });
    remaining -= useQty;
  }
  if (remaining > 0) {
    // Second pass: take remaining copies if available
    for (const c of candidates) {
      if (remaining <= 0) break;
      const already = picked.find((p) => p.uid === c.uid)?.qty ?? 0;
      const left = c.available - already;
      if (left <= 0) continue;
      const extra = Math.min(remaining, left);
      const existing = picked.find((p) => p.uid === c.uid);
      if (existing) existing.qty += extra;
      else picked.push({ uid: c.uid, card: c.card, qty: extra });
      remaining -= extra;
    }
  }
  return remaining <= 0 ? picked : [];
}
