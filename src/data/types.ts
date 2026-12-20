export type EnergyType =
  | 'Grass'
  | 'Fire'
  | 'Water'
  | 'Lightning'
  | 'Psychic'
  | 'Fighting'
  | 'Darkness'
  | 'Metal'
  | 'Dragon'
  | 'Colorless';

export type TypeCode = 'G' | 'R' | 'W' | 'L' | 'P' | 'F' | 'D' | 'M' | 'N' | 'C';

export type Rarity =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Reverse Holo'
  | 'Holo Rare'
  | 'Ultra Rare'
  | 'Illustration Rare'
  | 'Hyper Rare'
  | 'Rainbow Rare'
  | 'Prismatic Tera'
  | 'Galaxy Secret';

export type CardStage = 'Basic' | 'Stage 1' | 'Stage 2' | 'ex' | 'V' | 'VMAX' | 'TERA';

export interface PokemonAttack {
  name: string;
  cost: EnergyType[];
  damage: number;
  damageSuffix?: '+' | '×' | '-';
  effect?: string;
}

export interface PokemonAbility {
  name: string;
  effect: string;
}

export interface PokemonSpecies {
  id: number;
  name: string;
  gen: number;
  type: EnergyType;
  stage: 0 | 1 | 2;
  baseHp: number;
  evolvesFrom?: string;
  category: string;
  height: string;
  weight: string;
  weakness: EnergyType;
  resistance?: EnergyType;
  retreat: number;
  signatureMoves?: [string, string];
}

export interface PokemonCard {
  uid: string;
  dexId: number;
  name: string;
  gen: number;
  setId: string;
  setName: string;
  setCode: string;
  collectorNumber: string;
  type: EnergyType;
  stage: CardStage;
  evolvesFrom?: string;
  hp: number;
  rarity: Rarity;
  borderStyle: 'yellow' | 'silver' | 'fullart' | 'gold' | 'rainbow' | 'prismatic' | 'galaxy';
  foilPattern:
    | 'none'
    | 'reverse'
    | 'cosmos'
    | 'diagonal'
    | 'iridescent'
    | 'gold'
    | 'rainbow'
    | 'prismatic'
    | 'galaxy';
  category: string;
  height: string;
  weight: string;
  ability?: PokemonAbility;
  attacks: PokemonAttack[];
  weakness: EnergyType;
  resistance?: EnergyType;
  retreat: number;
  illustrator: string;
  regulationMark: string;
  flavorText: string;
  artworkUrl: string;
  marketValue: number;
}

export interface PackSet {
  id: string;
  name: string;
  code: string;
  era: string;
  year: number;
  totalCards: number;
  cost: number; // Single pack cost (0 = free starter)
  boxCost: number; // 6-pack booster display box discounted cost
  accentColor: string;
  secondaryColor: string;
  packBgTop: string;
  packBgBottom: string;
  borderStyle: 'yellow' | 'silver';
  regulationMark: string;
  featuredDexIds: number[];
  poolDexIds: number[];
  chaseDexIds: number[];
  tagline: string;
}

export interface BattleCardInstance {
  instanceId: string;
  card: PokemonCard;
  currentHp: number;
  maxHp: number;
  attachedEnergy: EnergyType[];
  turnPlayed: number;
}

export interface BattleLogEntry {
  id: number;
  text: string;
  tone: 'neutral' | 'player' | 'enemy' | 'effective' | 'ko' | 'system';
}

export interface BattleState {
  phase: 'setup' | 'playerTurn' | 'animating' | 'enemyTurn' | 'victory' | 'defeat';
  turn: number;
  playerPrizes: number;
  enemyPrizes: number;
  playerActive: BattleCardInstance | null;
  playerBench: BattleCardInstance[];
  playerHand: PokemonCard[];
  playerDeck: PokemonCard[];
  playerEnergyPool: EnergyType[];
  energyAttachedThisTurn: boolean;
  enemyActive: BattleCardInstance | null;
  enemyBench: BattleCardInstance[];
  enemyHand: PokemonCard[];
  enemyDeck: PokemonCard[];
  log: BattleLogEntry[];
  lastHit?: {
    target: 'player' | 'enemy';
    amount: number;
    effective: 'weak' | 'resist' | 'normal';
    element: EnergyType;
    nonce: number;
  };
}

export type QualityMode = 'auto' | 'high' | 'eco';

export type ShopStationId =
  | 'boutique'
  | 'singles'
  | 'grading'
  | 'wheel'
  | 'trade'
  | 'arena'
  | 'capsules'
  | 'quests'
  | 'vault';

export interface GradedInfo {
  grade: 8 | 9 | 9.5 | 10;
  certId: string;
  gradedAt: string;
}

export interface QuestDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  rewardCoins: number;
  rewardXp: number;
  metric: 'packsToday' | 'boxesToday' | 'sellsToday' | 'gradesToday' | 'battlesToday' | 'shopVisited' | 'insaneTotal';
}

export interface ShopUpgradeDef {
  id: 'lucky_charm' | 'trade_permit' | 'slab_discount' | 'wheel_pass';
  name: string;
  cost: number;
  description: string;
}

export interface NpcTradeOffer {
  id: string;
  traderName: string;
  traderRole: string;
  wantText: string;
  wantCount: number;
  wantMinRarity: Rarity;
  rewardCard: PokemonCard;
  rewardCoins: number;
}

export interface WheelReward {
  id: string;
  label: string;
  color: string;
  coins?: number;
  xp?: number;
  freePackSetId?: string;
  freeInsanePull?: boolean;
}

export interface WeeklyQuestDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  rewardCoins: number;
  rewardXp: number;
  rewardSealedPackSetId?: string;
  metric: 'packsWeek' | 'boxesWeek' | 'sellsWeek' | 'gradesWeek' | 'battlesWeek';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  goal: number;
  rewardCoins: number;
  rewardXp: number;
  unlockTitle?: string;
  metric:
    | 'packsOpened'
    | 'boxesOpened'
    | 'uniqueDex'
    | 'insanePulledTotal'
    | 'gradedCount'
    | 'perfectTensTotal'
    | 'totalCardsSold'
    | 'tradesDoneTotal'
    | 'wheelSpinsTotal'
    | 'gymClearedCount'
    | 'mysteryOpenedTotal'
    | 'battleWins';
}

export interface StreakDayDef {
  day: number;
  label: string;
  coins: number;
  xp: number;
  sealedPackSetId?: string;
  guaranteedInsanePull?: boolean;
}

export interface GymLeaderDef {
  id: string;
  name: string;
  city: string;
  badgeName: string;
  type: EnergyType;
  accentColor: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  rewardCoins: number;
  firstClearBonus: number;
  rewardXp: number;
  signatureDexIds: number[];
  tagline: string;
}

export interface MysteryCapsuleDef {
  id: 'mystery_slab' | 'shiny_hunter' | 'cosmic_vault' | 'god_pack';
  name: string;
  cost: number;
  subtitle: string;
  accentColor: string;
  cardCount: number;
  autoGrade?: boolean;
}

export interface PullFeedEntry {
  id: string;
  title: string;
  detail: string;
  color: string;
  timestamp: string;
  kind: 'pull' | 'grade' | 'auction' | 'arcade' | 'gym';
}

export interface SaveData {
  coins: number;
  xp: number;
  level: number;
  packsOpened: number;
  boxesOpened: number;
  battleWins: number;
  battleLosses: number;
  ownedCounts: Record<string, number>;
  ownedDex: Record<number, boolean>;
  favoriteUids: string[];
  gradedCards: Record<string, GradedInfo>;
  ownedUpgrades: string[];
  claimedQuestIds: string[];
  claimedWeeklyQuestIds: string[];
  claimedAchievementIds: string[];
  dailyDate: string;
  weekKey: string;
  packsToday: number;
  boxesToday: number;
  sellsToday: number;
  gradesToday: number;
  battlesToday: number;
  packsWeek: number;
  boxesWeek: number;
  sellsWeek: number;
  gradesWeek: number;
  battlesWeek: number;
  shopVisited: boolean;
  insanePulledTotal: number;
  totalCardsSold: number;
  tradesDoneTotal: number;
  wheelSpinsTotal: number;
  perfectTensTotal: number;
  mysteryOpenedTotal: number;
  gymClearedIds: string[];
  streakCount: number;
  lastStreakClaimDate: string;
  sealedPackCounts: Record<string, number>;
  selectedTitle: string;
  completedTradeIds: string[];
  wheelLastFreeSpin: string;
  lastDailyClaim: string;
  soundEnabled: boolean;
  bgmEnabled: boolean;
  bgmTrack: 'mix' | 'gpt' | 'sethron';
  qualityMode: QualityMode;
  totalPullValue: number;
  bestPullUid: string | null;
  pityCounter: number; // guarantees insane pull if player goes cold
  bankBalance: number;
  lastBankInterestDate: string;
  claimedTextIds: string[];
  likedFeedIds: string[];
  auctionWins: number;
  arcadeWins: number;
  scratchTicketsUsedToday: number;
  pullFeedLog: PullFeedEntry[];
}
