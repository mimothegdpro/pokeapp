import { Award, Calendar, Check, CheckCircle2, Flame, Gift, Lock, Package, Sparkles, Trophy } from 'lucide-react';
import { useState } from 'react';
import {
  ACHIEVEMENTS,
  getAchievementProgress,
  getClaimableQuestSummary,
  getNextStreakDay,
  getWeeklyQuestProgress,
  GYM_LEADERS,
  STREAK_REWARDS,
  WEEKLY_QUESTS,
} from '../data/megaData';
import { PACK_SETS } from '../data/sets';
import {
  DAILY_QUESTS,
  getCollectorTitle,
  getQuestProgress,
  getXpForLevel,
} from '../data/shopData';
import {
  AchievementDef,
  QuestDef,
  SaveData,
  WeeklyQuestDef,
} from '../data/types';

type QuestSubTab = 'daily' | 'weekly' | 'trophies' | 'streak';

interface QuestsHubViewProps {
  save: SaveData;
  todayStr: string;
  onClaimDailyQuest: (quest: QuestDef) => void;
  onClaimAllDailyQuests: () => void;
  onClaimWeeklyQuest: (quest: WeeklyQuestDef) => void;
  onClaimAchievement: (ach: AchievementDef) => void;
  onClaimStreakDay: () => void;
  onOpenPacks: () => void;
  onOpenBattle: () => void;
}

export function QuestsHubView({
  save,
  todayStr,
  onClaimDailyQuest,
  onClaimAllDailyQuests,
  onClaimWeeklyQuest,
  onClaimAchievement,
  onClaimStreakDay,
  onOpenPacks,
  onOpenBattle,
}: QuestsHubViewProps) {
  const [subTab, setSubTab] = useState<QuestSubTab>('daily');
  const summary = getClaimableQuestSummary(save, todayStr);
  const streakInfo = getNextStreakDay(save, todayStr);
  const xpNeeded = getXpForLevel(save.level);
  const xpPct = Math.min(100, Math.round((save.xp / Math.max(1, xpNeeded)) * 100));
  const activeTitle = save.selectedTitle || getCollectorTitle(save.level);

  const subTabs: Array<{ id: QuestSubTab; label: string; badge: number }> = [
    { id: 'daily', label: 'Daily', badge: summary.daily },
    { id: 'weekly', label: 'Weekly', badge: summary.weekly },
    { id: 'trophies', label: 'Trophies', badge: summary.achievements },
    { id: 'streak', label: '7-Day', badge: summary.streak },
  ];

  const getSetName = (setId?: string) =>
    setId ? PACK_SETS.find((s) => s.id === setId)?.name ?? 'Booster Pack' : '';

  return (
    <div className="absolute inset-0 z-20 bg-[#090d16] pt-14 md:pt-16 pb-20 md:pb-8 overflow-y-auto">
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-amber-300 truncate">
              Lv. {save.level} · {activeTitle}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
              Quests &amp; Trophies
            </h1>
            <div className="flex items-center gap-3 mt-2">
              <div className="w-44 sm:w-56 h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div className="h-full bg-amber-400 transition-all" style={{ width: `${xpPct}%` }} />
              </div>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {save.xp}/{xpNeeded} XP
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenBattle}
              className="px-3.5 py-2 rounded-lg bg-white/8 hover:bg-white/14 text-xs font-display font-bold text-white min-h-[42px] whitespace-nowrap"
            >
              Badges {save.gymClearedIds.length}/{GYM_LEADERS.length}
            </button>
            <button
              type="button"
              onClick={onOpenPacks}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 min-h-[42px] whitespace-nowrap"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Open Packs</span>
            </button>
          </div>
        </div>

        {/* Sub-tab Strip */}
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-white/[0.04] border border-white/10">
          {subTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`relative inline-flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-display font-bold transition-colors min-h-[44px] ${
                subTab === t.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/6'
              }`}
            >
              <span>{t.label}</span>
              {t.badge > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-mono font-bold tabular-nums ${
                    subTab === t.id ? 'bg-slate-950 text-amber-300' : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* DAILY QUESTS */}
        {subTab === 'daily' && (
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>Daily Quests</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Resets automatically every day ({todayStr}).
                </p>
              </div>
              {summary.daily > 0 && (
                <button
                  type="button"
                  onClick={onClaimAllDailyQuests}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-xs font-display font-bold text-slate-950 min-h-[42px]"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Claim All ({summary.daily})</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {DAILY_QUESTS.map((q) => {
                const prog = Math.min(q.goal, getQuestProgress(save, q));
                const claimed = save.claimedQuestIds.includes(q.id);
                const done = prog >= q.goal;
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      done && !claimed
                        ? 'bg-amber-400/[0.08] border-amber-400/45'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display font-bold text-sm text-white">{q.title}</span>
                        <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                          +{q.rewardCoins}c
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{q.description}</p>
                      <p className="text-[11px] text-sky-300 font-mono mt-1">+{q.rewardXp} XP</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all ${claimed ? 'bg-emerald-400' : done ? 'bg-amber-400' : 'bg-sky-400'}`}
                          style={{ width: `${Math.round((prog / q.goal) * 100)}%` }}
                        />
                      </div>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 shrink-0">
                          <Check className="w-3.5 h-3.5" /> Claimed
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          onClick={() => onClaimDailyQuest(q)}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 shrink-0 min-h-[38px]"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                          {prog}/{q.goal}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* WEEKLY QUESTS */}
        {subTab === 'weekly' && (
          <section className="flex flex-col gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-400" />
                <span>Weekly Contracts</span>
              </h2>
              <p className="text-xs text-slate-400">
                Bigger goals that reset weekly ({save.weekKey}). Some award free sealed packs for your Vault!
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {WEEKLY_QUESTS.map((q) => {
                const prog = Math.min(q.goal, getWeeklyQuestProgress(save, q));
                const claimed = save.claimedWeeklyQuestIds.includes(q.id);
                const done = prog >= q.goal;
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      done && !claimed
                        ? 'bg-sky-400/[0.08] border-sky-400/45'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-display font-bold text-base text-white">{q.title}</span>
                        <span className="font-mono text-xs font-bold text-amber-300 tabular-nums shrink-0">
                          +{q.rewardCoins}c
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{q.description}</p>
                      <p className="text-[11px] font-mono text-sky-300 mt-1.5">
                        +{q.rewardXp} XP
                        {q.rewardSealedPackSetId ? ` · +1 Sealed ${getSetName(q.rewardSealedPackSetId)} Pack` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all ${claimed ? 'bg-emerald-400' : done ? 'bg-sky-400' : 'bg-indigo-400'}`}
                          style={{ width: `${Math.round((prog / q.goal) * 100)}%` }}
                        />
                      </div>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 shrink-0">
                          <Check className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          onClick={() => onClaimWeeklyQuest(q)}
                          className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 shrink-0 min-h-[40px]"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                          {prog}/{q.goal}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* CAREER TROPHIES / ACHIEVEMENTS */}
        {subTab === 'trophies' && (
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" />
                  <span>Career Trophies</span>
                </h2>
                <p className="text-xs text-slate-400">
                  {save.claimedAchievementIds.length}/{ACHIEVEMENTS.length} claimed · Unlock collector titles for the 3D Shop.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ACHIEVEMENTS.map((ach) => {
                const prog = Math.min(ach.goal, getAchievementProgress(save, ach));
                const claimed = save.claimedAchievementIds.includes(ach.id);
                const done = prog >= ach.goal;
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      claimed
                        ? 'bg-emerald-500/[0.06] border-emerald-400/30'
                        : done
                        ? 'bg-amber-400/[0.08] border-amber-400/50'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-display font-bold text-sm text-white">
                          <Award
                            className={`w-4 h-4 shrink-0 ${
                              claimed ? 'text-emerald-300' : done ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          />
                          <span>{ach.title}</span>
                        </span>
                        <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums shrink-0">
                          +{ach.rewardCoins}c
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{ach.description}</p>
                      <p className="text-[11px] font-mono text-purple-300 mt-1.5">
                        +{ach.rewardXp} XP
                        {ach.unlockTitle ? ` · Title: "${ach.unlockTitle}"` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all ${claimed ? 'bg-emerald-400' : done ? 'bg-amber-400' : 'bg-purple-400'}`}
                          style={{ width: `${Math.round((prog / ach.goal) * 100)}%` }}
                        />
                      </div>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300 shrink-0">
                          <Check className="w-3.5 h-3.5" /> Unlocked
                        </span>
                      ) : done ? (
                        <button
                          type="button"
                          onClick={() => onClaimAchievement(ach)}
                          className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-display font-bold text-slate-950 shrink-0 min-h-[38px]"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="font-mono text-xs text-slate-300 tabular-nums shrink-0">
                          {prog}/{ach.goal}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 7-DAY LOGIN STREAK CALENDAR */}
        {subTab === 'streak' && (
          <section className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Gift className="w-4 h-4 text-pink-400" />
                  <span>7-Day Collector Streak</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Come back each day for escalating coins, sealed packs, and a guaranteed secret card on Day 7.
                </p>
              </div>
              <button
                type="button"
                disabled={!streakInfo.canClaim}
                onClick={onClaimStreakDay}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-400 text-sm font-display font-bold text-slate-950 min-h-[46px]"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {streakInfo.canClaim
                    ? `Claim Day ${streakInfo.nextDay} Reward`
                    : `Day ${streakInfo.nextDay} Claimed Today`}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {STREAK_REWARDS.map((sr) => {
                const isClaimed =
                  save.lastStreakClaimDate === todayStr
                    ? sr.day <= save.streakCount
                    : sr.day <= streakInfo.displayStreak;
                const isCurrent = streakInfo.canClaim && sr.day === streakInfo.nextDay;
                const isGrand = Boolean(sr.guaranteedInsanePull);
                return (
                  <div
                    key={sr.day}
                    className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 min-h-[138px] ${
                      isCurrent
                        ? 'bg-amber-400/12 border-amber-400 shadow-lg shadow-amber-500/10'
                        : isClaimed
                        ? 'bg-emerald-500/10 border-emerald-400/40'
                        : isGrand
                        ? 'bg-purple-500/10 border-purple-400/40'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-slate-200">{sr.label}</span>
                      {isClaimed ? (
                        <Check className="w-4 h-4 text-emerald-300" />
                      ) : !isCurrent ? (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <Sparkles className="w-4 h-4 text-amber-300" />
                      )}
                    </div>

                    <div>
                      <p className="font-display text-lg font-bold text-amber-300 tabular-nums">
                        +{sr.coins}c
                      </p>
                      <p className="text-[11px] font-mono text-sky-300">+{sr.xp} XP</p>
                      {sr.sealedPackSetId && (
                        <p className="text-[11px] text-slate-200 mt-1 leading-tight">
                          +1 Sealed {getSetName(sr.sealedPackSetId)}
                        </p>
                      )}
                      {sr.guaranteedInsanePull && (
                        <p className="text-[11px] font-bold text-purple-200 mt-1 leading-tight">
                          Guaranteed Rainbow / Prismatic / Galaxy!
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
