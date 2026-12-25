import { useEffect, useState } from 'react';
import { Trophy, X, Check, Lock, Award, ArrowLeft } from 'lucide-react';
import type { PlayerProfile } from '../game/profile';
import {
  TROPHY_CATALOG,
  getTrophyTierLabel,
  getTrophyTierStyles,
} from '../game/trophies';

interface TrophiesModalProps {
  profile: PlayerProfile;
  onClose: () => void;
}

type TrophyFilter = 'all' | 'unlocked' | 'locked';

export function TrophiesModal({ profile, onClose }: TrophiesModalProps) {
  const [filter, setFilter] = useState<TrophyFilter>('all');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const unlockedSet = new Set(profile.unlockedTrophyIds);
  const unlockedCount = TROPHY_CATALOG.filter((t) => unlockedSet.has(t.id)).length;
  const totalCount = TROPHY_CATALOG.length;
  const progressPct = Math.round((unlockedCount / Math.max(1, totalCount)) * 100);

  const visibleTrophies = TROPHY_CATALOG.filter((t) => {
    const isUnlocked = unlockedSet.has(t.id);
    if (filter === 'unlocked') return isUnlocked;
    if (filter === 'locked') return !isUnlocked;
    return true;
  });

  return (
    <div
      data-testid="trophies-modal"
      onClick={onClose}
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/82 p-2 sm:p-3 pointer-events-auto overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trophies-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-[780px] h-full max-h-full rounded-xl sm:rounded-2xl border border-amber-400/50 bg-[#081020]/98 shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header — always pinned at top with Retour & Close guaranteed visible */}
        <div className="flex items-center justify-between gap-2 px-2.5 sm:px-4 py-2 border-b border-white/10 bg-[#0d172c] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              data-testid="back-trophies-btn"
              onClick={onClose}
              aria-label="Retour"
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-300/65 bg-cyan-500/20 hover:bg-cyan-500/30 active:scale-95 text-[10px] font-black uppercase tracking-wider text-cyan-100 cursor-pointer transition-all whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Retour</span>
            </button>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-amber-300/30" />
            </div>
            <div className="min-w-0 leading-tight">
              <h2
                id="trophies-modal-title"
                className="text-xs sm:text-base font-black italic uppercase tracking-wider text-white truncate"
              >
                Trophées &amp; Succès
              </h2>
              <div className="text-[9px] sm:text-[10px] font-bold text-slate-300 tabular-nums truncate">
                {unlockedCount} / {totalCount} débloqués · {progressPct}%
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Filter Tabs */}
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900/90 border border-white/10">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'unlocked', label: 'OK' },
                  { id: 'locked', label: 'En cours' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`trophies-filter-${tab.id}`}
                  onClick={() => setFilter(tab.id)}
                  className={`px-2 py-1 rounded-md text-[9px] sm:text-[10px] font-black uppercase tracking-tight cursor-pointer transition-colors whitespace-nowrap ${
                    filter === tab.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label === 'OK' ? (
                    <>
                      <span className="sm:hidden">OK</span>
                      <span className="hidden sm:inline">Débloqués</span>
                    </>
                  ) : (
                    tab.label
                  )}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="close-trophies-btn"
              onClick={onClose}
              aria-label="Fermer les trophées"
              className="p-1.5 rounded-lg border border-white/15 bg-white/10 hover:bg-white/20 active:scale-95 text-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Overall Progress Bar + Quick Profile Stats */}
        <div className="px-3 sm:px-4 py-1.5 border-b border-white/10 bg-[#0a1324] flex items-center gap-3 shrink-0">
          <div className="flex-1 min-w-0">
            <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-cyan-300 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-[9px] sm:text-[10px] font-bold text-slate-300 tabular-nums shrink-0 whitespace-nowrap">
            <span>Courses : <strong className="text-white">{profile.stats.racesCompleted}</strong></span>
            <span>Victoires : <strong className="text-amber-300">{profile.stats.soloWins + profile.stats.onlineWins}</strong></span>
            <span>V. max : <strong className="text-cyan-300">{profile.stats.bestTopSpeedKmh} km/h</strong></span>
          </div>
        </div>

        {/* Trophy Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4">
          {visibleTrophies.length === 0 ? (
            <div className="py-10 text-center text-xs font-bold text-slate-400">
              {filter === 'unlocked'
                ? 'Aucun trophée débloqué pour le moment. Lancez une course !'
                : 'Bravo ! Tous les trophées sont débloqués !'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {visibleTrophies.map((trophy) => {
                const unlocked = unlockedSet.has(trophy.id);
                const rawProg = Math.max(0, Math.floor(trophy.getProgress(profile)));
                const clampedProg = Math.min(trophy.target, rawProg);
                const pct = Math.round((clampedProg / Math.max(1, trophy.target)) * 100);
                const st = getTrophyTierStyles(trophy.tier);

                return (
                  <div
                    key={trophy.id}
                    data-testid={`trophy-card-${trophy.id}`}
                    className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition-colors ${
                      unlocked
                        ? `${st.border} ${st.bg}`
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${
                          unlocked
                            ? st.iconBg
                            : 'bg-slate-900 border-white/15 text-slate-500'
                        }`}
                      >
                        {unlocked ? (
                          <Award className="w-4.5 h-4.5" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[9px] font-black uppercase tracking-widest ${unlocked ? st.text : 'text-slate-400'}`}>
                            {getTrophyTierLabel(trophy.tier)}
                          </span>
                          {unlocked && (
                            <span className="flex items-center gap-0.5 text-[9px] font-black text-emerald-300 uppercase">
                              <Check className="w-3 h-3" />
                              OK
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-extrabold text-white truncate">
                          {trophy.title}
                        </div>
                        <div className="text-[10px] text-slate-300 leading-snug">
                          {trophy.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[9px] font-bold tabular-nums">
                        <span className={unlocked ? 'text-emerald-300' : 'text-slate-400'}>
                          {clampedProg.toLocaleString('fr-FR')} / {trophy.target.toLocaleString('fr-FR')}
                        </span>
                        <span className="text-amber-300">
                          +{trophy.rewardCoins}P · +{trophy.rewardDiamonds}D
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-950 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            unlocked ? 'bg-emerald-400' : 'bg-cyan-400/70'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
