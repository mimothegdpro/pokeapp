import {
  Award,
  Check,
  Coins,
  Gift,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  getBestRarityRank,
  getRarityColor,
  PACK_SETS,
  reconstructCardFromUid,
} from '../data/sets';
import {
  DailySingleListing,
  findTradeEligibleCards,
  getDailyFeaturedBundle,
  getDailySinglesListings,
  getDailyTrades,
  getEffectiveSellPrice,
  getGradeColor,
  getGradeLabel,
  getGradingCost,
  SHOP_UPGRADES,
  WHEEL_REWARDS,
} from '../data/shopData';
import { MYSTERY_CAPSULES } from '../data/megaData';
import {
  GradedInfo,
  MysteryCapsuleDef,
  NpcTradeOffer,
  PackSet,
  PokemonCard,
  SaveData,
  ShopStationId,
  WheelReward,
} from '../data/types';
import { CardThumbnail } from './CardThumbnail';

interface ShopStationSheetsProps {
  stationId: ShopStationId;
  save: SaveData;
  todayStr: string;
  onClose: () => void;
  onChoosePack: (set: PackSet, mode: 'pack' | 'box') => void;
  onBuyDiscountBox: (set: PackSet, price: number) => void;
  onBuyUpgrade: (upgradeId: string, cost: number, name: string) => void;
  onBuySingle: (listing: DailySingleListing) => void;
  onSellCard: (card: PokemonCard, quantity: number) => void;
  onGradeCard: (card: PokemonCard, cost: number) => GradedInfo | null;
  onWheelSpinStart: () => void;
  onWheelReward: (reward: WheelReward, isFree: boolean, cost: number) => void;
  onExecuteTrade: (
    offer: NpcTradeOffer,
    giveItems: Array<{ uid: string; qty: number }>
  ) => void;
  onBuyMysteryCapsule: (capsule: MysteryCapsuleDef) => void;
  onInspectCard: (card: PokemonCard) => void;
}

export function ShopStationSheets({
  stationId,
  save,
  todayStr,
  onClose,
  onChoosePack,
  onBuyDiscountBox,
  onBuyUpgrade,
  onBuySingle,
  onSellCard,
  onGradeCard,
  onWheelSpinStart,
  onWheelReward,
  onExecuteTrade,
  onBuyMysteryCapsule,
  onInspectCard,
}: ShopStationSheetsProps) {
  const [singlesTab, setSinglesTab] = useState<'buy' | 'sell'>('buy');
  const [gradingResult, setGradingResult] = useState<{ card: PokemonCard; info: GradedInfo } | null>(null);
  const [gradingBusy, setGradingBusy] = useState(false);

  // Prize wheel animation state
  const [wheelAngle, setWheelAngle] = useState(0);
  const [wheelSpinning, setWheelSpinning] = useState(false);
  const [wheelWin, setWheelWin] = useState<WheelReward | null>(null);

  useEffect(() => {
    setGradingResult(null);
    setWheelWin(null);
    setSinglesTab('buy');
  }, [stationId]);

  const featuredBundle = useMemo(() => getDailyFeaturedBundle(todayStr), [todayStr]);
  const dailySingles = useMemo(() => getDailySinglesListings(todayStr), [todayStr]);
  const dailyTrades = useMemo(() => getDailyTrades(todayStr), [todayStr]);

  const ownedList = useMemo(() => {
    const out: Array<{ card: PokemonCard; count: number; graded?: GradedInfo; sellPrice: number }> = [];
    for (const [uid, count] of Object.entries(save.ownedCounts)) {
      if (count <= 0) continue;
      const card = reconstructCardFromUid(uid);
      if (!card) continue;
      const graded = save.gradedCards[uid];
      out.push({
        card,
        count,
        graded,
        sellPrice: getEffectiveSellPrice(card, save.ownedUpgrades, graded),
      });
    }
    out.sort(
      (a, b) =>
        getBestRarityRank(b.card.rarity) - getBestRarityRank(a.card.rarity) ||
        b.sellPrice - a.sellPrice
    );
    return out;
  }, [save.ownedCounts, save.gradedCards, save.ownedUpgrades]);

  const hasFreeSpin = save.wheelLastFreeSpin !== todayStr;
  const extraSpinCost = save.ownedUpgrades.includes('wheel_pass') ? 120 : 200;

  const handleSpin = (isFree: boolean) => {
    if (wheelSpinning) return;
    if (!isFree && save.coins < extraSpinCost) return;
    const winIdx = Math.floor(Math.random() * WHEEL_REWARDS.length);
    const reward = WHEEL_REWARDS[winIdx];
    const segAngle = 360 / WHEEL_REWARDS.length;
    // Align winning wedge center to top pointer (270deg in SVG coord space)
    const targetMod = (360 - (winIdx * segAngle + segAngle / 2) + 270) % 360;
    const nextAngle = wheelAngle + 360 * 5 + ((targetMod - (wheelAngle % 360) + 360) % 360);

    setWheelWin(null);
    setWheelSpinning(true);
    setWheelAngle(nextAngle);
    onWheelSpinStart();

    window.setTimeout(() => {
      setWheelSpinning(false);
      setWheelWin(reward);
      onWheelReward(reward, isFree, isFree ? 0 : extraSpinCost);
    }, 3100);
  };

  const handleStartGrade = (card: PokemonCard, cost: number) => {
    if (gradingBusy || save.coins < cost) return;
    setGradingBusy(true);
    setGradingResult(null);
    window.setTimeout(() => {
      const res = onGradeCard(card, cost);
      setGradingBusy(false);
      if (res) setGradingResult({ card, info: res });
    }, 850);
  };

  const titles: Record<ShopStationId, { title: string; sub: string }> = {
    boutique: { title: 'Booster Boutique', sub: 'Daily box deal, all 12 sets & permanent upgrades' },
    singles: { title: 'Singles & Buyback Desk', sub: 'Buy rotating rare singles or sell owned cards' },
    grading: { title: 'Grading Lab', sub: 'Encapsulate cards in slabs to multiply value up to 4.2×' },
    wheel: { title: 'Daily Prize Wheel', sub: 'Spin for coins, free Galaxy packs & guaranteed secrets' },
    trade: { title: 'Trade Lounge', sub: 'Swap cards with NPC collectors for upgraded chase hits' },
    arena: { title: 'Battle Stadium', sub: 'Challenge 6 Gym Leaders in 3D card combat' },
    capsules: { title: 'City Capsule Arcade', sub: 'Crack Mystery Slabs, Shiny Hunters & Cosmic Vault capsules' },
    quests: { title: 'Quest Plaza', sub: 'Claim daily quests, weekly contracts & streak rewards' },
    vault: { title: 'Vault Bank Terminal', sub: 'Manage sealed packs, collector titles & bulk sell' },
  };

  const meta = titles[stationId];

  return (
    <div className="fixed inset-0 z-40 flex items-end md:items-center justify-center bg-black/62 px-0 md:px-6 pt-14 pb-14 md:pb-6">
      <div className="w-full md:max-w-3xl max-h-[82vh] bg-[#0d1320] border border-white/14 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden shadow-2xl">
        {/* Grab handle on mobile */}
        <div className="md:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {meta.title}
            </h2>
            <p className="text-xs text-slate-400 truncate">{meta.sub}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
              {save.coins}c
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/10 hover:bg-white/18 text-white"
              aria-label="Close station"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col gap-5">
          {/* 1. BOOSTER BOUTIQUE */}
          {stationId === 'boutique' && (
            <>
              <div
                className="rounded-xl border border-amber-400/45 p-4 flex flex-wrap items-center justify-between gap-3"
                style={{
                  background: `linear-gradient(135deg, ${featuredBundle.set.packBgTop}, #0f172a 65%, ${featuredBundle.set.packBgBottom})`,
                }}
              >
                <div>
                  <p className="text-[11px] font-medium text-amber-300">
                    Daily Box Special · Save {featuredBundle.savingsPct}%
                  </p>
                  <h3 className="font-display text-xl font-bold text-white mt-0.5">
                    {featuredBundle.set.name} Booster Box (6 Packs)
                  </h3>
                  <p className="text-xs text-slate-200 mt-0.5">
                    Guaranteed Rainbow, Gold, Prismatic Tera, or Galaxy Secret inside!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={save.coins < featuredBundle.discountedCost}
                  onClick={() => {
                    onBuyDiscountBox(featuredBundle.set, featuredBundle.discountedCost);
                    onClose();
                  }}
                  className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-sm font-display font-bold text-slate-950 whitespace-nowrap min-h-[44px] tabular-nums"
                >
                  Open · {featuredBundle.discountedCost}c
                  <span className="ml-1.5 text-[11px] line-through opacity-70">
                    {featuredBundle.originalCost}c
                  </span>
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-display text-sm font-bold text-white">Permanent Shop Upgrades</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SHOP_UPGRADES.map((up) => {
                    const owned = save.ownedUpgrades.includes(up.id);
                    const canBuy = !owned && save.coins >= up.cost;
                    return (
                      <div
                        key={up.id}
                        className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm text-white">
                              {up.name}
                            </span>
                            {owned && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                                <Check className="w-3.5 h-3.5" /> Owned
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            {up.description}
                          </p>
                        </div>
                        {!owned && (
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => onBuyUpgrade(up.id, up.cost, up.name)}
                            className="w-full py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 text-xs font-display font-bold text-slate-950 min-h-[40px] tabular-nums"
                          >
                            Buy · {up.cost} Coins
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <h3 className="font-display text-sm font-bold text-white">Quick Buy Expansion</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {PACK_SETS.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-lg bg-white/[0.04] border border-white/10 p-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-300">
                        <span className="font-display font-bold text-white truncate">{s.name}</span>
                        <span className="font-mono tabular-nums">{s.cost === 0 ? 'FREE' : `${s.cost}c`}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onChoosePack(s, 'pack');
                            onClose();
                          }}
                          className="flex-1 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-medium text-white min-h-[34px]"
                        >
                          Pack
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onChoosePack(s, 'box');
                            onClose();
                          }}
                          className="flex-1 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-[11px] font-display font-bold text-slate-950 min-h-[34px]"
                        >
                          Box
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 2. SINGLES & BUYBACK DESK */}
          {stationId === 'singles' && (
            <>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06] self-start">
                <button
                  type="button"
                  onClick={() => setSinglesTab('buy')}
                  className={`px-4 py-2 rounded-md text-xs font-display font-bold min-h-[38px] ${
                    singlesTab === 'buy' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Buy Daily Singles
                </button>
                <button
                  type="button"
                  onClick={() => setSinglesTab('sell')}
                  className={`px-4 py-2 rounded-md text-xs font-display font-bold min-h-[38px] ${
                    singlesTab === 'sell' ? 'bg-white text-slate-950' : 'text-slate-300'
                  }`}
                >
                  Sell My Cards ({save.ownedUpgrades.includes('trade_permit') ? '85%' : '70%'})
                </button>
              </div>

              {singlesTab === 'buy' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {dailySingles.map((item) => {
                    const canBuy = save.coins >= item.buyPrice;
                    return (
                      <div key={item.id} className="flex flex-col gap-1.5">
                        <CardThumbnail
                          card={item.card}
                          ownedCount={save.ownedCounts[item.card.uid] ?? 0}
                          onClick={() => onInspectCard(item.card)}
                        />
                        <div className="flex items-center justify-between text-[10px] px-0.5">
                          <span className="font-medium truncate" style={{ color: getRarityColor(item.card.rarity) }}>
                            {item.tag}
                          </span>
                          <span className="font-mono text-slate-400 tabular-nums">{item.buyPrice}c</span>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuySingle(item)}
                          className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-white/8 disabled:text-slate-500 text-xs font-display font-bold text-slate-950 min-h-[38px] tabular-nums"
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          <span>Buy {item.buyPrice}c</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : ownedList.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-10">
                  No owned cards to sell yet. Open a pack first!
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ownedList.slice(0, 24).map(({ card, count, graded, sellPrice }) => (
                    <div key={card.uid} className="flex flex-col gap-1.5">
                      <CardThumbnail
                        card={card}
                        ownedCount={count}
                        onClick={() => onInspectCard(card)}
                      />
                      <div className="flex items-center justify-between text-[10px] px-0.5">
                        <span style={{ color: graded ? getGradeColor(graded.grade) : getRarityColor(card.rarity) }} className="font-medium truncate">
                          {graded ? getGradeLabel(graded.grade) : card.rarity}
                        </span>
                        <span className="font-mono text-slate-400 tabular-nums">×{count}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellCard(card, 1)}
                        className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 min-h-[36px] tabular-nums"
                      >
                        <Coins className="w-3 h-3" />
                        <span>Sell +{sellPrice}c</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {/* 3. GRADING LAB */}
          {stationId === 'grading' && (
            <>
              {gradingBusy && (
                <div className="rounded-xl border border-cyan-400/40 bg-cyan-500/10 p-6 text-center">
                  <ShieldCheck className="w-8 h-8 text-cyan-300 mx-auto animate-spin" />
                  <p className="font-display font-bold text-base text-white mt-2">
                    Inspecting centering, corners &amp; surface...
                  </p>
                </div>
              )}

              {gradingResult && !gradingBusy && (
                <div className="rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500/15 via-cyan-500/12 to-indigo-500/15 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-cyan-200">
                      CERT #{gradingResult.info.certId}
                    </p>
                    <h3 className="font-display text-xl font-extrabold mt-0.5" style={{ color: getGradeColor(gradingResult.info.grade) }}>
                      {getGradeLabel(gradingResult.info.grade)} — {gradingResult.card.name}
                    </h3>
                    <p className="text-xs text-slate-200 mt-0.5">
                      New sell payout:{' '}
                      <strong className="font-mono text-amber-300">
                        {getEffectiveSellPrice(gradingResult.card, save.ownedUpgrades, gradingResult.info)}c
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectCard(gradingResult.card)}
                    className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-display font-bold min-h-[40px]"
                  >
                    Inspect 3D
                  </button>
                </div>
              )}

              <p className="text-xs text-slate-400">
                Select any card to encapsulate in a graded slab.
                {save.ownedUpgrades.includes('slab_discount')
                  ? ' Lab Membership active: 50% fee off & boosted GEM 10 odds!'
                  : ' Tip: Grab Lab Membership at Booster Boutique for 50% off & higher GEM 10 odds.'}
              </p>

              {ownedList.length === 0 ? (
                <p className="text-center text-sm text-slate-400 py-8">
                  Open packs first to submit cards for grading.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {ownedList.slice(0, 20).map(({ card, count, graded }) => {
                    const cost = getGradingCost(card, save.ownedUpgrades);
                    const canAfford = save.coins >= cost && !gradingBusy;
                    return (
                      <div key={card.uid} className="flex flex-col gap-1.5">
                        <CardThumbnail
                          card={card}
                          ownedCount={count}
                          onClick={() => onInspectCard(card)}
                        />
                        <div className="flex items-center justify-between text-[10px] px-0.5">
                          <span className="font-medium truncate" style={{ color: graded ? getGradeColor(graded.grade) : '#94a3b8' }}>
                            {graded ? getGradeLabel(graded.grade) : 'Ungraded'}
                          </span>
                          <span className="font-mono text-slate-400 tabular-nums">×{count}</span>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleStartGrade(card, cost)}
                          className="w-full inline-flex items-center justify-center gap-1 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:bg-white/8 disabled:text-slate-500 text-xs font-display font-bold text-slate-950 min-h-[36px] tabular-nums"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>{graded ? `Re-Grade ${cost}c` : `Grade ${cost}c`}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* 4. PRIZE WHEEL */}
          {stationId === 'wheel' && (
            <div className="flex flex-col items-center gap-5 py-2">
              <div className="relative w-64 h-64 sm:w-72 sm:h-72">
                {/* Pointer at top */}
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-10 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-amber-300 drop-shadow-md" />
                <svg
                  viewBox="0 0 200 200"
                  className="w-full h-full drop-shadow-2xl"
                  style={{
                    transform: `rotate(${wheelAngle}deg)`,
                    transition: wheelSpinning
                      ? 'transform 3s cubic-bezier(0.14, 0.85, 0.22, 1)'
                      : 'none',
                  }}
                >
                  {WHEEL_REWARDS.map((seg, i) => {
                    const n = WHEEL_REWARDS.length;
                    const a0 = (i * 2 * Math.PI) / n;
                    const a1 = ((i + 1) * 2 * Math.PI) / n;
                    const x1 = 100 + 96 * Math.cos(a0);
                    const y1 = 100 + 96 * Math.sin(a0);
                    const x2 = 100 + 96 * Math.cos(a1);
                    const y2 = 100 + 96 * Math.sin(a1);
                    const midDeg = ((i + 0.5) * 360) / n;
                    return (
                      <g key={seg.id}>
                        <path
                          d={`M100,100 L${x1},${y1} A96,96 0 0,1 ${x2},${y2} Z`}
                          fill={seg.color}
                          stroke="#0f172a"
                          strokeWidth="2"
                        />
                        <text
                          x="152"
                          y="100"
                          fill="#ffffff"
                          fontSize="7.2"
                          fontWeight="700"
                          textAnchor="middle"
                          dominantBaseline="middle"
                          transform={`rotate(${midDeg} 100 100)`}
                        >
                          {seg.label}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="100" cy="100" r="18" fill="#0f172a" stroke="#fde047" strokeWidth="3" />
                </svg>
              </div>

              {wheelWin && !wheelSpinning && (
                <div className="rounded-xl border border-amber-400/50 bg-amber-400/12 px-5 py-2.5 text-center">
                  <p className="font-display font-extrabold text-base text-amber-300">
                    Won: {wheelWin.label}
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!hasFreeSpin || wheelSpinning}
                  onClick={() => handleSpin(true)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 text-sm font-display font-bold text-slate-950 min-h-[48px]"
                >
                  <Gift className="w-4 h-4" />
                  <span>{hasFreeSpin ? 'Spin Daily Free' : 'Free Spin Used'}</span>
                </button>
                <button
                  type="button"
                  disabled={wheelSpinning || save.coins < extraSpinCost}
                  onClick={() => handleSpin(false)}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/12 hover:bg-white/20 disabled:opacity-40 text-sm font-display font-bold text-white min-h-[48px] tabular-nums"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Extra Spin ({extraSpinCost}c)</span>
                </button>
              </div>
              {save.ownedUpgrades.includes('wheel_pass') && (
                <p className="text-xs text-emerald-300">
                  Prize Wheel VIP active: 2× coin payouts &amp; discounted extra spins!
                </p>
              )}
            </div>
          )}

          {/* 5. TRADE LOUNGE */}
          {stationId === 'trade' && (
            <div className="flex flex-col gap-3">
              <p className="text-xs text-slate-400">
                Daily collector trades swap eligible non-favorite cards (prioritizing duplicates first) for guaranteed high-rarity hits.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {dailyTrades.map((offer) => {
                  const done = save.completedTradeIds.includes(offer.id);
                  const eligible = done
                    ? []
                    : findTradeEligibleCards(
                        save.ownedCounts,
                        save.favoriteUids,
                        offer.wantMinRarity,
                        offer.wantCount,
                        reconstructCardFromUid
                      );
                  const canTrade = !done && eligible.length > 0;
                  return (
                    <div
                      key={offer.id}
                      className="rounded-xl bg-white/[0.04] border border-white/10 p-3.5 flex gap-3"
                    >
                      <div className="w-24 shrink-0">
                        <CardThumbnail
                          card={offer.rewardCard}
                          onClick={() => onInspectCard(offer.rewardCard)}
                        />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-violet-300">
                            {offer.traderName} · {offer.traderRole}
                          </p>
                          <h3 className="font-display font-bold text-sm text-white truncate">
                            {offer.rewardCard.name}
                          </h3>
                          <p className="text-[11px] font-medium" style={{ color: getRarityColor(offer.rewardCard.rarity) }}>
                            {offer.rewardCard.rarity} · +{offer.rewardCoins}c
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Wants: {offer.wantText}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canTrade}
                          onClick={() =>
                            onExecuteTrade(
                              offer,
                              eligible.map((e) => ({ uid: e.uid, qty: e.qty }))
                            )
                          }
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 disabled:bg-white/10 disabled:text-slate-500 text-xs font-display font-bold text-white min-h-[38px]"
                        >
                          {done ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Traded Today
                            </>
                          ) : canTrade ? (
                            <>
                              <Sparkles className="w-3.5 h-3.5" /> Complete Trade
                            </>
                          ) : (
                            <span>Need {offer.wantCount} Eligible</span>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6. CITY CAPSULE ARCADE */}
          {stationId === 'capsules' && (
            <div className="flex flex-col gap-3.5">
              <p className="text-xs text-slate-400">
                Crack city-exclusive Mystery Capsules straight from the arcade machines for guaranteed graded slabs, shiny chase hits, and triple secret bundles.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {MYSTERY_CAPSULES.map((cap) => {
                  const canBuy = save.coins >= cap.cost;
                  return (
                    <div
                      key={cap.id}
                      className="rounded-xl border border-white/14 p-4 flex flex-col justify-between gap-3"
                      style={{
                        background: `linear-gradient(155deg, ${cap.accentColor}22 0%, #0f172a 58%, #090d16 100%)`,
                      }}
                    >
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-base text-white">
                            {cap.name}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: cap.accentColor }}
                          />
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {cap.subtitle}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400">
                          {cap.cardCount} card{cap.cardCount > 1 ? 's' : ''} · {cap.autoGrade ? 'Auto-graded slab' : 'High-rarity guaranteed'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          onBuyMysteryCapsule(cap);
                          onClose();
                        }}
                        className="w-full py-2.5 rounded-lg text-xs font-display font-bold text-slate-950 disabled:bg-white/10 disabled:text-slate-500 min-h-[44px] tabular-nums transition-opacity hover:opacity-90"
                        style={canBuy ? { backgroundColor: cap.accentColor } : undefined}
                      >
                        Crack · {cap.cost}c
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
