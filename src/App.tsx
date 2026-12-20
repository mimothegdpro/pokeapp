import { BookOpen, Compass, Flame, Layers, Music, Package, Smartphone, Swords, Volume2, VolumeX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BattleView } from './components/BattleView';
import { BinderView, BinderViewMode } from './components/BinderView';
import { CardInspectModal } from './components/CardInspectModal';
import { CutsceneOverlay } from './components/CutsceneOverlay';
import { PackStageView } from './components/PackStageView';
import { PokePhoneModal } from './components/PokePhoneModal';
import { QuestsHubView } from './components/QuestsHubView';
import { SetsShopView } from './components/SetsShopView';
import { ShopStationSheets } from './components/ShopStationSheets';
import { ShopWorldView } from './components/ShopWorldView';
import {
  getClaimableQuestSummary,
  getNextStreakDay,
  getWeekKey,
  GYM_LEADERS,
  rollMysteryCapsule,
  STREAK_REWARDS,
} from './data/megaData';
import {
  buildCardForPokemon,
  isGodPack,
  isInsaneRarity,
  openBoosterBox,
  openBoosterPack,
  openMultiPack,
  PACK_SETS,
  reconstructCardFromUid,
} from './data/sets';
import {
  applyXpGain,
  DAILY_QUESTS,
  DailySingleListing,
  getEffectiveSellPrice,
  getQuestProgress,
  rollGrade,
} from './data/shopData';
import { getDailyNpcTexts, MarketMover, NpcTextMessage } from './data/phoneData';
import {
  AchievementDef,
  BattleState,
  GradedInfo,
  GymLeaderDef,
  MysteryCapsuleDef,
  NpcTradeOffer,
  PackSet,
  PokemonCard,
  PullFeedEntry,
  QualityMode,
  QuestDef,
  Rarity,
  SaveData,
  ShopStationId,
  WeeklyQuestDef,
  WheelReward,
} from './data/types';
import { BgTrackId, soundEngine } from './engine/audio';
import {
  attachEnergyToPlayerActive,
  createInitialBattleState,
  performEnemyTurn,
  performPlayerAttack,
  playCardToBench,
  swapWithBench,
} from './engine/battleEngine';
import { CutsceneState, PokeVaultStage } from './engine/threeStage';

type Tab = 'shop' | 'packs' | 'quests' | 'binder' | 'battle' | 'sets';

const STORAGE_KEY = 'pokevault_3d_save_v1';

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadSave(): SaveData {
  const today = getTodayStr();
  const weekKey = getWeekKey();
  const defaults: SaveData = {
    coins: 900,
    xp: 0,
    level: 1,
    packsOpened: 0,
    boxesOpened: 0,
    battleWins: 0,
    battleLosses: 0,
    ownedCounts: {},
    ownedDex: {},
    favoriteUids: [],
    gradedCards: {},
    ownedUpgrades: [],
    claimedQuestIds: [],
    claimedWeeklyQuestIds: [],
    claimedAchievementIds: [],
    dailyDate: today,
    weekKey,
    packsToday: 0,
    boxesToday: 0,
    sellsToday: 0,
    gradesToday: 0,
    battlesToday: 0,
    packsWeek: 0,
    boxesWeek: 0,
    sellsWeek: 0,
    gradesWeek: 0,
    battlesWeek: 0,
    shopVisited: false,
    insanePulledTotal: 0,
    totalCardsSold: 0,
    tradesDoneTotal: 0,
    wheelSpinsTotal: 0,
    perfectTensTotal: 0,
    mysteryOpenedTotal: 0,
    gymClearedIds: [],
    streakCount: 0,
    lastStreakClaimDate: '',
    sealedPackCounts: {},
    selectedTitle: '',
    completedTradeIds: [],
    wheelLastFreeSpin: '',
    lastDailyClaim: '',
    soundEnabled: true,
    bgmEnabled: true,
    bgmTrack: 'mix',
    qualityMode: 'auto',
    totalPullValue: 0,
    bestPullUid: null,
    pityCounter: 0,
    bankBalance: 0,
    lastBankInterestDate: '',
    claimedTextIds: [],
    likedFeedIds: [],
    auctionWins: 0,
    arcadeWins: 0,
    scratchTicketsUsedToday: 0,
    pullFeedLog: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const merged: SaveData = {
      ...defaults,
      ...parsed,
      gradedCards: parsed.gradedCards ?? {},
      sealedPackCounts: parsed.sealedPackCounts ?? {},
      ownedUpgrades: Array.isArray(parsed.ownedUpgrades) ? parsed.ownedUpgrades : [],
      favoriteUids: Array.isArray(parsed.favoriteUids) ? parsed.favoriteUids : [],
      claimedQuestIds: Array.isArray(parsed.claimedQuestIds) ? parsed.claimedQuestIds : [],
      claimedWeeklyQuestIds: Array.isArray(parsed.claimedWeeklyQuestIds) ? parsed.claimedWeeklyQuestIds : [],
      claimedAchievementIds: Array.isArray(parsed.claimedAchievementIds) ? parsed.claimedAchievementIds : [],
      gymClearedIds: Array.isArray(parsed.gymClearedIds) ? parsed.gymClearedIds : [],
      completedTradeIds: Array.isArray(parsed.completedTradeIds) ? parsed.completedTradeIds : [],
      claimedTextIds: Array.isArray(parsed.claimedTextIds) ? parsed.claimedTextIds : [],
      likedFeedIds: Array.isArray(parsed.likedFeedIds) ? parsed.likedFeedIds : [],
      pullFeedLog: Array.isArray(parsed.pullFeedLog) ? parsed.pullFeedLog : [],
      bankBalance: typeof parsed.bankBalance === 'number' ? parsed.bankBalance : 0,
      lastBankInterestDate: typeof parsed.lastBankInterestDate === 'string' ? parsed.lastBankInterestDate : '',
      auctionWins: typeof parsed.auctionWins === 'number' ? parsed.auctionWins : 0,
      arcadeWins: typeof parsed.arcadeWins === 'number' ? parsed.arcadeWins : 0,
      scratchTicketsUsedToday: typeof parsed.scratchTicketsUsedToday === 'number' ? parsed.scratchTicketsUsedToday : 0,
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : true,
      bgmTrack: parsed.bgmTrack === 'gpt' || parsed.bgmTrack === 'sethron' || parsed.bgmTrack === 'mix' ? parsed.bgmTrack : 'mix',
    };
    if (merged.dailyDate !== today) {
      merged.dailyDate = today;
      merged.packsToday = 0;
      merged.boxesToday = 0;
      merged.sellsToday = 0;
      merged.gradesToday = 0;
      merged.battlesToday = 0;
      merged.shopVisited = false;
      merged.claimedQuestIds = merged.claimedQuestIds.filter((id) => id === 'q_insane_1');
      merged.completedTradeIds = [];
      merged.scratchTicketsUsedToday = 0;
    }
    if (merged.weekKey !== weekKey) {
      merged.weekKey = weekKey;
      merged.packsWeek = 0;
      merged.boxesWeek = 0;
      merged.sellsWeek = 0;
      merged.gradesWeek = 0;
      merged.battlesWeek = 0;
      merged.claimedWeeklyQuestIds = [];
    }
    return merged;
  } catch {
    return defaults;
  }
}

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave());
  const [tab, setTab] = useState<Tab>('packs');
  const [binderViewMode, setBinderViewMode] = useState<BinderViewMode>('pokedex');
  const [selectedSet, setSelectedSet] = useState<PackSet>(PACK_SETS[0]);
  const [openMode, setOpenMode] = useState<'pack' | 'box'>('pack');

  // 3D Walkable Shop & City state
  const [nearStationId, setNearStationId] = useState<ShopStationId | null>(null);
  const [activeStation, setActiveStation] = useState<ShopStationId | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [shopPose, setShopPose] = useState<{ x: number; z: number; yaw: number }>({
    x: 0,
    z: 4.6,
    yaw: 0,
  });

  // Pack / Booster Box opening state
  const [packPhase, setPackPhase] = useState<'pack' | 'ripping' | 'reveal' | 'summary'>('pack');
  const [pulledCards, setPulledCards] = useState<PokemonCard[]>([]);
  const [revealIndex, setRevealIndex] = useState(0);
  const [newCardUids, setNewCardUids] = useState<Set<string>>(new Set());
  const [cutsceneState, setCutsceneState] = useState<CutsceneState>({
    active: false,
    phase: 'none',
    card: null,
    isGodPack: false,
  });

  // Box queue state
  const [boxModeActive, setBoxModeActive] = useState(false);
  const [boxQueue, setBoxQueue] = useState<PokemonCard[][]>([]);
  const [boxPackIndex, setBoxPackIndex] = useState(0);
  const [boxAllCards, setBoxAllCards] = useState<PokemonCard[]>([]);
  const [bundlePackCount, setBundlePackCount] = useState(1);

  // 3D Card Inspector
  const [inspectedCard, setInspectedCard] = useState<PokemonCard | null>(null);
  const [returnTabAfterInspect, setReturnTabAfterInspect] = useState<Tab>('packs');

  // Battle Arena (6-Gym Leader Ladder)
  const [selectedGym, setSelectedGym] = useState<GymLeaderDef>(GYM_LEADERS[0]);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [lastBattleWin, setLastBattleWin] = useState<{ coins: number; firstClear: boolean } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<PokeVaultStage | null>(null);
  const packPhaseRef = useRef(packPhase);
  const openModeRef = useRef(openMode);
  const pulledCardsRef = useRef(pulledCards);
  const revealIndexRef = useRef(revealIndex);
  const handleOpenPackRef = useRef<() => void>(() => {});
  const handleOpenBoxRef = useRef<() => void>(() => {});
  const handleAdvanceRevealRef = useRef<() => void>(() => {});
  const handleShopStationInteractRef = useRef<(id: ShopStationId) => void>(() => {});

  packPhaseRef.current = packPhase;
  openModeRef.current = openMode;
  pulledCardsRef.current = pulledCards;
  revealIndexRef.current = revealIndex;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {
      // ignore quota errors
    }
  }, [save]);

  useEffect(() => {
    soundEngine.bindAutoplayUnlock();
  }, []);

  useEffect(() => {
    soundEngine.enabled = save.soundEnabled;
    soundEngine.setBgmConfig(save.soundEnabled && save.bgmEnabled, save.bgmTrack);
  }, [save.soundEnabled, save.bgmEnabled, save.bgmTrack]);

  useEffect(() => {
    soundEngine.setBgmDuck(cutsceneState.active);
  }, [cutsceneState.active]);

  useEffect(() => {
    stageRef.current?.setQualityMode(save.qualityMode);
  }, [save.qualityMode]);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  const handleCycleBgm = useCallback(() => {
    soundEngine.playUiClick();
    setSave((prev) => {
      let nextEnabled = prev.bgmEnabled;
      let nextTrack: BgTrackId = prev.bgmTrack;
      let label = '';
      if (!prev.bgmEnabled) {
        nextEnabled = true;
        nextTrack = 'mix';
        label = 'BGM: Both Tracks (Mix)';
      } else if (prev.bgmTrack === 'mix') {
        nextTrack = 'gpt';
        label = 'BGM: MONTAGEM GPT';
      } else if (prev.bgmTrack === 'gpt') {
        nextTrack = 'sethron';
        label = 'BGM: MONTAGEM SETHRON (Slowed)';
      } else {
        nextEnabled = false;
        label = 'BGM: Off';
      }
      soundEngine.setBgmConfig(prev.soundEnabled && nextEnabled, nextTrack);
      showToast(label);
      return { ...prev, bgmEnabled: nextEnabled, bgmTrack: nextTrack };
    });
  }, [showToast]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2900);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Mount Three.js stage ONCE
  useEffect(() => {
    if (!canvasMountRef.current) return;
    let stage: PokeVaultStage | null = null;
    try {
      stage = new PokeVaultStage(canvasMountRef.current);
      stageRef.current = stage;
      stage.setQualityMode(save.qualityMode);
      stage.setPackSet(PACK_SETS[0]);
      stage.setMode('pack');
      stage.setCallbacks({
        onPackRipRequest: () => handleOpenPackRef.current(),
        onBoxOpenRequest: () => handleOpenBoxRef.current(),
        onCardSwipeNext: () => handleAdvanceRevealRef.current(),
        onShopNearStation: (id) => setNearStationId(id),
        onShopStationInteract: (id) => handleShopStationInteractRef.current(id),
        onShopPlayerMove: (x, z, yaw) => setShopPose({ x, z, yaw }),
        onCutsceneChange: (cs) => setCutsceneState(cs),
      });
    } catch {
      stageRef.current = null;
    }
    return () => {
      stage?.dispose();
      stageRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ownedBattleCards = useMemo<PokemonCard[]>(() => {
    const cards: PokemonCard[] = [];
    for (const uid of Object.keys(save.ownedCounts)) {
      const card = reconstructCardFromUid(uid);
      if (card) cards.push(card);
    }
    return cards;
  }, [save.ownedCounts]);

  // Keep 3D stage mode synchronized
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    if (inspectedCard) {
      stage.showInspectCard(inspectedCard);
      return;
    }
    if (tab === 'shop') {
      stage.setMode('shop');
      return;
    }
    if (tab === 'packs') {
      if (packPhase === 'pack' || packPhase === 'ripping') {
        stage.setMode(openMode === 'box' ? 'box' : 'pack');
      } else if (packPhase === 'reveal') {
        stage.setMode('reveal');
      } else {
        stage.setMode('hidden');
      }
    } else if (tab === 'battle') {
      stage.setMode('battle');
      if (battle) stage.syncBattleState(battle);
    } else {
      stage.setMode('hidden');
    }
  }, [tab, packPhase, openMode, inspectedCard, battle]);

  const commitPulledCards = useCallback(
    (cards: PokemonCard[], coinCost: number, isBox: boolean, packCountDelta: number) => {
      const freshUids = new Set<string>();
      for (const c of cards) {
        if (!save.ownedCounts[c.uid]) freshUids.add(c.uid);
      }
      const totalVal = cards.reduce((s, c) => s + c.marketValue, 0);
      const insaneHits = cards.filter((c) => isInsaneRarity(c.rarity)).length;
      const hasLucky = save.ownedUpgrades.includes('lucky_charm');
      const xpGain = packCountDelta * 25 + insaneHits * 45 + (isBox ? 60 : 0);

      setSave((prev) => {
        const ownedCounts = { ...prev.ownedCounts };
        const ownedDex = { ...prev.ownedDex };
        for (const c of cards) {
          ownedCounts[c.uid] = (ownedCounts[c.uid] ?? 0) + 1;
          ownedDex[c.dexId] = true;
        }
        const xpRes = applyXpGain(prev.level, prev.xp, xpGain);
        let godPackHit = isGodPack(cards);
        if (!godPackHit && cards.length >= 10) {
          for (let i = 0; i + 10 <= cards.length; i += 10) {
            if (isGodPack(cards.slice(i, i + 10))) {
              godPackHit = true;
              break;
            }
          }
        }
        const topInsane = cards.find((c) => isInsaneRarity(c.rarity));
        const pullFeedLog = godPackHit
          ? [
              {
                id: `gp-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                title: 'GOD PACK UNLOCKED!',
                detail: `Pulled a 10/10 Ultra Rare to Galaxy Secret God Pack in ${cards[0]?.setName ?? 'PokéVault'}!`,
                color: '#fde047',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                kind: 'pull' as const,
              },
              ...prev.pullFeedLog,
            ].slice(0, 14)
          : topInsane
          ? [
              {
                id: `pf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                title: `${topInsane.rarity} Pull!`,
                detail: `Pulled ${topInsane.name} (${topInsane.marketValue}c) from ${topInsane.setName}.`,
                color: '#fde047',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                kind: 'pull' as const,
              },
              ...prev.pullFeedLog,
            ].slice(0, 14)
          : prev.pullFeedLog;
        return {
          ...prev,
          coins: Math.max(0, prev.coins - coinCost) + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          packsOpened: prev.packsOpened + packCountDelta,
          packsToday: prev.packsToday + packCountDelta,
          packsWeek: prev.packsWeek + packCountDelta,
          boxesOpened: prev.boxesOpened + (isBox ? 1 : 0),
          boxesToday: prev.boxesToday + (isBox ? 1 : 0),
          boxesWeek: prev.boxesWeek + (isBox ? 1 : 0),
          insanePulledTotal: prev.insanePulledTotal + insaneHits,
          ownedCounts,
          ownedDex,
          totalPullValue: prev.totalPullValue + totalVal,
          pityCounter:
            insaneHits > 0
              ? 0
              : Math.min(8, prev.pityCounter + packCountDelta + (hasLucky ? 1 : 0)),
          pullFeedLog,
        };
      });
      return freshUids;
    },
    [save.ownedCounts, save.ownedUpgrades]
  );

  const handleSelectSet = useCallback((set: PackSet) => {
    soundEngine.playPackSelect();
    setSelectedSet(set);
    setBoxModeActive(false);
    setPackPhase('pack');
    stageRef.current?.setPackSet(set);
  }, []);

  const handleChangeOpenMode = useCallback((m: 'pack' | 'box') => {
    soundEngine.playUiClick();
    setOpenMode(m);
    if (packPhaseRef.current === 'pack') {
      stageRef.current?.setMode(m === 'box' ? 'box' : 'pack');
    }
  }, []);

  const handleOpenPack = useCallback(
    (overrideSet?: PackSet, freeOverride = false) => {
      const targetSet = overrideSet ?? selectedSet;
      if (!overrideSet && packPhaseRef.current !== 'pack' && packPhaseRef.current !== 'summary') return;
      const cost = freeOverride ? 0 : targetSet.cost;
      if (cost > 0 && save.coins < cost) {
        showToast('Not enough PokéCoins! Visit the 3D Shop or sell cards.');
        return;
      }

      const hasLucky = save.ownedUpgrades.includes('lucky_charm');
      const guarantee = save.pityCounter >= 7;
      const cards = openBoosterPack(targetSet, { guaranteeInsane: guarantee, boosted: hasLucky });
      const freshUids = commitPulledCards(cards, cost, false, 1);

      setSelectedSet(targetSet);
      setOpenMode('pack');
      setTab('packs');
      setBoxModeActive(false);
      setBundlePackCount(1);
      setBoxQueue([]);
      setBoxAllCards([]);
      setPulledCards(cards);
      setNewCardUids(freshUids);
      setRevealIndex(0);
      setPackPhase('ripping');
      stageRef.current?.setPackSet(targetSet);
      stageRef.current?.setMode('pack');

      stageRef.current?.triggerPackRip(() => {
        setPackPhase('reveal');
        stageRef.current?.showRevealCards(cards, 0);
        if (isGodPack(cards)) {
          showToast('GOD PACK! Every single card is Ultra Rare to Galaxy Secret!');
        }
      }, 1);
    },
    [selectedSet, save.coins, save.pityCounter, save.ownedUpgrades, commitPulledCards, showToast]
  );

  const handleOpenBox = useCallback(
    (overrideSet?: PackSet, overrideCost?: number) => {
      const targetSet = overrideSet ?? selectedSet;
      if (!overrideSet && packPhaseRef.current !== 'pack' && packPhaseRef.current !== 'summary') return;
      const cost = overrideCost ?? targetSet.boxCost;
      if (cost > 0 && save.coins < cost) {
        showToast('Need more PokéCoins for this Booster Box!');
        return;
      }

      const packs = openBoosterBox(targetSet, 6);
      const flat = packs.flat();
      const freshUids = commitPulledCards(flat, cost, true, packs.length);

      setSelectedSet(targetSet);
      setTab('packs');
      setOpenMode('box');
      setBoxModeActive(true);
      setBundlePackCount(6);
      setBoxQueue(packs);
      setBoxPackIndex(0);
      setBoxAllCards(flat);
      setPulledCards(packs[0]);
      setNewCardUids(freshUids);
      setRevealIndex(0);
      setPackPhase('ripping');
      stageRef.current?.setPackSet(targetSet);
      stageRef.current?.setMode('box');

      stageRef.current?.triggerBoxOpen(() => {
        setPackPhase('reveal');
        stageRef.current?.showRevealCards(packs[0], 0);
        if (isGodPack(packs[0])) {
          showToast('GOD PACK IN BOOSTER BOX! 10/10 Ultra Rare to Galaxy Secret!');
        }
      });
    },
    [selectedSet, save.coins, commitPulledCards, showToast]
  );

  const handleOpenMultiPack = useCallback(
    (count: 3 | 5 | 10) => {
      if (packPhaseRef.current !== 'pack' && packPhaseRef.current !== 'summary') return;
      const cost = selectedSet.cost * count;
      if (cost > 0 && save.coins < cost) {
        showToast(`Need ${cost} PokéCoins to rip ${count}× ${selectedSet.name} packs!`);
        return;
      }
      const hasLucky = save.ownedUpgrades.includes('lucky_charm');
      const packs = openMultiPack(selectedSet, count, {
        boosted: hasLucky,
        pityCounter: save.pityCounter,
      });
      const flat = packs.flat();
      const freshUids = commitPulledCards(flat, cost, false, count);

      setTab('packs');
      setOpenMode('pack');
      setBoxModeActive(true);
      setBundlePackCount(count);
      setBoxQueue(packs);
      setBoxPackIndex(0);
      setBoxAllCards(flat);
      setPulledCards(packs[0]);
      setNewCardUids(freshUids);
      setRevealIndex(0);
      setPackPhase('ripping');
      stageRef.current?.setPackSet(selectedSet);
      stageRef.current?.setMode('pack');
      stageRef.current?.triggerPackRip(() => {
        setPackPhase('reveal');
        stageRef.current?.showRevealCards(packs[0], 0);
        if (isGodPack(packs[0])) {
          showToast(`GOD PACK IN ${count}× BUNDLE! 10/10 Ultra Rare to Galaxy Secret!`);
        }
      }, count);
      showToast(`Ripping ${count}× ${selectedSet.name} Packs (${flat.length} cards)!`);
    },
    [selectedSet, save.coins, save.ownedUpgrades, save.pityCounter, commitPulledCards, showToast]
  );

  const handleNextBoxPack = useCallback(() => {
    const nextIdx = boxPackIndex + 1;
    if (nextIdx >= boxQueue.length) {
      setPackPhase('summary');
      return;
    }
    const nextPack = boxQueue[nextIdx];
    setBoxPackIndex(nextIdx);
    setPulledCards(nextPack);
    setRevealIndex(0);
    setPackPhase('reveal');
    stageRef.current?.showRevealCards(nextPack, 0);
    if (isGodPack(nextPack)) {
      showToast(`GOD PACK on Pack ${nextIdx + 1}! 10/10 Ultra+ Hits!`);
    }
  }, [boxPackIndex, boxQueue, showToast]);

  const handleAdvanceReveal = useCallback(() => {
    if (packPhaseRef.current !== 'reveal') return;
    const nextIdx = revealIndexRef.current + 1;
    const cards = pulledCardsRef.current;
    if (nextIdx >= cards.length) {
      if (boxModeActive && boxPackIndex + 1 < boxQueue.length) {
        handleNextBoxPack();
      } else {
        setPackPhase('summary');
      }
      return;
    }
    setRevealIndex(nextIdx);
    stageRef.current?.advanceRevealCard(nextIdx, cards);
  }, [boxModeActive, boxPackIndex, boxQueue.length, handleNextBoxPack]);

  const handlePrevReveal = useCallback(() => {
    if (packPhaseRef.current !== 'reveal') return;
    const prevIdx = Math.max(0, revealIndexRef.current - 1);
    setRevealIndex(prevIdx);
    stageRef.current?.advanceRevealCard(prevIdx, pulledCardsRef.current);
  }, []);

  const handleBackToPacks = useCallback(() => {
    setBoxModeActive(false);
    setPackPhase('pack');
    setPulledCards([]);
    stageRef.current?.setPackSet(selectedSet);
    stageRef.current?.setMode(openModeRef.current === 'box' ? 'box' : 'pack');
  }, [selectedSet]);

  const handleInspectCard = useCallback(
    (card: PokemonCard) => {
      soundEngine.playUiClick();
      setReturnTabAfterInspect(tab);
      setInspectedCard(card);
    },
    [tab]
  );

  const handleReplaySummaryCutscene = useCallback(
    (card: PokemonCard, asGodPack: boolean) => {
      soundEngine.playUiClick();
      setReturnTabAfterInspect(tab);
      setInspectedCard(card);
      window.setTimeout(() => {
        stageRef.current?.showInspectCard(card);
        stageRef.current?.replayInspectCutscene(card, asGodPack);
      }, 40);
    },
    [tab]
  );

  const handleCloseInspect = useCallback(() => {
    setInspectedCard(null);
    setTab(returnTabAfterInspect);
    if (returnTabAfterInspect === 'shop') {
      stageRef.current?.setMode('shop');
    } else if (returnTabAfterInspect === 'packs' && packPhaseRef.current === 'reveal') {
      stageRef.current?.showRevealCards(pulledCardsRef.current, revealIndexRef.current);
    } else if (returnTabAfterInspect === 'packs' && packPhaseRef.current === 'pack') {
      stageRef.current?.setPackSet(selectedSet);
      stageRef.current?.setMode(openModeRef.current === 'box' ? 'box' : 'pack');
    }
  }, [returnTabAfterInspect, selectedSet]);

  const handleToggleFavorite = useCallback((uid: string) => {
    soundEngine.playUiClick();
    setSave((prev) => {
      const exists = prev.favoriteUids.includes(uid);
      return {
        ...prev,
        favoriteUids: exists
          ? prev.favoriteUids.filter((id) => id !== uid)
          : [uid, ...prev.favoriteUids],
      };
    });
  }, []);

  const handleSellCard = useCallback(
    (card: PokemonCard, quantity = 1) => {
      const currentCount = save.ownedCounts[card.uid] ?? 0;
      if (currentCount <= 0) return;
      const qtyToSell = Math.min(currentCount, Math.max(1, quantity));
      const unitPrice = getEffectiveSellPrice(card, save.ownedUpgrades, save.gradedCards[card.uid]);
      const refund = unitPrice * qtyToSell;

      setSave((prev) => {
        const prevCnt = prev.ownedCounts[card.uid] ?? 0;
        if (prevCnt <= 0) return prev;
        const actualQty = Math.min(prevCnt, qtyToSell);
        const ownedCounts = { ...prev.ownedCounts };
        const remaining = prevCnt - actualQty;
        if (remaining <= 0) delete ownedCounts[card.uid];
        else ownedCounts[card.uid] = remaining;

        const ownedDex = { ...prev.ownedDex };
        const gradedCards = { ...prev.gradedCards };
        if (remaining <= 0) {
          delete gradedCards[card.uid];
          const stillHasSpecies = Object.keys(ownedCounts).some((u) => {
            const parts = u.split('-');
            return Number(parts[1]) === card.dexId && ownedCounts[u] > 0;
          });
          if (!stillHasSpecies) delete ownedDex[card.dexId];
        }

        const favoriteUids =
          remaining <= 0 ? prev.favoriteUids.filter((id) => id !== card.uid) : prev.favoriteUids;

        const xpRes = applyXpGain(prev.level, prev.xp, actualQty * 6);
        return {
          ...prev,
          coins: prev.coins + getEffectiveSellPrice(card, prev.ownedUpgrades, prev.gradedCards[card.uid]) * actualQty + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          sellsToday: prev.sellsToday + actualQty,
          sellsWeek: prev.sellsWeek + actualQty,
          totalCardsSold: prev.totalCardsSold + actualQty,
          ownedCounts,
          ownedDex,
          gradedCards,
          favoriteUids,
        };
      });

      soundEngine.playReveal(qtyToSell > 1 ? 'Holo Rare' : 'Rare');
      showToast(
        qtyToSell === 1
          ? `Sold ${card.name} for +${refund} PokéCoins!`
          : `Sold ${qtyToSell}× ${card.name} for +${refund} PokéCoins!`
      );
    },
    [save.ownedCounts, save.ownedUpgrades, save.gradedCards, showToast]
  );

  const handleBulkSellBatch = useCallback(
    (items: Array<{ uid: string; qty: number }>, label: string) => {
      if (items.length === 0) return;
      let soldCount = 0;
      let earned = 0;
      const ownedCounts = { ...save.ownedCounts };
      const ownedDex = { ...save.ownedDex };
      const gradedCards = { ...save.gradedCards };
      const removedUids = new Set<string>();
      const affectedDex = new Set<number>();

      for (const item of items) {
        const cur = ownedCounts[item.uid] ?? 0;
        if (cur <= 0) continue;
        const actualQty = Math.min(cur, Math.max(1, item.qty));
        const card = reconstructCardFromUid(item.uid);
        if (!card) continue;
        earned += getEffectiveSellPrice(card, save.ownedUpgrades, gradedCards[item.uid]) * actualQty;
        soldCount += actualQty;
        const remaining = cur - actualQty;
        if (remaining <= 0) {
          delete ownedCounts[item.uid];
          delete gradedCards[item.uid];
          removedUids.add(item.uid);
          affectedDex.add(card.dexId);
        } else {
          ownedCounts[item.uid] = remaining;
        }
      }

      if (soldCount === 0) return;

      for (const dexId of affectedDex) {
        const stillHas = Object.keys(ownedCounts).some((u) => {
          const parts = u.split('-');
          return Number(parts[1]) === dexId && ownedCounts[u] > 0;
        });
        if (!stillHas) delete ownedDex[dexId];
      }

      setSave((prev) => {
        const xpRes = applyXpGain(prev.level, prev.xp, soldCount * 5);
        return {
          ...prev,
          coins: prev.coins + earned + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          sellsToday: prev.sellsToday + soldCount,
          sellsWeek: prev.sellsWeek + soldCount,
          totalCardsSold: prev.totalCardsSold + soldCount,
          ownedCounts,
          ownedDex,
          gradedCards,
          favoriteUids:
            removedUids.size > 0
              ? prev.favoriteUids.filter((id) => !removedUids.has(id))
              : prev.favoriteUids,
        };
      });
      soundEngine.playReveal('Holo Rare');
      showToast(`Sold ${soldCount} ${label} for +${earned} PokéCoins!`);
    },
    [save.ownedCounts, save.ownedDex, save.gradedCards, save.ownedUpgrades, showToast]
  );

  const handleBulkSell = useCallback(() => {
    const items: Array<{ uid: string; qty: number }> = [];
    for (const [uid, count] of Object.entries(save.ownedCounts)) {
      if (count > 1) items.push({ uid, qty: count - 1 });
    }
    handleBulkSellBatch(items, 'duplicate cards');
  }, [save.ownedCounts, handleBulkSellBatch]);

  const handleClaimFreeCoins = useCallback(() => {
    setSave((prev) => ({ ...prev, coins: prev.coins + 500 }));
    soundEngine.playReveal('Holo Rare');
    showToast('Added +500 PokéCoins!');
  }, [showToast]);

  const handleClaimDaily = useCallback(() => {
    const today = getTodayStr();
    if (save.lastDailyClaim === today) return;
    setSave((prev) => ({ ...prev, coins: prev.coins + 600, lastDailyClaim: today }));
    soundEngine.playReveal('Ultra Rare');
    showToast('Daily bonus claimed: +600 PokéCoins!');
  }, [save.lastDailyClaim, showToast]);

  const handleClaimQuest = useCallback(
    (quest: QuestDef) => {
      if (save.claimedQuestIds.includes(quest.id)) return;
      setSave((prev) => {
        if (prev.claimedQuestIds.includes(quest.id)) return prev;
        const xpRes = applyXpGain(prev.level, prev.xp, quest.rewardXp);
        return {
          ...prev,
          coins: prev.coins + quest.rewardCoins + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          claimedQuestIds: [...prev.claimedQuestIds, quest.id],
        };
      });
      soundEngine.playQuestComplete();
      showToast(`Quest claimed: +${quest.rewardCoins}c & +${quest.rewardXp} XP!`);
    },
    [save.claimedQuestIds, showToast]
  );

  const handleClaimAllDailyQuests = useCallback(() => {
    const ready = DAILY_QUESTS.filter(
      (q) => !save.claimedQuestIds.includes(q.id) && getQuestProgress(save, q) >= q.goal
    );
    if (ready.length === 0) return;
    const totalCoins = ready.reduce((s, q) => s + q.rewardCoins, 0);
    const totalXp = ready.reduce((s, q) => s + q.rewardXp, 0);
    setSave((prev) => {
      const xpRes = applyXpGain(prev.level, prev.xp, totalXp);
      const nextIds = new Set(prev.claimedQuestIds);
      for (const q of ready) nextIds.add(q.id);
      return {
        ...prev,
        coins: prev.coins + totalCoins + xpRes.coinBonus,
        level: xpRes.level,
        xp: xpRes.xp,
        claimedQuestIds: Array.from(nextIds),
      };
    });
    soundEngine.playLevelUp();
    showToast(`Claimed ${ready.length} daily quests: +${totalCoins}c & +${totalXp} XP!`);
  }, [save, showToast]);

  const handleClaimWeeklyQuest = useCallback(
    (quest: WeeklyQuestDef) => {
      if (save.claimedWeeklyQuestIds.includes(quest.id)) return;
      setSave((prev) => {
        if (prev.claimedWeeklyQuestIds.includes(quest.id)) return prev;
        const xpRes = applyXpGain(prev.level, prev.xp, quest.rewardXp);
        const sealedPackCounts = { ...prev.sealedPackCounts };
        if (quest.rewardSealedPackSetId) {
          sealedPackCounts[quest.rewardSealedPackSetId] =
            (sealedPackCounts[quest.rewardSealedPackSetId] ?? 0) + 1;
        }
        return {
          ...prev,
          coins: prev.coins + quest.rewardCoins + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          sealedPackCounts,
          claimedWeeklyQuestIds: [...prev.claimedWeeklyQuestIds, quest.id],
        };
      });
      soundEngine.playLevelUp();
      showToast(
        `Weekly claimed: +${quest.rewardCoins}c${
          quest.rewardSealedPackSetId ? ' +1 Sealed Pack!' : '!'
        }`
      );
    },
    [save.claimedWeeklyQuestIds, showToast]
  );

  const handleClaimAchievement = useCallback(
    (ach: AchievementDef) => {
      if (save.claimedAchievementIds.includes(ach.id)) return;
      setSave((prev) => {
        if (prev.claimedAchievementIds.includes(ach.id)) return prev;
        const xpRes = applyXpGain(prev.level, prev.xp, ach.rewardXp);
        return {
          ...prev,
          coins: prev.coins + ach.rewardCoins + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          claimedAchievementIds: [...prev.claimedAchievementIds, ach.id],
        };
      });
      soundEngine.playLevelUp();
      showToast(
        `Trophy unlocked: +${ach.rewardCoins}c${
          ach.unlockTitle ? ` · Title "${ach.unlockTitle}"!` : '!'
        }`
      );
    },
    [save.claimedAchievementIds, showToast]
  );

  const handleClaimStreakDay = useCallback(() => {
    const today = getTodayStr();
    const info = getNextStreakDay(save, today);
    if (!info.canClaim) return;
    const reward = STREAK_REWARDS.find((r) => r.day === info.nextDay) ?? STREAK_REWARDS[0];
    let bonusCard: PokemonCard | null = null;
    if (reward.guaranteedInsanePull) {
      const set = PACK_SETS[PACK_SETS.length - 1];
      const dex = set.chaseDexIds[Math.floor(Math.random() * set.chaseDexIds.length)] ?? 6;
      const rarPool: Rarity[] = ['Rainbow Rare', 'Prismatic Tera', 'Galaxy Secret'];
      bonusCard = buildCardForPokemon(set, dex, rarPool[Math.floor(Math.random() * rarPool.length)]);
    }
    const bonusWasNew = bonusCard ? !save.ownedCounts[bonusCard.uid] : false;
    setSave((prev) => {
      const xpRes = applyXpGain(prev.level, prev.xp, reward.xp);
      const sealedPackCounts = { ...prev.sealedPackCounts };
      if (reward.sealedPackSetId) {
        sealedPackCounts[reward.sealedPackSetId] =
          (sealedPackCounts[reward.sealedPackSetId] ?? 0) + 1;
      }
      const ownedCounts = { ...prev.ownedCounts };
      const ownedDex = { ...prev.ownedDex };
      if (bonusCard) {
        ownedCounts[bonusCard.uid] = (ownedCounts[bonusCard.uid] ?? 0) + 1;
        ownedDex[bonusCard.dexId] = true;
      }
      return {
        ...prev,
        coins: prev.coins + reward.coins + xpRes.coinBonus,
        level: xpRes.level,
        xp: xpRes.xp,
        streakCount: reward.day,
        lastStreakClaimDate: today,
        sealedPackCounts,
        ownedCounts,
        ownedDex,
        insanePulledTotal: prev.insanePulledTotal + (bonusCard ? 1 : 0),
      };
    });
    soundEngine.playLevelUp();
    if (bonusCard) {
      setActiveStation(null);
      setPhoneOpen(false);
      setBoxModeActive(false);
      setPulledCards([bonusCard]);
      setNewCardUids(bonusWasNew ? new Set([bonusCard.uid]) : new Set());
      setRevealIndex(0);
      setTab('packs');
      setPackPhase('reveal');
      stageRef.current?.showRevealCards([bonusCard], 0);
    }
    showToast(
      bonusCard
        ? `Day 7 Streak! +${reward.coins}c & ${bonusCard.name} (${bonusCard.rarity})!`
        : `Day ${reward.day} Streak: +${reward.coins}c${reward.sealedPackSetId ? ' +1 Sealed Pack!' : '!'}`
    );
  }, [save, showToast]);

  const handleBuySealedPack = useCallback(
    (set: PackSet) => {
      if (set.cost <= 0 || save.coins < set.cost) return;
      setSave((prev) => ({
        ...prev,
        coins: prev.coins - set.cost,
        sealedPackCounts: {
          ...prev.sealedPackCounts,
          [set.id]: (prev.sealedPackCounts[set.id] ?? 0) + 1,
        },
      }));
      soundEngine.playPackSelect();
      showToast(`Stashed 1 sealed ${set.name} pack in your Vault!`);
    },
    [save.coins, showToast]
  );

  const handleOpenSealedPack = useCallback(
    (set: PackSet) => {
      const qty = save.sealedPackCounts[set.id] ?? 0;
      if (qty <= 0) return;
      setSave((prev) => {
        const nextCnt = (prev.sealedPackCounts[set.id] ?? 0) - 1;
        const sealedPackCounts = { ...prev.sealedPackCounts };
        if (nextCnt <= 0) delete sealedPackCounts[set.id];
        else sealedPackCounts[set.id] = nextCnt;
        return { ...prev, sealedPackCounts };
      });
      handleOpenPack(set, true);
    },
    [save.sealedPackCounts, handleOpenPack]
  );

  const handleBuyMysteryCapsule = useCallback(
    (capsule: MysteryCapsuleDef) => {
      if (save.coins < capsule.cost) {
        showToast('Not enough PokéCoins for that Mystery Capsule.');
        return;
      }
      const cards = rollMysteryCapsule(capsule);
      const godPack = isGodPack(cards);
      const freshUids = new Set<string>();
      for (const c of cards) {
        if (!save.ownedCounts[c.uid]) freshUids.add(c.uid);
      }
      const insaneHits = cards.filter((c) => isInsaneRarity(c.rarity)).length;
      const hasMembership = save.ownedUpgrades.includes('slab_discount');
      const gradedMap: Record<string, GradedInfo> = {};
      let gem10Hits = 0;
      if (capsule.autoGrade) {
        for (const c of cards) {
          const info = rollGrade(hasMembership);
          gradedMap[c.uid] = info;
          if (info.grade === 10) gem10Hits += 1;
        }
      }

      setSave((prev) => {
        const ownedCounts = { ...prev.ownedCounts };
        const ownedDex = { ...prev.ownedDex };
        const gradedCards = { ...prev.gradedCards };
        for (const c of cards) {
          ownedCounts[c.uid] = (ownedCounts[c.uid] ?? 0) + 1;
          ownedDex[c.dexId] = true;
          if (gradedMap[c.uid]) gradedCards[c.uid] = gradedMap[c.uid];
        }
        const xpRes = applyXpGain(prev.level, prev.xp, 90 + insaneHits * 45 + (godPack ? 150 : 0));
        const pullFeedLog = godPack
          ? [
              {
                id: `gp-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                title: 'GOD PACK CAPSULE!',
                detail: `${capsule.name} dropped 10/10 Ultra Rare to Galaxy Secret hits!`,
                color: '#fde047',
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                kind: 'pull' as const,
              },
              ...prev.pullFeedLog,
            ].slice(0, 14)
          : prev.pullFeedLog;
        return {
          ...prev,
          coins: prev.coins - capsule.cost + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          ownedCounts,
          ownedDex,
          gradedCards,
          insanePulledTotal: prev.insanePulledTotal + insaneHits,
          mysteryOpenedTotal: prev.mysteryOpenedTotal + 1,
          perfectTensTotal: prev.perfectTensTotal + gem10Hits,
          pullFeedLog,
        };
      });

      setActiveStation(null);
      setPhoneOpen(false);
      setBoxModeActive(false);
      setPulledCards(cards);
      setNewCardUids(freshUids);
      setRevealIndex(0);
      setTab('packs');
      setPackPhase('reveal');
      stageRef.current?.showRevealCards(cards, 0, { isGodPack: godPack });
      const firstGrade = gradedMap[cards[0]?.uid];
      showToast(
        godPack
          ? `GOD PACK! ${capsule.name} erupted with 10/10 Ultra+ hits!`
          : firstGrade
          ? `${capsule.name}: ${cards[0].name} graded ${firstGrade.grade === 10 ? 'GEM 10!' : firstGrade.grade}!`
          : `${capsule.name}: Pulled ${cards.length} hit${cards.length > 1 ? 's' : ''}!`
      );
    },
    [save.coins, save.ownedCounts, save.ownedUpgrades, showToast]
  );

  const handleSelectTitle = useCallback(
    (title: string) => {
      soundEngine.playUiClick();
      setSave((prev) => ({ ...prev, selectedTitle: title }));
      showToast(`Title set to "${title}"`);
    },
    [showToast]
  );

  const handleBuyUpgrade = useCallback(
    (upgradeId: string, cost: number, name: string) => {
      if (save.ownedUpgrades.includes(upgradeId) || save.coins < cost) return;
      setSave((prev) => ({
        ...prev,
        coins: prev.coins - cost,
        ownedUpgrades: [...prev.ownedUpgrades, upgradeId],
      }));
      soundEngine.playQuestComplete();
      showToast(`Unlocked ${name}!`);
    },
    [save.ownedUpgrades, save.coins, showToast]
  );

  const handleBuySingle = useCallback(
    (listing: DailySingleListing) => {
      if (save.coins < listing.buyPrice) return;
      const isInsane = isInsaneRarity(listing.card.rarity);
      setSave((prev) => {
        const xpRes = applyXpGain(prev.level, prev.xp, 45);
        return {
          ...prev,
          coins: prev.coins - listing.buyPrice + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          ownedCounts: {
            ...prev.ownedCounts,
            [listing.card.uid]: (prev.ownedCounts[listing.card.uid] ?? 0) + 1,
          },
          ownedDex: { ...prev.ownedDex, [listing.card.dexId]: true },
          insanePulledTotal: prev.insanePulledTotal + (isInsane ? 1 : 0),
        };
      });
      soundEngine.playReveal(listing.card.rarity);
      showToast(`Bought ${listing.card.name} (${listing.card.rarity})!`);
    },
    [save.coins, showToast]
  );

  const handleGradeCard = useCallback(
    (card: PokemonCard, cost: number): GradedInfo | null => {
      if (save.coins < cost || (save.ownedCounts[card.uid] ?? 0) <= 0) return null;
      const info = rollGrade(save.ownedUpgrades.includes('slab_discount'));
      setSave((prev) => {
        const xpRes = applyXpGain(prev.level, prev.xp, info.grade === 10 ? 110 : 50);
        const pullFeedLog =
          info.grade === 10
            ? [
                {
                  id: `gf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                  title: 'GEM MINT 10 Slab!',
                  detail: `Graded ${card.name} (${card.rarity}) a perfect 10!`,
                  color: '#38bdf8',
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                  kind: 'grade' as const,
                },
                ...prev.pullFeedLog,
              ].slice(0, 14)
            : prev.pullFeedLog;
        return {
          ...prev,
          coins: prev.coins - cost + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          gradesToday: prev.gradesToday + 1,
          gradesWeek: prev.gradesWeek + 1,
          perfectTensTotal: prev.perfectTensTotal + (info.grade === 10 ? 1 : 0),
          gradedCards: {
            ...prev.gradedCards,
            [card.uid]: info,
          },
          pullFeedLog,
        };
      });
      soundEngine.playGradeReveal(info.grade);
      showToast(`Graded ${card.name}: ${info.grade === 10 ? 'GEM MINT 10!' : `Grade ${info.grade}`}`);
      return info;
    },
    [save.coins, save.ownedCounts, save.ownedUpgrades, showToast]
  );

  const handleWheelReward = useCallback(
    (reward: WheelReward, isFree: boolean, cost: number) => {
      const today = getTodayStr();
      const mult = save.ownedUpgrades.includes('wheel_pass') ? 2 : 1;
      const coinGain = (reward.coins ?? 0) * mult;
      const xpGain = reward.xp ?? 40;

      let wonCard: PokemonCard | null = null;
      if (reward.freeInsanePull) {
        const set = PACK_SETS[PACK_SETS.length - 1];
        const dex = set.chaseDexIds[Math.floor(Math.random() * set.chaseDexIds.length)] ?? 6;
        const rarPool: Rarity[] = ['Rainbow Rare', 'Prismatic Tera', 'Galaxy Secret'];
        wonCard = buildCardForPokemon(set, dex, rarPool[Math.floor(Math.random() * rarPool.length)]);
      }
      const wonWasNew = wonCard ? !save.ownedCounts[wonCard.uid] : false;

      setSave((prev) => {
        const xpRes = applyXpGain(prev.level, prev.xp, xpGain);
        const ownedCounts = { ...prev.ownedCounts };
        const ownedDex = { ...prev.ownedDex };
        if (wonCard) {
          ownedCounts[wonCard.uid] = (ownedCounts[wonCard.uid] ?? 0) + 1;
          ownedDex[wonCard.dexId] = true;
        }
        return {
          ...prev,
          coins: Math.max(0, prev.coins - cost) + coinGain + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          ownedCounts,
          ownedDex,
          insanePulledTotal: prev.insanePulledTotal + (wonCard ? 1 : 0),
          wheelSpinsTotal: prev.wheelSpinsTotal + 1,
          wheelLastFreeSpin: isFree ? today : prev.wheelLastFreeSpin,
        };
      });

      if (wonCard) {
        setActiveStation(null);
        setBoxModeActive(false);
        setPulledCards([wonCard]);
        setNewCardUids(wonWasNew ? new Set([wonCard.uid]) : new Set());
        setRevealIndex(0);
        setTab('packs');
        setPackPhase('reveal');
        stageRef.current?.showRevealCards([wonCard], 0);
        showToast(`Secret Hit! Won ${wonCard.name} (${wonCard.rarity})!`);
      } else if (reward.freePackSetId) {
        const packSet = PACK_SETS.find((s) => s.id === reward.freePackSetId) ?? PACK_SETS[0];
        soundEngine.playBoxOpen();
        setActiveStation(null);
        handleOpenPack(packSet, true);
      } else {
        soundEngine.playQuestComplete();
        showToast(`Wheel Win: +${coinGain} PokéCoins!`);
      }
    },
    [save.ownedCounts, save.ownedUpgrades, showToast, handleOpenPack]
  );

  const handleExecuteTrade = useCallback(
    (offer: NpcTradeOffer, giveItems: Array<{ uid: string; qty: number }>) => {
      if (save.completedTradeIds.includes(offer.id)) return;
      const isInsane = isInsaneRarity(offer.rewardCard.rarity);
      const rewardWasNew = !save.ownedCounts[offer.rewardCard.uid];
      setSave((prev) => {
        const ownedCounts = { ...prev.ownedCounts };
        const ownedDex = { ...prev.ownedDex };
        const gradedCards = { ...prev.gradedCards };
        const removed = new Set<string>();
        for (const item of giveItems) {
          const cur = ownedCounts[item.uid] ?? 0;
          const rem = cur - item.qty;
          if (rem <= 0) {
            delete ownedCounts[item.uid];
            delete gradedCards[item.uid];
            removed.add(item.uid);
          } else {
            ownedCounts[item.uid] = rem;
          }
        }
        ownedCounts[offer.rewardCard.uid] = (ownedCounts[offer.rewardCard.uid] ?? 0) + 1;
        ownedDex[offer.rewardCard.dexId] = true;
        const xpRes = applyXpGain(prev.level, prev.xp, 100);
        return {
          ...prev,
          coins: prev.coins + offer.rewardCoins + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          ownedCounts,
          ownedDex,
          gradedCards,
          insanePulledTotal: prev.insanePulledTotal + (isInsane ? 1 : 0),
          tradesDoneTotal: prev.tradesDoneTotal + 1,
          completedTradeIds: [...prev.completedTradeIds, offer.id],
          favoriteUids:
            removed.size > 0 ? prev.favoriteUids.filter((id) => !removed.has(id)) : prev.favoriteUids,
        };
      });
      if (isInsane) {
        setActiveStation(null);
        setBoxModeActive(false);
        setPulledCards([offer.rewardCard]);
        setNewCardUids(rewardWasNew ? new Set([offer.rewardCard.uid]) : new Set());
        setRevealIndex(0);
        setTab('packs');
        setPackPhase('reveal');
        stageRef.current?.showRevealCards([offer.rewardCard], 0);
      } else {
        soundEngine.playReveal(offer.rewardCard.rarity);
      }
      showToast(`Traded for ${offer.rewardCard.name} (${offer.rewardCard.rarity})!`);
    },
    [save.completedTradeIds, save.ownedCounts, showToast]
  );

  const makeFeedEntry = (
    title: string,
    detail: string,
    color: string,
    kind: PullFeedEntry['kind']
  ): PullFeedEntry => ({
    id: `fe-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    title,
    detail,
    color,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    kind,
  });

  const handleMarketBuy = useCallback(
    (mover: MarketMover) => {
      if (save.coins < mover.livePrice) {
        showToast('Not enough PokéCoins for that Flash Dip!');
        return;
      }
      setSave((prev) => {
        const xpRes = applyXpGain(prev.level, prev.xp, 35);
        return {
          ...prev,
          coins: prev.coins - mover.livePrice + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          ownedCounts: {
            ...prev.ownedCounts,
            [mover.card.uid]: (prev.ownedCounts[mover.card.uid] ?? 0) + 1,
          },
          ownedDex: { ...prev.ownedDex, [mover.card.dexId]: true },
        };
      });
      soundEngine.playCashRegister();
      showToast(`Bought dip: ${mover.card.name} for ${mover.livePrice}c!`);
    },
    [save.coins, showToast]
  );

  const handleMarketSell = useCallback(
    (mover: MarketMover) => {
      const owned = save.ownedCounts[mover.card.uid] ?? 0;
      if (owned <= 0) return;
      setSave((prev) => {
        const cur = prev.ownedCounts[mover.card.uid] ?? 0;
        if (cur <= 0) return prev;
        const ownedCounts = { ...prev.ownedCounts };
        if (cur - 1 <= 0) delete ownedCounts[mover.card.uid];
        else ownedCounts[mover.card.uid] = cur - 1;
        const xpRes = applyXpGain(prev.level, prev.xp, 30);
        return {
          ...prev,
          coins: prev.coins + mover.livePrice + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          sellsToday: prev.sellsToday + 1,
          sellsWeek: prev.sellsWeek + 1,
          totalCardsSold: prev.totalCardsSold + 1,
          ownedCounts,
        };
      });
      soundEngine.playCashRegister();
      showToast(`Sold surge: ${mover.card.name} for +${mover.livePrice}c!`);
    },
    [save.ownedCounts, showToast]
  );

  const handleAuctionWin = useCallback(
    (card: PokemonCard, price: number, preGraded?: GradedInfo) => {
      setSave((prev) => {
        if (prev.coins < price) return prev;
        const xpRes = applyXpGain(prev.level, prev.xp, 85);
        const gradedCards = { ...prev.gradedCards };
        if (preGraded) gradedCards[card.uid] = preGraded;
        const entry = makeFeedEntry(
          'Auction Win',
          `Won ${card.name} (${card.rarity}${preGraded ? ` · Grade ${preGraded.grade}` : ''}) for ${price}c!`,
          '#fbbf24',
          'auction'
        );
        return {
          ...prev,
          coins: prev.coins - price + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          auctionWins: prev.auctionWins + 1,
          ownedCounts: {
            ...prev.ownedCounts,
            [card.uid]: (prev.ownedCounts[card.uid] ?? 0) + 1,
          },
          ownedDex: { ...prev.ownedDex, [card.dexId]: true },
          gradedCards,
          pullFeedLog: [entry, ...prev.pullFeedLog].slice(0, 14),
        };
      });
      soundEngine.playJackpot();
      showToast(`Auction won! ${card.name} added to your Binder!`);
    },
    [showToast]
  );

  const handleArcadeReward = useCallback(
    (coinsDelta: number, xpGain: number, label: string, freePackSetId?: string) => {
      setSave((prev) => {
        const xpRes = applyXpGain(prev.level, prev.xp, xpGain);
        const sealedPackCounts = { ...prev.sealedPackCounts };
        if (freePackSetId) {
          sealedPackCounts[freePackSetId] = (sealedPackCounts[freePackSetId] ?? 0) + 1;
        }
        const isWin = coinsDelta > 0 || Boolean(freePackSetId);
        const pullFeedLog =
          coinsDelta >= 350 || freePackSetId
            ? [makeFeedEntry('Arcade Jackpot', label, '#f472b6', 'arcade'), ...prev.pullFeedLog].slice(0, 14)
            : prev.pullFeedLog;
        return {
          ...prev,
          coins: Math.max(0, prev.coins + coinsDelta) + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          arcadeWins: prev.arcadeWins + (isWin ? 1 : 0),
          sealedPackCounts,
          pullFeedLog,
        };
      });
      if (coinsDelta > 0 || freePackSetId) showToast(label);
    },
    [showToast]
  );

  const handleBankAction = useCallback(
    (kind: 'deposit' | 'withdraw' | 'interest', amount = 0) => {
      const today = getTodayStr();
      if (kind === 'deposit') {
        if (save.coins < amount) return;
        setSave((prev) => ({
          ...prev,
          coins: prev.coins - amount,
          bankBalance: prev.bankBalance + amount,
        }));
        soundEngine.playCashRegister();
        showToast(`Deposited ${amount}c into PokéBank!`);
      } else if (kind === 'withdraw') {
        if (save.bankBalance < amount) return;
        setSave((prev) => ({
          ...prev,
          coins: prev.coins + amount,
          bankBalance: prev.bankBalance - amount,
        }));
        soundEngine.playCashRegister();
        showToast(`Withdrew ${amount}c from PokéBank!`);
      } else if (kind === 'interest') {
        if (save.bankBalance <= 0 || save.lastBankInterestDate === today) return;
        const interest = Math.round(save.bankBalance * 0.12);
        setSave((prev) => ({
          ...prev,
          bankBalance: prev.bankBalance + interest,
          lastBankInterestDate: today,
        }));
        soundEngine.playJackpot();
        showToast(`Collected +${interest}c daily PokéBank interest!`);
      }
    },
    [save.coins, save.bankBalance, save.lastBankInterestDate, showToast]
  );

  const handleClaimNpcText = useCallback(
    (msg: NpcTextMessage) => {
      if (save.claimedTextIds.includes(msg.id)) return;
      if (msg.kind === 'deal_buy' && save.coins < (msg.costCoins ?? 0)) return;
      setSave((prev) => {
        if (prev.claimedTextIds.includes(msg.id)) return prev;
        const xpRes = applyXpGain(prev.level, prev.xp, msg.rewardXp);
        const sealedPackCounts = { ...prev.sealedPackCounts };
        if (msg.sealedPackSetId) {
          sealedPackCounts[msg.sealedPackSetId] = (sealedPackCounts[msg.sealedPackSetId] ?? 0) + 1;
        }
        return {
          ...prev,
          coins: prev.coins - (msg.costCoins ?? 0) + msg.rewardCoins + xpRes.coinBonus,
          level: xpRes.level,
          xp: xpRes.xp,
          sealedPackCounts,
          claimedTextIds: [...prev.claimedTextIds, msg.id],
        };
      });
      soundEngine.playQuestComplete();
      showToast(
        msg.kind === 'deal_buy'
          ? 'Express sealed pack delivered to your Vault!'
          : `Claimed gift from ${msg.sender}: +${msg.rewardCoins}c!`
      );
    },
    [save.claimedTextIds, save.coins, showToast]
  );

  const handleLikeFeedPost = useCallback((postId: string) => {
    setSave((prev) => {
      if (prev.likedFeedIds.includes(postId)) return prev;
      const xpRes = applyXpGain(prev.level, prev.xp, 20);
      return {
        ...prev,
        coins: prev.coins + xpRes.coinBonus,
        level: xpRes.level,
        xp: xpRes.xp,
        likedFeedIds: [...prev.likedFeedIds, postId],
      };
    });
    soundEngine.playUiClick();
  }, []);

  const handlePhoneTeleportStation = useCallback((stationId: ShopStationId) => {
    setInspectedCard(null);
    setActiveStation(null);
    setTab('shop');
    window.setTimeout(() => {
      stageRef.current?.walkToShopStation(stationId, true);
    }, 60);
  }, []);

  const handleChangeQuality = useCallback(
    (mode: QualityMode) => {
      setSave((prev) => ({ ...prev, qualityMode: mode }));
      stageRef.current?.setQualityMode(mode);
      showToast(
        mode === 'eco'
          ? 'Eco Mode: smooth battery-saving 3D for phones.'
          : mode === 'high'
          ? 'High Quality: crisp shadows & full sharpness.'
          : 'Auto Quality: balanced sharpness & smooth FPS.'
      );
    },
    [showToast]
  );

  const startNewBattle = useCallback(
    (gymOverride?: GymLeaderDef) => {
      const targetGym = gymOverride ?? selectedGym;
      const b = createInitialBattleState(ownedBattleCards, targetGym);
      setLastBattleWin(null);
      setBattle(b);
      stageRef.current?.setMode('battle');
      stageRef.current?.syncBattleState(b);
    },
    [ownedBattleCards, selectedGym]
  );

  const handleSelectGym = useCallback(
    (gym: GymLeaderDef) => {
      soundEngine.playUiClick();
      setSelectedGym(gym);
      startNewBattle(gym);
    },
    [startNewBattle]
  );

  const handleTabChange = useCallback(
    (next: Tab) => {
      soundEngine.playUiClick();
      setInspectedCard(null);
      setActiveStation(null);
      setTab(next);
      if (next === 'shop') {
        setSave((prev) => (prev.shopVisited ? prev : { ...prev, shopVisited: true }));
      }
      if (next === 'battle' && !battle) {
        setBattle(createInitialBattleState(ownedBattleCards, selectedGym));
      }
      if (next === 'packs' && packPhase === 'pack') {
        stageRef.current?.setPackSet(selectedSet);
      }
    },
    [battle, ownedBattleCards, packPhase, selectedSet, selectedGym]
  );

  const handleShopStationInteract = useCallback(
    (id: ShopStationId) => {
      soundEngine.playUiClick();
      if (id === 'arena') {
        handleTabChange('battle');
        return;
      }
      if (id === 'quests') {
        handleTabChange('quests');
        return;
      }
      if (id === 'vault') {
        handleTabChange('sets');
        return;
      }
      setActiveStation(id);
    },
    [handleTabChange]
  );

  handleOpenPackRef.current = () => handleOpenPack();
  handleOpenBoxRef.current = () => handleOpenBox();
  handleAdvanceRevealRef.current = handleAdvanceReveal;
  handleShopStationInteractRef.current = handleShopStationInteract;

  const handleBattleAttack = useCallback(
    (atkIdx: number) => {
      if (!battle || battle.phase !== 'playerTurn' || !battle.playerActive) return;
      soundEngine.playAttack(battle.playerActive.card.type);
      const afterPlayer = performPlayerAttack(battle, atkIdx);
      setBattle(afterPlayer);
      stageRef.current?.syncBattleState(afterPlayer);
      if (afterPlayer.phase === 'victory') {
        soundEngine.playVictory();
        const isFirstClear = !save.gymClearedIds.includes(selectedGym.id);
        const totalWinCoins =
          selectedGym.rewardCoins + (isFirstClear ? selectedGym.firstClearBonus : 0);
        setLastBattleWin({ coins: totalWinCoins, firstClear: isFirstClear });
        setSave((prev) => {
          const alreadyCleared = prev.gymClearedIds.includes(selectedGym.id);
          const xpRes = applyXpGain(prev.level, prev.xp, selectedGym.rewardXp);
          const pullFeedLog = [
            {
              id: `bf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
              title: alreadyCleared ? `Defeated ${selectedGym.name}` : `Earned ${selectedGym.badgeName}!`,
              detail: `Won +${selectedGym.rewardCoins + (alreadyCleared ? 0 : selectedGym.firstClearBonus)}c in the Battle Stadium!`,
              color: selectedGym.accentColor,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              kind: 'gym' as const,
            },
            ...prev.pullFeedLog,
          ].slice(0, 14);
          return {
            ...prev,
            coins: prev.coins + selectedGym.rewardCoins + (alreadyCleared ? 0 : selectedGym.firstClearBonus) + xpRes.coinBonus,
            level: xpRes.level,
            xp: xpRes.xp,
            battleWins: prev.battleWins + 1,
            battlesToday: prev.battlesToday + 1,
            battlesWeek: prev.battlesWeek + 1,
            gymClearedIds: alreadyCleared
              ? prev.gymClearedIds
              : [...prev.gymClearedIds, selectedGym.id],
            pullFeedLog,
          };
        });
        showToast(
          isFirstClear
            ? `Earned ${selectedGym.badgeName}! +${totalWinCoins} PokéCoins!`
            : `Defeated ${selectedGym.name}! +${totalWinCoins} PokéCoins!`
        );
      }
    },
    [battle, save.gymClearedIds, selectedGym, showToast]
  );

  useEffect(() => {
    if (!battle || battle.phase !== 'enemyTurn') return;
    const timer = window.setTimeout(() => {
      const next = performEnemyTurn(battle);
      if (next.lastHit) soundEngine.playAttack(next.lastHit.element);
      setBattle(next);
      stageRef.current?.syncBattleState(next);
      if (next.phase === 'defeat') {
        soundEngine.playDefeat();
        setSave((prev) => ({
          ...prev,
          battleLosses: prev.battleLosses + 1,
          battlesToday: prev.battlesToday + 1,
          battlesWeek: prev.battlesWeek + 1,
        }));
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [battle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key.toLowerCase() === 'p') {
        setPhoneOpen((v) => {
          if (!v) soundEngine.playPhoneOpen();
          return !v;
        });
        return;
      }
      if (phoneOpen) {
        if (e.key === 'Escape') setPhoneOpen(false);
        return;
      }
      if (inspectedCard) {
        if (cutsceneState.active) {
          if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape' || e.key === 'ArrowRight') {
            e.preventDefault();
            stageRef.current?.skipCutscene();
          }
          return;
        }
        if (e.key === 'Escape') handleCloseInspect();
        if (e.key.toLowerCase() === 'f') stageRef.current?.toggleInspectFlip();
        return;
      }
      if (activeStation && e.key === 'Escape') {
        setActiveStation(null);
        return;
      }
      if (tab === 'packs' && packPhase === 'pack') {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const idx = PACK_SETS.findIndex((s) => s.id === selectedSet.id);
          handleSelectSet(PACK_SETS[(idx + 1) % PACK_SETS.length]);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const idx = PACK_SETS.findIndex((s) => s.id === selectedSet.id);
          handleSelectSet(PACK_SETS[(idx - 1 + PACK_SETS.length) % PACK_SETS.length]);
        }
        return;
      }
      if (tab === 'packs' && packPhase === 'reveal') {
        if (cutsceneState.active) {
          if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape' || e.key === 'ArrowRight') {
            e.preventDefault();
            stageRef.current?.skipCutscene();
          }
          return;
        }
        if (e.key === 'ArrowRight' || e.key === ' ') {
          e.preventDefault();
          handleAdvanceReveal();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handlePrevReveal();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phoneOpen, inspectedCard, activeStation, tab, packPhase, selectedSet.id, cutsceneState.active, handleSelectSet, handleCloseInspect, handleAdvanceReveal, handlePrevReveal]);

  const todayStr = getTodayStr();
  const questClaimCount = useMemo(
    () => getClaimableQuestSummary(save, todayStr).total,
    [save, todayStr]
  );
  const phoneAlertsCount = useMemo(() => {
    const unread = getDailyNpcTexts(todayStr).filter((m) => !save.claimedTextIds.includes(m.id)).length;
    const bankReady = save.bankBalance > 0 && save.lastBankInterestDate !== todayStr ? 1 : 0;
    return unread + bankReady;
  }, [todayStr, save.claimedTextIds, save.bankBalance, save.lastBankInterestDate]);

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#090d16] select-none">
      <div ref={canvasMountRef} className="absolute inset-0 z-0" />

      {/* Top Bar Contract: 3 clean single-row zones */}
      <header className="safe-top absolute top-0 left-0 right-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 sm:gap-8 bg-[#090d16]/90 border-b border-white/10">
        <button
          type="button"
          onClick={() => handleTabChange('shop')}
          className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          PokéVault 3D
        </button>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
          {(
            [
              ['shop', '3D Shop'],
              ['packs', 'Packs'],
              ['quests', 'Quests'],
              ['binder', 'Binder'],
              ['battle', 'Battle'],
              ['sets', 'Vault'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => handleTabChange(id)}
              className={`relative inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                tab === id
                  ? 'border-amber-400 text-white'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              <span>{label}</span>
              {id === 'quests' && questClaimCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-mono font-bold tabular-nums">
                  {questClaimCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playPhoneOpen();
              setPhoneOpen(true);
            }}
            className="relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 h-9 rounded-lg bg-cyan-400/18 hover:bg-cyan-400/30 border border-cyan-400/45 text-xs font-display font-bold text-cyan-200 transition-colors"
            title="Open PokéPhone (P)"
          >
            <Smartphone className="w-4 h-4" />
            <span className="hidden sm:inline">Phone</span>
            {phoneAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-0.5 rounded-full bg-red-500 text-white text-[9px] font-mono font-bold flex items-center justify-center">
                {phoneAlertsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={handleCycleBgm}
            className={`inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 h-9 rounded-lg border text-[11px] font-display font-bold transition-colors shrink-0 ${
              save.soundEnabled && save.bgmEnabled
                ? 'bg-fuchsia-500/18 hover:bg-fuchsia-500/28 border-fuchsia-400/45 text-fuchsia-200'
                : 'bg-white/8 hover:bg-white/14 border-transparent text-slate-400'
            }`}
            title="Switch background song (Mix / MONTAGEM GPT / SETHRON Slowed / Off)"
            aria-label="Switch background music"
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden lg:inline whitespace-nowrap">
              {!save.soundEnabled || !save.bgmEnabled
                ? 'BGM Off'
                : save.bgmTrack === 'mix'
                ? 'Mix'
                : save.bgmTrack === 'gpt'
                ? 'GPT'
                : 'Sethron'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSave((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/8 hover:bg-white/14 text-slate-200 transition-colors"
            aria-label={save.soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {save.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => handleTabChange('sets')}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-mono font-bold text-slate-950 tabular-nums whitespace-nowrap shrink-0 min-h-[36px]"
          >
            {save.coins}c
          </button>
        </div>
      </header>

      {/* Walkable 3D Card Shop World HUD */}
      {!inspectedCard && tab === 'shop' && !activeStation && (
        <ShopWorldView
          level={save.level}
          xp={save.xp}
          selectedTitle={save.selectedTitle}
          nearStationId={nearStationId}
          playerPose={shopPose}
          qualityMode={save.qualityMode}
          onChangeQuality={handleChangeQuality}
          onMoveInput={(x, y) => stageRef.current?.setShopMoveInput(x, y)}
          onInteractStation={handleShopStationInteract}
          onWalkToStation={(id) => stageRef.current?.walkToShopStation(id, true)}
          onGoOutside={() => stageRef.current?.teleportToCityPlaza()}
          onEnterShop={() => stageRef.current?.resetShopCamera()}
          onResetCamera={() => stageRef.current?.resetShopCamera()}
        />
      )}

      {/* Shop Station Bottom Sheet */}
      {!inspectedCard && tab === 'shop' && activeStation && (
        <ShopStationSheets
          stationId={activeStation}
          save={save}
          todayStr={todayStr}
          onClose={() => setActiveStation(null)}
          onChoosePack={(set, mode) => {
            setSelectedSet(set);
            setOpenMode(mode);
            setBoxModeActive(false);
            setPackPhase('pack');
            stageRef.current?.setPackSet(set);
            stageRef.current?.setMode(mode === 'box' ? 'box' : 'pack');
            setTab('packs');
          }}
          onBuyDiscountBox={(set, price) => handleOpenBox(set, price)}
          onBuyUpgrade={handleBuyUpgrade}
          onBuySingle={handleBuySingle}
          onSellCard={handleSellCard}
          onGradeCard={handleGradeCard}
          onWheelSpinStart={() => {
            soundEngine.playWheelTick();
            stageRef.current?.triggerShopWheelSpin();
          }}
          onWheelReward={handleWheelReward}
          onExecuteTrade={handleExecuteTrade}
          onBuyMysteryCapsule={handleBuyMysteryCapsule}
          onInspectCard={handleInspectCard}
        />
      )}

      {!inspectedCard && tab === 'packs' && (
        <PackStageView
          selectedSet={selectedSet}
          onSelectSet={handleSelectSet}
          openMode={openMode}
          onChangeOpenMode={handleChangeOpenMode}
          phase={packPhase}
          pulledCards={pulledCards}
          boxModeActive={boxModeActive}
          boxPackIndex={boxPackIndex}
          boxPackTotal={boxQueue.length}
          boxAllCards={boxAllCards}
          bundlePackCount={bundlePackCount}
          revealIndex={revealIndex}
          newCardUids={newCardUids}
          coins={save.coins}
          ownedCounts={save.ownedCounts}
          pityCounter={save.pityCounter}
          onOpenPack={() => handleOpenPack()}
          onOpenMultiPack={handleOpenMultiPack}
          onOpenBox={() => handleOpenBox()}
          onAdvanceReveal={handleAdvanceReveal}
          onPrevReveal={handlePrevReveal}
          onSkipToSummary={() => setPackPhase('summary')}
          onRipRemainingBox={() => setPackPhase('summary')}
          onNextBoxPack={handleNextBoxPack}
          onBackToPacks={handleBackToPacks}
          onInspectCard={handleInspectCard}
          onSellCard={handleSellCard}
          onBulkSellBatch={handleBulkSellBatch}
          onClaimFreeCoins={handleClaimFreeCoins}
          cutsceneState={cutsceneState}
          onSkipCutscene={() => stageRef.current?.skipCutscene()}
          onReplayCutscene={handleReplaySummaryCutscene}
        />
      )}

      {!inspectedCard && tab === 'quests' && (
        <QuestsHubView
          save={save}
          todayStr={todayStr}
          onClaimDailyQuest={handleClaimQuest}
          onClaimAllDailyQuests={handleClaimAllDailyQuests}
          onClaimWeeklyQuest={handleClaimWeeklyQuest}
          onClaimAchievement={handleClaimAchievement}
          onClaimStreakDay={handleClaimStreakDay}
          onOpenPacks={() => handleTabChange('packs')}
          onOpenBattle={() => handleTabChange('battle')}
        />
      )}

      {!inspectedCard && tab === 'binder' && (
        <BinderView
          save={save}
          initialMode={binderViewMode}
          onModeChange={setBinderViewMode}
          onInspectCard={handleInspectCard}
          onSellCard={handleSellCard}
          onBulkSellBatch={handleBulkSellBatch}
        />
      )}

      {!inspectedCard && tab === 'battle' && battle && (
        <BattleView
          battle={battle}
          selectedGym={selectedGym}
          gymClearedIds={save.gymClearedIds}
          lastWinCoins={lastBattleWin?.coins ?? null}
          lastWinFirstClear={lastBattleWin?.firstClear ?? false}
          onSelectGym={handleSelectGym}
          onAttachEnergy={() => setBattle((prev) => (prev ? attachEnergyToPlayerActive(prev) : prev))}
          onAttack={handleBattleAttack}
          onPlayBench={(uid) => setBattle((prev) => (prev ? playCardToBench(prev, uid) : prev))}
          onSwapBench={(id) => setBattle((prev) => (prev ? swapWithBench(prev, id) : prev))}
          onRestart={() => startNewBattle()}
        />
      )}

      {!inspectedCard && tab === 'sets' && (
        <SetsShopView
          save={save}
          todayStr={todayStr}
          onChoosePack={(set, mode) => {
            setSelectedSet(set);
            setOpenMode(mode);
            setBoxModeActive(false);
            setPackPhase('pack');
            stageRef.current?.setPackSet(set);
            stageRef.current?.setMode(mode === 'box' ? 'box' : 'pack');
            setTab('packs');
          }}
          onBuySealedPack={handleBuySealedPack}
          onOpenSealedPack={handleOpenSealedPack}
          onBuyMysteryCapsule={handleBuyMysteryCapsule}
          onSelectTitle={handleSelectTitle}
          onClaimDaily={handleClaimDaily}
          onOpenQuests={() => handleTabChange('quests')}
          onBulkSell={handleBulkSell}
          onOpenSellView={() => {
            setBinderViewMode('owned');
            setTab('binder');
          }}
          onOpenShop={() => handleTabChange('shop')}
          onChangeQuality={handleChangeQuality}
          onInspectCard={handleInspectCard}
        />
      )}

      {inspectedCard && (
        <>
          <CardInspectModal
            card={inspectedCard}
            ownedCount={save.ownedCounts[inspectedCard.uid] ?? 0}
            graded={save.gradedCards[inspectedCard.uid]}
            ownedUpgrades={save.ownedUpgrades}
            isFavorite={save.favoriteUids.includes(inspectedCard.uid)}
            cutsceneActive={cutsceneState.active}
            onToggleFavorite={handleToggleFavorite}
            onFlip={() => stageRef.current?.toggleInspectFlip()}
            onPlayCutscene={(asGodPack) =>
              stageRef.current?.replayInspectCutscene(inspectedCard, asGodPack)
            }
            onClose={handleCloseInspect}
            onSellCard={handleSellCard}
          />
          {cutsceneState.active && cutsceneState.card && (
            <CutsceneOverlay
              cutsceneState={cutsceneState}
              subtitle={`3D Showcase · ${inspectedCard.setName}`}
              onSkip={() => stageRef.current?.skipCutscene()}
            />
          )}
        </>
      )}

      {phoneOpen && (
        <PokePhoneModal
          save={save}
          todayStr={todayStr}
          onClose={() => setPhoneOpen(false)}
          onMarketBuy={handleMarketBuy}
          onMarketSell={handleMarketSell}
          onAuctionWin={handleAuctionWin}
          onArcadeReward={handleArcadeReward}
          onBankAction={handleBankAction}
          onClaimNpcText={handleClaimNpcText}
          onLikeFeedPost={handleLikeFeedPost}
          onTeleportStation={handlePhoneTeleportStation}
          onOpenQuestsTab={() => handleTabChange('quests')}
          onInspectCard={(card) => {
            setPhoneOpen(false);
            handleInspectCard(card);
          }}
        />
      )}

      {/* Mobile Bottom Nav (6 ergonomic thumb-friendly tabs) */}
      <nav className="safe-bottom md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-[#090d16]/94 border-t border-white/10 grid grid-cols-6">
        {(
          [
            ['shop', 'Shop', Compass],
            ['packs', 'Packs', Package],
            ['quests', 'Quests', Flame],
            ['binder', 'Binder', BookOpen],
            ['battle', 'Battle', Swords],
            ['sets', 'Vault', Layers],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => handleTabChange(id)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-medium transition-colors min-h-[46px] ${
              tab === id ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
            {id === 'quests' && questClaimCount > 0 && (
              <span className="absolute top-1.5 right-2 inline-flex items-center justify-center min-w-[15px] h-[15px] px-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-mono font-bold tabular-nums">
                {questClaimCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      {toast && (
        <div className="pointer-events-none fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#141d2e] border border-amber-400/50 text-xs font-medium text-white shadow-xl whitespace-nowrap max-w-[92vw] truncate">
          {toast}
        </div>
      )}
    </div>
  );
}
