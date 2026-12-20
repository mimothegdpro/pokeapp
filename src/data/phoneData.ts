import { buildCardForPokemon, PACK_SETS } from './sets';
import { GradedInfo, PokemonCard, Rarity } from './types';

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

export interface MarketMover {
  id: string;
  card: PokemonCard;
  deltaPct: number; // positive = surging sell value, negative = dip buy price
  livePrice: number;
  sparkline: number[];
  tag: 'HOT SELL' | 'FLASH DIP';
}

export function getMarketMovers(seedKey: string): MarketMover[] {
  const rand = seededRand(hashString(`market-${seedKey}`));
  const rarities: Rarity[] = ['Holo Rare', 'Ultra Rare', 'Illustration Rare', 'Hyper Rare', 'Rainbow Rare', 'Prismatic Tera', 'Galaxy Secret'];
  const movers: MarketMover[] = [];

  for (let i = 0; i < 6; i++) {
    const set = PACK_SETS[Math.floor(rand() * PACK_SETS.length)];
    const pool = set.chaseDexIds.length > 0 ? set.chaseDexIds : set.featuredDexIds;
    const dex = pool[Math.floor(rand() * pool.length)] ?? 25;
    const rarity = rarities[Math.min(rarities.length - 1, Math.floor(rand() * rarities.length))];
    const card = buildCardForPokemon(set, dex, rarity);
    const isHot = i % 2 === 0;
    const deltaPct = isHot
      ? 18 + Math.floor(rand() * 32)
      : -(18 + Math.floor(rand() * 20));
    const livePrice = Math.max(25, Math.round(card.marketValue * (1 + deltaPct / 100)));
    const sparkline: number[] = [];
    let val = isHot ? 32 : 76;
    for (let k = 0; k < 8; k++) {
      val += (isHot ? 6 : -6) + (rand() - 0.45) * 14;
      sparkline.push(Math.max(12, Math.min(94, Math.round(val))));
    }
    movers.push({
      id: `mkt-${seedKey}-${i}-${card.uid}`,
      card,
      deltaPct,
      livePrice,
      sparkline,
      tag: isHot ? 'HOT SELL' : 'FLASH DIP',
    });
  }
  return movers;
}

export interface AuctionLot {
  id: string;
  card: PokemonCard;
  startBid: number;
  buyoutPrice: number;
  aiMaxBid: number;
  rivalName: string;
  durationSec: number;
  preGraded?: GradedInfo;
}

const RIVAL_BIDDERS = ['KantoKing', 'HoloHunter99', 'MintSlabHQ', 'CynthiaFan', 'GengarVault', 'PokeBroker', 'ShinyAce'];

export function generateAuctionLots(seedNum: number): AuctionLot[] {
  const rand = seededRand(seedNum * 997 + 17);
  const rarities: Rarity[] = ['Illustration Rare', 'Hyper Rare', 'Rainbow Rare', 'Prismatic Tera', 'Galaxy Secret'];
  const lots: AuctionLot[] = [];

  for (let i = 0; i < 4; i++) {
    const set = PACK_SETS[Math.floor(rand() * PACK_SETS.length)];
    const pool = set.chaseDexIds.length > 0 ? set.chaseDexIds : set.featuredDexIds;
    const dex = pool[Math.floor(rand() * pool.length)] ?? 6;
    const rarity = rarities[Math.min(rarities.length - 1, Math.floor(rand() * rarities.length))];
    const card = buildCardForPokemon(set, dex, rarity);
    const isSlab = i === 3 || rand() > 0.68;
    const gradeVal: 9 | 9.5 | 10 = rand() > 0.55 ? 10 : rand() > 0.5 ? 9.5 : 9;
    const preGraded: GradedInfo | undefined = isSlab
      ? {
          grade: gradeVal,
          certId: `PV-${String(Math.floor(100000 + rand() * 899999))}`,
          gradedAt: new Date().toISOString().slice(0, 10),
        }
      : undefined;
    const baseVal = isSlab ? Math.round(card.marketValue * (gradeVal === 10 ? 2.1 : 1.45)) : card.marketValue;
    const startBid = Math.max(80, Math.round(baseVal * (0.42 + rand() * 0.12)));
    const buyoutPrice = Math.max(startBid + 120, Math.round(baseVal * (0.95 + rand() * 0.2)));
    const aiMaxBid = Math.round(baseVal * (0.68 + rand() * 0.22));
    lots.push({
      id: `auc-${seedNum}-${i}`,
      card,
      startBid,
      buyoutPrice,
      aiMaxBid,
      rivalName: RIVAL_BIDDERS[Math.floor(rand() * RIVAL_BIDDERS.length)],
      durationSec: 45 + i * 18,
      preGraded,
    });
  }
  return lots;
}

export interface NpcTextMessage {
  id: string;
  sender: string;
  role: string;
  accentColor: string;
  message: string;
  kind: 'gift' | 'deal_buy' | 'tip';
  rewardCoins: number;
  rewardXp: number;
  sealedPackSetId?: string;
  minRarity?: Rarity;
  costCoins?: number;
}

export function getDailyNpcTexts(todayStr: string): NpcTextMessage[] {
  const rand = seededRand(hashString(`texts-${todayStr}`));
  const packPick = PACK_SETS[Math.floor(rand() * PACK_SETS.length)];
  const bonusPack = PACK_SETS[Math.max(4, Math.floor(rand() * PACK_SETS.length))];
  return [
    {
      id: `txt_gift_${todayStr}`,
      sender: 'Oak Lab',
      role: 'Professor',
      accentColor: '#34d399',
      message: 'Great work documenting Pokémon in the city! Here is your daily PokéPhone research grant.',
      kind: 'gift',
      rewardCoins: 280,
      rewardXp: 75,
    },
    {
      id: `txt_vip_pack_${todayStr}`,
      sender: 'Courier Rotom',
      role: 'Express Drop',
      accentColor: '#38bdf8',
      message: `Flash delivery! Grab a sealed ${bonusPack.name} pack for a discount straight into your Vault.`,
      kind: 'deal_buy',
      costCoins: Math.max(80, Math.round(bonusPack.cost * 0.65)),
      sealedPackSetId: bonusPack.id,
      rewardCoins: 0,
      rewardXp: 50,
    },
    {
      id: `txt_broker_${todayStr}`,
      sender: 'Brock',
      role: 'Gym Leader',
      accentColor: '#f59e0b',
      message: `I spotted rising demand for ${packPick.name} singles today. Check the Market app to cash out surging cards!`,
      kind: 'gift',
      rewardCoins: 180,
      rewardXp: 60,
    },
    {
      id: `txt_cynthia_${todayStr}`,
      sender: 'Cynthia',
      role: 'Champion',
      accentColor: '#a78bfa',
      message: 'A collector who grades their top hits at the Lab earns up to 4.2× more. Here is a little bonus for your next slab.',
      kind: 'gift',
      rewardCoins: 350,
      rewardXp: 100,
    },
    {
      id: `txt_arcade_${todayStr}`,
      sender: 'Arcade Boss',
      role: 'City Arcade',
      accentColor: '#f472b6',
      message: 'Feeling lucky? Try the new Scratch Ticket & High-Low Coin Flip inside the Arcade app for huge coin streaks.',
      kind: 'tip',
      rewardCoins: 120,
      rewardXp: 40,
    },
  ];
}

export interface RivalFeedPost {
  id: string;
  author: string;
  badge: string;
  accentColor: string;
  timeAgo: string;
  text: string;
  likes: number;
}

export function getRivalFeedPosts(todayStr: string): RivalFeedPost[] {
  const seed = hashString(`feed-${todayStr}`);
  const variants: RivalFeedPost[] = [
    {
      id: `rf-1-${todayStr}`,
      author: 'Misty_Water',
      badge: 'Cascade Ace',
      accentColor: '#38bdf8',
      timeAgo: '12m ago',
      text: 'Just stepped outside the Flagship Shop into the Fountain Plaza — cracked a Mystery Slab Capsule and hit GEM 10!',
      likes: 18 + (seed % 34),
    },
    {
      id: `rf-2-${todayStr}`,
      author: 'RayquazaRich',
      badge: 'Box Baron',
      accentColor: '#fbbf24',
      timeAgo: '41m ago',
      text: 'Pro tip: Always check the PokéMarket app before bulk selling. Sold my surging Rainbow Rares for +40% bonus!',
      likes: 42 + (seed % 50),
    },
    {
      id: `rf-3-${todayStr}`,
      author: 'EeveeLover99',
      badge: 'Dex Master',
      accentColor: '#f472b6',
      timeAgo: '2h ago',
      text: 'Won a Prismatic Tera steal in the PokéBay Auction House right before the timer hit zero.',
      likes: 27 + (seed % 41),
    },
    {
      id: `rf-4-${todayStr}`,
      author: 'Red_Summit',
      badge: 'Champion',
      accentColor: '#ef4444',
      timeAgo: '5h ago',
      text: 'Hit a 4× streak on High-Low Coin Flip in the phone Arcade and bought two Booster Boxes back to back!',
      likes: 65 + (seed % 60),
    },
  ];
  return variants;
}

export interface ScratchResult {
  cells: Array<{ label: string; color: string }>;
  payoutCoins: number;
  payoutXp: number;
  freePackSetId?: string;
  headline: string;
}

export function rollScratchTicket(): ScratchResult {
  const r = Math.random();
  const pool = [
    { label: '100c', color: '#38bdf8', coins: 100 },
    { label: '220c', color: '#34d399', coins: 220 },
    { label: '400c', color: '#fbbf24', coins: 400 },
    { label: 'STAR', color: '#f472b6', coins: 650 },
    { label: 'PACK', color: '#a78bfa', coins: 250 },
  ];

  let winIdx = 0;
  let headline = 'Small Match!';
  let freePackSetId: string | undefined;
  let payoutCoins = 100;
  let payoutXp = 35;

  if (r > 0.94) {
    winIdx = 4;
    headline = 'JACKPOT! Free Galaxy Pack + 450c!';
    freePackSetId = 'galaxy';
    payoutCoins = 450;
    payoutXp = 140;
  } else if (r > 0.80) {
    winIdx = 3;
    headline = 'MEGA MATCH! +750 PokéCoins!';
    payoutCoins = 750;
    payoutXp = 110;
  } else if (r > 0.56) {
    winIdx = 2;
    headline = 'Golden Match! +400 PokéCoins!';
    payoutCoins = 400;
    payoutXp = 70;
  } else if (r > 0.28) {
    winIdx = 1;
    headline = 'Lucky Match! +240 PokéCoins!';
    payoutCoins = 240;
    payoutXp = 45;
  } else {
    winIdx = 0;
    headline = 'Consolation Win: +120 PokéCoins!';
    payoutCoins = 120;
    payoutXp = 30;
  }

  const cells: Array<{ label: string; color: string }> = [];
  for (let i = 0; i < 3; i++) {
    cells.push({ label: pool[winIdx].label, color: pool[winIdx].color });
  }
  while (cells.length < 6) {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick.label === pool[winIdx].label && cells.filter((c) => c.label === pick.label).length >= 3) {
      continue;
    }
    cells.push({ label: pick.label, color: pick.color });
  }
  // Fisher-Yates shuffle
  for (let i = cells.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = cells[i];
    cells[i] = cells[j];
    cells[j] = tmp;
  }

  return { cells, payoutCoins, payoutXp, freePackSetId, headline };
}

export const MEMORY_POKEMON = [
  { id: 25, name: 'Pikachu', color: '#facc15' },
  { id: 6, name: 'Charizard', color: '#fb923c' },
  { id: 9, name: 'Blastoise', color: '#38bdf8' },
  { id: 94, name: 'Gengar', color: '#a855f7' },
  { id: 197, name: 'Umbreon', color: '#f472b6' },
  { id: 150, name: 'Mewtwo', color: '#c084fc' },
];
