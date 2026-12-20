import { Coins, Search, Star, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { POKEMON_DB, TOTAL_POKEMON_COUNT } from '../data/pokemonDb';
import {
  getBestRarityRank,
  getCatalogCardForDex,
  getRarityColor,
  isHighRarity,
  PACK_SETS,
  reconstructCardFromUid,
} from '../data/sets';
import { getEffectiveSellPrice, getGradeColor, getGradeLabel } from '../data/shopData';
import { EnergyType, GradedInfo, PokemonCard, SaveData } from '../data/types';
import { CardThumbnail } from './CardThumbnail';

export type BinderViewMode = 'pokedex' | 'owned';

interface BinderViewProps {
  save: SaveData;
  initialMode?: BinderViewMode;
  onModeChange?: (mode: BinderViewMode) => void;
  onInspectCard: (card: PokemonCard) => void;
  onSellCard: (card: PokemonCard, quantity: number) => void;
  onBulkSellBatch: (items: Array<{ uid: string; qty: number }>, label: string) => void;
}

const ENERGY_FILTERS: Array<EnergyType | 'All'> = [
  'All',
  'Grass',
  'Fire',
  'Water',
  'Lightning',
  'Psychic',
  'Fighting',
  'Darkness',
  'Metal',
  'Dragon',
  'Colorless',
];

const GEN_FILTERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

type OwnedFilter = 'all' | 'duplicates' | 'common' | 'high';
type OwnedSort = 'value_desc' | 'value_asc' | 'count_desc' | 'name_asc';

export function BinderView({
  save,
  initialMode = 'pokedex',
  onModeChange,
  onInspectCard,
  onSellCard,
  onBulkSellBatch,
}: BinderViewProps) {
  const [viewMode, setViewMode] = useState<BinderViewMode>(initialMode);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<EnergyType | 'All'>('All');
  const [genFilter, setGenFilter] = useState<number>(0);
  const [ownership, setOwnership] = useState<'all' | 'owned' | 'missing'>('all');
  const [setFilter, setSetFilter] = useState<string>('all');
  const [ownedFilter, setOwnedFilter] = useState<OwnedFilter>('all');
  const [ownedSort, setOwnedSort] = useState<OwnedSort>('value_desc');
  const [limit, setLimit] = useState(60);
  const [confirmBulkKey, setConfirmBulkKey] = useState<string | null>(null);

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (!confirmBulkKey) return;
    const t = window.setTimeout(() => setConfirmBulkKey(null), 3500);
    return () => window.clearTimeout(t);
  }, [confirmBulkKey]);

  const switchViewMode = (mode: BinderViewMode) => {
    setViewMode(mode);
    setLimit(60);
    setConfirmBulkKey(null);
    onModeChange?.(mode);
  };

  const ownedDexCount = useMemo(
    () => POKEMON_DB.filter((p) => save.ownedDex[p.id]).length,
    [save.ownedDex]
  );

  const pct = Math.round((ownedDexCount / TOTAL_POKEMON_COUNT) * 100);

  // All actual owned card prints
  const ownedEntries = useMemo(() => {
    const list: Array<{
      card: PokemonCard;
      count: number;
      isFav: boolean;
      graded?: GradedInfo;
      sellUnit: number;
    }> = [];
    for (const [uid, count] of Object.entries(save.ownedCounts)) {
      if (count <= 0) continue;
      const card = reconstructCardFromUid(uid);
      if (!card) continue;
      const graded = save.gradedCards[uid];
      list.push({
        card,
        count,
        isFav: save.favoriteUids.includes(uid),
        graded,
        sellUnit: getEffectiveSellPrice(card, save.ownedUpgrades, graded),
      });
    }
    return list;
  }, [save.ownedCounts, save.favoriteUids, save.gradedCards, save.ownedUpgrades]);

  const totalOwnedCards = useMemo(
    () => ownedEntries.reduce((sum, e) => sum + e.count, 0),
    [ownedEntries]
  );

  const totalCollectionSellValue = useMemo(
    () => ownedEntries.reduce((sum, e) => sum + e.sellUnit * e.count, 0),
    [ownedEntries]
  );

  const duplicateBatch = useMemo(() => {
    const items: Array<{ uid: string; qty: number }> = [];
    let qtySum = 0;
    let coinSum = 0;
    for (const e of ownedEntries) {
      if (e.count > 1) {
        const extra = e.count - 1;
        items.push({ uid: e.card.uid, qty: extra });
        qtySum += extra;
        coinSum += extra * e.sellUnit;
      }
    }
    return { items, qtySum, coinSum };
  }, [ownedEntries]);

  const commonBatch = useMemo(() => {
    const items: Array<{ uid: string; qty: number }> = [];
    let qtySum = 0;
    let coinSum = 0;
    for (const e of ownedEntries) {
      if (e.isFav) continue;
      if (e.card.rarity === 'Common' || e.card.rarity === 'Uncommon') {
        items.push({ uid: e.card.uid, qty: e.count });
        qtySum += e.count;
        coinSum += e.count * e.sellUnit;
      }
    }
    return { items, qtySum, coinSum };
  }, [ownedEntries]);

  const filteredDex = useMemo(() => {
    const q = search.trim().toLowerCase();
    const setObj = setFilter === 'all' ? null : PACK_SETS.find((s) => s.id === setFilter);
    return POKEMON_DB.filter((p) => {
      if (typeFilter !== 'All' && p.type !== typeFilter) return false;
      if (genFilter !== 0 && p.gen !== genFilter) return false;
      if (setObj && !setObj.poolDexIds.includes(p.id)) return false;
      const isOwned = !!save.ownedDex[p.id];
      if (ownership === 'owned' && !isOwned) return false;
      if (ownership === 'missing' && isOwned) return false;
      if (q && !p.name.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
      return true;
    });
  }, [search, typeFilter, genFilter, ownership, setFilter, save.ownedDex]);

  const filteredOwned = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = ownedEntries.filter((e) => {
      if (typeFilter !== 'All' && e.card.type !== typeFilter) return false;
      if (genFilter !== 0 && e.card.gen !== genFilter) return false;
      if (setFilter !== 'all' && e.card.setId !== setFilter) return false;
      if (ownedFilter === 'duplicates' && e.count <= 1) return false;
      if (ownedFilter === 'common' && e.card.rarity !== 'Common' && e.card.rarity !== 'Uncommon') return false;
      if (ownedFilter === 'high' && !isHighRarity(e.card.rarity)) return false;
      if (
        q &&
        !e.card.name.toLowerCase().includes(q) &&
        !e.card.rarity.toLowerCase().includes(q) &&
        !String(e.card.dexId).includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (ownedSort === 'value_desc') {
        return (
          b.sellUnit - a.sellUnit ||
          getBestRarityRank(b.card.rarity) - getBestRarityRank(a.card.rarity) ||
          a.card.name.localeCompare(b.card.name)
        );
      }
      if (ownedSort === 'value_asc') {
        return a.sellUnit - b.sellUnit || a.card.name.localeCompare(b.card.name);
      }
      if (ownedSort === 'count_desc') {
        return b.count - a.count || b.sellUnit - a.sellUnit;
      }
      return a.card.name.localeCompare(b.card.name);
    });
    return list;
  }, [ownedEntries, search, typeFilter, genFilter, setFilter, ownedFilter, ownedSort]);

  const dexCopyCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const [uid, cnt] of Object.entries(save.ownedCounts)) {
      const parts = uid.split('-');
      const dex = Number(parts[1]);
      if (!Number.isNaN(dex)) counts[dex] = (counts[dex] ?? 0) + cnt;
    }
    return counts;
  }, [save.ownedCounts]);

  const visibleDex = filteredDex.slice(0, limit);
  const visibleOwned = filteredOwned.slice(0, limit);

  const triggerBulkSell = (
    key: string,
    items: Array<{ uid: string; qty: number }>,
    label: string
  ) => {
    if (items.length === 0) return;
    if (key === 'common' && confirmBulkKey !== key) {
      setConfirmBulkKey(key);
      return;
    }
    setConfirmBulkKey(null);
    onBulkSellBatch(items, label);
  };

  return (
    <div className="absolute inset-0 z-20 bg-[#0b1019] pt-14 md:pt-16 pb-20 md:pb-8 overflow-y-auto">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Header & Mode Switch */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="text-xs font-medium text-slate-400 tabular-nums">
              {ownedDexCount} / {TOTAL_POKEMON_COUNT} Pokémon ({pct}%) · {totalOwnedCards} cards owned · Sell value{' '}
              <span className="font-mono text-amber-300">{totalCollectionSellValue}c</span>
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
              {viewMode === 'owned' ? 'My Cards & Sell' : 'PokéDex Binder'}
            </h1>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06]">
            <button
              type="button"
              onClick={() => switchViewMode('pokedex')}
              className={`px-3.5 py-2 rounded-md text-xs font-display font-bold transition-colors whitespace-nowrap min-h-[38px] ${
                viewMode === 'pokedex'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              PokéDex ({TOTAL_POKEMON_COUNT})
            </button>
            <button
              type="button"
              onClick={() => switchViewMode('owned')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-display font-bold transition-colors whitespace-nowrap min-h-[38px] ${
                viewMode === 'owned'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Coins className="w-3.5 h-3.5" />
              <span>My Cards &amp; Sell ({ownedEntries.length})</span>
            </button>
          </div>
        </div>

        {/* Bulk Sell Bar (shown in Owned mode) */}
        {viewMode === 'owned' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/25 bg-amber-400/[0.05] px-4 py-3">
            <div className="text-xs text-slate-200">
              <p className="font-display font-bold text-amber-300">
                Quick Sell Market ({save.ownedUpgrades.includes('trade_permit') ? '85% VIP' : '70%'} Value)
              </p>
              <p className="text-slate-400 mt-0.5">
                Sell any card individually below, or bulk-sell extras and common/uncommon prints. Favorited cards are kept safe.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={duplicateBatch.qtySum === 0}
                onClick={() =>
                  triggerBulkSell('dups', duplicateBatch.items, 'duplicate cards')
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/8 disabled:text-slate-500 text-xs font-display font-bold text-slate-950 whitespace-nowrap min-h-[38px]"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>
                  {duplicateBatch.qtySum > 0
                    ? `Sell ${duplicateBatch.qtySum} Extras (+${duplicateBatch.coinSum}c)`
                    : 'No Extras'}
                </span>
              </button>
              <button
                type="button"
                disabled={commonBatch.qtySum === 0}
                onClick={() =>
                  triggerBulkSell('common', commonBatch.items, 'Common & Uncommon cards')
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-display font-bold whitespace-nowrap min-h-[38px] transition-colors disabled:bg-white/8 disabled:text-slate-500 ${
                  confirmBulkKey === 'common'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-white/10 hover:bg-white/16 text-white'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {commonBatch.qtySum === 0
                    ? 'No C/U Cards'
                    : confirmBulkKey === 'common'
                    ? `Confirm Sell ${commonBatch.qtySum} C/U (+${commonBatch.coinSum}c)`
                    : `Sell C/U (${commonBatch.qtySum} · +${commonBatch.coinSum}c)`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setLimit(60);
                }}
                placeholder={
                  viewMode === 'owned'
                    ? 'Search owned card, rarity, or Dex #'
                    : 'Search name or Dex # (e.g. Charizard, 151)'
                }
                className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:border-amber-400/70"
              />
            </div>

            {viewMode === 'pokedex' ? (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06]">
                {(['all', 'owned', 'missing'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setOwnership(mode)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                      ownership === mode
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/[0.06] overflow-x-auto no-scrollbar">
                {(
                  [
                    ['all', 'All'],
                    ['duplicates', 'Extras'],
                    ['common', 'C / U'],
                    ['high', 'Rare+'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setOwnedFilter(id);
                      setLimit(60);
                    }}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                      ownedFilter === id
                        ? 'bg-amber-400 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <select
              value={setFilter}
              onChange={(e) => {
                setSetFilter(e.target.value);
                setLimit(60);
              }}
              aria-label="Filter by expansion pack"
              className="px-3 py-2.5 rounded-lg bg-[#141d2e] border border-white/10 text-xs font-medium text-slate-100 focus:outline-none focus:border-amber-400/70 min-h-[42px]"
            >
              <option value="all">All {PACK_SETS.length} Packs</option>
              {PACK_SETS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.year})
                </option>
              ))}
            </select>

            {viewMode === 'owned' && (
              <select
                value={ownedSort}
                onChange={(e) => setOwnedSort(e.target.value as OwnedSort)}
                aria-label="Sort owned cards"
                className="px-3 py-2.5 rounded-lg bg-[#141d2e] border border-white/10 text-xs font-medium text-slate-100 focus:outline-none focus:border-amber-400/70 min-h-[42px]"
              >
                <option value="value_desc">Highest Value</option>
                <option value="value_asc">Lowest Value</option>
                <option value="count_desc">Most Copies</option>
                <option value="name_asc">Name A–Z</option>
              </select>
            )}
          </div>

          {/* Type segmented scroll bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {ENERGY_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setLimit(60);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                  typeFilter === t
                    ? 'bg-white text-slate-950 font-semibold'
                    : 'bg-white/[0.05] text-slate-300 hover:bg-white/[0.1]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Generation filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {GEN_FILTERS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setGenFilter(g);
                  setLimit(60);
                }}
                className={`px-2.5 py-1 rounded text-[11px] font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 min-h-[32px] ${
                  genFilter === g
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                    : 'bg-transparent text-slate-400 hover:text-slate-200 border border-white/10'
                }`}
              >
                {g === 0 ? 'All Gens' : `Gen ${g}`}
              </button>
            ))}
          </div>
        </div>

        {/* Results Grid */}
        {viewMode === 'pokedex' ? (
          visibleDex.length === 0 ? (
            <div className="py-16 text-center border border-white/10 rounded-xl bg-white/[0.02]">
              <p className="text-sm text-slate-300 font-medium">No Pokémon match your filters.</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('All');
                  setGenFilter(0);
                  setOwnership('all');
                  setSetFilter('all');
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3 sm:gap-4">
                {visibleDex.map((species) => {
                  const card = getCatalogCardForDex(species.id);
                  const owned = !!save.ownedDex[species.id];
                  const cnt = dexCopyCounts[species.id] ?? 0;
                  return (
                    <div key={species.id} className="flex flex-col gap-1">
                      <CardThumbnail
                        card={card}
                        ownedCount={cnt}
                        locked={!owned}
                        onClick={() => onInspectCard(card)}
                      />
                      <div className="flex items-center justify-between text-[11px] px-0.5 text-slate-400 font-mono tabular-nums">
                        <span>#{String(species.id).padStart(3, '0')}</span>
                        <span>{owned ? `Owned (${cnt})` : 'Locked'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {filteredDex.length > limit && (
                <div className="flex justify-center pt-2">
                  <button
                    type="button"
                    onClick={() => setLimit((prev) => prev + 60)}
                    className="px-6 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors min-h-[44px]"
                  >
                    Load More ({filteredDex.length - limit} remaining)
                  </button>
                </div>
              )}
            </>
          )
        ) : visibleOwned.length === 0 ? (
          <div className="py-16 text-center border border-white/10 rounded-xl bg-white/[0.02]">
            <p className="text-sm text-slate-300 font-medium">
              {ownedEntries.length === 0
                ? 'You have no cards yet. Open a free Base Set pack to start collecting!'
                : 'No owned cards match your filters.'}
            </p>
            {ownedEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setTypeFilter('All');
                  setGenFilter(0);
                  setOwnedFilter('all');
                  setSetFilter('all');
                }}
                className="mt-3 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3 sm:gap-4">
              {visibleOwned.map(({ card, count, isFav, graded, sellUnit }) => (
                <div key={card.uid} className="flex flex-col gap-1.5">
                  <CardThumbnail
                    card={card}
                    ownedCount={count}
                    onClick={() => onInspectCard(card)}
                  />
                  <div className="flex items-center justify-between gap-1 text-[10px] px-0.5">
                    <span
                      className="font-medium truncate inline-flex items-center gap-0.5"
                      style={{ color: graded ? getGradeColor(graded.grade) : getRarityColor(card.rarity) }}
                    >
                      {isFav && <Star className="w-2.5 h-2.5 text-amber-400 shrink-0" fill="currentColor" />}
                      <span className="truncate">
                        {graded ? `${getGradeLabel(graded.grade)} · ${card.rarity}` : card.rarity}
                      </span>
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums shrink-0">
                      ×{count}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSellCard(card, 1)}
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-amber-400/15 hover:bg-amber-400 hover:text-slate-950 border border-amber-400/40 text-[11px] font-display font-bold text-amber-200 transition-colors min-h-[34px] tabular-nums"
                    >
                      <Coins className="w-3 h-3 shrink-0" />
                      <span>Sell {sellUnit}c</span>
                    </button>
                    {count > 1 && (
                      <button
                        type="button"
                        onClick={() => onSellCard(card, count - 1)}
                        className="px-2 py-1.5 rounded-md bg-white/8 hover:bg-emerald-500/30 border border-white/12 text-[10px] font-mono font-bold text-slate-200 min-h-[34px] shrink-0 tabular-nums"
                        title={`Sell all ${count - 1} extras`}
                      >
                        +{count - 1}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {filteredOwned.length > limit && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setLimit((prev) => prev + 60)}
                  className="px-6 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors min-h-[44px]"
                >
                  Load More ({filteredOwned.length - limit} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
