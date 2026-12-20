import { Coins, RotateCw, Sparkles, Star, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRarityColor, getRarityOddsText, getRaritySymbol } from '../data/sets';
import { getEffectiveSellPrice, getGradeColor, getGradeLabel } from '../data/shopData';
import { GradedInfo, PokemonCard } from '../data/types';
import { EnergyBadge } from './CardThumbnail';

interface CardInspectModalProps {
  card: PokemonCard;
  ownedCount: number;
  graded?: GradedInfo;
  ownedUpgrades: string[];
  isFavorite: boolean;
  cutsceneActive?: boolean;
  onToggleFavorite: (uid: string) => void;
  onFlip: () => void;
  onPlayCutscene?: (asGodPack: boolean) => void;
  onClose: () => void;
  onSellCard: (card: PokemonCard, quantity: number) => void;
}

export function CardInspectModal({
  card,
  ownedCount,
  graded,
  ownedUpgrades,
  isFavorite,
  cutsceneActive = false,
  onToggleFavorite,
  onFlip,
  onPlayCutscene,
  onClose,
  onSellCard,
}: CardInspectModalProps) {
  const [confirmingSingle, setConfirmingSingle] = useState(false);

  useEffect(() => {
    setConfirmingSingle(false);
  }, [card.uid, ownedCount]);

  useEffect(() => {
    if (!confirmingSingle) return;
    const t = window.setTimeout(() => setConfirmingSingle(false), 3200);
    return () => window.clearTimeout(t);
  }, [confirmingSingle]);

  const unitSell = getEffectiveSellPrice(card, ownedUpgrades, graded);
  const extraCount = Math.max(0, ownedCount - 1);
  const extrasSell = unitSell * extraCount;

  const handleSellOne = () => {
    if (ownedCount === 1 && isFavorite && !confirmingSingle) {
      setConfirmingSingle(true);
      return;
    }
    setConfirmingSingle(false);
    onSellCard(card, 1);
  };

  if (cutsceneActive) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between md:justify-center md:items-end pt-16 pb-20 md:pb-6 px-3 sm:px-6">
      <div className="pointer-events-auto flex items-center justify-between md:hidden">
        <button
          type="button"
          onClick={onFlip}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0d1320]/94 border border-white/15 text-xs font-medium text-white min-h-[40px]"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Flip 3D</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite(card.uid)}
            className={`inline-flex items-center justify-center w-10 h-10 rounded-lg border ${
              isFavorite
                ? 'bg-amber-400/20 border-amber-400/60 text-amber-300'
                : 'bg-[#0d1320]/94 border-white/15 text-slate-300'
            }`}
            aria-label={isFavorite ? 'Remove favorite' : 'Favorite card'}
          >
            <Star className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#0d1320]/94 border border-white/15 text-white"
            aria-label="Close card inspector"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="pointer-events-auto w-full md:w-[348px] max-h-[46vh] md:max-h-[84vh] overflow-y-auto rounded-2xl bg-[#0d1320]/95 border border-white/12 p-4 sm:p-5 flex flex-col gap-3.5 shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-slate-400">
              {card.stage} · No. {String(card.dexId).padStart(4, '0')} ·{' '}
              <span style={{ color: getRarityColor(card.rarity) }}>
                {getRaritySymbol(card.rarity)} {card.rarity}
              </span>
            </p>
            <h2 className="font-display text-xl font-bold text-white truncate mt-0.5">
              {card.name}
            </h2>
          </div>
          <div className="hidden md:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(card.uid)}
              className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors ${
                isFavorite
                  ? 'bg-amber-400/20 border-amber-400/60 text-amber-300'
                  : 'bg-white/6 border-white/10 text-slate-300 hover:text-white'
              }`}
              aria-label={isFavorite ? 'Remove favorite' : 'Favorite card'}
            >
              <Star className="w-4 h-4" fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200"
              aria-label="Close card inspector"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between py-2 border-y border-white/10 text-xs">
          <div className="flex items-center gap-1.5">
            <EnergyBadge type={card.type} size={16} />
            <span className="font-medium text-slate-200">{card.type}</span>
          </div>
          <span className="font-mono font-bold text-amber-300 tabular-nums">HP {card.hp}</span>
          <span className="font-mono text-slate-400 tabular-nums">
            {card.setCode} · {card.collectorNumber}
          </span>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-300">
          <span>
            Owned: <strong className="text-white tabular-nums">×{ownedCount}</strong>
            {' · '}
            <strong className="text-white">{getRarityOddsText(card.rarity)}</strong>
          </span>
          <span className="font-mono text-amber-300 tabular-nums">Sell {unitSell}c</span>
        </div>

        {graded && (
          <div className="flex items-center justify-between rounded-lg bg-white/[0.05] border border-white/12 px-3 py-2 text-xs">
            <span className="font-display font-extrabold" style={{ color: getGradeColor(graded.grade) }}>
              {getGradeLabel(graded.grade)} SLAB
            </span>
            <span className="font-mono text-[11px] text-slate-300">CERT #{graded.certId}</span>
          </div>
        )}

        {card.ability && (
          <div className="text-xs">
            <p className="font-display font-bold text-rose-300">
              Ability · {card.ability.name}
            </p>
            <p className="text-slate-300 mt-0.5 leading-relaxed">{card.ability.effect}</p>
          </div>
        )}

        <div className="flex flex-col gap-2">
          {card.attacks.map((atk) => (
            <div key={atk.name} className="rounded-lg bg-white/[0.04] p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="flex items-center gap-0.5 shrink-0">
                    {atk.cost.map((c, i) => (
                      <EnergyBadge key={`${c}-${i}`} type={c} size={13} />
                    ))}
                  </div>
                  <span className="font-display font-bold text-sm text-white truncate">
                    {atk.name}
                  </span>
                </div>
                <span className="font-display font-extrabold text-sm text-amber-200 tabular-nums shrink-0">
                  {atk.damage}
                  {atk.damageSuffix ?? ''}
                </span>
              </div>
              {atk.effect && (
                <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{atk.effect}</p>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1">
          <span>Weak: {card.weakness} ×2</span>
          <span>Resist: {card.resistance ? `${card.resistance} -30` : '—'}</span>
          <span>Retreat: {card.retreat}</span>
        </div>

        <p className="text-[11px] italic text-slate-400 leading-relaxed border-t border-white/8 pt-2">
          {card.flavorText}
        </p>
        <p className="text-[11px] text-slate-400 font-mono tabular-nums">
          {card.setName} · Illus. {card.illustrator}
        </p>

        <div className="flex flex-col gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onFlip}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-medium text-white min-h-[42px]"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>Flip Card</span>
            </button>
            {ownedCount > 0 && (
              <button
                type="button"
                onClick={handleSellOne}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-xs font-display font-bold min-h-[42px] transition-colors ${
                  confirmingSingle
                    ? 'bg-rose-500 hover:bg-rose-400 text-white'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                <Coins className="w-3.5 h-3.5" />
                <span>
                  {confirmingSingle
                    ? 'Tap to Sell Fav'
                    : `Sell 1 (+${unitSell}c)`}
                </span>
              </button>
            )}
          </div>
          {onPlayCutscene && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onPlayCutscene(false)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/45 text-xs font-display font-bold text-fuchsia-100 min-h-[40px]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>3D Cutscene</span>
              </button>
              <button
                type="button"
                onClick={() => onPlayCutscene(true)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-gradient-to-r from-amber-400/25 via-pink-500/25 to-cyan-400/25 hover:from-amber-400/35 hover:to-cyan-400/35 border border-amber-300/50 text-xs font-display font-bold text-amber-200 min-h-[40px]"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>God Pack FX</span>
              </button>
            </div>
          )}
          {extraCount > 0 && (
            <button
              type="button"
              onClick={() => onSellCard(card, extraCount)}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-400/40 text-xs font-display font-bold text-emerald-200 min-h-[38px]"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>Sell {extraCount} {extraCount === 1 ? 'Extra' : 'Extras'} (+{extrasSell}c)</span>
            </button>
          )}
        </div>
        <p className="text-[10px] text-center text-slate-400">
          Drag the 3D card to inspect its holographic finish.
        </p>
      </div>
    </div>
  );
}
