import { Award, Check, Coins, Compass, Flame, Gift, Package, Sparkles, Star, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  getAvailableTitles,
  getClaimableQuestSummary,
  MYSTERY_CAPSULES,
} from '../data/megaData';
import { TOTAL_POKEMON_COUNT } from '../data/pokemonDb';
import {
  getBestRarityRank,
  getRarityColor,
  isHighRarity,
  PACK_SETS,
  reconstructCardFromUid,
} from '../data/sets';
import {
  getCollectorTitle,
  getEffectiveSellPrice,
  getGradeColor,
  getGradeLabel,
  getXpForLevel,
} from '../data/shopData';
import {
  MysteryCapsuleDef,
  PackSet,
  PokemonCard,
  QualityMode,
  SaveData,
} from '../data/types';
import { CardThumbnail } from './CardThumbnail';

interface SetsShopViewProps {
  save: SaveData;
  todayStr: string;
  onChoosePack: (set: PackSet, mode: 'pack' | 'box') => void;
  onBuySealedPack: (set: PackSet) => void;
  onOpenSealedPack: (set: PackSet) => void;
  onBuyMysteryCapsule: (capsule: MysteryCapsuleDef) => void;
  onSelectTitle: (title: string) => void;
  onClaimDaily: () => void;
  onOpenQuests: () => void;
  onBulkSell: () => void;
  onOpenSellView: () => void;
  onOpenShop: () => void;
  onChangeQuality: (mode: QualityMode) => void;
  onInspectCard: (card: PokemonCard) => void;
}

export function SetsShopView({
  save,
  todayStr,
  onChoosePack,
  onBuySealedPack,
  onOpenSealedPack,
  onBuyMysteryCapsule,
  onSelectTitle,
  onClaimDaily,
  onOpenQuests,
  onBulkSell,
  onOpenSellView,
  onOpenShop,
  onChangeQuality,
  onInspectCard,
}: SetsShopViewProps) {
  const uniqueOwned = Object.keys(save.ownedDex).length;
  const canClaimDaily = save.lastDailyClaim !== todayStr;
  const xpNeeded = getXpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / Math.max(1, xpNeeded)) * 100));
  const questSummary = getClaimableQuestSummary(save, todayStr);
  const availableTitles = useMemo(() => getAvailableTitles(save), [save]);
  const activeTitle = save.selectedTitle || getCollectorTitle(save.level);

  const sealedTotal = useMemo(
    () => Object.values(save.sealedPackCounts).reduce((sum, n) => sum + (n > 0 ? n : 0), 0),
    [save.sealedPackCounts]
  );

  const { topPulls, duplicateCount, duplicateValue, gradedCount } = useMemo(() => {
    const ownedCards: { card: PokemonCard; count: number }[] = [];
    let dupCnt = 0;
    let dupVal = 0;
    let grdCnt = 0;
    for (const [uid, count] of Object.entries(save.ownedCounts)) {
      if (count <= 0) continue;
      const card = reconstructCardFromUid(uid);
      if (!card) continue;
      ownedCards.push({ card, count });
      if (save.gradedCards[uid]) grdCnt += 1;
      if (count > 1) {
        const extra = count - 1;
        dupCnt += extra;
        dupVal += getEffectiveSellPrice(card, save.ownedUpgrades, save.gradedCards[uid]) * extra;
      }
    }
    ownedCards.sort(
      (a, b) =>
        getBestRarityRank(b.card.rarity) - getBestRarityRank(a.card.rarity) ||
        b.card.marketValue - a.card.marketValue
    );
    return {
      topPulls: ownedCards
        .filter(
          (x) =>
            isHighRarity(x.card.rarity) ||
            save.gradedCards[x.card.uid] ||
            save.favoriteUids.includes(x.card.uid)
        )
        .slice(0, 12),
      duplicateCount: dupCnt,
      duplicateValue: dupVal,
      gradedCount: grdCnt,
    };
  }, [save.ownedCounts, save.favoriteUids, save.gradedCards, save.ownedUpgrades]);

  return (
    <div className="absolute inset-0 z-20 bg-[#090d16] pt-14 md:pt-16 pb-20 md:pb-8 overflow-y-auto">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col gap-6">
        {/* Top Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-400 tabular-nums">
              Lv. {save.level} {activeTitle} · {save.xp}/{xpNeeded} XP · {uniqueOwned}/{TOTAL_POKEMON_COUNT} Pokémon
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
              Vault &amp; Sealed Storage
            </h1>
            <div className="w-56 h-1.5 rounded-full bg-white/10 overflow-hidden mt-2">
              <div className="h-full bg-amber-400 transition-all" style={{ width: `${xpPct}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenQuests}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/40 text-xs font-display font-bold text-purple-100 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Flame className="w-4 h-4 text-amber-300" />
              <span>Quests{questSummary.total > 0 ? ` (${questSummary.total})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-xs font-display font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Compass className="w-4 h-4" />
              <span>3D Shop</span>
            </button>
            <button
              type="button"
              onClick={onOpenSellView}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-display font-bold text-white transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Coins className="w-4 h-4 text-amber-300" />
              <span>Sell Cards</span>
            </button>
            {duplicateCount > 0 && (
              <button
                type="button"
                onClick={onBulkSell}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-display font-bold text-emerald-200 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <Trash2 className="w-4 h-4 text-emerald-300" />
                <span>Sell {duplicateCount} Extras (+{duplicateValue}c)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClaimDaily}
              disabled={!canClaimDaily}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/8 disabled:text-slate-400 text-sm font-display font-bold text-slate-950 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <Gift className="w-4 h-4" />
              <span>{canClaimDaily ? 'Daily +600c' : 'Claimed Today'}</span>
            </button>
          </div>
        </div>

        {/* Career Stats Strip + Phone Performance */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="rounded-xl bg-white/[0.04] border border-white/8 p-4">
            <p className="text-xs text-slate-400">PokéCoins</p>
            <p className="font-display text-2xl font-bold text-amber-300 tabular-nums mt-1">
              {save.coins}
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.04] border border-white/8 p-4">
            <p className="text-xs text-slate-400">Packs / Boxes</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
              {save.packsOpened} / {save.boxesOpened}
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.04] border border-white/8 p-4">
            <p className="text-xs text-slate-400">Sealed / Slabs</p>
            <p className="font-display text-2xl font-bold text-cyan-300 tabular-nums mt-1">
              {sealedTotal} / {gradedCount}
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.04] border border-white/8 p-4">
            <p className="text-xs text-slate-400">Gym / Record</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums mt-1">
              {save.gymClearedIds.length}/6 · {save.battleWins}W
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xl bg-white/[0.04] border border-white/8 p-4 flex flex-col justify-between gap-2">
            <p className="text-xs text-slate-400">3D Performance</p>
            <div className="grid grid-cols-3 gap-1">
              {(['eco', 'auto', 'high'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeQuality(m)}
                  className={`py-1.5 rounded text-[11px] font-mono font-bold uppercase min-h-[34px] ${
                    save.qualityMode === m
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/8 text-slate-300 hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Mystery Capsules */}
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-pink-400" />
              <span>Mystery Capsules</span>
            </h2>
            <p className="text-xs text-slate-400">
              High-voltage instant hits: graded slabs, triple Holo+ packs, and guaranteed secret rares.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {MYSTERY_CAPSULES.map((cap) => {
              const canAfford = save.coins >= cap.cost;
              return (
                <div
                  key={cap.id}
                  className="rounded-xl border border-white/12 p-4 flex flex-col justify-between gap-3"
                  style={{
                    background: `linear-gradient(150deg, ${cap.accentColor}22 0%, rgba(13,19,32,0.94) 68%)`,
                  }}
                >
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">{cap.name}</h3>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">{cap.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyMysteryCapsule(cap)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-400 text-xs font-display font-bold text-slate-950 min-h-[42px]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Open · {cap.cost} Coins</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Collector Title Picker */}
        <section className="rounded-xl bg-white/[0.04] border border-white/10 p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-300" />
              <span>Collector Title</span>
            </h2>
            <span className="text-[11px] font-mono text-slate-400">
              {availableTitles.length} unlocked
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {availableTitles.map((title) => {
              const selected = activeTitle === title;
              return (
                <button
                  key={title}
                  type="button"
                  onClick={() => onSelectTitle(title)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                    selected
                      ? 'bg-amber-400 text-slate-950 border-amber-400 font-bold'
                      : 'bg-white/[0.04] text-slate-200 border-white/12 hover:bg-white/10'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5" />}
                  <span>{title}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Hall of Fame Showcase */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-white">Hall of Fame Pulls</h2>
              <p className="text-xs text-slate-400">
                Your rarest Rainbow, Gold, Prismatic Tera, Galaxy Secret, and graded slabs.
              </p>
            </div>
            <Star className="w-4 h-4 text-amber-400 shrink-0" />
          </div>

          {topPulls.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-6 text-center text-xs text-slate-400">
              Open packs, Mystery Capsules, or a Booster Box to pull rare cards into your Hall of Fame.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {topPulls.map(({ card, count }) => {
                const graded = save.gradedCards[card.uid];
                return (
                  <div key={card.uid} className="flex flex-col gap-1">
                    <CardThumbnail
                      card={card}
                      ownedCount={count}
                      onClick={() => onInspectCard(card)}
                    />
                    <span
                      className="text-[10px] font-medium truncate px-0.5"
                      style={{
                        color: graded ? getGradeColor(graded.grade) : getRarityColor(card.rarity),
                      }}
                    >
                      {graded ? `${getGradeLabel(graded.grade)} · ${card.rarity}` : card.rarity}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Sealed Pack Vault & All 12 Expansions */}
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-amber-300" />
                <span>Sealed Pack Vault &amp; All {PACK_SETS.length} Expansions</span>
              </h2>
              <p className="text-xs text-slate-400">
                Stash sealed packs here from weekly quests, streaks, or purchases — rip them anytime for free!
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {PACK_SETS.map((set) => {
              const storedQty = save.sealedPackCounts[set.id] ?? 0;
              return (
                <div
                  key={set.id}
                  className="rounded-xl border border-white/10 overflow-hidden flex flex-col justify-between transition-colors hover:border-white/25"
                  style={{
                    background: `linear-gradient(155deg, ${set.packBgTop} 0%, #0d1320 58%, ${set.packBgBottom} 100%)`,
                  }}
                >
                  <div className="p-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums">
                      <span>{set.era} · {set.year}</span>
                      <span>
                        {storedQty > 0 ? `${storedQty} Sealed · ` : ''}
                        {set.code}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">{set.name}</h3>
                    <p className="text-xs text-slate-200/90 leading-relaxed">{set.tagline}</p>
                  </div>

                  <div className="px-3 py-3 bg-black/42 flex flex-col gap-2 border-t border-white/10">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onChoosePack(set, 'pack')}
                        className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 text-xs font-display font-bold text-white whitespace-nowrap min-h-[38px]"
                      >
                        <Coins className="w-3.5 h-3.5 text-amber-300" />
                        <span>{set.cost === 0 ? 'Free' : `${set.cost}c`}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onChoosePack(set, 'box')}
                        className="flex-1 px-2.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 whitespace-nowrap min-h-[38px]"
                      >
                        {set.boxCost === 0 ? 'Box Free' : `Box ${set.boxCost}c`}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {set.cost > 0 && (
                        <button
                          type="button"
                          disabled={save.coins < set.cost}
                          onClick={() => onBuySealedPack(set)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-40 text-[11px] font-medium text-slate-200 whitespace-nowrap min-h-[34px]"
                        >
                          Stash Sealed ({set.cost}c)
                        </button>
                      )}
                      {storedQty > 0 && (
                        <button
                          type="button"
                          onClick={() => onOpenSealedPack(set)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[11px] font-display font-bold text-slate-950 whitespace-nowrap min-h-[34px]"
                        >
                          Rip Sealed ({storedQty})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
