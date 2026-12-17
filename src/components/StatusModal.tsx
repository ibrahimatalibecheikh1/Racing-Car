import {
  Play,
  RotateCcw,
  Home,
  Trophy,
  Settings,
  ArrowRight,
  Star,
  Lock,
  Map,
  XCircle,
} from 'lucide-react';
import { formatRaceTime, type RaceSnapshot } from '../game/raceEngine';
import { convertSpeed, type SpeedUnit } from '../game/settings';
import { getTerrainForLevel, isTerrainUnlocked } from '../game/profile';

interface StatusModalProps {
  mode: 'paused' | 'gameover';
  snapshot: RaceSnapshot | null;
  speedUnit: SpeedUnit;
  totalStars: number;
  onResume: () => void;
  onRestart: () => void;
  onNextLevel: (nextLevel: number) => void;
  onReturnTitle: () => void;
  onOpenMap: () => void;
  onOpenSettings: () => void;
}

export function StatusModal({
  mode,
  snapshot,
  speedUnit,
  totalStars,
  onResume,
  onRestart,
  onNextLevel,
  onReturnTitle,
  onOpenMap,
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

  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="status-modal-title"
    >
      <div className="animate-modal-in w-full max-w-[336px] rounded-2xl border border-cyan-400/35 bg-[#0b1222] p-5 text-slate-100 shadow-2xl">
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
              <button
                type="button"
                onClick={onRestart}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold uppercase tracking-wider text-xs border border-white/15 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Recommencer</span>
              </button>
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
              <div className="flex flex-col items-center text-center">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center border ${
                    isSoloDefeat
                      ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                      : isPodium
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                  }`}
                >
                  {isSoloDefeat ? (
                    <XCircle className="w-6 h-6" />
                  ) : (
                    <Trophy className="w-6 h-6" />
                  )}
                </div>

                <div className="mt-2 text-[10px] font-extrabold uppercase tracking-widest text-cyan-300">
                  T{snapshot.terrainIndex + 1} · {snapshot.terrainCountry} · Niv. {snapshot.level}
                </div>

                <h2
                  id="status-modal-title"
                  className={`mt-0.5 text-xl font-black italic uppercase tracking-wider ${
                    isSoloDefeat ? 'text-rose-300' : 'text-white'
                  }`}
                >
                  {snapshot.mode === 'timetrial'
                    ? snapshot.challengePassed
                      ? 'Défi Réussi !'
                      : 'Chrono Terminé'
                    : isSoloDefeat
                    ? `Perdu · ${snapshot.position}e`
                    : snapshot.position === 1
                    ? 'Victoire · 1er !'
                    : `Podium · ${snapshot.position}e`}
                </h2>

                {/* 3-Star Podium Display */}
                <div
                  className="mt-2 flex items-center justify-center gap-2"
                  aria-label={`${starsEarned} étoiles sur 3`}
                >
                  {[1, 2, 3].map((slot) => {
                    const earned = slot <= starsEarned;
                    return (
                      <div
                        key={slot}
                        className={`w-8 h-8 rounded-full flex items-center justify-center border transition-transform ${
                          earned
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300 scale-105 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                            : 'bg-slate-900/80 border-white/15 text-slate-600'
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 ${earned ? 'fill-amber-300 text-amber-300' : ''}`}
                        />
                      </div>
                    );
                  })}
                </div>

                <p className="mt-1.5 text-[10px] font-bold text-slate-300">
                  {snapshot.mode === 'solo'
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

              {/* Earned Currencies Summary */}
              <div className="mt-2 flex items-center justify-between px-3 py-2 rounded-lg bg-[#131d32] border border-white/10 text-xs">
                <div className="flex items-center gap-3">
                  <span className="font-black text-amber-300 tabular-nums">
                    +{snapshot.rewardCoins} Pièces
                  </span>
                  {snapshot.rewardDiamonds > 0 && (
                    <span className="font-black text-cyan-300 tabular-nums">
                      +{snapshot.rewardDiamonds} Diam.
                    </span>
                  )}
                </div>
                {snapshot.bombsHit > 0 && (
                  <span className="font-bold text-orange-300 tabular-nums">
                    {snapshot.bombsHit} impact{snapshot.bombsHit > 1 ? 's' : ''}
                  </span>
                )}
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

                {snapshot.mode === 'solo' && snapshot.levelPassed && !canUnlockNext && (
                  <button
                    type="button"
                    onClick={onOpenMap}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black italic uppercase tracking-wider text-xs cursor-pointer"
                  >
                    <Map className="w-4 h-4" />
                    <span>Carte de l’Afrique ({totalStars}/{nextTerrain.requiredStars} ★)</span>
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
              </div>
            </>
          )
        )}
      </div>
    </div>
  );
}
