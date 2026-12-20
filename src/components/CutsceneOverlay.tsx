import { FastForward, Sparkles } from 'lucide-react';
import { getBestRarityRank, getRarityColor, getRaritySymbol } from '../data/sets';
import { CutsceneState } from '../engine/threeStage';

interface CutsceneOverlayProps {
  cutsceneState: CutsceneState;
  subtitle: string;
  isNew?: boolean;
  onSkip: () => void;
}

export function CutsceneOverlay({
  cutsceneState,
  subtitle,
  isNew = false,
  onSkip,
}: CutsceneOverlayProps) {
  if (!cutsceneState.active || !cutsceneState.card) return null;

  const cCard = cutsceneState.card;
  const isGodPack = cutsceneState.isGodPack;
  const rarityColor = isGodPack ? '#fde047' : getRarityColor(cCard.rarity);
  const rarityRank = getBestRarityRank(cCard.rarity);
  const isCharging = cutsceneState.phase === 'charge';
  const isDrop = cutsceneState.phase === 'drop';

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between">
      {/* Drop Impact Screen Flash (compositor-only opacity animation, zero blur) */}
      {isDrop && (
        <div
          className="animate-cutscene-flash pointer-events-none fixed inset-0 z-50"
          style={{
            background: isGodPack
              ? 'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.96) 0%, rgba(253,224,71,0.72) 32%, rgba(236,72,153,0.38) 58%, transparent 82%)'
              : `radial-gradient(circle at 50% 48%, rgba(255,255,255,0.92) 0%, ${rarityColor}88 38%, transparent 78%)`,
          }}
        />
      )}

      {/* Top Cinema Letterbox Bar */}
      <div className="animate-cinema-top safe-top w-full bg-[#04060c] border-b border-white/10 px-4 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-4">
        <div className="flex flex-col min-w-0">
          <span
            className="text-[11px] sm:text-xs font-mono font-bold tracking-[0.2em] uppercase inline-flex items-center gap-1.5"
            style={{ color: rarityColor }}
          >
            {isGodPack && <Sparkles className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">
              {isGodPack
                ? isCharging
                  ? 'COSMIC GOD PACK AWAKENING'
                  : 'GOD PACK · 10/10 ULTRA TO GALAXY SECRET'
                : isCharging
                ? rarityRank >= 9
                  ? 'COSMIC ANOMALY DETECTED'
                  : rarityRank >= 7
                  ? 'MYTHIC ENERGY SURGE'
                  : 'RARE SIGNAL SURGE'
                : `${getRaritySymbol(cCard.rarity)} ${cCard.rarity.toUpperCase()} SUMMON`}
            </span>
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums mt-0.5 truncate">
            {subtitle}
          </span>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/18 border border-white/15 text-xs font-display font-bold text-white transition-colors min-h-[44px] whitespace-nowrap shrink-0"
        >
          <FastForward className="w-3.5 h-3.5" />
          <span>Skip</span>
        </button>
      </div>

      {/* Center stays 100% open and unobstructed for the 3D Summoning Vortex & Card */}
      <div className="flex-1" />

      {/* Bottom Cinema Letterbox Bar */}
      <div className="animate-cinema-bottom safe-bottom w-full bg-[#04060c] border-t border-white/10 px-4 sm:px-8 py-4 sm:py-5 flex items-center justify-center min-h-[96px] sm:min-h-[112px]">
        {isCharging ? (
          <div className="text-center">
            <p
              className="font-display text-lg sm:text-2xl font-extrabold tracking-wide"
              style={{ color: rarityColor }}
            >
              {isGodPack
                ? 'God Pack Seal Shattering...'
                : rarityRank >= 9
                ? 'Breaking Dimensional Seal...'
                : rarityRank >= 7
                ? 'Prismatic Resonance Rising...'
                : 'Ultra Rare Aura Awakening...'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {isGodPack
                ? 'Every card inside is Ultra Rare to Galaxy Secret · Tap or press Space to skip'
                : 'Tap anywhere or press Space to skip'}
            </p>
          </div>
        ) : (
          <div className="animate-cutscene-title w-full max-w-2xl flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                {isGodPack && (
                  <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-amber-300 via-pink-400 to-cyan-300 text-slate-950 text-[10px] font-display font-extrabold tracking-wider">
                    GOD PACK
                  </span>
                )}
                <span
                  className="text-xs font-mono font-bold tracking-[0.16em] uppercase"
                  style={{ color: getRarityColor(cCard.rarity) }}
                >
                  {getRaritySymbol(cCard.rarity)} {cCard.rarity}
                </span>
                {isNew && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-display font-extrabold tracking-wider">
                    NEW
                  </span>
                )}
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight mt-0.5">
                {cCard.name}
              </h2>
            </div>

            <div className="text-right">
              <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                {cCard.setCode} · {cCard.collectorNumber}
              </p>
              <p className="font-mono text-lg sm:text-xl font-bold text-amber-300 tabular-nums">
                {cCard.marketValue}c
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
