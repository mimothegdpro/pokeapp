import { Award, Check, RotateCcw, Shield, Swords, Trophy, Zap } from 'lucide-react';
import { useState } from 'react';
import { GYM_LEADERS } from '../data/megaData';
import { canAffordAttack } from '../engine/battleEngine';
import { BattleState, GymLeaderDef } from '../data/types';
import { CardThumbnail, EnergyBadge } from './CardThumbnail';

interface BattleViewProps {
  battle: BattleState;
  selectedGym: GymLeaderDef;
  gymClearedIds: string[];
  lastWinCoins?: number | null;
  lastWinFirstClear?: boolean;
  onSelectGym: (gym: GymLeaderDef) => void;
  onAttachEnergy: () => void;
  onAttack: (index: number) => void;
  onPlayBench: (uid: string) => void;
  onSwapBench: (instanceId: string) => void;
  onRestart: () => void;
}

export function BattleView({
  battle,
  selectedGym,
  gymClearedIds,
  lastWinCoins,
  lastWinFirstClear,
  onSelectGym,
  onAttachEnergy,
  onAttack,
  onPlayBench,
  onSwapBench,
  onRestart,
}: BattleViewProps) {
  const [showHand, setShowHand] = useState(false);
  const [showGyms, setShowGyms] = useState(false);

  const pAct = battle.playerActive;
  const eAct = battle.enemyActive;
  const isPlayerTurn = battle.phase === 'playerTurn';
  const latestLog = battle.log[0];
  const alreadyCleared = gymClearedIds.includes(selectedGym.id);
  const potentialWinCoins =
    selectedGym.rewardCoins + (alreadyCleared ? 0 : selectedGym.firstClearBonus);

  if (battle.phase === 'victory' || battle.phase === 'defeat') {
    const won = battle.phase === 'victory';
    const earnedCoins = lastWinCoins ?? selectedGym.rewardCoins;
    const earnedBadge = Boolean(lastWinFirstClear);
    return (
      <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#0b1019]/84 overflow-y-auto">
        <div className="w-full max-w-md rounded-2xl bg-[#111827] border border-white/15 p-6 text-center shadow-2xl">
          <div
            className="mx-auto w-14 h-14 rounded-full flex items-center justify-center mb-3"
            style={{
              backgroundColor: won ? `${selectedGym.accentColor}28` : 'rgba(148,163,184,0.14)',
              color: won ? selectedGym.accentColor : '#cbd5e1',
            }}
          >
            {won ? <Trophy className="w-7 h-7" /> : <Shield className="w-7 h-7" />}
          </div>
          <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
            {selectedGym.city} · {selectedGym.badgeName}
          </p>
          <h2 className="font-display text-2xl font-bold text-white mt-0.5">
            {won ? `Defeated ${selectedGym.name}!` : `Lost to ${selectedGym.name}`}
          </h2>
          <p className="text-sm text-slate-300 mt-1.5">
            {won
              ? `You claimed 3 Prize Points and earned +${earnedCoins} PokéCoins (+${selectedGym.rewardXp} XP)${
                  earnedBadge ? ` plus the ${selectedGym.badgeName}!` : '.'
                }`
              : 'Upgrade your deck with packs or switch Gym tiers and try again.'}
          </p>
          <p className="mt-2.5 text-xs font-mono text-slate-400 tabular-nums">
            Turns {battle.turn} · Prizes {battle.playerPrizes} – {battle.enemyPrizes}
          </p>

          {/* Quick Next Gym Picker */}
          <div className="mt-4 pt-4 border-t border-white/10 text-left">
            <p className="text-[11px] font-medium text-slate-400 mb-2">
              Gym Ladder ({gymClearedIds.length}/{GYM_LEADERS.length} Badges)
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {GYM_LEADERS.map((g) => {
                const cleared = gymClearedIds.includes(g.id);
                const active = g.id === selectedGym.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onSelectGym(g)}
                    className={`px-2 py-2 rounded-lg border text-left transition-colors min-h-[44px] ${
                      active
                        ? 'bg-amber-400/16 border-amber-400'
                        : 'bg-white/[0.04] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-bold text-white truncate">
                        {g.name}
                      </span>
                      {cleared && <Check className="w-3 h-3 text-emerald-300 shrink-0" />}
                    </div>
                    <p className="text-[10px] font-mono text-amber-300 tabular-nums">
                      +{g.rewardCoins}c
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onRestart}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-sm font-display font-bold text-slate-950 transition-colors min-h-[46px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Rematch {selectedGym.name}</span>
          </button>
        </div>
      </div>
    );
  }

  const pHpPct = pAct ? Math.max(0, Math.min(100, (pAct.currentHp / pAct.maxHp) * 100)) : 0;
  const eHpPct = eAct ? Math.max(0, Math.min(100, (eAct.currentHp / eAct.maxHp) * 100)) : 0;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between pt-14 md:pt-16 pb-20 md:pb-4 px-3 sm:px-5">
      {/* Top Opponent Bar + Gym Ladder Toggle */}
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          {eAct && (
            <div className="pointer-events-auto flex-1 max-w-xs rounded-xl bg-[#0e1522]/92 border border-white/12 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <EnergyBadge type={eAct.card.type} size={15} />
                  <span className="font-display font-bold text-sm text-white truncate">
                    {eAct.card.name}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-rose-300 tabular-nums shrink-0">
                  {eAct.currentHp}/{eAct.maxHp}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all duration-300"
                  style={{ width: `${eHpPct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums truncate">
                {selectedGym.name} · Prizes {battle.enemyPrizes}/3 · Weak {eAct.card.weakness}
              </p>
            </div>
          )}

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowGyms((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-display font-bold min-h-[42px] whitespace-nowrap ${
                showGyms
                  ? 'bg-amber-400 text-slate-950 border-amber-400'
                  : 'bg-[#0e1522]/92 text-white border-white/14'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Gyms ({gymClearedIds.length}/6)</span>
            </button>
            <div className="hidden sm:block rounded-lg bg-[#0e1522]/92 border border-white/10 px-3 py-1.5 text-right shrink-0">
              <p className="text-[10px] font-mono text-slate-400 tabular-nums">TURN {battle.turn}</p>
              <p
                className={`text-xs font-display font-bold ${
                  isPlayerTurn ? 'text-amber-300' : 'text-sky-300'
                }`}
              >
                {isPlayerTurn ? 'Your Turn' : 'Foe Turn'}
              </p>
            </div>
          </div>
        </div>

        {/* Collapsible Gym Ladder Picker */}
        {showGyms && (
          <div className="pointer-events-auto rounded-xl bg-[#0e1522]/96 border border-white/15 p-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-display font-bold text-white">
                6-Gym Leader Ladder
              </p>
              <p className="text-[11px] font-mono text-amber-300 tabular-nums">
                Win: +{potentialWinCoins}c{alreadyCleared ? '' : ' (incl. 1st clear)'}
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {GYM_LEADERS.map((g) => {
                const cleared = gymClearedIds.includes(g.id);
                const active = g.id === selectedGym.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelectGym(g);
                      setShowGyms(false);
                    }}
                    className={`rounded-lg border p-2.5 text-left transition-colors min-h-[56px] ${
                      active
                        ? 'bg-white/12 border-amber-400'
                        : 'bg-white/[0.04] border-white/10 hover:bg-white/8'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-white truncate">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: g.accentColor }}
                        />
                        <span>{g.name}</span>
                      </span>
                      {cleared && <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                    </div>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      Lv.{g.tier} {g.type} · {g.badgeName}
                    </p>
                    <p className="text-[10px] font-mono text-amber-300 tabular-nums mt-0.5">
                      +{g.rewardCoins}c{cleared ? '' : ` (+${g.firstClearBonus}c 1st)`}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Subtle latest battle message */}
      {latestLog && (
        <div className="pointer-events-none mx-auto max-w-md px-3 py-1 rounded-md bg-[#0b1019]/82 text-center text-xs text-slate-200 border border-white/8">
          {latestLog.text}
        </div>
      )}

      {/* Bottom Player Control Dock */}
      <div className="w-full max-w-3xl mx-auto flex flex-col gap-2">
        {/* Optional Expandable Hand / Bench Tray */}
        {showHand && (
          <div className="pointer-events-auto rounded-xl bg-[#0e1522]/96 border border-white/12 p-3 flex flex-col gap-2.5 shadow-2xl">
            {battle.playerBench.length > 0 && (
              <div>
                <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                  Bench — tap to switch into Active Spot
                </p>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {battle.playerBench.map((b) => (
                    <button
                      key={b.instanceId}
                      type="button"
                      disabled={!isPlayerTurn}
                      onClick={() => {
                        onSwapBench(b.instanceId);
                        setShowHand(false);
                      }}
                      className="shrink-0 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/14 disabled:opacity-40 text-left min-w-[120px] min-h-[44px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-bold text-xs text-white truncate">
                          {b.card.name}
                        </span>
                        <EnergyBadge type={b.card.type} size={13} />
                      </div>
                      <p className="text-[10px] font-mono text-emerald-300 tabular-nums mt-0.5">
                        HP {b.currentHp}/{b.maxHp}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-[11px] font-medium text-slate-400 mb-1.5">
                Hand ({battle.playerHand.length}) — tap to add to Bench ({battle.playerBench.length}/3)
              </p>
              <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {battle.playerHand.map((card) => (
                  <div key={card.uid} className="w-20 shrink-0">
                    <CardThumbnail
                      card={card}
                      compact
                      onClick={() => {
                        if (isPlayerTurn && battle.playerBench.length < 3) {
                          onPlayBench(card.uid);
                        }
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Main Compact Player Bar */}
        {pAct && (
          <div className="pointer-events-auto rounded-xl bg-[#0e1522]/94 border border-white/12 p-3 flex flex-col gap-2.5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <EnergyBadge type={pAct.card.type} size={20} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-sm text-white truncate">
                      {pAct.card.name}
                    </span>
                    <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums shrink-0">
                      {pAct.currentHp}/{pAct.maxHp}
                    </span>
                  </div>
                  <div className="h-1.5 w-36 sm:w-48 rounded-full bg-white/10 overflow-hidden mt-1">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${pHpPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1" title="Attached Energy">
                  {pAct.attachedEnergy.map((et, i) => (
                    <EnergyBadge key={`${et}-${i}`} type={et} size={14} />
                  ))}
                </div>
                <span className="text-[11px] font-mono text-amber-300 tabular-nums shrink-0">
                  Prizes {battle.playerPrizes}/3
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onAttachEnergy}
                disabled={!isPlayerTurn || battle.energyAttachedThisTurn}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-white/10 disabled:text-slate-400 text-xs font-display font-bold text-white whitespace-nowrap shrink-0 min-h-[44px]"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{battle.energyAttachedThisTurn ? 'Energy Used' : '+1 Energy'}</span>
              </button>

              {pAct.card.attacks.map((atk, idx) => {
                const affordable = canAffordAttack(pAct, atk);
                const isWeak = eAct && eAct.card.weakness === pAct.card.type;
                return (
                  <button
                    key={atk.name}
                    type="button"
                    onClick={() => onAttack(idx)}
                    disabled={!isPlayerTurn || !affordable}
                    className="flex-1 min-w-[125px] inline-flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-white/8 disabled:text-slate-400 text-xs font-display font-bold text-slate-950 transition-colors min-h-[44px]"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <Swords className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{atk.name}</span>
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {atk.damage}
                      {atk.damageSuffix ?? ''}
                      {isWeak ? '!' : ''}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setShowHand((v) => !v)}
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/16 text-xs font-medium text-white whitespace-nowrap shrink-0 min-h-[44px]"
              >
                {showHand ? 'Hide Bench' : 'Bench / Hand'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
