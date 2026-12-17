import { useState } from 'react';
import { Lock, Play, Star, MapPin } from 'lucide-react';
import {
  LEVELS_PER_TERRAIN,
  getTerrainByIndex,
  getTerrainForLevel,
  getTotalStars,
  isTerrainUnlocked,
  type PlayerProfile,
} from '../game/profile';

interface AfricaMapPanelProps {
  profile: PlayerProfile;
  onSelectLevelAndPlay: (level: number) => void;
  onSelectLevel: (level: number) => void;
}

const VISIBLE_TERRAINS = [0, 1, 2, 3, 4, 5];

export function AfricaMapPanel({
  profile,
  onSelectLevelAndPlay,
  onSelectLevel,
}: AfricaMapPanelProps) {
  const totalStars = getTotalStars(profile.levelStars);
  const currentTerrain = getTerrainForLevel(profile.currentLevel);

  // Dynamically expose highest reached + next 2 terrains so progression never stops
  const highestTerrainIdx = Math.max(5, currentTerrain.index + 1);
  const terrainIndices =
    highestTerrainIdx <= 5
      ? VISIBLE_TERRAINS
      : Array.from({ length: 6 }, (_, i) => highestTerrainIdx - 5 + i);

  const [viewedTerrainIdx, setViewedTerrainIdx] = useState<number>(currentTerrain.index);
  const viewedTerrain = getTerrainByIndex(viewedTerrainIdx);
  const viewedUnlocked = isTerrainUnlocked(viewedTerrain.index, totalStars);

  // Find next locked terrain for progress indicator
  const nextLockedIdx = terrainIndices.find((idx) => !isTerrainUnlocked(idx, totalStars)) ?? viewedTerrain.index + 1;
  const nextLockedTerrain = getTerrainByIndex(nextLockedIdx);
  const nextGateStars = nextLockedTerrain.requiredStars;
  const gatePct =
    nextGateStars > 0 ? Math.min(100, Math.round((totalStars / nextGateStars) * 100)) : 100;

  const levels = Array.from(
    { length: LEVELS_PER_TERRAIN },
    (_, i) => viewedTerrain.levelStart + i
  );

  return (
    <div className="p-2.5 rounded-2xl bg-[#0a1222]/96 border border-amber-400/30 flex flex-col gap-2 shadow-2xl animate-panel-rise">
      {/* Header: Total Stars & Next Country Terrain Gate */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="text-[11px] font-black italic uppercase tracking-wider text-white truncate">
            Carte de l’Afrique · Terrains
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs font-black text-amber-300 tabular-nums shrink-0">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span data-testid="total-stars-count">{totalStars}</span>
        </div>
      </div>

      {/* Star Gate Progress Toward Next Country */}
      <div className="px-2 py-1.5 rounded-lg bg-[#101b32] border border-white/10">
        <div className="flex items-center justify-between text-[10px] mb-1">
          <span className="font-bold text-slate-300 truncate">
            Prochain pays : <strong className="text-white">{nextLockedTerrain.country}</strong>
          </span>
          <span className="font-black text-amber-300 tabular-nums shrink-0">
            {totalStars}/{nextGateStars} ★
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-300"
            style={{ width: `${gatePct}%` }}
          />
        </div>
      </div>

      {/* Stylized Interactive SVG Map of Africa + Route Pins */}
      <div className="relative rounded-xl bg-[#0e192f] border border-white/10 p-2 flex items-center gap-2">
        <svg
          viewBox="0 0 100 106"
          className="w-[116px] h-[118px] shrink-0"
          aria-label="Carte interactive des circuits en Afrique"
        >
          {/* Stylized Africa Continent Silhouette */}
          <path
            d="M28 8 L45 7 L61 11 L73 16 L76 24 L82 32 L91 40 L84 52 L77 65 L69 78 L58 94 L49 95 L43 81 L40 65 L35 55 L21 53 L12 44 L11 31 L18 18 Z"
            fill="#172746"
            stroke="#38bdf8"
            strokeOpacity="0.45"
            strokeWidth="1.6"
          />
          {/* Madagascar */}
          <path
            d="M78 72 L83 68 L84 79 L78 84 Z"
            fill="#172746"
            stroke="#38bdf8"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />

          {/* Circuit Route Path Connecting Terrains */}
          <polyline
            points={terrainIndices
              .map((idx) => {
                const t = getTerrainByIndex(idx);
                return `${t.mapCoord.x},${t.mapCoord.y}`;
              })
              .join(' ')}
            fill="none"
            stroke="#fbbf24"
            strokeOpacity="0.55"
            strokeWidth="1.3"
            strokeDasharray="2.5 2.5"
          />

          {/* Interactive Country Pins */}
          {terrainIndices.map((idx) => {
            const t = getTerrainByIndex(idx);
            const unlocked = isTerrainUnlocked(idx, totalStars);
            const selected = idx === viewedTerrain.index;
            return (
              <g
                key={t.id}
                onClick={() => setViewedTerrainIdx(idx)}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`Terrain ${idx + 1} ${t.country}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewedTerrainIdx(idx);
                  }
                }}
              >
                <circle
                  cx={t.mapCoord.x}
                  cy={t.mapCoord.y}
                  r={selected ? 6.5 : 4.8}
                  fill={unlocked ? t.accentCss : '#334155'}
                  stroke={selected ? '#ffffff' : '#0f172a'}
                  strokeWidth={selected ? 1.8 : 1.2}
                />
                <text
                  x={t.mapCoord.x}
                  y={t.mapCoord.y + 1.8}
                  textAnchor="middle"
                  fill={unlocked ? '#090d16' : '#cbd5e1'}
                  fontSize="5"
                  fontWeight="900"
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Country Terrain List Selector */}
        <div className="flex-1 min-w-0 flex flex-col gap-1 max-h-[118px] overflow-y-auto pr-0.5">
          {terrainIndices.map((idx) => {
            const t = getTerrainByIndex(idx);
            const unlocked = isTerrainUnlocked(idx, totalStars);
            const active = idx === viewedTerrain.index;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setViewedTerrainIdx(idx)}
                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold truncate">
                    T{idx + 1} · {t.country}
                  </div>
                  <div className="text-[9px] text-slate-400 tabular-nums">
                    Niv. {t.levelStart}-{t.levelEnd}
                  </div>
                </div>
                {unlocked ? (
                  <span className="text-[9px] font-black text-emerald-300 shrink-0">Ouvert</span>
                ) : (
                  <span className="flex items-center gap-0.5 text-[9px] font-black text-amber-300 tabular-nums shrink-0">
                    <Lock className="w-2.5 h-2.5" />
                    {t.requiredStars}★
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Terrain Header + 20 Levels Star Grid */}
      <div className="rounded-xl bg-[#0e192f] border border-white/10 p-2">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="min-w-0">
            <div className="text-xs font-black italic uppercase tracking-wide text-white truncate">
              Terrain {viewedTerrain.index + 1} · {viewedTerrain.country}
            </div>
            <div className="text-[10px] text-slate-300 truncate">{viewedTerrain.circuitName}</div>
          </div>
          {!viewedUnlocked && (
            <span className="flex items-center gap-1 text-[10px] font-black text-amber-300 shrink-0 tabular-nums">
              <Lock className="w-3 h-3" />
              {viewedTerrain.requiredStars} ★ requis
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1 max-h-[112px] overflow-y-auto pr-0.5">
          {levels.map((lvl) => {
            const stars = profile.levelStars[lvl] ?? 0;
            const reachable = viewedUnlocked && lvl <= profile.highestLevel;
            const selected = lvl === profile.currentLevel;
            return (
              <button
                key={lvl}
                type="button"
                disabled={!reachable}
                onClick={() => onSelectLevel(lvl)}
                aria-label={`Niveau ${lvl}, ${stars} étoiles`}
                className={`py-1 px-1 rounded-md border flex flex-col items-center justify-center transition-colors ${
                  selected
                    ? 'bg-cyan-500/25 border-cyan-300 text-white cursor-pointer'
                    : reachable
                    ? 'bg-white/5 hover:bg-white/15 border-white/15 text-slate-100 cursor-pointer'
                    : 'bg-slate-900/70 border-white/5 text-slate-600 cursor-not-allowed'
                }`}
              >
                <span className="text-[10px] font-black tabular-nums leading-tight">{lvl}</span>
                {reachable ? (
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-2 h-2 ${
                          stars >= s
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-600'
                        }`}
                      />
                    ))}
                  </div>
                ) : (
                  <Lock className="w-2.5 h-2.5 mt-0.5 text-slate-600" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!viewedUnlocked}
          onClick={() => onSelectLevelAndPlay(profile.currentLevel)}
          className="mt-2 w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[#dc1e3a] hover:bg-[#ef2342] disabled:bg-slate-800 disabled:text-slate-500 text-white font-black italic text-xs uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>
            {viewedUnlocked
              ? `Jouer Niveau ${profile.currentLevel}`
              : `Débloquer à ${viewedTerrain.requiredStars} ★`}
          </span>
        </button>
      </div>
    </div>
  );
}
