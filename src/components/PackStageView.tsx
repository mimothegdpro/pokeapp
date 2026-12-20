import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  FastForward,
  Layers,
  Package,
  Sparkles,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  getBestRarityRank,
  getRarityColor,
  getRaritySymbol,
  getSellValue,
  isGodPack,
  isInsaneRarity,
  PACK_SETS,
} from '../data/sets';
import { PackSet, PokemonCard } from '../data/types';
import { CutsceneState } from '../engine/threeStage';
import { CardThumbnail } from './CardThumbnail';
import { CutsceneOverlay } from './CutsceneOverlay';

interface PackStageViewProps {
  selectedSet: PackSet;
  onSelectSet: (set: PackSet) => void;
  openMode: 'pack' | 'box';
  onChangeOpenMode: (mode: 'pack' | 'box') => void;
  phase: 'pack' | 'ripping' | 'reveal' | 'summary';
  pulledCards: PokemonCard[];
  boxModeActive: boolean;
  boxPackIndex: number;
  boxPackTotal: number;
  boxAllCards: PokemonCard[];
  bundlePackCount: number;
  revealIndex: number;
  newCardUids: Set<string>;
  coins: number;
  ownedCounts: Record<string, number>;
  pityCounter: number;
  onOpenPack: () => void;
  onOpenMultiPack: (count: 3 | 5 | 10) => void;
  onOpenBox: () => void;
  onAdvanceReveal: () => void;
  onPrevReveal: () => void;
  onSkipToSummary: () => void;
  onRipRemainingBox: () => void;
  onNextBoxPack: () => void;
  onBackToPacks: () => void;
  onInspectCard: (card: PokemonCard) => void;
  onSellCard: (card: PokemonCard, quantity: number) => void;
  onBulkSellBatch: (items: Array<{ uid: string; qty: number }>, label: string) => void;
  onClaimFreeCoins: () => void;
  cutsceneState: CutsceneState;
  onSkipCutscene: () => void;
  onReplayCutscene?: (card: PokemonCard, asGodPack: boolean) => void;
}

export function PackStageView({
  selectedSet,
  onSelectSet,
  openMode,
  onChangeOpenMode,
  phase,
  pulledCards,
  boxModeActive,
  boxPackIndex,
  boxPackTotal,
  boxAllCards,
  bundlePackCount,
  revealIndex,
  newCardUids,
  coins,
  ownedCounts,
  pityCounter,
  onOpenPack,
  onOpenMultiPack,
  onOpenBox,
  onAdvanceReveal,
  onPrevReveal,
  onSkipToSummary,
  onRipRemainingBox,
  onNextBoxPack,
  onBackToPacks,
  onInspectCard,
  onSellCard,
  onBulkSellBatch,
  onClaimFreeCoins,
  cutsceneState,
  onSkipCutscene,
  onReplayCutscene,
}: PackStageViewProps) {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const activeBtnRef = useRef<HTMLButtonElement | null>(null);
  const dragStateRef = useRef<{ down: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    down: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const selectedIndex = PACK_SETS.findIndex((s) => s.id === selectedSet.id);

  useEffect(() => {
    activeBtnRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [selectedSet.id, phase, dockCollapsed]);

  const handleStripWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = stripRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      el.scrollLeft += e.deltaY * 1.15;
    }
  };

  const handleStripPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stripRef.current;
    if (!el || e.pointerType === 'touch') return;
    dragStateRef.current = {
      down: true,
      startX: e.clientX,
      scrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handleStripPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stripRef.current;
    const st = dragStateRef.current;
    if (!el || !st.down) return;
    const dx = e.clientX - st.startX;
    if (Math.abs(dx) > 5) st.moved = true;
    el.scrollLeft = st.scrollLeft - dx;
  };

  const handleStripPointerUp = () => {
    dragStateRef.current.down = false;
  };

  const selectAdjacentSet = (dir: -1 | 1) => {
    const nextIdx = (selectedIndex + dir + PACK_SETS.length) % PACK_SETS.length;
    onSelectSet(PACK_SETS[nextIdx]);
  };

  const scrollStripBy = (delta: number) => {
    stripRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  const cost = openMode === 'box' ? selectedSet.boxCost : selectedSet.cost;
  const canAfford = cost === 0 || coins >= cost;
  const activeCard = pulledCards[revealIndex];
  const isInsane = activeCard ? isInsaneRarity(activeCard.rarity) : false;

  if (phase === 'summary') {
    const cardsToShow = boxModeActive ? boxAllCards : pulledCards;
    const sorted = [...cardsToShow].sort(
      (a, b) =>
        getBestRarityRank(b.rarity) - getBestRarityRank(a.rarity) ||
        b.marketValue - a.marketValue
    );
    const totalPullValue = cardsToShow.reduce((sum, c) => sum + c.marketValue, 0);
    const insaneHits = sorted.filter((c) => isInsaneRarity(c.rarity));
    let hasGodPack = isGodPack(cardsToShow);
    if (!hasGodPack && boxModeActive && cardsToShow.length >= 10) {
      for (let i = 0; i + 10 <= cardsToShow.length; i += 10) {
        if (isGodPack(cardsToShow.slice(i, i + 10))) {
          hasGodPack = true;
          break;
        }
      }
    }
    const displayCards = boxModeActive ? sorted.slice(0, 30) : sorted;
    const isMultiBundle = boxModeActive && openMode === 'pack' && bundlePackCount > 1;
    const bundleCost = selectedSet.cost * bundlePackCount;
    const canAffordBundle = bundleCost === 0 || coins >= bundleCost;

    // Extras owned among the pulled cards
    const seenUids = new Set<string>();
    const extraItems: Array<{ uid: string; qty: number }> = [];
    let extraCount = 0;
    let extraCoins = 0;
    for (const c of cardsToShow) {
      if (seenUids.has(c.uid)) continue;
      seenUids.add(c.uid);
      const cnt = ownedCounts[c.uid] ?? 0;
      if (cnt > 1) {
        const extra = cnt - 1;
        extraItems.push({ uid: c.uid, qty: extra });
        extraCount += extra;
        extraCoins += extra * getSellValue(c.marketValue);
      }
    }

    return (
      <div className="absolute inset-0 z-20 flex flex-col bg-[#090d16]/94 pt-14 md:pt-16 pb-20 md:pb-6 overflow-y-auto">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <p className="text-xs font-medium text-slate-400 tabular-nums">
                {selectedSet.name} ·{' '}
                {isMultiBundle
                  ? `${bundlePackCount}× Pack Bundle (${boxPackTotal} Packs / ${cardsToShow.length} Cards)`
                  : boxModeActive
                  ? `Booster Box (${boxPackTotal} Packs / ${cardsToShow.length} Cards)`
                  : `${cardsToShow.length} Cards`}{' '}
                · Total Value <span className="font-mono text-amber-300">{totalPullValue}c</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
                {isMultiBundle
                  ? `${bundlePackCount}× Pack Top Hits`
                  : boxModeActive
                  ? 'Booster Box Top Hits'
                  : 'Pack Pull Summary'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {extraCount > 0 && (
                <button
                  type="button"
                  onClick={() => onBulkSellBatch(extraItems, 'duplicate pulls')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-display font-bold text-emerald-200 whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Sell {extraCount} Extras (+{extraCoins}c)</span>
                </button>
              )}
              {boxModeActive && boxPackIndex + 1 < boxPackTotal && (
                <button
                  type="button"
                  onClick={onNextBoxPack}
                  className="px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-sm font-display font-bold text-slate-950 whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  Open Pack {boxPackIndex + 2}/{boxPackTotal}
                </button>
              )}
              <button
                type="button"
                onClick={onBackToPacks}
                className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium text-white whitespace-nowrap shrink-0 min-h-[44px]"
              >
                Choose Set
              </button>
              {isMultiBundle && (bundlePackCount === 3 || bundlePackCount === 5 || bundlePackCount === 10) ? (
                <button
                  type="button"
                  onClick={() => onOpenMultiPack(bundlePackCount)}
                  disabled={!canAffordBundle}
                  className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-sm font-display font-bold text-slate-950 whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  {bundleCost === 0
                    ? `Rip ${bundlePackCount}× Free`
                    : `Rip ${bundlePackCount}× (${bundleCost}c)`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openMode === 'box' ? onOpenBox : onOpenPack}
                  disabled={!canAfford}
                  className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-sm font-display font-bold text-slate-950 whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  {openMode === 'box'
                    ? selectedSet.boxCost === 0
                      ? 'Open Another Box'
                      : `Open Box (${selectedSet.boxCost}c)`
                    : selectedSet.cost === 0
                    ? 'Open Again Free'
                    : `Open Again (${selectedSet.cost}c)`}
                </button>
              )}
            </div>
          </div>

          {hasGodPack && (
            <div className="rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-500/20 via-pink-500/18 to-cyan-500/20 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display font-extrabold text-sm sm:text-base text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>GOD PACK UNLOCKED! 10/10 Ultra Rare to Galaxy Secret!</span>
                </p>
                <p className="text-xs text-slate-200 mt-0.5">
                  Every single slot hit top-tier chase rarity. Replay the cosmic 3D cutscene anytime.
                </p>
              </div>
              {onReplayCutscene && sorted[0] && (
                <button
                  type="button"
                  onClick={() => onReplayCutscene(sorted[0], true)}
                  className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-amber-300 via-pink-300 to-cyan-300 text-slate-950 text-xs font-display font-extrabold whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  Replay God Pack 3D
                </button>
              )}
            </div>
          )}

          {insaneHits.length > 0 && (
            <div className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/12 via-fuchsia-500/12 to-cyan-500/12 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display font-bold text-sm text-amber-300">
                  {insaneHits.length} Secret Chase {insaneHits.length === 1 ? 'Hit' : 'Hits'} Pulled!
                </p>
                <p className="text-xs text-slate-200 mt-0.5">
                  Best: {insaneHits[0].name} ({insaneHits[0].rarity} · {insaneHits[0].marketValue}c)
                </p>
              </div>
              <div className="flex items-center gap-2">
                {onReplayCutscene && (
                  <button
                    type="button"
                    onClick={() => onReplayCutscene(insaneHits[0], hasGodPack)}
                    className="px-3.5 py-2 rounded-lg bg-fuchsia-500/25 hover:bg-fuchsia-500/35 border border-fuchsia-400/45 text-fuchsia-100 text-xs font-display font-bold whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    3D Cutscene
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onInspectCard(insaneHits[0])}
                  className="px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-display font-bold whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  View 3D
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
            {displayCards.map((card, i) => {
              const owned = ownedCounts[card.uid] ?? 0;
              const sellPrice = getSellValue(card.marketValue);
              return (
                <div key={`${card.uid}-${i}`} className="flex flex-col gap-1.5">
                  <CardThumbnail
                    card={card}
                    ownedCount={owned}
                    isNew={newCardUids.has(card.uid)}
                    onClick={() => onInspectCard(card)}
                  />
                  <div className="flex items-center justify-between text-[11px] px-0.5">
                    <span
                      className="font-medium truncate"
                      style={{ color: getRarityColor(card.rarity) }}
                    >
                      {card.rarity}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">
                      {sellPrice}c
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={owned <= 0}
                    onClick={() => onSellCard(card, 1)}
                    className="w-full inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-amber-400/14 hover:bg-amber-400 hover:text-slate-950 disabled:bg-white/[0.04] disabled:text-slate-500 disabled:border-white/5 border border-amber-400/35 text-[11px] font-display font-bold text-amber-200 transition-colors min-h-[34px] tabular-nums"
                  >
                    {owned > 0 ? (
                      <>
                        <Coins className="w-3 h-3 shrink-0" />
                        <span>Sell +{sellPrice}c</span>
                      </>
                    ) : (
                      <span>Sold</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
          {boxModeActive && sorted.length > displayCards.length && (
            <p className="text-center text-xs text-slate-400">
              Showing top {displayCards.length} hits of {sorted.length} total cards. Every card is saved in your Binder.
            </p>
          )}
        </div>
      </div>
    );
  }

  const inCutscene = phase === 'reveal' && cutsceneState.active && cutsceneState.card !== null;

  if (inCutscene && cutsceneState.card) {
    return (
      <CutsceneOverlay
        cutsceneState={cutsceneState}
        subtitle={`${selectedSet.name} · Card ${revealIndex + 1}/${pulledCards.length}`}
        isNew={newCardUids.has(cutsceneState.card.uid)}
        onSkip={onSkipCutscene}
      />
    );
  }

  const revealGodPack = phase === 'reveal' && isGodPack(pulledCards);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between pt-16 pb-20 md:pb-5">
      {/* Insane Pull Banner */}
      {phase === 'reveal' && activeCard && isInsane && (
        <div
          className="animate-pull-banner pointer-events-none fixed top-16 left-1/2 z-40 px-4 py-1.5 rounded-lg border border-amber-300/60 bg-[#0e1522]/94 shadow-2xl text-center whitespace-nowrap"
          style={{ color: getRarityColor(activeCard.rarity) }}
        >
          <span className="font-display font-extrabold text-sm tracking-wide">
            {getRaritySymbol(activeCard.rarity)} {activeCard.rarity.toUpperCase()} PULL
          </span>
        </div>
      )}

      {/* Subtle top-left contextual info */}
      <div className="px-4 sm:px-6 flex items-start justify-between gap-4">
        {phase === 'pack' || phase === 'ripping' ? (
          <div className="pointer-events-auto">
            <p className="text-xs text-slate-400 font-medium tabular-nums">
              {selectedSet.era} · {selectedSet.year} · {selectedSet.totalCards} cards
              {pityCounter > 0 && ` · Luck ${pityCounter}/8`}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
              {selectedSet.name}
              {openMode === 'box' && ' Box'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 max-w-sm">
              {phase === 'ripping'
                ? openMode === 'box'
                  ? 'Opening Booster Display Box...'
                  : 'Tearing foil wrapper...'
                : openMode === 'box'
                ? '6 packs · 1 guaranteed Rainbow / Gold / Prismatic / Galaxy.'
                : 'Swipe the top crimp or tap Open Pack.'}
            </p>
          </div>
        ) : activeCard ? (
          <div className="pointer-events-auto">
            <p className="text-xs font-medium text-slate-400 tabular-nums flex items-center gap-1.5 flex-wrap">
              {revealGodPack && (
                <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300 text-slate-950 text-[10px] font-display font-extrabold tracking-wider">
                  GOD PACK
                </span>
              )}
              <span>
                {boxModeActive &&
                  `${openMode === 'box' ? 'Box' : 'Pack'} ${boxPackIndex + 1}/${boxPackTotal} · `}
                Card {revealIndex + 1}/{pulledCards.length} ·{' '}
                <span style={{ color: getRarityColor(activeCard.rarity) }}>
                  {getRaritySymbol(activeCard.rarity)} {activeCard.rarity}
                </span>
                {newCardUids.has(activeCard.uid) && (
                  <span className="text-amber-300 font-semibold"> · NEW</span>
                )}
              </span>
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
              {activeCard.name}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
              {activeCard.setCode} · {activeCard.collectorNumber} · {activeCard.marketValue}c
            </p>
          </div>
        ) : null}

        {phase === 'reveal' && activeCard && (
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            {(ownedCounts[activeCard.uid] ?? 0) > 0 && (
              <button
                type="button"
                onClick={() => onSellCard(activeCard, 1)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-amber-400/90 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 whitespace-nowrap shrink-0 min-h-[40px] tabular-nums"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>Sell +{getSellValue(activeCard.marketValue)}c</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onInspectCard(activeCard)}
              className="px-3 py-2 rounded-lg bg-[#0d121c]/90 border border-white/15 hover:bg-white/10 text-xs font-medium text-slate-100 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              Inspect
            </button>
          </div>
        )}
      </div>

      {/* Bottom Unified Collapsible Control Dock */}
      <div className="w-full flex flex-col items-center px-3 sm:px-4">
        {phase === 'pack' && (
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto mb-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0f1623]/92 border border-b-0 border-white/10 text-[11px] font-medium text-slate-300 hover:text-white transition-colors"
            aria-label={dockCollapsed ? 'Show pack selector' : 'Hide pack selector'}
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{dockCollapsed ? 'Show Packs' : 'Hide Packs'}</span>
          </button>
        )}

        {phase === 'pack' && !dockCollapsed && (
          <div className="pointer-events-auto w-full max-w-[980px] rounded-xl bg-[#0d1320]/94 border border-white/12 p-3 flex flex-col gap-2.5 shadow-2xl">
            {/* Top label row for PC clarity */}
            <div className="flex items-center justify-between gap-2 px-0.5 text-[11px] text-slate-400">
              <span className="font-mono tabular-nums">
                Set {selectedIndex + 1} / {PACK_SETS.length} · <span className="text-slate-300 hidden sm:inline">Use arrows, mouse wheel, or drag to browse</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => selectAdjacentSet(-1)}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-white/8 hover:bg-white/15 text-slate-200 font-medium min-h-[28px]"
                  aria-label="Previous set"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Prev Set</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectAdjacentSet(1)}
                  className="inline-flex items-center gap-0.5 px-2 py-1 rounded bg-white/8 hover:bg-white/15 text-slate-200 font-medium min-h-[28px]"
                  aria-label="Next set"
                >
                  <span className="hidden sm:inline">Next Set</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* PC-Friendly Scrollable 12 Expansion Sets with Left/Right Arrows */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollStripBy(-320)}
                className="hidden sm:inline-flex items-center justify-center w-9 h-12 rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 text-white shrink-0"
                aria-label="Scroll packs left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div
                ref={stripRef}
                onWheel={handleStripWheel}
                onPointerDown={handleStripPointerDown}
                onPointerMove={handleStripPointerMove}
                onPointerUp={handleStripPointerUp}
                onPointerLeave={handleStripPointerUp}
                className="flex-1 flex items-center gap-2 overflow-x-auto pb-1.5 cursor-grab active:cursor-grabbing select-none"
                style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(251,191,36,0.45) rgba(255,255,255,0.06)' }}
              >
                {PACK_SETS.map((set) => {
                  const active = set.id === selectedSet.id;
                  const price = openMode === 'box' ? set.boxCost : set.cost;
                  return (
                    <button
                      key={set.id}
                      ref={active ? activeBtnRef : null}
                      type="button"
                      onClick={() => {
                        if (dragStateRef.current.moved) {
                          dragStateRef.current.moved = false;
                          return;
                        }
                        onSelectSet(set);
                      }}
                      className={`shrink-0 text-left px-3 py-2 rounded-lg border transition-colors min-w-[136px] min-h-[48px] ${
                        active
                          ? 'bg-white/14 border-amber-400 text-white shadow-md'
                          : 'bg-white/[0.03] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: set.accentColor }}
                        />
                        <span className="font-mono text-[10px] tabular-nums text-slate-300">
                          {price === 0 ? 'FREE' : `${price}c`}
                        </span>
                      </div>
                      <p className="font-display font-bold text-xs mt-1 truncate whitespace-nowrap">
                        {set.name}
                      </p>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => scrollStripBy(320)}
                className="hidden sm:inline-flex items-center justify-center w-9 h-12 rounded-lg bg-white/8 hover:bg-white/16 border border-white/10 text-white shrink-0"
                aria-label="Scroll packs right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Bottom Controls: Mode Switch + Open Action */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/8">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06]">
                <button
                  type="button"
                  onClick={() => onChangeOpenMode('pack')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                    openMode === 'pack'
                      ? 'bg-white text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Single Pack</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangeOpenMode('box')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                    openMode === 'box'
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Booster Box (6)</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 flex-1 sm:flex-none justify-end">
                {openMode === 'pack' &&
                  ([3, 5, 10] as const).map((mult) => {
                    const mCost = selectedSet.cost * mult;
                    const canAffordMult = mCost === 0 || coins >= mCost;
                    const badgeStyle =
                      mult === 10
                        ? 'bg-fuchsia-500/22 hover:bg-fuchsia-500/34 border-fuchsia-400/50 text-fuchsia-100'
                        : mult === 5
                        ? 'bg-sky-500/22 hover:bg-sky-500/34 border-sky-400/50 text-sky-100'
                        : 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/45 text-cyan-100';
                    return (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => onOpenMultiPack(mult)}
                        disabled={!canAffordMult}
                        className={`inline-flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2.5 rounded-lg border disabled:opacity-35 text-xs font-display font-bold whitespace-nowrap shrink-0 min-h-[44px] tabular-nums transition-colors ${badgeStyle}`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span>{mCost === 0 ? `${mult}× Free` : `${mult}× · ${mCost}c`}</span>
                      </button>
                    );
                  })}
                {!canAfford && (
                  <button
                    type="button"
                    onClick={onClaimFreeCoins}
                    className="px-3.5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-display font-bold text-white whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    +500 Coins
                  </button>
                )}
                <button
                  type="button"
                  onClick={openMode === 'box' ? onOpenBox : onOpenPack}
                  disabled={!canAfford}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 disabled:text-slate-400 text-sm font-display font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {openMode === 'box'
                      ? cost === 0
                        ? 'Open Box Free'
                        : `Open Box · ${cost}c`
                      : cost === 0
                      ? 'Open Pack Free'
                      : `Open Pack · ${cost}c`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'reveal' && (
          <div className="pointer-events-auto w-full max-w-[740px] rounded-xl bg-[#0d1320]/94 border border-white/12 p-2.5 sm:p-3 flex items-center justify-between gap-2 shadow-2xl">
            <button
              type="button"
              onClick={onPrevReveal}
              disabled={revealIndex === 0}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-35 text-xs font-medium text-white whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Prev</span>
            </button>

            <button
              type="button"
              onClick={onSkipToSummary}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Layers className="w-4 h-4" />
              <span>Summary</span>
            </button>

            {boxModeActive && (
              <button
                type="button"
                onClick={onRipRemainingBox}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-xs font-medium text-sky-200 whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {openMode === 'box' ? 'Rip All Box' : `All ${boxPackTotal} Packs`}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onAdvanceReveal}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-sm font-display font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <span>
                {revealIndex >= pulledCards.length - 1
                  ? boxModeActive && boxPackIndex + 1 < boxPackTotal
                    ? `Pack ${boxPackIndex + 2}/${boxPackTotal}`
                    : 'Finish'
                  : 'Next Card'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
