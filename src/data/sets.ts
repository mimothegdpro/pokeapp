import { getOfficialArtworkUrl, POKEMON_BY_ID, POKEMON_DB } from './pokemonDb';
import {
  CardStage,
  EnergyType,
  PackSet,
  PokemonAbility,
  PokemonAttack,
  PokemonCard,
  PokemonSpecies,
  Rarity,
} from './types';

const TYPE_MOVES: Record<EnergyType, [string, string][]> = {
  Grass: [
    ['Vine Whip', 'Seed Bomb'],
    ['Razor Leaf', 'Solar Beam'],
    ['Leech Seed', 'Energy Bloom'],
    ['Leaf Cutter', 'Forest Storm'],
  ],
  Fire: [
    ['Ember', 'Flamethrower'],
    ['Fire Fang', 'Blast Burn'],
    ['Flame Charge', 'Heat Wave'],
    ['Combustion', 'Fire Blast'],
  ],
  Water: [
    ['Water Gun', 'Hydro Pump'],
    ['Bubble Beam', 'Surf'],
    ['Aqua Jet', 'Tidal Wave'],
    ['Ice Shard', 'Aurora Beam'],
  ],
  Lightning: [
    ['Thunder Shock', 'Thunderbolt'],
    ['Spark', 'Discharge'],
    ['Electro Ball', 'Thunder'],
    ['Volt Tackle', 'Lightning Storm'],
  ],
  Psychic: [
    ['Confusion', 'Psychic'],
    ['Psybeam', 'Shadow Ball'],
    ['Zen Headbutt', 'Future Sight'],
    ['Psyshot', 'Expanding Force'],
  ],
  Fighting: [
    ['Rock Throw', 'Earthquake'],
    ['Low Kick', 'Close Combat'],
    ['Karate Chop', 'Dynamic Punch'],
    ['Stone Edge', 'Rock Slide'],
  ],
  Darkness: [
    ['Bite', 'Dark Pulse'],
    ['Feint Attack', 'Night Slash'],
    ['Crunch', 'Foul Play'],
    ['Snarl', 'Shadow Claw'],
  ],
  Metal: [
    ['Metal Claw', 'Iron Head'],
    ['Bullet Punch', 'Flash Cannon'],
    ['Gyro Ball', 'Heavy Slam'],
    ['Steel Wing', 'Meteor Mash'],
  ],
  Dragon: [
    ['Dragon Breath', 'Dragon Claw'],
    ['Twister', 'Outrage'],
    ['Breaking Swipe', 'Draco Meteor'],
    ['Dragon Pulse', 'Dragon Rush'],
  ],
  Colorless: [
    ['Tackle', 'Hyper Beam'],
    ['Quick Attack', 'Body Slam'],
    ['Headbutt', 'Giga Impact'],
    ['Slash', 'Double-Edge'],
  ],
};

const ABILITIES_BY_TYPE: Record<EnergyType, PokemonAbility[]> = {
  Grass: [
    { name: 'Verdant Pulse', effect: 'Once during your turn, heal 20 damage from 1 of your Grass Pokémon.' },
    { name: 'Sunlit Growth', effect: 'Your Basic Grass Pokémon take 20 less damage from attacks.' },
  ],
  Fire: [
    { name: 'Magma Hearth', effect: 'Once during your turn, attach a Fire Energy from your discard pile to this Pokémon.' },
    { name: 'Blazing Aura', effect: 'Your Fire Pokémon’s attacks deal +20 damage to the Defending Pokémon.' },
  ],
  Water: [
    { name: 'Tidal Flow', effect: 'Your Water Pokémon have no Retreat Cost as long as this Pokémon is in play.' },
    { name: 'Subzero Veil', effect: 'Prevent all effects of opponent’s attacks done to your Benched Pokémon.' },
  ],
  Lightning: [
    { name: 'Dynamo Charge', effect: 'Once during your turn, attach a Lightning Energy to one of your Benched Pokémon.' },
    { name: 'Static Surge', effect: 'If this Pokémon takes damage in the Active Spot, deal 20 damage back.' },
  ],
  Psychic: [
    { name: 'Arcane Sight', effect: 'Once during your turn, draw 1 card if this Pokémon is in the Active Spot.' },
    { name: 'Astral Barrier', effect: 'This Pokémon takes 20 less damage from attacks by Basic Pokémon.' },
  ],
  Fighting: [
    { name: 'Iron Stance', effect: 'Reduce all incoming damage from attacks by 20.' },
    { name: 'Brawler Grit', effect: 'If this Pokémon has damage counters on it, its attacks deal +30 damage.' },
  ],
  Darkness: [
    { name: 'Shadow Cloak', effect: 'Prevent all damage from opponent’s Psychic attacks if this Pokémon is Benched.' },
    { name: 'Night Stalk', effect: 'Once during your turn, draw 1 card if you knocked out a Pokémon last turn.' },
  ],
  Metal: [
    { name: 'Full Metal Coating', effect: 'This Pokémon takes 30 less damage from attacks (after applying Weakness).' },
    { name: 'Reinforced Alloy', effect: 'This Pokémon has no Weakness while it has at least 2 Metal Energy attached.' },
  ],
  Dragon: [
    { name: 'Sky Sovereignty', effect: 'Once during your turn, draw 2 cards if you have fewer than 4 cards in hand.' },
    { name: 'Ancient Scale', effect: 'This Pokémon ignores Resistance when calculating attack damage.' },
  ],
  Colorless: [
    { name: 'Starlight Blessing', effect: 'Once during your turn, heal 20 damage from your Active Pokémon.' },
    { name: 'Swift Instinct', effect: 'This Pokémon’s Retreat Cost is reduced by 1.' },
  ],
};

const ILLUSTRATORS = [
  'Ken Sugimori',
  'Mitsuhiro Arita',
  'AKIRA EGAWA',
  '5ban Graphics',
  'Kagemaru Himeno',
  'Hyogonosuke',
  'Satoshi Shirai',
  'Tetsuya Ozawa',
  'Naoki Saito',
  'Yuu Nishida',
  'kodama',
  'Ryo Ueda',
  'Kouki Saitou',
  'Mina Nakai',
  'SIE NANAHARA',
  'Shinji Kanda',
];

const FLAVOR_TEMPLATES = [
  (p: PokemonSpecies) => `Known as the ${p.category} Pokémon, ${p.name} channels remarkable ${p.type.toLowerCase()} energy when threatened.`,
  (p: PokemonSpecies) => `Trainers across the region prize ${p.name} for its agility and steady resolve in high-stakes matches.`,
  (p: PokemonSpecies) => `Recorded as No. ${String(p.id).padStart(4, '0')}, this ${p.category} Pokémon thrives where ${p.type.toLowerCase()} currents gather.`,
  (p: PokemonSpecies) => `Its fierce loyalty and disciplined technique make ${p.name} a cornerstone of many champion rosters.`,
];

function rangeIds(start: number, end: number): number[] {
  const out: number[] = [];
  for (let i = start; i <= end; i++) {
    if (POKEMON_BY_ID[i]) out.push(i);
  }
  return out;
}

const ALL_IDS = POKEMON_DB.map((p) => p.id);
const GEN1 = rangeIds(1, 151);
const GEN2 = rangeIds(152, 251);
const GEN3 = rangeIds(252, 386);
const GEN4 = rangeIds(387, 493);
const GEN5 = POKEMON_DB.filter((p) => p.gen === 5).map((p) => p.id);
const GEN6 = POKEMON_DB.filter((p) => p.gen === 6).map((p) => p.id);
const GEN7 = POKEMON_DB.filter((p) => p.gen === 7).map((p) => p.id);
const GEN8 = POKEMON_DB.filter((p) => p.gen === 8).map((p) => p.id);
const GEN9 = POKEMON_DB.filter((p) => p.gen === 9).map((p) => p.id);

const DRAGON_AND_EEVEE_POOL = POKEMON_DB.filter(
  (p) =>
    p.type === 'Dragon' ||
    p.type === 'Darkness' ||
    [133, 134, 135, 136, 196, 197, 470, 471, 700, 149, 248, 373, 384, 445, 635, 887].includes(p.id) ||
    p.gen === 1 ||
    p.gen === 3
).map((p) => p.id);

const SHINY_LEGENDS_POOL = POKEMON_DB.filter(
  (p) =>
    p.baseHp >= 115 ||
    [6, 9, 3, 25, 94, 130, 133, 149, 150, 151, 196, 197, 248, 249, 250, 251, 382, 383, 384, 445, 448, 483, 484, 487, 491, 493, 643, 644, 658, 700, 716, 717, 791, 792, 800, 887, 888, 890, 937, 1000, 1007, 1008, 1024].includes(p.id)
).map((p) => p.id);

export const PACK_SETS: PackSet[] = [
  {
    id: 'base1',
    name: 'Base Set',
    code: 'BS1',
    era: 'Classic',
    year: 1999,
    totalCards: 151,
    cost: 0,
    boxCost: 0,
    accentColor: '#f59e0b',
    secondaryColor: '#ef4444',
    packBgTop: '#1e3a8a',
    packBgBottom: '#7c2d12',
    borderStyle: 'yellow',
    regulationMark: 'W',
    featuredDexIds: [6, 9, 3],
    poolDexIds: GEN1,
    chaseDexIds: [6, 9, 3, 150, 151, 25, 94, 130, 149, 65, 68],
    tagline: 'Original Kanto icons in classic yellow border',
  },
  {
    id: 'neo1',
    name: 'Neo Genesis',
    code: 'NEO',
    era: 'Classic',
    year: 2000,
    totalCards: 100,
    cost: 120,
    boxCost: 600,
    accentColor: '#60a5fa',
    secondaryColor: '#f59e0b',
    packBgTop: '#0f172a',
    packBgBottom: '#1e3a8a',
    borderStyle: 'yellow',
    regulationMark: 'N',
    featuredDexIds: [249, 250, 197],
    poolDexIds: GEN2,
    chaseDexIds: [249, 250, 248, 197, 196, 157, 160, 154, 212, 243, 244, 245, 251],
    tagline: 'Johto legends led by Lugia, Ho-Oh & Umbreon',
  },
  {
    id: 'ex1',
    name: 'Ruby & Sapphire',
    code: 'EX1',
    era: 'EX Series',
    year: 2003,
    totalCards: 135,
    cost: 140,
    boxCost: 700,
    accentColor: '#10b981',
    secondaryColor: '#dc2626',
    packBgTop: '#064e3b',
    packBgBottom: '#7f1d1d',
    borderStyle: 'silver',
    regulationMark: 'E',
    featuredDexIds: [384, 382, 383],
    poolDexIds: GEN3,
    chaseDexIds: [384, 382, 383, 257, 254, 260, 282, 373, 376, 380, 381, 385, 386],
    tagline: 'Hoenn titans, Rayquaza, Kyogre & Groudon',
  },
  {
    id: 'dp1',
    name: 'Diamond & Pearl',
    code: 'DP1',
    era: 'Classic',
    year: 2007,
    totalCards: 107,
    cost: 150,
    boxCost: 750,
    accentColor: '#a78bfa',
    secondaryColor: '#38bdf8',
    packBgTop: '#1e1b4b',
    packBgBottom: '#0c4a6e',
    borderStyle: 'yellow',
    regulationMark: 'D',
    featuredDexIds: [483, 484, 487],
    poolDexIds: GEN4,
    chaseDexIds: [493, 487, 483, 484, 491, 445, 448, 392, 395, 470, 471, 475, 405],
    tagline: 'Sinnoh deities, Giratina, Garchomp & Arceus',
  },
  {
    id: 'bw1',
    name: 'Black & White Dragons',
    code: 'BWD',
    era: 'Black & White',
    year: 2011,
    totalCards: 114,
    cost: 160,
    boxCost: 800,
    accentColor: '#e2e8f0',
    secondaryColor: '#6366f1',
    packBgTop: '#111827',
    packBgBottom: '#312e81',
    borderStyle: 'yellow',
    regulationMark: 'B',
    featuredDexIds: [643, 644, 646],
    poolDexIds: [...GEN5, ...GEN1.slice(0, 40)],
    chaseDexIds: [643, 644, 646, 635, 637, 571, 609, 612, 649, 494, 497, 503],
    tagline: 'Unova truth and ideals — Reshiram, Zekrom & Kyurem',
  },
  {
    id: 'xy12',
    name: 'XY Kalos Surge',
    code: 'KLS',
    era: 'XY Series',
    year: 2016,
    totalCards: 108,
    cost: 160,
    boxCost: 800,
    accentColor: '#38bdf8',
    secondaryColor: '#f43f5e',
    packBgTop: '#0c4a6e',
    packBgBottom: '#4c1d95',
    borderStyle: 'silver',
    regulationMark: 'X',
    featuredDexIds: [658, 716, 717],
    poolDexIds: [...GEN6, ...GEN2.slice(0, 40)],
    chaseDexIds: [658, 716, 717, 718, 700, 681, 706, 719, 720, 663, 721],
    tagline: 'Kalos legends, Greninja, Xerneas & Yveltal',
  },
  {
    id: 'sm12',
    name: 'Sun & Moon Cosmic',
    code: 'CEC',
    era: 'Sun & Moon',
    year: 2019,
    totalCards: 120,
    cost: 180,
    boxCost: 900,
    accentColor: '#fbbf24',
    secondaryColor: '#8b5cf6',
    packBgTop: '#312e81',
    packBgBottom: '#78350f',
    borderStyle: 'silver',
    regulationMark: 'C',
    featuredDexIds: [791, 792, 800],
    poolDexIds: [...GEN7, ...GEN3.slice(0, 40)],
    chaseDexIds: [791, 792, 800, 778, 802, 807, 809, 724, 727, 785, 784],
    tagline: 'Alolan cosmic guardians, Solgaleo, Lunala & Mimikyu',
  },
  {
    id: 'swsh7',
    name: 'Evolving Skies',
    code: 'EVS',
    era: 'Sword & Shield',
    year: 2021,
    totalCards: 203,
    cost: 220,
    boxCost: 1100,
    accentColor: '#22d3ee',
    secondaryColor: '#facc15',
    packBgTop: '#0f172a',
    packBgBottom: '#0e7490',
    borderStyle: 'silver',
    regulationMark: 'E',
    featuredDexIds: [197, 384, 700],
    poolDexIds: DRAGON_AND_EEVEE_POOL,
    chaseDexIds: [197, 384, 196, 700, 470, 471, 149, 445, 373, 248, 134, 135, 136],
    tagline: 'High-chase Rainbow & alt-art Eeveelutions & Dragons',
  },
  {
    id: 'crz',
    name: 'Crown Zenith',
    code: 'CRZ',
    era: 'Sword & Shield',
    year: 2023,
    totalCards: 160,
    cost: 230,
    boxCost: 1150,
    accentColor: '#fde047',
    secondaryColor: '#ec4899',
    packBgTop: '#3b0764',
    packBgBottom: '#713f12',
    borderStyle: 'silver',
    regulationMark: 'F',
    featuredDexIds: [493, 487, 150],
    poolDexIds: SHINY_LEGENDS_POOL,
    chaseDexIds: [493, 487, 483, 484, 150, 151, 384, 249, 250, 448, 658, 888, 197],
    tagline: 'Boosted gold & galaxy legendary vault rates',
  },
  {
    id: 'sv3pt5',
    name: 'Scarlet & Violet 151',
    code: 'MEW',
    era: 'Scarlet & Violet',
    year: 2023,
    totalCards: 165,
    cost: 200,
    boxCost: 980,
    accentColor: '#ec4899',
    secondaryColor: '#f97316',
    packBgTop: '#831843',
    packBgBottom: '#1e1b4b',
    borderStyle: 'silver',
    regulationMark: 'G',
    featuredDexIds: [151, 6, 145],
    poolDexIds: GEN1,
    chaseDexIds: [151, 6, 9, 3, 145, 150, 94, 65, 25, 130, 143, 149, 133],
    tagline: 'Modern silver-border celebration of all 151 Kanto Pokémon',
  },
  {
    id: 'sv8pt5',
    name: 'Prismatic Horizons',
    code: 'PRE',
    era: 'Scarlet & Violet',
    year: 2025,
    totalCards: 180,
    cost: 240,
    boxCost: 1180,
    accentColor: '#c084fc',
    secondaryColor: '#fbbf24',
    packBgTop: '#1e1b4b',
    packBgBottom: '#581c87',
    borderStyle: 'silver',
    regulationMark: 'H',
    featuredDexIds: [1008, 1007, 1024],
    poolDexIds: [...GEN8, ...GEN9, ...GEN4.slice(0, 35), 133, 197, 196, 700],
    chaseDexIds: [1024, 1008, 1007, 887, 888, 890, 937, 1000, 1005, 1006, 908, 911, 959, 998],
    tagline: 'Prismatic Tera crystal chase cards & Paldea champions',
  },
  {
    id: 'galaxy',
    name: 'Astral Galaxy Vault',
    code: 'AGV',
    era: 'Collector Special',
    year: 2026,
    totalCards: 220,
    cost: 320,
    boxCost: 1500,
    accentColor: '#38bdf8',
    secondaryColor: '#fde047',
    packBgTop: '#020617',
    packBgBottom: '#1e1b4b',
    borderStyle: 'silver',
    regulationMark: 'I',
    featuredDexIds: [384, 493, 197],
    poolDexIds: SHINY_LEGENDS_POOL,
    chaseDexIds: [6, 150, 151, 197, 249, 250, 384, 445, 487, 493, 643, 644, 658, 700, 887, 1008, 1024],
    tagline: 'Highest odds for Rainbow, Gold, Prismatic & Galaxy Secrets',
  },
];

export const PACK_SET_BY_ID: Record<string, PackSet> = {};
for (const s of PACK_SETS) {
  PACK_SET_BY_ID[s.id] = s;
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function isInsaneRarity(rarity: Rarity): boolean {
  return (
    rarity === 'Hyper Rare' ||
    rarity === 'Rainbow Rare' ||
    rarity === 'Prismatic Tera' ||
    rarity === 'Galaxy Secret'
  );
}

export function isHighRarity(rarity: Rarity): boolean {
  return (
    rarity === 'Ultra Rare' ||
    rarity === 'Illustration Rare' ||
    isInsaneRarity(rarity)
  );
}

function buildAttacks(p: PokemonSpecies, rarity: Rarity): PokemonAttack[] {
  const isUltra = isHighRarity(rarity);
  const powerBonus =
    rarity === 'Galaxy Secret' || rarity === 'Prismatic Tera'
      ? 100
      : rarity === 'Rainbow Rare' || rarity === 'Hyper Rare'
      ? 80
      : isUltra
      ? 60
      : rarity === 'Holo Rare'
      ? 20
      : 0;
  const movePool = TYPE_MOVES[p.type];
  const pair = p.signatureMoves ?? movePool[p.id % movePool.length];
  const baseDmg1 = Math.max(10, Math.round((20 + p.stage * 20 + (isUltra ? 35 : 0)) / 10) * 10);
  const baseDmg2 = Math.max(
    40,
    Math.round((50 + p.stage * 45 + (p.baseHp >= 130 ? 30 : 0) + powerBonus) / 10) * 10
  );

  const atk1: PokemonAttack = {
    name: pair[0],
    cost: [p.type],
    damage: baseDmg1,
    effect:
      p.stage === 0 && !isUltra
        ? undefined
        : 'Flip a coin. If heads, this attack deals 20 more damage.',
    damageSuffix: p.stage === 0 && !isUltra ? undefined : '+',
  };

  const cost2: EnergyType[] =
    baseDmg2 >= 160
      ? [p.type, p.type, 'Colorless']
      : baseDmg2 >= 90
      ? [p.type, 'Colorless']
      : [p.type, p.type];

  const atk2: PokemonAttack = {
    name: pair[1],
    cost: cost2,
    damage: baseDmg2,
    effect: isUltra
      ? `Discard 1 ${p.type} Energy from this Pokémon to deal massive damage.`
      : undefined,
  };

  return p.stage === 0 && p.baseHp < 80 && !isUltra ? [atk1] : [atk1, atk2];
}

export function getRarityValue(rarity: Rarity, hp: number): number {
  switch (rarity) {
    case 'Common': return 10;
    case 'Uncommon': return 22;
    case 'Reverse Holo': return 40;
    case 'Rare': return 60;
    case 'Holo Rare': return 110;
    case 'Ultra Rare': return 260 + (hp >= 280 ? 90 : 0);
    case 'Illustration Rare': return 460;
    case 'Hyper Rare': return 880;
    case 'Rainbow Rare': return 1150;
    case 'Prismatic Tera': return 1650;
    case 'Galaxy Secret': return 2400;
  }
}

export function getRarityOddsText(rarity: Rarity): string {
  switch (rarity) {
    case 'Common': return '1 in 1';
    case 'Uncommon': return '1 in 1';
    case 'Reverse Holo': return '1 in 1';
    case 'Rare': return '1 in 2';
    case 'Holo Rare': return '1 in 2.5';
    case 'Ultra Rare': return '1 in 4';
    case 'Illustration Rare': return '1 in 8';
    case 'Hyper Rare': return '1 in 24 (Gold)';
    case 'Rainbow Rare': return '1 in 36 (Secret)';
    case 'Prismatic Tera': return '1 in 72 (Ultra Chase)';
    case 'Galaxy Secret': return '1 in 140 (Mythic)';
  }
}

export function buildCardForPokemon(
  set: PackSet,
  dexId: number,
  rarity: Rarity
): PokemonCard {
  const species = POKEMON_BY_ID[dexId] ?? POKEMON_DB[0];
  const hash = deterministicHash(`${set.id}-${dexId}-${rarity}`);
  const isUltra = isHighRarity(rarity);

  let stage: CardStage = species.stage === 2 ? 'Stage 2' : species.stage === 1 ? 'Stage 1' : 'Basic';
  if (rarity === 'Prismatic Tera') {
    stage = 'TERA';
  } else if (rarity === 'Ultra Rare' || rarity === 'Hyper Rare' || rarity === 'Rainbow Rare' || rarity === 'Galaxy Secret') {
    stage = set.id === 'swsh7' ? (species.stage === 2 ? 'VMAX' : 'V') : 'ex';
  }

  const hpBonus =
    rarity === 'Galaxy Secret'
      ? 180
      : rarity === 'Prismatic Tera'
      ? 170
      : rarity === 'Rainbow Rare'
      ? 150
      : rarity === 'Hyper Rare'
      ? 140
      : rarity === 'Illustration Rare'
      ? 70
      : rarity === 'Ultra Rare'
      ? 110
      : 0;

  const hp = Math.min(360, Math.round((species.baseHp + hpBonus) / 10) * 10);

  let borderStyle: PokemonCard['borderStyle'] = set.borderStyle;
  let foilPattern: PokemonCard['foilPattern'] = 'none';
  if (rarity === 'Reverse Holo') foilPattern = 'reverse';
  else if (rarity === 'Holo Rare') foilPattern = 'cosmos';
  else if (rarity === 'Ultra Rare') {
    borderStyle = 'fullart';
    foilPattern = 'diagonal';
  } else if (rarity === 'Illustration Rare') {
    borderStyle = 'fullart';
    foilPattern = 'iridescent';
  } else if (rarity === 'Hyper Rare') {
    borderStyle = 'gold';
    foilPattern = 'gold';
  } else if (rarity === 'Rainbow Rare') {
    borderStyle = 'rainbow';
    foilPattern = 'rainbow';
  } else if (rarity === 'Prismatic Tera') {
    borderStyle = 'prismatic';
    foilPattern = 'prismatic';
  } else if (rarity === 'Galaxy Secret') {
    borderStyle = 'galaxy';
    foilPattern = 'galaxy';
  }

  const suffix =
    stage === 'TERA'
      ? ' Tera'
      : stage === 'ex'
      ? ' ex'
      : stage === 'V'
      ? ' V'
      : stage === 'VMAX'
      ? ' VMAX'
      : '';
  const displayName = `${species.name}${suffix}`;

  const poolIdx = Math.max(0, set.poolDexIds.indexOf(species.id));
  const num =
    rarity === 'Galaxy Secret'
      ? set.totalCards + 55 + (hash % 8)
      : rarity === 'Prismatic Tera'
      ? set.totalCards + 40 + (hash % 12)
      : rarity === 'Rainbow Rare'
      ? set.totalCards + 28 + (hash % 12)
      : rarity === 'Hyper Rare'
      ? set.totalCards + 16 + (hash % 12)
      : rarity === 'Illustration Rare'
      ? set.totalCards + 1 + (hash % 15)
      : (poolIdx % set.totalCards) + 1;

  const collectorNumber = `${String(num).padStart(3, '0')}/${String(set.totalCards).padStart(3, '0')}`;
  const abilityPool = ABILITIES_BY_TYPE[species.type];
  const hasAbility = isUltra || (species.stage === 2 && rarity !== 'Common');
  const ability = hasAbility ? abilityPool[hash % abilityPool.length] : undefined;

  return {
    uid: `${set.id}-${species.id}-${rarity.toLowerCase().replace(/\s+/g, '')}`,
    dexId: species.id,
    name: displayName,
    gen: species.gen,
    setId: set.id,
    setName: set.name,
    setCode: set.code,
    collectorNumber,
    type: species.type,
    stage,
    evolvesFrom: species.evolvesFrom,
    hp,
    rarity,
    borderStyle,
    foilPattern,
    category: species.category,
    height: species.height,
    weight: species.weight,
    ability,
    attacks: buildAttacks(species, rarity),
    weakness: species.weakness,
    resistance: species.resistance,
    retreat: species.retreat,
    illustrator: ILLUSTRATORS[hash % ILLUSTRATORS.length],
    regulationMark: set.regulationMark,
    flavorText: FLAVOR_TEMPLATES[hash % FLAVOR_TEMPLATES.length](species),
    artworkUrl: getOfficialArtworkUrl(species.id),
    marketValue: getRarityValue(rarity, hp),
  };
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function openBoosterPack(
  set: PackSet,
  opts?: { guaranteeInsane?: boolean; boosted?: boolean; forceGodPack?: boolean }
): PokemonCard[] {
  const pool = set.poolDexIds.length > 0 ? set.poolDexIds : ALL_IDS;
  const commons = pool.filter((id) => (POKEMON_BY_ID[id]?.stage ?? 0) === 0 && (POKEMON_BY_ID[id]?.baseHp ?? 60) <= 90);
  const uncommons = pool.filter((id) => (POKEMON_BY_ID[id]?.stage ?? 0) >= 1 || (POKEMON_BY_ID[id]?.baseHp ?? 60) > 85);
  const rares = pool.filter((id) => (POKEMON_BY_ID[id]?.baseHp ?? 60) >= 115 || set.chaseDexIds.includes(id));

  const safeCommons = commons.length >= 4 ? commons : pool;
  const safeUncommons = uncommons.length >= 3 ? uncommons : pool;
  const safeRares = rares.length >= 2 ? rares : pool;
  const safeChase = set.chaseDexIds.length > 0 ? set.chaseDexIds : safeRares;

  const isSpecialVault = set.id === 'galaxy' || set.id === 'crz' || opts?.boosted;

  // 2.6% God Pack (5% in special vaults / boxes, or forced via God Pack Capsule!)
  if (opts?.forceGodPack || Math.random() < (isSpecialVault ? 0.05 : 0.026)) {
    return [
      buildCardForPokemon(set, pickRandom(safeChase), 'Ultra Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Ultra Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Illustration Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Illustration Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Hyper Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Hyper Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Rainbow Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Rainbow Rare'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Prismatic Tera'),
      buildCardForPokemon(set, pickRandom(safeChase), 'Galaxy Secret'),
    ];
  }

  const used = new Set<number>();
  const pickUnique = (list: number[]) => {
    for (let i = 0; i < 16; i++) {
      const candidate = pickRandom(list);
      if (!used.has(candidate)) {
        used.add(candidate);
        return candidate;
      }
    }
    return pickRandom(list);
  };

  const cards: PokemonCard[] = [];
  for (let i = 0; i < 4; i++) cards.push(buildCardForPokemon(set, pickUnique(safeCommons), 'Common'));
  for (let i = 0; i < 3; i++) cards.push(buildCardForPokemon(set, pickUnique(safeUncommons), 'Uncommon'));
  cards.push(buildCardForPokemon(set, pickUnique(pool), 'Reverse Holo'));

  // Slot 9: Bonus hit chance!
  const r9 = Math.random();
  if (r9 < (isSpecialVault ? 0.14 : 0.07)) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Rainbow Rare'));
  } else if (r9 < (isSpecialVault ? 0.34 : 0.20)) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Illustration Rare'));
  } else if (r9 < 0.60) {
    cards.push(buildCardForPokemon(set, pickUnique(safeRares), 'Holo Rare'));
  } else {
    cards.push(buildCardForPokemon(set, pickUnique(safeRares), 'Rare'));
  }

  // Slot 10: Main Chase Hit Slot (includes Rainbow, Gold, Prismatic Tera & Galaxy Secret!)
  const r10 = Math.random();
  if (opts?.guaranteeInsane) {
    const insanePool: Rarity[] = ['Hyper Rare', 'Rainbow Rare', 'Prismatic Tera', 'Galaxy Secret'];
    const roll = Math.random();
    const pick = roll < 0.16 ? insanePool[3] : roll < 0.38 ? insanePool[2] : roll < 0.68 ? insanePool[1] : insanePool[0];
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), pick));
  } else if (r10 < (isSpecialVault ? 0.065 : 0.025)) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Galaxy Secret'));
  } else if (r10 < (isSpecialVault ? 0.15 : 0.065)) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Prismatic Tera'));
  } else if (r10 < (isSpecialVault ? 0.28 : 0.135)) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Rainbow Rare'));
  } else if (r10 < (isSpecialVault ? 0.42 : 0.22)) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Hyper Rare'));
  } else if (r10 < 0.44) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Illustration Rare'));
  } else if (r10 < 0.74) {
    cards.push(buildCardForPokemon(set, pickUnique(safeChase), 'Ultra Rare'));
  } else {
    cards.push(buildCardForPokemon(set, pickUnique(safeRares), 'Holo Rare'));
  }

  return cards;
}

export function openBoosterBox(set: PackSet, packCount = 6): PokemonCard[][] {
  const packs: PokemonCard[][] = [];
  const guaranteedSlot = Math.floor(Math.random() * packCount);
  for (let i = 0; i < packCount; i++) {
    packs.push(
      openBoosterPack(set, {
        guaranteeInsane: i === guaranteedSlot,
        boosted: true,
      })
    );
  }
  const gpIdx = packs.findIndex((p) => isGodPack(p));
  if (gpIdx > 0) {
    const [gp] = packs.splice(gpIdx, 1);
    packs.unshift(gp);
  }
  return packs;
}

export function openMultiPack(
  set: PackSet,
  packCount: number,
  opts?: { boosted?: boolean; pityCounter?: number }
): PokemonCard[][] {
  const packs: PokemonCard[][] = [];
  const pityHitSlot = opts?.pityCounter && opts.pityCounter >= 7 ? 0 : -1;
  const guaranteedSlot =
    set.cost > 0 && packCount >= 5 ? Math.floor(Math.random() * packCount) : pityHitSlot;
  for (let i = 0; i < packCount; i++) {
    packs.push(
      openBoosterPack(set, {
        guaranteeInsane: i === guaranteedSlot || i === pityHitSlot,
        boosted: Boolean(opts?.boosted || (set.cost > 0 && packCount >= 5)),
      })
    );
  }
  const gpIdx = packs.findIndex((p) => isGodPack(p));
  if (gpIdx > 0) {
    const [gp] = packs.splice(gpIdx, 1);
    packs.unshift(gp);
  }
  return packs;
}

export function getBestRarityRank(rarity: Rarity): number {
  const order: Record<Rarity, number> = {
    Common: 0,
    Uncommon: 1,
    'Reverse Holo': 2,
    Rare: 3,
    'Holo Rare': 4,
    'Ultra Rare': 5,
    'Illustration Rare': 6,
    'Hyper Rare': 7,
    'Rainbow Rare': 8,
    'Prismatic Tera': 9,
    'Galaxy Secret': 10,
  };
  return order[rarity];
}

export function isGodPack(cards: PokemonCard[]): boolean {
  return cards.length >= 6 && cards.every((c) => getBestRarityRank(c.rarity) >= 4);
}

export function getRarityColor(rarity: Rarity): string {
  switch (rarity) {
    case 'Common': return '#94a3b8';
    case 'Uncommon': return '#cbd5e1';
    case 'Reverse Holo': return '#67e8f9';
    case 'Rare': return '#e2e8f0';
    case 'Holo Rare': return '#fbbf24';
    case 'Ultra Rare': return '#a855f7';
    case 'Illustration Rare': return '#f472b6';
    case 'Hyper Rare': return '#fde047';
    case 'Rainbow Rare': return '#f9a8d4';
    case 'Prismatic Tera': return '#67e8f9';
    case 'Galaxy Secret': return '#818cf8';
  }
}

export function getRaritySymbol(rarity: Rarity): string {
  switch (rarity) {
    case 'Common': return '●';
    case 'Uncommon': return '◆';
    case 'Reverse Holo': return '◆';
    case 'Rare': return '★';
    case 'Holo Rare': return '★';
    case 'Ultra Rare': return '★★';
    case 'Illustration Rare': return '✦';
    case 'Hyper Rare': return '👑';
    case 'Rainbow Rare': return '🌈';
    case 'Prismatic Tera': return '◈';
    case 'Galaxy Secret': return '✦✦';
  }
}

export const TYPE_COLORS: Record<EnergyType, { primary: string; dark: string; light: string; ink: string }> = {
  Grass: { primary: '#22a357', dark: '#114d2c', light: '#dcfce7', ink: '#064e3b' },
  Fire: { primary: '#e85d2a', dark: '#7c1d0f', light: '#ffedd5', ink: '#7c2d12' },
  Water: { primary: '#1e90d4', dark: '#0c3b66', light: '#e0f2fe', ink: '#0c4a6e' },
  Lightning: { primary: '#eab308', dark: '#713f12', light: '#fef9c3', ink: '#713f12' },
  Psychic: { primary: '#9c4dca', dark: '#4c1d95', light: '#f3e8ff', ink: '#4c1d95' },
  Fighting: { primary: '#b45309', dark: '#57280a', light: '#fef3c7', ink: '#78350f' },
  Darkness: { primary: '#334155', dark: '#0f172a', light: '#e2e8f0', ink: '#0f172a' },
  Metal: { primary: '#7c8b9c', dark: '#334155', light: '#f1f5f9', ink: '#1e293b' },
  Dragon: { primary: '#b48a1c', dark: '#453008', light: '#fef3c7', ink: '#451a03' },
  Colorless: { primary: '#94a3b8', dark: '#334155', light: '#f8fafc', ink: '#1e293b' },
};

export function getCatalogCardForDex(dexId: number): PokemonCard {
  const owningSet = PACK_SETS.find((s) => s.poolDexIds.includes(dexId)) ?? PACK_SETS[0];
  const species = POKEMON_BY_ID[dexId];
  const rarity: Rarity = owningSet.chaseDexIds.includes(dexId)
    ? 'Ultra Rare'
    : species.baseHp >= 140
    ? 'Holo Rare'
    : species.stage === 2
    ? 'Rare'
    : species.stage === 1
    ? 'Uncommon'
    : 'Common';
  return buildCardForPokemon(owningSet, dexId, rarity);
}

export function reconstructCardFromUid(uid: string): PokemonCard | null {
  const parts = uid.split('-');
  if (parts.length < 3) return null;
  const [setId, dexStr, ...rarParts] = parts;
  const set = PACK_SET_BY_ID[setId];
  const dexId = Number(dexStr);
  if (!set || Number.isNaN(dexId) || !POKEMON_BY_ID[dexId]) return null;
  const rarKey = rarParts.join('');
  const rarityMap: Record<string, Rarity> = {
    common: 'Common',
    uncommon: 'Uncommon',
    reverseholo: 'Reverse Holo',
    rare: 'Rare',
    holorare: 'Holo Rare',
    ultrarare: 'Ultra Rare',
    illustrationrare: 'Illustration Rare',
    hyperrare: 'Hyper Rare',
    rainbowrare: 'Rainbow Rare',
    prismatictera: 'Prismatic Tera',
    galaxysecret: 'Galaxy Secret',
  };
  const rarity = rarityMap[rarKey] ?? 'Common';
  return buildCardForPokemon(set, dexId, rarity);
}

export function getSellValue(marketValue: number): number {
  return Math.max(1, Math.round(marketValue * 0.7));
}

