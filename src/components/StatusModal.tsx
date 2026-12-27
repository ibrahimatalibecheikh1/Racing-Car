import {
  Play,
  RotateCcw,
  Home,
  Trophy,
  Settings,
  ArrowRight,
  Star,
  Lock,
  XCircle,
  Users,
} from 'lucide-react';
import { formatRaceTime, type RaceSnapshot } from '../game/raceEngine';
import { convertSpeed, type SpeedUnit } from '../game/settings';
import { getTerrainForLevel, isTerrainUnlocked } from '../game/profile';
import type { TrophySpec } from '../game/trophies';

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  snapshot: RaceSnapshot | null;
  activeGameMode?: 'solo' | 'timetrial' | 'online' | 'drive';
  isOnlineHost?: boolean;
  speedUnit: SpeedUnit;
  totalStars: number;
  newlyUnlockedTrophies?: TrophySpec[];
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: (nextLevel: number) => void;
  onReturnTitle: () => void;
  onReturnOnlineLobby?: () => void;
  onOpenSettings: () => void;
}

export function StatusModal({
  mode,
  snapshot,
  activeGameMode = 'solo',
  isOnlineHost = false,
  speedUnit,
  totalStars,
  newlyUnlockedTrophies = [],
  onResume,
  onRestart,
  onNextLevel,
  onReturnTitle,
  onReturnOnlineLobby,
  onOpenSettings,
}: StatusModalProps) {
  const isPodium = snapshot
    ? snapshot.mode === 'drive'
      ? true
      : snapshot.mode === 'timetrial'
      ? snapshot.challengePassed
      : snapshot.position <= 3
    : false;

  const starsEarned = snapshot ? snapshot.starsEarned : 0;
  const nextLevel = snapshot ? snapshot.level + 1 : 2;
  const nextTerrain = getTerrainForLevel(nextLevel);
  const canUnlockNext = isTerrainUnlocked(nextTerrain.index, totalStars);
  const isSoloDefeat = snapshot !== null && snapshot.mode === 'solo' && !snapshot.levelPassed;
  const isWinner = isPodium && !isSoloDefeat;

  const ribbonSpecs = [
    { pos: 'left-[6%]', color: 'bg-amber-400', delay: '[animation-delay:0ms]' },
    { pos: 'left-[16%]', color: 'bg-cyan-400', delay: '[animation-delay:280ms]' },
    { pos: 'left-[28%]', color: 'bg-emerald-400', delay: '[animation-delay:620ms]' },
    { pos: 'left-[42%]', color: 'bg-rose-400', delay: '[animation-delay:140ms]' },
    { pos: 'left-[54%]', color: 'bg-amber-300', delay: '[animation-delay:480ms]' },
    { pos: 'left-[66%]', color: 'bg-cyan-300', delay: '[animation-delay:790ms]' },
    { pos: 'left-[78%]', color: 'bg-emerald-300', delay: '[animation-delay:220ms]' },
    { pos: 'left-[90%]', color: 'bg-amber-400', delay: '[animation-delay:540ms]' },
  ];

  const starDelays = ['[animation-delay:120ms]', '[animation-delay:280ms]', '[animation-delay:440ms]'];

  return (
    <div
      data-testid={mode === 'gameover' ? 'gameover-fullscreen' : 'paused-fullscreen'}
      className="absolute inset-0 z-30 w-full h-full overflow-hidden bg-[#060b16]/96 flex flex-col justify-between p-3 sm:p-4 text-slate-100 pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      {mode === 'gameover' && isWinner && (
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden" aria-hidden="true">
          {ribbonSpecs.map((r, idx) => (
            <span
              key={idx}
              className={`animate-victory-ribbon absolute -top-3 w-2.5 h-4 rounded-xs ${r.pos} ${r.color} ${r.delay}`}
            />
          ))}
        </div>
      )}

      {/* Top accent line */}
      <div
        aria-hidden="true"
        className={`absolute top-0 inset-x-0 h-[3px] ${
          isWinner
            ? 'bg-gradient-to-r from-amber-400 via-cyan-300 to-emerald-400'
            : 'bg-gradient-to-r from-[#dc1e3a] via-amber-400 to-cyan-400'
        }`}
      />

      {mode === 'paused' ? (
        <div className="flex-1 w-full max-w-[680px] mx-auto flex flex-col items-center justify-center gap-4">
          <div className="text-center">
            <h2
              id="status-modal-title"
              className="text-2xl sm:text-3xl font-black italic uppercase tracking-wider text-white"
            >
              Course en pause
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Appuyez sur P ou Échap pour reprendre
            </p>
          </div>

          <div className="w-full grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={onResume}
              className="col-span-2 flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black italic uppercase tracking-wider text-sm cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Reprendre</span>
            </button>
            {activeGameMode !== 'online' && (
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center justify-center gap-2 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Recommencer</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettings}
              className={`${activeGameMode === 'online' ? 'col-span-1' : ''} flex items-center justify-center gap-2 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-cyan-200 font-bold uppercase tracking-wider text-xs border border-cyan-400/30 cursor-pointer`}
            >
              <Settings className="w-4 h-4 text-cyan-400" />
              <span>Paramètres</span>
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className={`${activeGameMode === 'online' ? 'col-span-1' : 'col-span-2'} flex items-center justify-center gap-2 py-3 rounded-2xl bg-white/5 hover:bg-white/10 text-slate-200 font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer`}
            >
              <Home className="w-4 h-4" />
              <span>Menu Principal</span>
            </button>
          </div>
        </div>
      ) : (
        snapshot && (
          <div className="relative z-10 flex-1 w-full h-full min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
            {/* Compact Full-Width Main Content Grid — pinned row height so buttons never clip */}
            <div className="flex-1 h-full min-h-0 grid grid-cols-[1fr_1.28fr] grid-rows-[minmax(0,1fr)] gap-3 items-stretch overflow-hidden">
              {/* LEFT COLUMN: Victory/Result Stage + Stars + Rewards */}
              <div className="h-full min-h-0 rounded-2xl border border-white/10 bg-[#0b1325]/95 p-2.5 flex flex-col items-center justify-center text-center gap-1 overflow-y-auto overflow-x-hidden">
                {isWinner ? (
                  <div className="relative flex items-center justify-center w-14 h-14 shrink-0" data-testid="winner-trophy-stage">
                    <div
                      aria-hidden="true"
                      className="animate-victory-rays absolute inset-0 rounded-full opacity-45 bg-[conic-gradient(from_0deg,transparent_0deg_25deg,rgba(251,191,36,0.65)_25deg_45deg,transparent_45deg_90deg,rgba(56,189,248,0.45)_90deg_110deg,transparent_110deg_180deg,rgba(251,191,36,0.65)_180deg_200deg,transparent_200deg_270deg,rgba(56,189,248,0.45)_270deg_290deg,transparent_290deg_360deg)]"
                    />
                    <div className="animate-victory-cup relative w-12 h-12 rounded-full flex items-center justify-center border-2 bg-amber-500/25 border-amber-300 text-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.55)]">
                      <Trophy className="w-6 h-6 fill-amber-300/35" />
                    </div>
                  </div>
                ) : (
                  <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center border-2 ${
                      isSoloDefeat
                        ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                        : 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                    }`}
                  >
                    {isSoloDefeat ? (
                      <XCircle className="w-8 h-8" />
                    ) : (
                      <Trophy className="w-8 h-8" />
                    )}
                  </div>
                )}

                <div className="text-[10px] font-extrabold uppercase tracking-widest text-cyan-300">
                  {snapshot.mode === 'drive'
                    ? 'Drive Libre · Gains Pièces'
                    : snapshot.mode === 'online'
                    ? 'Multijoueur · Ligne d’Arrivée'
                    : `T${snapshot.terrainIndex + 1} · ${snapshot.terrainCountry} · Niv. ${snapshot.level}`}
                </div>

                <h2
                  id="status-modal-title"
                  className={`text-xl sm:text-2xl font-black italic uppercase tracking-wider leading-tight ${
                    isSoloDefeat ? 'text-rose-300' : isWinner ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {snapshot.mode === 'drive'
                    ? 'Gains Encaissés !'
                    : snapshot.mode === 'timetrial'
                    ? snapshot.challengePassed
                      ? 'Défi Réussi !'
                      : 'Chrono Terminé'
                    : snapshot.mode === 'online'
                    ? snapshot.onlineStandings?.some((e) => e.forfeited) && snapshot.position === 1
                      ? 'Victoire · Abandon'
                      : snapshot.position === 1
                      ? 'Champion !'
                      : `Classé ${snapshot.position}e`
                    : isSoloDefeat
                    ? `Perdu · ${snapshot.position}e`
                    : snapshot.position === 1
                    ? 'Victoire · 1er !'
                    : `Podium · ${snapshot.position}e`}
                </h2>

                {/* 3 Stars (hidden in free Drive mode) */}
                {snapshot.mode !== 'drive' && (
                  <div
                    className="flex items-center justify-center gap-2.5 shrink-0"
                    aria-label={`${starsEarned} étoiles sur 3`}
                    data-testid="podium-stars"
                  >
                    {[1, 2, 3].map((slot) => {
                      const earned = slot <= starsEarned;
                      const sizeClass = isWinner && slot === 2 ? 'w-9 h-9 -translate-y-0.5' : 'w-8 h-8';
                      return (
                        <div
                          key={slot}
                          className={`${sizeClass} rounded-full flex items-center justify-center border ${
                            earned
                              ? `bg-amber-400/25 border-amber-300 text-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.45)] ${
                                  isWinner ? `animate-victory-star ${starDelays[slot - 1]}` : ''
                                }`
                              : 'bg-slate-900/80 border-white/15 text-slate-600'
                          }`}
                        >
                          <Star
                            className={`${isWinner && slot === 2 ? 'w-5 h-5' : 'w-4 h-4'} ${
                              earned ? 'fill-amber-300 text-amber-300' : ''
                            }`}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-2 flex-wrap justify-center mt-0.5">
                  {snapshot.isNewBest && (
                    <span className="px-2.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                      Nouveau Record
                    </span>
                  )}
                  {snapshot.mode === 'online' && snapshot.rewardPackName && (
                    <span
                      data-testid="online-reward-pack-badge"
                      className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-300/60 text-[11px] font-black text-amber-200 flex items-center gap-1"
                    >
                      <Trophy className="w-3 h-3 text-amber-300 shrink-0" />
                      <span>{snapshot.rewardPackName}</span>
                    </span>
                  )}
                </div>

                {/* Currencies & EXP Row */}
                <div className="flex items-center justify-center gap-3 px-3.5 py-1.5 rounded-xl bg-[#131e36] border border-white/10 text-xs font-black tabular-nums">
                  <span className="text-amber-300">
                    +{snapshot.rewardCoins.toLocaleString('fr-FR')} P
                  </span>
                  {snapshot.rewardDiamonds > 0 && (
                    <span className="text-cyan-300">+{snapshot.rewardDiamonds} D</span>
                  )}
                  <span data-testid="status-exp-earned" className="text-emerald-300">
                    +{snapshot.expEarned} EXP
                  </span>
                </div>

                {newlyUnlockedTrophies.length > 0 && (
                  <div
                    data-testid="unlocked-trophies-banner"
                    className="mt-0.5 w-full max-w-[300px] rounded-xl border border-amber-300/65 bg-amber-500/15 px-2.5 py-1 text-left flex flex-col gap-0.5 shrink-0"
                  >
                    <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
                      <Trophy className="w-3 h-3 shrink-0 fill-amber-300/35" />
                      <span>
                        {newlyUnlockedTrophies.length === 1
                          ? 'Trophée débloqué !'
                          : `${newlyUnlockedTrophies.length} trophées débloqués !`}
                      </span>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      {newlyUnlockedTrophies.slice(0, 2).map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 text-[10px] font-bold text-amber-100"
                        >
                          <span className="truncate">{t.title}</span>
                          <span className="shrink-0 tabular-nums text-amber-300">
                            +{t.rewardCoins} P{t.rewardDiamonds > 0 ? ` · +${t.rewardDiamonds} D` : ''}
                          </span>
                        </div>
                      ))}
                      {newlyUnlockedTrophies.length > 2 && (
                        <span className="text-[9px] font-bold text-amber-200/80">
                          +{newlyUnlockedTrophies.length - 2} autre(s) trophée(s)
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT COLUMN: Stats + Standings Table (fits completely with zero scroll) */}
              <div className="h-full min-h-0 rounded-2xl border border-cyan-400/25 bg-[#0b1325]/95 p-3 flex flex-col justify-between gap-2 overflow-hidden">
                {/* 3 Key Telemetry Cards */}
                <div className="grid grid-cols-3 gap-2.5 text-center shrink-0">
                  <div className="rounded-xl bg-[#13203b] border border-white/10 py-2.5 px-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {snapshot.mode === 'drive' ? 'Mode' : snapshot.mode === 'timetrial' ? 'Mode' : 'Position'}
                    </div>
                    <div
                      className={`mt-0.5 text-2xl font-black italic tabular-nums ${
                        isSoloDefeat ? 'text-rose-300' : 'text-white'
                      }`}
                    >
                      {snapshot.mode === 'drive'
                        ? 'DRIVE'
                        : snapshot.mode === 'timetrial'
                        ? snapshot.challengePassed
                          ? 'OR'
                          : 'FIN'
                        : `${snapshot.position}/${snapshot.totalRacers}`}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#13203b] border border-white/10 py-2.5 px-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Chrono
                    </div>
                    <div className="mt-0.5 text-xl font-black italic text-cyan-300 tabular-nums leading-8">
                      {formatRaceTime(snapshot.finishTimeMs)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#13203b] border border-white/10 py-2.5 px-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      V. Max
                    </div>
                    <div className="mt-0.5 text-2xl font-black italic text-white tabular-nums">
                      {convertSpeed(snapshot.topSpeedKmh, speedUnit)}{' '}
                      <span className="text-[10px] text-cyan-300 not-italic">
                        {speedUnit === 'mph' ? 'MPH' : 'KM/H'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Middle Area: Online Standings Grid OR Solo/Chrono Summary */}
                {snapshot.mode === 'online' && snapshot.onlineStandings ? (
                  <div
                    data-testid="online-standings-list"
                    className="flex-1 min-h-0 rounded-xl bg-[#111c33] border border-cyan-400/25 p-2.5 flex flex-col gap-1.5 overflow-hidden"
                  >
                    <div className="text-[10px] font-black uppercase tracking-widest text-cyan-300 px-1 shrink-0">
                      Classement Final &amp; Packs Pièces
                    </div>
                    <div
                      className={`grid gap-1.5 flex-1 min-h-0 content-start ${
                        snapshot.onlineStandings.length > 4 ? 'grid-cols-2' : 'grid-cols-1'
                      }`}
                    >
                      {snapshot.onlineStandings.slice(0, 8).map((entry) => {
                        const colorCss = `#${entry.colorHex.toString(16).padStart(6, '0')}`;
                        return (
                          <div
                            key={entry.playerId}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`font-black italic tabular-nums w-5 ${
                                  entry.position === 1 ? 'text-amber-300' : 'text-slate-300'
                                }`}
                              >
                                {entry.position}.
                              </span>
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/40"
                                style={{ backgroundColor: colorCss }}
                              />
                              <span className="font-bold text-white truncate">{entry.username}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {entry.forfeited ? (
                                <span
                                  data-testid="online-forfeit-badge"
                                  className="text-[9px] font-black text-rose-200 bg-rose-500/25 border border-rose-400/50 px-1.5 py-0.5 rounded uppercase tracking-wider"
                                >
                                  Abandon
                                </span>
                              ) : (
                                entry.rewardPackName && (
                                  <span className="text-[9px] font-black text-amber-300 bg-amber-400/15 border border-amber-300/35 px-1.5 py-0.5 rounded">
                                    {entry.rewardPackName}
                                  </span>
                                )
                              )}
                              <span className="text-[11px] font-black text-cyan-300 tabular-nums">
                                {entry.distanceMeters} m
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 rounded-xl bg-[#111c33] border border-white/10 p-3 flex flex-col justify-center gap-2">
                    <div className="text-xs font-bold text-slate-200 text-center">
                      {snapshot.mode === 'drive'
                        ? `${snapshot.rewardCoins.toLocaleString('fr-FR')} pièces créditées sur votre compte !`
                        : snapshot.mode === 'solo'
                        ? isSoloDefeat
                          ? 'Terminez 1er, 2e ou 3e pour valider le niveau et débloquer le suivant.'
                          : `${starsEarned} étoile${starsEarned > 1 ? 's' : ''} gagnée${starsEarned > 1 ? 's' : ''} · Total : ${totalStars} ★`
                        : snapshot.challengePassed
                        ? 'Objectif chrono battu ! Bravo pilote !'
                        : 'Battez le chrono cible pour remporter les 3 étoiles.'}
                    </div>
                    {snapshot.mode === 'solo' && snapshot.levelPassed && !canUnlockNext && (
                      <div className="rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-left flex items-center gap-2">
                        <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                        <p className="text-[11px] text-amber-100 leading-snug">
                          <strong>Terrain {nextTerrain.index + 1} ({nextTerrain.country}) verrouillé :</strong>{' '}
                          {totalStars}/{nextTerrain.requiredStars} ★. Rejouez un niveau pour gagner plus d’étoiles.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Action Buttons Row inside Right Column */}
                <div className="flex items-center gap-2.5 shrink-0">
                  {snapshot.mode === 'online' ? (
                    <>
                      {isOnlineHost && onReturnOnlineLobby && (
                        <button
                          type="button"
                          onClick={onReturnOnlineLobby}
                          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black italic uppercase tracking-wider text-xs shadow-lg cursor-pointer"
                        >
                          <Users className="w-4 h-4" />
                          <span>Rejouer (Salon)</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={onReturnTitle}
                        className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
                      >
                        <Home className="w-4 h-4" />
                        <span>Menu Principal</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {snapshot.mode === 'solo' && snapshot.levelPassed && canUnlockNext && (
                        <button
                          type="button"
                          data-start="true"
                          onClick={() => onNextLevel(nextLevel)}
                          className="flex-[1.3] flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black italic uppercase tracking-wider text-xs shadow-lg cursor-pointer"
                        >
                          <span>Niv. {nextLevel}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}

                      <button
                        type="button"
                        data-start={isSoloDefeat || !canUnlockNext ? 'true' : undefined}
                        onClick={onRestart}
                        className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-black italic uppercase tracking-wider text-xs cursor-pointer ${
                          snapshot.mode === 'solo' && snapshot.levelPassed && canUnlockNext
                            ? 'bg-white/10 hover:bg-white/15 text-white border border-white/15'
                            : 'bg-[#dc1e3a] hover:bg-[#ef2342] text-white border border-white/25'
                        }`}
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Rejouer</span>
                      </button>

                      <button
                        type="button"
                        onClick={onReturnTitle}
                        className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
                      >
                        <Home className="w-4 h-4" />
                        <span>Menu</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
}
