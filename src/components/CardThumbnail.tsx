import { useState } from 'react';
import { getRarityColor, getRaritySymbol, TYPE_COLORS } from '../data/sets';
import { EnergyType, PokemonCard } from '../data/types';

export function EnergyBadge({ type, size = 14 }: { type: EnergyType; size?: number }) {
  const col = TYPE_COLORS[type];
  const letter: Record<EnergyType, string> = {
    Grass: 'G',
    Fire: 'R',
    Water: 'W',
    Lightning: 'L',
    Psychic: 'P',
    Fighting: 'F',
    Darkness: 'D',
    Metal: 'M',
    Dragon: 'N',
    Colorless: 'C',
  };
  return (
    <span
      className="inline-flex items-center justify-center rounded-full font-display font-bold shrink-0 border border-white/50 shadow-sm"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 30%, #ffffff 0%, ${col.primary} 38%, ${col.dark} 100%)`,
        fontSize: Math.max(7, size * 0.56),
        color: type === 'Lightning' || type === 'Colorless' ? '#0f172a' : '#ffffff',
      }}
      title={`${type} Energy`}
      aria-label={`${type} Energy`}
    >
      {letter[type]}
    </span>
  );
}

interface CardThumbnailProps {
  card: PokemonCard;
  ownedCount?: number;
  locked?: boolean;
  onClick?: () => void;
  compact?: boolean;
  isNew?: boolean;
}

export function CardThumbnail({
  card,
  ownedCount = 0,
  locked = false,
  onClick,
  compact = false,
  isNew = false,
}: CardThumbnailProps) {
  const [imgError, setImgError] = useState(false);
  const palette = TYPE_COLORS[card.type];
  const isGold = card.borderStyle === 'gold';
  const isRainbow = card.borderStyle === 'rainbow';
  const isPrismatic = card.borderStyle === 'prismatic';
  const isGalaxy = card.borderStyle === 'galaxy';
  const isFullArt = card.borderStyle === 'fullart' || isPrismatic || isGalaxy;
  const isHolo = card.foilPattern !== 'none' && !locked;

  const borderBg = isGalaxy
    ? 'linear-gradient(135deg, #312e81 0%, #c084fc 35%, #38bdf8 70%, #fde047 100%)'
    : isPrismatic
    ? 'linear-gradient(135deg, #67e8f9 0%, #f472b6 30%, #fde047 60%, #a78bfa 82%, #34d399 100%)'
    : isRainbow
    ? 'linear-gradient(135deg, #f472b6 0%, #fbbf24 25%, #34d399 50%, #38bdf8 75%, #c084fc 100%)'
    : isGold
    ? 'linear-gradient(135deg, #fde047 0%, #b45309 50%, #fef08a 100%)'
    : isFullArt
    ? `linear-gradient(135deg, #e2e8f0 0%, ${palette.primary} 50%, #94a3b8 100%)`
    : card.borderStyle === 'yellow'
    ? 'linear-gradient(135deg, #facc15 0%, #eab308 55%, #b45309 100%)'
    : 'linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 55%, #94a3b8 100%)';

  const bodyBg = isGalaxy
    ? 'linear-gradient(160deg, #09071a 0%, #2e1065 45%, #0c4a6e 80%, #050814 100%)'
    : isPrismatic
    ? 'linear-gradient(160deg, #1e1b4b 0%, #831843 38%, #0e7490 72%, #0f172a 100%)'
    : isRainbow
    ? 'linear-gradient(160deg, #fce7f3 0%, #fef3c7 30%, #d1fae5 62%, #e0f2fe 100%)'
    : isGold
    ? 'linear-gradient(160deg, #fef9c3 0%, #fde68a 45%, #b45309 100%)'
    : isFullArt
    ? `linear-gradient(160deg, ${palette.dark} 0%, ${palette.primary} 48%, #0f172a 100%)`
    : `linear-gradient(160deg, ${palette.light} 0%, ${palette.primary} 60%, ${palette.dark} 100%)`;

  const glintClass = isGalaxy
    ? 'galaxy-glint'
    : isPrismatic
    ? 'prismatic-glint'
    : isRainbow
    ? 'rainbow-glint'
    : isGold
    ? 'gold-glint'
    : 'holo-glint';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`card-tile group relative w-full text-left rounded-[10px] overflow-hidden transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-amber-400 focus-visible:outline-offset-2 ${
        locked ? 'opacity-65 saturate-[0.3]' : ''
      } ${isGalaxy || isPrismatic || isRainbow ? 'shadow-lg shadow-purple-500/20' : ''}`}
      style={{
        aspectRatio: '2.5 / 3.5',
        padding: compact ? 3 : 4,
        background: borderBg,
      }}
    >
      <div
        className="relative w-full h-full rounded-[7px] flex flex-col overflow-hidden"
        style={{
          background: bodyBg,
          padding: compact ? '4px 5px' : '6px 7px',
        }}
      >
        <div className="flex items-center justify-between gap-1 shrink-0">
          <span
            className={`font-display font-bold truncate leading-none ${
              compact ? 'text-[9px]' : 'text-[11px] sm:text-xs'
            } ${isFullArt ? 'text-white drop-shadow' : 'text-slate-900'}`}
          >
            {card.name}
          </span>
          <div className="flex items-center gap-0.5 shrink-0">
            <span
              className={`font-display font-extrabold tabular-nums leading-none ${
                compact ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
              } ${isFullArt ? 'text-amber-200' : 'text-slate-900'}`}
            >
              {card.hp}
            </span>
            <EnergyBadge type={card.type} size={compact ? 10 : 12} />
          </div>
        </div>

        <div
          className="relative w-full rounded-[4px] overflow-hidden mt-1 border border-white/50 flex items-center justify-center shrink-0"
          style={{
            height: compact ? '52%' : '54%',
            background: isGalaxy
              ? 'radial-gradient(circle at 50% 42%, #4c1d95 0%, #020617 78%)'
              : isPrismatic
              ? 'conic-gradient(from 45deg, #0891b2, #db2777, #7c3aed, #facc15, #0891b2)'
              : `radial-gradient(circle at 50% 42%, rgba(255,255,255,0.42) 0%, ${palette.primary} 48%, ${palette.dark} 100%)`,
          }}
        >
          {!imgError ? (
            <img
              src={card.artworkUrl}
              alt={card.name}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`w-[88%] h-[88%] object-contain drop-shadow-md transition-transform duration-200 group-hover:scale-105 ${
                locked ? 'brightness-[0.35] contrast-125' : ''
              }`}
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-1 opacity-80">
              <EnergyBadge type={card.type} size={compact ? 20 : 28} />
              <span className="font-mono text-[9px] font-bold text-white/90 tabular-nums">
                #{String(card.dexId).padStart(3, '0')}
              </span>
            </div>
          )}
        </div>

        {!compact && (
          <div
            className={`mt-1.5 rounded-[4px] px-1.5 py-1 flex-1 flex flex-col justify-center gap-0.5 min-h-0 ${
              isFullArt ? 'bg-slate-950/75 text-slate-100' : 'bg-white/78 text-slate-900'
            }`}
          >
            {card.attacks.slice(0, 2).map((atk) => (
              <div key={atk.name} className="flex items-center justify-between gap-1 leading-tight">
                <span className="font-display font-bold text-[9px] sm:text-[10px] truncate">
                  {atk.name}
                </span>
                <span className="font-display font-extrabold text-[9px] sm:text-[10px] tabular-nums shrink-0">
                  {atk.damage}
                  {atk.damageSuffix ?? ''}
                </span>
              </div>
            ))}
          </div>
        )}

        <div
          className={`mt-auto pt-1 flex items-center justify-between text-[8px] font-mono tabular-nums leading-none ${
            isFullArt ? 'text-slate-200' : 'text-slate-900'
          }`}
        >
          <span className="truncate">{card.setCode} {card.collectorNumber.split('/')[0]}</span>
          <span
            className="font-bold shrink-0"
            style={{
              color:
                isFullArt || isGold || isRainbow || isPrismatic || isGalaxy
                  ? getRarityColor(card.rarity)
                  : '#0f172a',
            }}
          >
            {getRaritySymbol(card.rarity)}
          </span>
        </div>

        {isHolo && <div className={`pointer-events-none absolute inset-0 ${glintClass}`} />}
      </div>

      {isNew && (
        <span className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[9px] font-display font-bold bg-amber-400 text-slate-950 shadow">
          NEW
        </span>
      )}
      {ownedCount > 1 && !locked && (
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 px-1 py-0.5 rounded text-[9px] font-mono font-bold bg-slate-950/85 text-slate-100 tabular-nums">
          ×{ownedCount}
        </span>
      )}
    </button>
  );
}
