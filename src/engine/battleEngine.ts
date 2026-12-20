import { POKEMON_BY_ID, POKEMON_DB } from '../data/pokemonDb';
import { buildCardForPokemon, PACK_SETS } from '../data/sets';
import {
  BattleCardInstance,
  BattleLogEntry,
  BattleState,
  EnergyType,
  GymLeaderDef,
  PokemonAttack,
  PokemonCard,
} from '../data/types';

let logCounter = 1;
let instCounter = 1;

function nextId(prefix: string): string {
  return `${prefix}-${instCounter++}-${Math.floor(Math.random() * 1000)}`;
}

function addLog(state: BattleState, text: string, tone: BattleLogEntry['tone'] = 'neutral') {
  state.log = [{ id: logCounter++, text, tone }, ...state.log].slice(0, 14);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toInstance(card: PokemonCard, turn: number): BattleCardInstance {
  return {
    instanceId: nextId('inst'),
    card,
    currentHp: card.hp,
    maxHp: card.hp,
    attachedEnergy: [card.type], // Start playable with 1 matching energy for snappy pace
    turnPlayed: turn,
  };
}

export function buildStarterDeck(poolCards?: PokemonCard[]): PokemonCard[] {
  if (poolCards && poolCards.length >= 10) {
    // Pick player's best 10 cards prioritized by power & variety
    const sorted = [...poolCards].sort((a, b) => b.hp - a.hp);
    const chosen = sorted.slice(0, 10);
    return shuffle(chosen);
  }
  // Curated balanced iconic starter deck
  const base = PACK_SETS[0];
  const iconicIds: [number, PokemonCard['rarity']][] = [
    [6, 'Ultra Rare'],
    [9, 'Holo Rare'],
    [3, 'Holo Rare'],
    [25, 'Illustration Rare'],
    [94, 'Holo Rare'],
    [130, 'Rare'],
    [149, 'Ultra Rare'],
    [150, 'Ultra Rare'],
    [131, 'Rare'],
    [143, 'Uncommon'],
  ];
  return shuffle(iconicIds.map(([id, rar]) => buildCardForPokemon(base, id, rar)));
}

export function buildAiDeck(gym?: GymLeaderDef): PokemonCard[] {
  const set = PACK_SETS[Math.floor(Math.random() * PACK_SETS.length)];
  const chosen: PokemonCard[] = [];
  const used = new Set<number>();

  if (gym) {
    const aceRarity: PokemonCard['rarity'] =
      gym.tier >= 6
        ? 'Galaxy Secret'
        : gym.tier >= 5
        ? 'Prismatic Tera'
        : gym.tier >= 4
        ? 'Rainbow Rare'
        : gym.tier >= 3
        ? 'Ultra Rare'
        : 'Holo Rare';
    const subRarity: PokemonCard['rarity'] =
      gym.tier >= 5 ? 'Ultra Rare' : gym.tier >= 3 ? 'Holo Rare' : 'Rare';
    const fillerRarity: PokemonCard['rarity'] =
      gym.tier >= 4 ? 'Holo Rare' : gym.tier >= 2 ? 'Rare' : 'Uncommon';

    for (const dexId of gym.signatureDexIds) {
      if (chosen.length >= 10) break;
      if (!POKEMON_BY_ID[dexId]) continue;
      used.add(dexId);
      chosen.push(
        buildCardForPokemon(set, dexId, chosen.length === 0 ? aceRarity : subRarity)
      );
    }

    const typePool = shuffle(
      POKEMON_DB.filter((p) => p.type === gym.type && !used.has(p.id)).map((p) => p.id)
    );
    for (const id of typePool) {
      if (chosen.length >= 10) break;
      used.add(id);
      chosen.push(buildCardForPokemon(set, id, chosen.length < 6 ? subRarity : fillerRarity));
    }

    if (chosen.length < 10) {
      const rest = shuffle(set.poolDexIds.filter((id) => !used.has(id)));
      for (const id of rest) {
        if (chosen.length >= 10) break;
        chosen.push(buildCardForPokemon(set, id, fillerRarity));
      }
    }
    return shuffle(chosen);
  }

  for (const id of set.chaseDexIds) {
    if (chosen.length >= 4) break;
    used.add(id);
    chosen.push(
      buildCardForPokemon(set, id, chosen.length === 0 ? 'Ultra Rare' : 'Holo Rare')
    );
  }
  const rest = shuffle(set.poolDexIds.filter((id) => !used.has(id)));
  for (const id of rest) {
    if (chosen.length >= 10) break;
    chosen.push(buildCardForPokemon(set, id, chosen.length < 7 ? 'Rare' : 'Uncommon'));
  }
  return shuffle(chosen);
}

export function createInitialBattleState(
  playerCards?: PokemonCard[],
  gym?: GymLeaderDef
): BattleState {
  const pDeck = buildStarterDeck(playerCards);
  const eDeck = buildAiDeck(gym);

  const pActiveCard = pDeck.pop()!;
  const eActiveCard = eDeck.pop()!;

  const pBenchCards = pDeck.splice(0, 2);
  const eBenchCards = eDeck.splice(0, 2);

  const pHand = pDeck.splice(0, 4);
  const eHand = eDeck.splice(0, 4);

  const state: BattleState = {
    phase: 'playerTurn',
    turn: 1,
    playerPrizes: 0,
    enemyPrizes: 0,
    playerActive: toInstance(pActiveCard, 0),
    playerBench: pBenchCards.map((c) => toInstance(c, 0)),
    playerHand: pHand,
    playerDeck: pDeck,
    playerEnergyPool: [pActiveCard.type, pBenchCards[0]?.type ?? 'Colorless'],
    energyAttachedThisTurn: false,
    enemyActive: toInstance(eActiveCard, 0),
    enemyBench: eBenchCards.map((c) => toInstance(c, 0)),
    enemyHand: eHand,
    enemyDeck: eDeck,
    log: [],
  };

  addLog(
    state,
    gym
      ? `${gym.name} (${gym.city}) challenged you! ${pActiveCard.name} vs ${eActiveCard.name}.`
      : `Battle begins! ${pActiveCard.name} vs ${eActiveCard.name}.`,
    'system'
  );
  return state;
}

export function canAffordAttack(inst: BattleCardInstance, atk: PokemonAttack): boolean {
  return inst.attachedEnergy.length >= atk.cost.length;
}

export function computeDamage(
  attacker: PokemonCard,
  defender: PokemonCard,
  atk: PokemonAttack
): { damage: number; effective: 'weak' | 'resist' | 'normal'; coinText?: string } {
  let dmg = atk.damage;
  let coinText: string | undefined;
  if (atk.damageSuffix === '+') {
    if (Math.random() < 0.5) {
      dmg += 20;
      coinText = 'Heads (+20)';
    } else {
      coinText = 'Tails';
    }
  }
  let effective: 'weak' | 'resist' | 'normal' = 'normal';
  if (defender.weakness === attacker.type) {
    dmg = Math.round(dmg * 1.5); // Balanced PokéVault weakness bonus
    effective = 'weak';
  } else if (defender.resistance === attacker.type) {
    dmg = Math.max(10, dmg - 30);
    effective = 'resist';
  }
  return { damage: dmg, effective, coinText };
}

export function attachEnergyToPlayerActive(state: BattleState): BattleState {
  if (state.phase !== 'playerTurn' || !state.playerActive || state.energyAttachedThisTurn) {
    return state;
  }
  const next: BattleState = {
    ...state,
    playerActive: {
      ...state.playerActive,
      attachedEnergy: [...state.playerActive.attachedEnergy, state.playerActive.card.type],
    },
    energyAttachedThisTurn: true,
    log: [...state.log],
  };
  addLog(
    next,
    `Attached ${state.playerActive.card.type} Energy to ${state.playerActive.card.name}.`,
    'player'
  );
  return next;
}

export function playCardToBench(state: BattleState, cardUid: string): BattleState {
  if (state.phase !== 'playerTurn' || state.playerBench.length >= 3) return state;
  const idx = state.playerHand.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return state;
  const hand = [...state.playerHand];
  const [card] = hand.splice(idx, 1);
  const next: BattleState = {
    ...state,
    playerHand: hand,
    playerBench: [...state.playerBench, toInstance(card, state.turn)],
    log: [...state.log],
  };
  addLog(next, `Placed ${card.name} on your Bench.`, 'player');
  return next;
}

export function swapWithBench(state: BattleState, instanceId: string): BattleState {
  if (state.phase !== 'playerTurn' || !state.playerActive) return state;
  const idx = state.playerBench.findIndex((b) => b.instanceId === instanceId);
  if (idx === -1) return state;
  const bench = [...state.playerBench];
  const [incoming] = bench.splice(idx, 1);
  bench.push(state.playerActive);
  const next: BattleState = {
    ...state,
    playerActive: incoming,
    playerBench: bench,
    log: [...state.log],
  };
  addLog(next, `Switched Active Pokémon to ${incoming.card.name}.`, 'player');
  return next;
}

export function performPlayerAttack(state: BattleState, attackIndex: number): BattleState {
  if (state.phase !== 'playerTurn' || !state.playerActive || !state.enemyActive) return state;
  const atk = state.playerActive.card.attacks[attackIndex] ?? state.playerActive.card.attacks[0];
  if (!canAffordAttack(state.playerActive, atk)) return state;

  const { damage, effective, coinText } = computeDamage(
    state.playerActive.card,
    state.enemyActive.card,
    atk
  );

  const newEnemyHp = Math.max(0, state.enemyActive.currentHp - damage);
  const next: BattleState = {
    ...state,
    playerBench: [...state.playerBench],
    enemyBench: [...state.enemyBench],
    log: [...state.log],
    enemyActive: { ...state.enemyActive, currentHp: newEnemyHp },
    lastHit: {
      target: 'enemy',
      amount: damage,
      effective,
      element: state.playerActive.card.type,
      nonce: Date.now() + Math.random(),
    },
  };

  const effMsg =
    effective === 'weak' ? ' It’s super effective!' : effective === 'resist' ? ' Resisted (-30).' : '';
  addLog(
    next,
    `${state.playerActive.card.name} used ${atk.name}${coinText ? ` (${coinText})` : ''} for ${damage} dmg.${effMsg}`,
    effective === 'weak' ? 'effective' : 'player'
  );

  if (newEnemyHp <= 0) {
    next.playerPrizes = Math.min(3, next.playerPrizes + 1);
    addLog(next, `${state.enemyActive.card.name} was knocked out! (+1 Prize)`, 'ko');

    if (next.playerPrizes >= 3) {
      next.enemyActive = null;
      next.phase = 'victory';
      addLog(next, 'You won the match!', 'system');
      return next;
    }

    // Promote enemy bench Pokémon
    if (next.enemyBench.length > 0) {
      const nextActive = next.enemyBench.shift()!;
      next.enemyActive = nextActive;
      addLog(next, `Opponent sent out ${nextActive.card.name}.`, 'enemy');
    } else if (next.enemyDeck.length > 0) {
      const nextCard = next.enemyDeck.pop()!;
      next.enemyActive = toInstance(nextCard, next.turn);
      addLog(next, `Opponent sent out ${nextCard.name}.`, 'enemy');
    } else {
      next.enemyActive = null;
      next.phase = 'victory';
      addLog(next, 'Opponent is out of Pokémon! You win!', 'system');
      return next;
    }
  }

  next.phase = 'enemyTurn';
  return next;
}

export function performEnemyTurn(state: BattleState): BattleState {
  if (state.phase !== 'enemyTurn' || !state.enemyActive || !state.playerActive) return state;

  const enemyAct = state.enemyActive;
  const playerAct = state.playerActive;

  const nextEnemyAct: BattleCardInstance = {
    ...enemyAct,
    attachedEnergy: [...enemyAct.attachedEnergy, enemyAct.card.type],
  };

  const next: BattleState = {
    ...state,
    enemyActive: nextEnemyAct,
    enemyBench: [...state.enemyBench],
    enemyHand: [...state.enemyHand],
    playerBench: [...state.playerBench],
    playerHand: [...state.playerHand],
    playerDeck: [...state.playerDeck],
    log: [...state.log],
  };

  // Fill enemy bench if room
  if (next.enemyBench.length < 3 && next.enemyHand.length > 0) {
    const card = next.enemyHand.shift()!;
    next.enemyBench.push(toInstance(card, next.turn));
  }

  // Pick strongest affordable attack
  const atks = nextEnemyAct.card.attacks;
  let chosen = atks[0];
  for (const a of atks) {
    if (canAffordAttack(nextEnemyAct, a) && a.damage >= chosen.damage) {
      chosen = a;
    }
  }

  const { damage, effective } = computeDamage(nextEnemyAct.card, playerAct.card, chosen);
  const newPlayerHp = Math.max(0, playerAct.currentHp - damage);
  next.playerActive = { ...playerAct, currentHp: newPlayerHp };
  next.lastHit = {
    target: 'player',
    amount: damage,
    effective,
    element: nextEnemyAct.card.type,
    nonce: Date.now() + Math.random(),
  };

  addLog(
    next,
    `Foe ${nextEnemyAct.card.name} used ${chosen.name} for ${damage} dmg.${
      effective === 'weak' ? ' Super effective!' : ''
    }`,
    'enemy'
  );

  if (newPlayerHp <= 0) {
    next.enemyPrizes = Math.min(3, next.enemyPrizes + 1);
    addLog(next, `Your ${playerAct.card.name} was knocked out!`, 'ko');
    if (next.enemyPrizes >= 3) {
      next.playerActive = null;
      next.phase = 'defeat';
      addLog(next, 'Defeat! Try upgrading your deck with new packs.', 'system');
      return next;
    }
    if (next.playerBench.length > 0) {
      const promoted = next.playerBench.shift()!;
      next.playerActive = promoted;
      addLog(next, `${promoted.card.name} steps into the Active Spot.`, 'player');
    } else if (next.playerDeck.length > 0) {
      const drawn = next.playerDeck.pop()!;
      next.playerActive = toInstance(drawn, next.turn);
      addLog(next, `${drawn.name} steps into the Active Spot.`, 'player');
    } else {
      next.playerActive = null;
      next.phase = 'defeat';
      return next;
    }
  }

  // Start next player turn: draw 1 card + reset energy attach
  if (next.playerDeck.length > 0 && next.playerHand.length < 6) {
    next.playerHand.push(next.playerDeck.pop()!);
  }
  next.turn += 1;
  next.energyAttachedThisTurn = false;
  next.phase = 'playerTurn';
  return next;
}

export function getEnergyHex(type: EnergyType): string {
  switch (type) {
    case 'Grass': return '#22a357';
    case 'Fire': return '#e85d2a';
    case 'Water': return '#1e90d4';
    case 'Lightning': return '#eab308';
    case 'Psychic': return '#a855f7';
    case 'Fighting': return '#d97706';
    case 'Darkness': return '#475569';
    case 'Metal': return '#94a3b8';
    case 'Dragon': return '#ca8a04';
    default: return '#cbd5e1';
  }
}
