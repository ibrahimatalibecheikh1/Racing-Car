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

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  snapshot: RaceSnapshot | null;
  activeGameMode?: 'solo' | 'timetrial' | 'online';
  isOnlineHost?: boolean;
  speedUnit: SpeedUnit;
  totalStars: number;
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
  onResume,
  onRestart,
  onNextLevel,
  onReturnTitle,
  onReturnOnlineLobby,
  onOpenSettings,
}: StatusModalProps) {
  const isPodium = snapshot
    ? snapshot.mode === 'timetrial'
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
    { pos: 'left-[8%]', color: 'bg-amber-400', delay: '[animation-delay:0ms]' },
    { pos: 'left-[18%]', color: 'bg-cyan-400', delay: '[animation-delay:280ms]' },
    { pos: 'left-[28%]', color: 'bg-emerald-400', delay: '[animation-delay:620ms]' },
    { pos: 'left-[40%]', color: 'bg-rose-400', delay: '[animation-delay:140ms]' },
    { pos: 'left-[52%]', color: 'bg-amber-300', delay: '[animation-delay:480ms]' },
    { pos: 'left-[64%]', color: 'bg-cyan-300', delay: '[animation-delay:790ms]' },
    { pos: 'left-[74%]', color: 'bg-emerald-300', delay: '[animation-delay:220ms]' },
    { pos: 'left-[86%]', color: 'bg-amber-400', delay: '[animation-delay:540ms]' },
  ];

  const starDelays = ['[animation-delay:120ms]', '[animation-delay:280ms]', '[animation-delay:440ms]'];

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center p-3 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div
        className={`animate-modal-in relative overflow-y-auto w-full max-w-[520px] max-h-[94%] rounded-2xl border bg-[#0b1222] p-4 text-slate-100 shadow-2xl ${
          isWinner ? 'border-amber-400/60 shadow-[0_0_40px_rgba(251,191,36,0.22)]' : 'border-cyan-400/35'
        }`}
      >
        {mode === 'gameover' && isWinner && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden" aria-hidden="true">
            {ribbonSpecs.map((r, idx) => (
              <span
                key={idx}
                className={`animate-victory-ribbon absolute -top-3 w-2 h-3.5 rounded-xs ${r.pos} ${r.color} ${r.delay}`}
              />
            ))}
          </div>
        )}

        {mode === 'paused' ? (
          <>
            <h2
              id="status-modal-title"
              className="text-xl font-black italic uppercase tracking-wider text-center text-white"
            >
              Course en pause
            </h2>
            <p className="mt-1 text-center text-xs text-slate-400">
              Appuyez sur P ou Échap pour reprendre
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black italic uppercase tracking-wider text-sm cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Reprendre</span>
              </button>
              {activeGameMode !== 'online' && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Recommencer</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-cyan-200 font-bold uppercase tracking-wider text-xs border border-cyan-400/30 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-cyan-400" />
                <span>Paramètres</span>
              </button>
              <button
                type="button"
                onClick={onReturnTitle}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-transparent hover:bg-white/5 text-slate-300 font-bold uppercase tracking-wider text-xs border border-white/10 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Menu Principal</span>
              </button>
            </div>
          </>
        ) : (
          snapshot && (
            <>
              <div className="relative z-10 flex flex-col items-center text-center">
                {isWinner ? (
                  <div className="relative flex items-center justify-center w-14 h-14" data-testid="winner-trophy-stage">
                    <div
                      aria-hidden="true"
                      className="animate-victory-rays absolute inset-0 rounded-full opacity-45 bg-[conic-gradient(from_0deg,transparent_0deg_25deg,rgba(251,191,36,0.65)_25deg_45deg,transparent_45deg_90deg,rgba(56,189,248,0.45)_90deg_110deg,transparent_110deg_180deg,rgba(251,191,36,0.65)_180deg_200deg,transparent_200deg_270deg,rgba(56,189,248,0.45)_270deg_290deg,transparent_290deg_360deg)]"
                    />
                    <div className="animate-victory-cup relative w-12 h-12 rounded-full flex items-center justify-center border-2 bg-amber-500/25 border-amber-300 text-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.55)]">
                      <Trophy className="w-6 h-6 fill-amber-300/35" />
                    </div>
                  </div>
                ) : (
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center border ${
                      isSoloDefeat
                        ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                        : 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                    }`}
                  >
                    {isSoloDefeat ? (
                      <XCircle className="w-6 h-6" />
                    ) : (
                      <Trophy className="w-6 h-6" />
                    )}
                  </div>
                )}

                <div className="mt-1.5 text-[10px] font-extrabold uppercase tracking-widest text-cyan-300">
                  {snapshot.mode === 'online'
                    ? 'Multijoueur Amis · Temps Réel'
                    : `T${snapshot.terrainIndex + 1} · ${snapshot.terrainCountry} · Niv. ${snapshot.level}`}
                </div>

                <h2
                  id="status-modal-title"
                  className={`mt-0.5 text-xl font-black italic uppercase tracking-wider ${
                    isSoloDefeat ? 'text-rose-300' : isWinner ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {snapshot.mode === 'timetrial'
                    ? snapshot.challengePassed
                      ? 'Défi Réussi !'
                      : 'Chrono Terminé'
                    : snapshot.mode === 'online'
                    ? snapshot.position === 1
                      ? 'Champion de la Salle !'
                      : `Classé ${snapshot.position}e`
                    : isSoloDefeat
                    ? `Perdu · ${snapshot.position}e`
                    : snapshot.position === 1
                    ? 'Victoire · 1er !'
                    : `Podium · ${snapshot.position}e`}
                </h2>

                {/* 3-Star Podium Display (sequential pop animation on win) */}
                <div
                  className="mt-2.5 flex items-center justify-center gap-2.5"
                  aria-label={`${starsEarned} étoiles sur 3`}
                  data-testid="podium-stars"
                >
                  {[1, 2, 3].map((slot) => {
                    const earned = slot <= starsEarned;
                    const sizeClass = isWinner && slot === 2 ? 'w-10 h-10 -translate-y-1' : 'w-9 h-9';
                    return (
                      <div
                        key={slot}
                        className={`${sizeClass} rounded-full flex items-center justify-center border ${
                          earned
                            ? `bg-amber-400/25 border-amber-300 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.45)] ${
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

                <p className="mt-1.5 text-[10px] font-bold text-slate-300">
                  {snapshot.mode === 'online'
                    ? `Course de ${Math.round(snapshot.finishTimeMs / 60_000)} min terminée · ${snapshot.totalRacers} pilotes`
                    : snapshot.mode === 'solo'
                    ? isSoloDefeat
                      ? 'Terminez 1er, 2e ou 3e pour passer (4e+ perdu)'
                      : `${starsEarned} étoile${starsEarned > 1 ? 's' : ''} gagnée${starsEarned > 1 ? 's' : ''} · Total : ${totalStars} ★`
                    : snapshot.challengePassed
                    ? 'Objectif chrono battu !'
                    : 'Battez le chrono cible pour remporter les 3 étoiles'}
                </p>

                {snapshot.isNewBest && (
                  <span className="mt-1.5 px-2.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/50 text-[10px] font-extrabold uppercase tracking-widest text-amber-300">
                    Nouveau Record
                  </span>
                )}
              </div>

              {snapshot.mode === 'online' && snapshot.rewardPackName && (
                <div
                  data-testid="online-reward-pack-badge"
                  className="mt-2 px-3 py-1 rounded-xl bg-amber-500/20 border border-amber-300/60 text-center flex items-center justify-center gap-2 text-xs font-black text-amber-200"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{snapshot.rewardPackName}</span>
                  <span className="text-amber-300 tabular-nums">
                    +{snapshot.rewardCoins.toLocaleString('fr-FR')} P · +{snapshot.rewardDiamonds} D
                  </span>
                </div>
              )}

              {snapshot.mode === 'online' && snapshot.onlineStandings && (
                <div
                  data-testid="online-standings-list"
                  className="mt-2 rounded-xl bg-[#121c33] border border-cyan-400/30 p-2 flex flex-col gap-1 max-h-[108px] overflow-y-auto"
                >
                  <div className="text-[9px] font-black uppercase tracking-widest text-cyan-300 px-1">
                    Classement de la salle &amp; Packs pièces
                  </div>
                  {snapshot.onlineStandings.map((entry) => {
                    const colorCss = `#${entry.colorHex.toString(16).padStart(6, '0')}`;
                    return (
                      <div
                        key={entry.playerId}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs"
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
                        <div className="flex items-center gap-2 shrink-0">
                          {entry.rewardPackName && (
                            <span className="text-[9px] font-black text-amber-300 bg-amber-400/15 border border-amber-300/35 px-1.5 py-0.5 rounded">
                              {entry.rewardPackName}
                            </span>
                          )}
                          <span className="text-[11px] font-black text-cyan-300 tabular-nums">
                            {entry.distanceMeters} m
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-[#152038] border border-white/10 p-2">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400">
                    {snapshot.mode === 'timetrial' ? 'Mode' : 'Position'}
                  </div>
                  <div
                    className={`mt-0.5 text-lg font-black italic tabular-nums ${
                      isSoloDefeat ? 'text-rose-300' : 'text-white'
                    }`}
                  >
                    {snapshot.mode === 'timetrial'
                      ? snapshot.challengePassed
                        ? 'OR'
                        : 'FIN'
                      : `${snapshot.position}/${snapshot.totalRacers}`}
                  </div>
                </div>
                <div className="rounded-lg bg-[#152038] border border-white/10 p-2">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400">Chrono</div>
                  <div className="mt-0.5 text-sm font-black italic text-cyan-300 tabular-nums leading-7">
                    {formatRaceTime(snapshot.finishTimeMs)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#152038] border border-white/10 p-2">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400">V. Max</div>
                  <div className="mt-0.5 text-lg font-black italic text-white tabular-nums">
                    {convertSpeed(snapshot.topSpeedKmh, speedUnit)}
                  </div>
                </div>
              </div>

              {/* Earned Currencies & EXP Summary */}
              <div className="mt-2 flex items-center justify-between px-3 py-2 rounded-lg bg-[#131d32] border border-white/10 text-xs">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-black text-amber-300 tabular-nums">
                    +{snapshot.rewardCoins} Pièces
                  </span>
                  {snapshot.rewardDiamonds > 0 && (
                    <span className="font-black text-cyan-300 tabular-nums">
                      +{snapshot.rewardDiamonds} Diam.
                    </span>
                  )}
                  <span
                    data-testid="status-exp-earned"
                    className="font-black text-emerald-300 tabular-nums"
                  >
                    +{snapshot.expEarned} EXP
                  </span>
                </div>
              </div>

              {/* Locked Next Terrain Warning when crossing 20-level gate without enough stars */}
              {snapshot.mode === 'solo' && snapshot.levelPassed && !canUnlockNext && (
                <div className="mt-2.5 rounded-xl border border-amber-400/40 bg-amber-500/12 px-3 py-2 text-left">
                  <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Terrain {nextTerrain.index + 1} ({nextTerrain.country}) verrouillé
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-amber-100/90 leading-snug">
                    Il faut {nextTerrain.requiredStars} ★ minimum ({totalStars}/{nextTerrain.requiredStars} ★). Rejouez un niveau pour gagner plus d’étoiles !
                  </p>
                </div>
              )}

              <div className="mt-3.5 flex flex-col gap-2">
                {snapshot.mode === 'online' ? (
                  <>
                    {isOnlineHost && onReturnOnlineLobby && (
                      <button
                        type="button"
                        onClick={onReturnOnlineLobby}
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black italic uppercase tracking-wider text-xs shadow-[0_6px_18px_rgba(16,185,129,0.4)] cursor-pointer"
                      >
                        <Users className="w-4 h-4" />
                        <span>Retour au salon (Même code)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onReturnTitle}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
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
                        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black italic uppercase tracking-wider text-sm shadow-[0_6px_18px_rgba(16,185,129,0.4)] cursor-pointer"
                      >
                        <span>Niveau Suivant · Niv. {nextLevel}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      data-start={isSoloDefeat || !canUnlockNext ? 'true' : undefined}
                      onClick={onRestart}
                      className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-black italic uppercase tracking-wider text-xs cursor-pointer ${
                        snapshot.mode === 'solo' && snapshot.levelPassed && canUnlockNext
                          ? 'bg-white/10 hover:bg-white/15 text-white border border-white/15'
                          : 'bg-[#dc1e3a] hover:bg-[#ef2342] text-white border border-white/25'
                      }`}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Rejouer Niv. {snapshot.level}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onReturnTitle}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
                    >
                      <Home className="w-4 h-4" />
                      <span>Menu Principal</span>
                    </button>
                  </>
                )}
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
