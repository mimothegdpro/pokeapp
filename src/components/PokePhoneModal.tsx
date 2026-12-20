import {
  ArrowLeft,
  BatteryCharging,
  Check,
  Coins,
  Flame,
  Gamepad2,
  Gavel,
  Heart,
  Landmark,
  MapPin,
  MessageSquare,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Ticket,
  TrendingDown,
  TrendingUp,
  Wifi,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getClaimableQuestSummary } from '../data/megaData';
import {
  AuctionLot,
  generateAuctionLots,
  getDailyNpcTexts,
  getMarketMovers,
  getRivalFeedPosts,
  MarketMover,
  MEMORY_POKEMON,
  NpcTextMessage,
  rollScratchTicket,
  ScratchResult,
} from '../data/phoneData';
import { getRarityColor, PACK_SETS } from '../data/sets';
import { getGradeColor, getGradeLabel, SHOP_STATIONS } from '../data/shopData';
import { GradedInfo, PokemonCard, SaveData, ShopStationId } from '../data/types';
import { soundEngine } from '../engine/audio';
import { CardThumbnail } from './CardThumbnail';

type PhoneAppId = 'home' | 'market' | 'auction' | 'arcade' | 'feed' | 'maps' | 'bank' | 'texts' | 'quests';

interface PokePhoneModalProps {
  save: SaveData;
  todayStr: string;
  onClose: () => void;
  onMarketBuy: (mover: MarketMover) => void;
  onMarketSell: (mover: MarketMover) => void;
  onAuctionWin: (card: PokemonCard, price: number, preGraded?: GradedInfo) => void;
  onArcadeReward: (coinsDelta: number, xpGain: number, label: string, freePackSetId?: string) => void;
  onBankAction: (kind: 'deposit' | 'withdraw' | 'interest', amount?: number) => void;
  onClaimNpcText: (msg: NpcTextMessage) => void;
  onLikeFeedPost: (postId: string) => void;
  onTeleportStation: (stationId: ShopStationId) => void;
  onOpenQuestsTab: () => void;
  onInspectCard: (card: PokemonCard) => void;
}

export function PokePhoneModal({
  save,
  todayStr,
  onClose,
  onMarketBuy,
  onMarketSell,
  onAuctionWin,
  onArcadeReward,
  onBankAction,
  onClaimNpcText,
  onLikeFeedPost,
  onTeleportStation,
  onOpenQuestsTab,
  onInspectCard,
}: PokePhoneModalProps) {
  const [app, setApp] = useState<PhoneAppId>('home');
  const [nowClock, setNowClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  // Market refresh seed
  const [marketTick, setMarketTick] = useState(0);
  const marketMovers = useMemo(
    () => getMarketMovers(`${todayStr}-${marketTick}`),
    [todayStr, marketTick]
  );

  // Auction house state
  const [auctionSeed, setAuctionSeed] = useState(() => Math.floor(Date.now() / 60000));
  const lots = useMemo(() => generateAuctionLots(auctionSeed), [auctionSeed]);
  const [lotBids, setLotBids] = useState<Record<string, { amount: number; bidder: string; timer: number; closed?: boolean }>>({});

  useEffect(() => {
    const init: Record<string, { amount: number; bidder: string; timer: number; closed?: boolean }> = {};
    for (const lot of lots) {
      init[lot.id] = { amount: lot.startBid, bidder: 'Opening Bid', timer: lot.durationSec };
    }
    setLotBids(init);
  }, [lots]);

  // Auction live countdown & AI rival bids
  useEffect(() => {
    if (app !== 'auction') return;
    const id = window.setInterval(() => {
      setLotBids((prev) => {
        const next = { ...prev };
        let changed = false;
        for (const lot of lots) {
          const cur = next[lot.id];
          if (!cur || cur.closed) continue;
          const nt = Math.max(0, cur.timer - 1);
          changed = true;
          let amount = cur.amount;
          let bidder = cur.bidder;
          if (nt > 0 && bidder === 'You' && nt % 6 === 0 && amount < lot.aiMaxBid && Math.random() > 0.38) {
            amount = Math.min(lot.buyoutPrice - 20, amount + 40 + Math.floor(Math.random() * 40));
            bidder = lot.rivalName;
          }
          if (nt === 0) {
            next[lot.id] = { amount, bidder, timer: 0, closed: true };
            if (bidder === 'You') {
              window.setTimeout(() => {
                onAuctionWin(lot.card, amount, lot.preGraded);
              }, 0);
            }
          } else {
            next[lot.id] = { amount, bidder, timer: nt };
          }
        }
        return changed ? next : prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [app, lots, onAuctionWin]);

  // Live clock
  useEffect(() => {
    const t = window.setInterval(() => {
      setNowClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 20000);
    return () => window.clearInterval(t);
  }, []);

  // Arcade state
  const [arcadeGame, setArcadeGame] = useState<'menu' | 'flip' | 'memory' | 'scratch'>('menu');
  // 1. Coin Flip High-Low streak
  const [flipBet, setFlipBet] = useState(100);
  const [flipStreak, setFlipStreak] = useState(0);
  const [flipStatus, setFlipStatus] = useState('Pick Heads or Tails to double your pot!');
  // 2. Memory Match (6 pairs)
  const [memDeck, setMemDeck] = useState<Array<{ key: string; id: number; name: string; color: string; matched: boolean }>>([]);
  const [memOpen, setMemOpen] = useState<number[]>([]);
  const [memMoves, setMemMoves] = useState(0);
  const [memWon, setMemWon] = useState(false);
  // 3. Scratch Ticket
  const [scratch, setScratch] = useState<ScratchResult | null>(null);
  const [scratchedIdx, setScratchedIdx] = useState<number[]>([]);
  const [scratchClaimed, setScratchClaimed] = useState(false);

  const npcTexts = useMemo(() => getDailyNpcTexts(todayStr), [todayStr]);
  const rivalPosts = useMemo(() => getRivalFeedPosts(todayStr), [todayStr]);
  const questCount = getClaimableQuestSummary(save, todayStr).total;
  const unreadTexts = npcTexts.filter((t) => !save.claimedTextIds.includes(t.id)).length;
  const canClaimInterest = save.bankBalance > 0 && save.lastBankInterestDate !== todayStr;
  const interestPreview = Math.max(0, Math.round(save.bankBalance * 0.12));

  const openApp = (id: PhoneAppId) => {
    soundEngine.playUiClick();
    setApp(id);
    if (id === 'arcade') setArcadeGame('menu');
  };

  const handlePlaceBid = (lot: AuctionLot) => {
    const cur = lotBids[lot.id];
    if (!cur || cur.closed) return;
    const bidAmt = cur.amount + 50;
    if (save.coins < bidAmt || bidAmt >= lot.buyoutPrice) return;
    soundEngine.playBidTick();
    setLotBids((prev) => ({
      ...prev,
      [lot.id]: { ...prev[lot.id], amount: bidAmt, bidder: 'You', timer: Math.max(prev[lot.id].timer, 12) },
    }));
  };

  const handleBuyout = (lot: AuctionLot) => {
    const cur = lotBids[lot.id];
    if (!cur || cur.closed || save.coins < lot.buyoutPrice) return;
    setLotBids((prev) => ({
      ...prev,
      [lot.id]: { ...prev[lot.id], amount: lot.buyoutPrice, bidder: 'You', timer: 0, closed: true },
    }));
    onAuctionWin(lot.card, lot.buyoutPrice, lot.preGraded);
  };

  // Coin Flip handler
  const handleCoinFlip = (pick: 'heads' | 'tails') => {
    if (flipStreak === 0 && save.coins < flipBet) {
      setFlipStatus('Not enough coins for that bet!');
      return;
    }
    const win = Math.random() < 0.54;
    const landed = win ? pick : pick === 'heads' ? 'tails' : 'heads';
    if (win) {
      const nextStreak = flipStreak + 1;
      soundEngine.playQuestComplete();
      if (nextStreak >= 4) {
        const jackpot = flipBet * 6;
        setFlipStreak(0);
        setFlipStatus(`4× WIN (${landed.toUpperCase()})! Cashed out +${jackpot}c!`);
        onArcadeReward(jackpot, 95, `Coin Flip 4× Streak (+${jackpot}c)`);
      } else {
        setFlipStreak(nextStreak);
        setFlipStatus(`Landed ${landed.toUpperCase()}! Pot is now ${flipBet * (nextStreak + 1)}c — go again or Cash Out!`);
      }
    } else {
      soundEngine.playDefeat();
      const loss = flipStreak === 0 ? -flipBet : -flipBet;
      setFlipStreak(0);
      setFlipStatus(`Landed ${landed.toUpperCase()}! Better luck next flip.`);
      onArcadeReward(loss, 12, 'Coin Flip');
    }
  };

  const handleCashOutFlip = () => {
    if (flipStreak <= 0) return;
    const mult = flipStreak === 1 ? 1.8 : flipStreak === 2 ? 3.2 : 4.6;
    const gain = Math.round(flipBet * mult);
    soundEngine.playCashRegister();
    setFlipStatus(`Cashed out ${gain}c from your ${flipStreak}× streak!`);
    setFlipStreak(0);
    onArcadeReward(gain, 40 * flipStreak, `Coin Flip Cashout (+${gain}c)`);
  };

  // Memory Match setup
  const startMemory = () => {
    soundEngine.playUiClick();
    const pairs = [...MEMORY_POKEMON, ...MEMORY_POKEMON].map((p, idx) => ({
      key: `${p.id}-${idx}`,
      id: p.id,
      name: p.name,
      color: p.color,
      matched: false,
    }));
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pairs[i];
      pairs[i] = pairs[j];
      pairs[j] = tmp;
    }
    setMemDeck(pairs);
    setMemOpen([]);
    setMemMoves(0);
    setMemWon(false);
    setArcadeGame('memory');
  };

  const handleMemFlip = (idx: number) => {
    if (memWon || memOpen.length >= 2 || memOpen.includes(idx) || memDeck[idx]?.matched) return;
    soundEngine.playCardFlip();
    const nextOpen = [...memOpen, idx];
    setMemOpen(nextOpen);
    if (nextOpen.length === 2) {
      setMemMoves((m) => m + 1);
      const a = memDeck[nextOpen[0]];
      const b = memDeck[nextOpen[1]];
      if (a.id === b.id) {
        soundEngine.playQuestComplete();
        window.setTimeout(() => {
          setMemDeck((prev) => {
            const updated = prev.map((c, i) =>
              i === nextOpen[0] || i === nextOpen[1] ? { ...c, matched: true } : c
            );
            if (updated.every((c) => c.matched)) {
              setMemWon(true);
              const bonus = Math.max(180, 480 - memMoves * 18);
              onArcadeReward(bonus, 80, `Memory Match (+${bonus}c)`);
            }
            return updated;
          });
          setMemOpen([]);
        }, 320);
      } else {
        window.setTimeout(() => setMemOpen([]), 620);
      }
    }
  };

  // Scratch Ticket setup
  const startScratch = () => {
    if (save.coins < 120) return;
    onArcadeReward(-120, 0, 'Scratch Ticket');
    setScratch(rollScratchTicket());
    setScratchedIdx([]);
    setScratchClaimed(false);
    soundEngine.playPackSelect();
    setArcadeGame('scratch');
  };

  const handleScratchCell = (idx: number) => {
    if (!scratch || scratchedIdx.includes(idx)) return;
    soundEngine.playPackTear();
    const next = [...scratchedIdx, idx];
    setScratchedIdx(next);
    if (next.length >= 6 && !scratchClaimed) {
      setScratchClaimed(true);
      soundEngine.playJackpot();
      onArcadeReward(scratch.payoutCoins, scratch.payoutXp, scratch.headline, scratch.freePackSetId);
    }
  };

  const appTitles: Record<PhoneAppId, string> = {
    home: 'PokéPhone OS',
    market: 'PokéMarket Live',
    auction: 'PokéBay Auctions',
    arcade: 'Pocket Arcade',
    feed: 'PokéFeed',
    maps: 'City GPS',
    bank: 'PokéBank Vault',
    texts: 'Messages',
    quests: 'Quest Tracker',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/68 p-3 sm:p-5">
      {/* Realistic Solid Phone Bezel (zero backdrop-blur for smooth FPS over WebGL) */}
      <div className="relative w-full max-w-[390px] h-[min(760px,90dvh)] rounded-[36px] bg-[#0a0f1c] border-[4px] border-slate-700/90 shadow-[0_24px_80px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
        {/* Status Bar + Dynamic Notch */}
        <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-mono text-slate-200 bg-[#070b14] shrink-0">
          <span className="font-bold tabular-nums">{nowClock}</span>
          <div className="w-20 h-4 rounded-full bg-black border border-white/10" />
          <div className="flex items-center gap-1.5 text-slate-300">
            <Wifi className="w-3.5 h-3.5" />
            <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
          </div>
        </div>

        {/* App Header Bar */}
        <div className="px-4 py-2.5 border-b border-white/10 bg-[#0d1424] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {app !== 'home' && (
              <button
                type="button"
                onClick={() => setApp('home')}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/18 text-white shrink-0"
                aria-label="Back to home screen"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display font-bold text-sm text-white truncate">
              {appTitles[app]}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
              {save.coins}c
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/18 text-slate-200"
              aria-label="Put phone away"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Screen Body */}
        <div className="flex-1 overflow-y-auto bg-[#090d16] p-3.5 flex flex-col gap-3">
          {/* HOME SCREEN */}
          {app === 'home' && (
            <>
              <div className="rounded-2xl bg-gradient-to-br from-indigo-600/35 via-[#131d33] to-cyan-600/25 border border-white/14 p-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[10.5px] font-mono text-cyan-200 uppercase">PokéVault OS 3.0</p>
                  <p className="font-display text-lg font-extrabold text-white mt-0.5 tabular-nums">
                    Lv. {save.level} · {save.coins}c
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
                    Bank: {save.bankBalance}c {canClaimInterest ? '· +12% Ready!' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openApp('market')}
                  className="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-display font-bold text-xs min-h-[38px]"
                >
                  Live Market
                </button>
              </div>

              <div className="grid grid-cols-4 gap-3 py-2">
                {(
                  [
                    { id: 'market', label: 'Market', color: '#10b981', Icon: TrendingUp, badge: 0 },
                    { id: 'auction', label: 'Auctions', color: '#f59e0b', Icon: Gavel, badge: 0 },
                    { id: 'arcade', label: 'Arcade', color: '#ec4899', Icon: Gamepad2, badge: 0 },
                    { id: 'feed', label: 'PokéFeed', color: '#38bdf8', Icon: Heart, badge: 0 },
                    { id: 'maps', label: 'City GPS', color: '#06b6d4', Icon: MapPin, badge: 0 },
                    { id: 'bank', label: 'Bank', color: '#eab308', Icon: Landmark, badge: canClaimInterest ? 1 : 0 },
                    { id: 'texts', label: 'Texts', color: '#8b5cf6', Icon: MessageSquare, badge: unreadTexts },
                    { id: 'quests', label: 'Quests', color: '#f97316', Icon: Flame, badge: questCount },
                  ] as const
                ).map(({ id, label, color, Icon, badge }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => openApp(id)}
                    className="relative flex flex-col items-center gap-1.5 group"
                  >
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg border border-white/20 transition-transform group-hover:scale-105 group-active:scale-95"
                      style={{ background: `linear-gradient(145deg, ${color}, ${color}99)` }}
                    >
                      <Icon className="w-6 h-6 text-slate-950" />
                    </div>
                    {badge > 0 && (
                      <span className="absolute -top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-mono font-bold flex items-center justify-center border border-[#090d16]">
                        {badge}
                      </span>
                    )}
                    <span className="text-[11px] font-medium text-slate-200">{label}</span>
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 mt-auto flex flex-col gap-1.5">
                <p className="text-[11px] font-mono text-amber-300">Quick Stats</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <p className="font-display font-bold text-sm text-white tabular-nums">{save.auctionWins}</p>
                    <p className="text-[10px] text-slate-400">Auctions</p>
                  </div>
                  <div>
                    <p className="font-display font-bold text-sm text-white tabular-nums">{save.arcadeWins}</p>
                    <p className="text-[10px] text-slate-400">Arcade Wins</p>
                  </div>
                  <div>
                    <p className="font-display font-bold text-sm text-white tabular-nums">{save.gymClearedIds.length}/6</p>
                    <p className="text-[10px] text-slate-400">Badges</p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 1. LIVE MARKET */}
          {app === 'market' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">
                  Buy Flash Dips low &amp; sell Hot Surges high!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setMarketTick((t) => t + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-medium text-white"
                >
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
              <div className="flex flex-col gap-2.5">
                {marketMovers.map((m) => {
                  const owned = save.ownedCounts[m.card.uid] ?? 0;
                  const isHot = m.deltaPct > 0;
                  const pts = m.sparkline
                    .map((v, i) => `${(i / (m.sparkline.length - 1)) * 68},${30 - (v / 100) * 26}`)
                    .join(' ');
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 flex items-center gap-2.5"
                    >
                      <div className="w-12 shrink-0">
                        <CardThumbnail card={m.card} ownedCount={owned} onClick={() => onInspectCard(m.card)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-xs text-white truncate">{m.card.name}</span>
                          {isHot ? (
                            <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <TrendingDown className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[10px] truncate" style={{ color: getRarityColor(m.card.rarity) }}>
                          {m.card.rarity} · <span className={isHot ? 'text-emerald-300 font-mono' : 'text-cyan-300 font-mono'}>{isHot ? `+${m.deltaPct}%` : `${m.deltaPct}%`}</span>
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <svg width="68" height="30" className="shrink-0">
                            <polyline
                              fill="none"
                              stroke={isHot ? '#34d399' : '#38bdf8'}
                              strokeWidth="2"
                              points={pts}
                            />
                          </svg>
                          {isHot ? (
                            <button
                              type="button"
                              disabled={owned <= 0}
                              onClick={() => onMarketSell(m)}
                              className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-500 text-[10.5px] font-display font-bold text-slate-950 tabular-nums"
                            >
                              {owned > 0 ? `Sell +${m.livePrice}c` : 'Not Owned'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={save.coins < m.livePrice}
                              onClick={() => onMarketBuy(m)}
                              className="flex-1 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:bg-white/10 disabled:text-slate-500 text-[10.5px] font-display font-bold text-slate-950 tabular-nums"
                            >
                              Buy {m.livePrice}c
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* 2. POKÉBAY AUCTIONS */}
          {app === 'auction' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">Outbid rivals before time hits zero!</p>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setAuctionSeed((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-medium text-white"
                >
                  <RefreshCw className="w-3 h-3" /> New Lots
                </button>
              </div>
              <div className="flex flex-col gap-3">
                {lots.map((lot) => {
                  const st = lotBids[lot.id];
                  if (!st) return null;
                  const won = st.closed && st.bidder === 'You';
                  return (
                    <div key={lot.id} className="rounded-xl bg-white/[0.04] border border-white/12 p-3 flex gap-3">
                      <div className="w-16 shrink-0">
                        <CardThumbnail card={lot.card} onClick={() => onInspectCard(lot.card)} />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-display font-bold text-xs text-white truncate">{lot.card.name}</span>
                            <span className="font-mono text-[10.5px] text-amber-300 tabular-nums shrink-0">
                              {st.closed ? 'ENDED' : `${st.timer}s`}
                            </span>
                          </div>
                          <p className="text-[10px] truncate" style={{ color: lot.preGraded ? getGradeColor(lot.preGraded.grade) : getRarityColor(lot.card.rarity) }}>
                            {lot.preGraded ? `${getGradeLabel(lot.preGraded.grade)} · ` : ''}
                            {lot.card.rarity}
                          </p>
                          <p className="text-[10.5px] text-slate-300 mt-0.5 tabular-nums">
                            Current: <strong className="text-white font-mono">{st.amount}c</strong> ({st.bidder})
                          </p>
                        </div>
                        {st.closed ? (
                          <p className={`text-[11px] font-display font-bold ${won ? 'text-emerald-300' : 'text-slate-400'}`}>
                            {won ? 'Won! Added to Binder' : `Sold to ${st.bidder}`}
                          </p>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={save.coins < st.amount + 50 || st.amount + 50 >= lot.buyoutPrice}
                              onClick={() => handlePlaceBid(lot)}
                              className="flex-1 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-[10.5px] font-display font-bold text-slate-950 tabular-nums"
                            >
                              Bid {st.amount + 50}c
                            </button>
                            <button
                              type="button"
                              disabled={save.coins < lot.buyoutPrice}
                              onClick={() => handleBuyout(lot)}
                              className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-[10.5px] font-display font-bold text-slate-950 tabular-nums"
                            >
                              Buy {lot.buyoutPrice}c
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* 3. POCKET ARCADE */}
          {app === 'arcade' && (
            <>
              {arcadeGame === 'menu' && (
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFlipStreak(0);
                      setFlipStatus('Pick Heads or Tails to double your pot!');
                      setArcadeGame('flip');
                    }}
                    className="rounded-2xl bg-gradient-to-r from-amber-500/25 to-orange-500/15 border border-amber-400/40 p-4 text-left flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-bold text-sm text-white">Coin Flip High-Low</p>
                      <p className="text-[11px] text-slate-300">Streak up to 4× for a 6× payout!</p>
                    </div>
                    <Coins className="w-7 h-7 text-amber-300 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={startMemory}
                    className="rounded-2xl bg-gradient-to-r from-cyan-500/25 to-indigo-500/15 border border-cyan-400/40 p-4 text-left flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-bold text-sm text-white">Poké Memory Match</p>
                      <p className="text-[11px] text-slate-300">Match 6 pairs fast for up to +480c!</p>
                    </div>
                    <Gamepad2 className="w-7 h-7 text-cyan-300 shrink-0" />
                  </button>
                  <button
                    type="button"
                    disabled={save.coins < 120}
                    onClick={startScratch}
                    className="rounded-2xl bg-gradient-to-r from-pink-500/25 to-purple-500/15 border border-pink-400/40 disabled:opacity-45 p-4 text-left flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-display font-bold text-sm text-white">Golden Scratch Ticket</p>
                      <p className="text-[11px] text-slate-300">Cost: 120c · Win up to 750c or Free Galaxy Pack!</p>
                    </div>
                    <Ticket className="w-7 h-7 text-pink-300 shrink-0" />
                  </button>
                </div>
              )}

              {arcadeGame === 'flip' && (
                <div className="flex flex-col gap-3 items-center py-2">
                  <button
                    type="button"
                    onClick={() => setArcadeGame('menu')}
                    className="self-start text-[11px] text-slate-400 hover:text-white"
                  >
                    ← Arcade Menu
                  </button>
                  <div className="w-24 h-24 rounded-full bg-gradient-to-br from-amber-300 via-yellow-500 to-amber-700 border-4 border-amber-100/70 flex items-center justify-center shadow-2xl">
                    <span className="font-display text-2xl font-extrabold text-slate-950">
                      {flipStreak > 0 ? `${flipStreak}×` : 'PV'}
                    </span>
                  </div>
                  <p className="text-xs text-center text-slate-200 px-2">{flipStatus}</p>
                  {flipStreak === 0 && (
                    <div className="flex items-center gap-1.5">
                      {[50, 100, 250].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setFlipBet(amt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold ${
                            flipBet === amt ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-200'
                          }`}
                        >
                          {amt}c
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 w-full">
                    <button
                      type="button"
                      onClick={() => handleCoinFlip('heads')}
                      className="py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-sm font-display font-bold text-slate-950"
                    >
                      Heads
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCoinFlip('tails')}
                      className="py-3 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-sm font-display font-bold text-slate-950"
                    >
                      Tails
                    </button>
                  </div>
                  {flipStreak > 0 && (
                    <button
                      type="button"
                      onClick={handleCashOutFlip}
                      className="w-full py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-display font-bold text-xs"
                    >
                      Cash Out Streak Now
                    </button>
                  )}
                </div>
              )}

              {arcadeGame === 'memory' && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-xs">
                    <button type="button" onClick={() => setArcadeGame('menu')} className="text-slate-400 hover:text-white">
                      ← Arcade Menu
                    </button>
                    <span className="font-mono text-slate-300 tabular-nums">Moves: {memMoves}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {memDeck.map((card, i) => {
                      const revealed = card.matched || memOpen.includes(i);
                      return (
                        <button
                          key={card.key}
                          type="button"
                          onClick={() => handleMemFlip(i)}
                          className="h-20 rounded-xl border font-display font-bold text-xs flex flex-col items-center justify-center transition-colors"
                          style={
                            revealed
                              ? { backgroundColor: `${card.color}28`, borderColor: card.color, color: '#ffffff' }
                              : { backgroundColor: '#131d33', borderColor: 'rgba(255,255,255,0.14)', color: '#94a3b8' }
                          }
                        >
                          {revealed ? (
                            <>
                              <Sparkles className="w-4 h-4 mb-1" style={{ color: card.color }} />
                              <span>{card.name}</span>
                            </>
                          ) : (
                            <span>?</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {memWon && (
                    <button
                      type="button"
                      onClick={startMemory}
                      className="w-full py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-display font-bold text-xs"
                    >
                      Play Again!
                    </button>
                  )}
                </div>
              )}

              {arcadeGame === 'scratch' && scratch && (
                <div className="flex flex-col gap-3">
                  <button type="button" onClick={() => setArcadeGame('menu')} className="self-start text-[11px] text-slate-400 hover:text-white">
                    ← Arcade Menu
                  </button>
                  <p className="text-xs text-center text-slate-200">
                    Tap all 6 foil squares to reveal your ticket!
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {scratch.cells.map((cell, i) => {
                      const open = scratchedIdx.includes(i);
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => handleScratchCell(i)}
                          className="h-20 rounded-xl border font-display font-extrabold text-sm flex items-center justify-center transition-transform active:scale-95"
                          style={
                            open
                              ? { backgroundColor: `${cell.color}25`, borderColor: cell.color, color: cell.color }
                              : { background: 'linear-gradient(135deg, #cbd5e1, #64748b)', borderColor: '#f8fafc', color: '#0f172a' }
                          }
                        >
                          {open ? cell.label : 'SCRATCH'}
                        </button>
                      );
                    })}
                  </div>
                  {scratchClaimed && (
                    <div className="rounded-xl bg-amber-400/15 border border-amber-400/45 p-3 text-center flex flex-col gap-2">
                      <p className="font-display font-bold text-sm text-amber-300">{scratch.headline}</p>
                      <button
                        type="button"
                        disabled={save.coins < 120}
                        onClick={startScratch}
                        className="py-2 rounded-lg bg-amber-400 disabled:opacity-40 text-slate-950 font-display font-bold text-xs"
                      >
                        Buy Another (120c)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* 4. POKÉFEED */}
          {app === 'feed' && (
            <div className="flex flex-col gap-2.5">
              {save.pullFeedLog.slice(0, 6).map((entry) => (
                <div key={entry.id} className="rounded-xl bg-white/[0.05] border border-white/12 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs" style={{ color: entry.color }}>
                      You · {entry.title}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{entry.timestamp}</span>
                  </div>
                  <p className="text-[11px] text-slate-200 mt-1">{entry.detail}</p>
                </div>
              ))}
              {rivalPosts.map((post) => {
                const liked = save.likedFeedIds.includes(post.id);
                return (
                  <div key={post.id} className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-xs" style={{ color: post.accentColor }}>
                        {post.author} · <span className="text-slate-400 font-normal">{post.badge}</span>
                      </span>
                      <span className="text-[10px] text-slate-400">{post.timeAgo}</span>
                    </div>
                    <p className="text-[11px] text-slate-200 mt-1 leading-relaxed">{post.text}</p>
                    <button
                      type="button"
                      disabled={liked}
                      onClick={() => onLikeFeedPost(post.id)}
                      className={`mt-2 inline-flex items-center gap-1 text-[11px] font-medium ${
                        liked ? 'text-pink-400' : 'text-slate-400 hover:text-pink-300'
                      }`}
                    >
                      <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-pink-400' : ''}`} />
                      <span className="tabular-nums">{post.likes + (liked ? 1 : 0)} {liked ? 'Liked (+20 XP)' : 'Like (+20 XP)'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* 5. CITY GPS */}
          {app === 'maps' && (
            <div className="flex flex-col gap-2">
              <p className="text-[11px] text-slate-400">
                Tap any shop counter or PokéVault City landmark to walk straight there!
              </p>
              {SHOP_STATIONS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    onTeleportStation(st.id);
                    onClose();
                  }}
                  className="rounded-xl bg-white/[0.04] hover:bg-white/10 border border-white/10 p-3 text-left flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-display font-bold text-xs text-white truncate">{st.label}</p>
                    <p className="text-[10.5px] text-slate-400 truncate">
                      {st.zone === 'city' ? 'City Outdoor · ' : 'Inside Shop · '}
                      {st.subtitle}
                    </p>
                  </div>
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
                </button>
              ))}
            </div>
          )}

          {/* 6. POKÉBANK */}
          {app === 'bank' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl bg-gradient-to-br from-amber-500/20 to-[#11192b] border border-amber-400/40 p-4 text-center">
                <p className="text-[11px] font-mono text-amber-300">Savings Vault Balance</p>
                <p className="font-display text-3xl font-extrabold text-white tabular-nums mt-1">
                  {save.bankBalance}c
                </p>
                <p className="text-[11px] text-slate-300 mt-1">
                  Earns +12% daily compound interest!
                </p>
              </div>
              {canClaimInterest && (
                <button
                  type="button"
                  onClick={() => onBankAction('interest')}
                  className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-xs tabular-nums"
                >
                  Collect Today&apos;s Interest (+{interestPreview}c)
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                {[200, 500].map((amt) => (
                  <button
                    key={`dep-${amt}`}
                    type="button"
                    disabled={save.coins < amt}
                    onClick={() => onBankAction('deposit', amt)}
                    className="py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 font-display font-bold text-xs"
                  >
                    Deposit {amt}c
                  </button>
                ))}
                {[200, 500].map((amt) => (
                  <button
                    key={`wd-${amt}`}
                    type="button"
                    disabled={save.bankBalance < amt}
                    onClick={() => onBankAction('withdraw', amt)}
                    className="py-2.5 rounded-xl bg-white/10 hover:bg-white/18 disabled:opacity-40 text-white font-display font-bold text-xs"
                  >
                    Withdraw {amt}c
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 7. NPC TEXT MESSAGES */}
          {app === 'texts' && (
            <div className="flex flex-col gap-2.5">
              {npcTexts.map((msg) => {
                const claimed = save.claimedTextIds.includes(msg.id);
                const buyCost = msg.costCoins ?? 0;
                const canClaim = !claimed && (msg.kind !== 'deal_buy' || save.coins >= buyCost);
                return (
                  <div key={msg.id} className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-xs" style={{ color: msg.accentColor }}>
                        {msg.sender} · <span className="text-slate-400 font-normal">{msg.role}</span>
                      </span>
                      {claimed && <Check className="w-4 h-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-slate-200 leading-relaxed">{msg.message}</p>
                    {!claimed && (
                      <button
                        type="button"
                        disabled={!canClaim}
                        onClick={() => onClaimNpcText(msg)}
                        className="w-full py-2 rounded-lg text-[11px] font-display font-bold text-slate-950 disabled:bg-white/10 disabled:text-slate-500 flex items-center justify-center gap-1.5"
                        style={canClaim ? { backgroundColor: msg.accentColor } : undefined}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>
                          {msg.kind === 'deal_buy'
                            ? `Order Sealed Pack (${buyCost}c)`
                            : `Claim +${msg.rewardCoins}c & +${msg.rewardXp} XP`}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 8. QUEST TRACKER */}
          {app === 'quests' && (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl bg-orange-500/15 border border-orange-400/40 p-4 text-center">
                <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                  {questCount} Ready to Claim
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  Daily Streak: Day {save.streakCount} / 7
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenQuestsTab();
                  onClose();
                }}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm"
              >
                Open Full Quests Hub
              </button>
              <div className="rounded-xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-1 text-xs text-slate-300">
                <p>Packs Today: <strong className="text-white font-mono">{save.packsToday}</strong></p>
                <p>Sales Today: <strong className="text-white font-mono">{save.sellsToday}</strong></p>
                <p>Grades Today: <strong className="text-white font-mono">{save.gradesToday}</strong></p>
                <p>Battles Today: <strong className="text-white font-mono">{save.battlesToday}</strong></p>
                <p>Sealed Stashed: <strong className="text-white font-mono">{Object.values(save.sealedPackCounts).reduce((a, b) => a + b, 0)}</strong></p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Packs available: {PACK_SETS.length} expansions
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Home Gesture Bar */}
        <div className="py-2 bg-[#070b14] border-t border-white/8 flex items-center justify-center shrink-0">
          <button
            type="button"
            onClick={() => (app === 'home' ? onClose() : setApp('home'))}
            className="w-28 h-1.5 rounded-full bg-white/35 hover:bg-white/60 transition-colors"
            aria-label="Home bar"
          />
        </div>
      </div>
    </div>
  );
}
