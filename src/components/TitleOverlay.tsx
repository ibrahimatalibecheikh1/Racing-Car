import React, { useRef, useState } from 'react';
import {
  Settings,
  Volume2,
  VolumeX,
  Play,
  Lock,
  Timer,
  Wrench,
  Car,
  Paintbrush,
  Type,
  ArrowUpCircle,
  User,
  Check,
  RotateCw,
  Trophy,
  ChevronLeft,
  ChevronRight,
  Flag,
  Shield,
  Map,
  Star,
} from 'lucide-react';
import {
  CAR_CATALOG,
  FLAG_OPTIONS,
  MAX_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  TEXT_COLOR_SWATCHES,
  TIME_TRIAL_CHALLENGES,
  getLevelDifficultyConfig,
  getTerrainForLevel,
  getTotalStars,
  getUpgradeCostCoins,
  sanitizeCustomText,
  sanitizeUsername,
  type GameMode,
  type PlayerProfile,
  type RimStyle,
  type UpgradeKey,
} from '../game/profile';
import { formatRaceTime } from '../game/raceEngine';
import { AfricaMapPanel } from './AfricaMapPanel';

export type HubTab = 'race' | 'map' | 'garage';
export type GarageSubTab = 'buy' | 'upgrade' | 'paint' | 'text';

interface TitleOverlayProps {
  profile: PlayerProfile;
  bestTimeFormatted: string | null;
  muted: boolean;
  activeHubTab: HubTab;
  turntableDeg: number;
  selectedChallengeId: string;
  onSelectChallenge: (id: string) => void;
  onSelectLevel: (level: number) => void;
  onChangeHubTab: (tab: HubTab) => void;
  onChangeTurntableDeg: (deg: number) => void;
  onStartRace: (mode: GameMode, challengeId?: string, level?: number) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onUpdateUsername: (name: string) => void;
  onBuyOrEquipCar: (carId: string) => void;
  onSellCar: (carId: string) => void;
  onPurchaseUpgrade: (key: UpgradeKey) => void;
  onChangePaint: (bodyHex: number, accentHex: number, rimStyle: RimStyle) => void;
  onChangeFlag: (flagId: string) => void;
  onChangeCustomText: (text: string, colorCss: string) => void;
}

const UPGRADE_META: Array<{ key: UpgradeKey; label: string; effect: string }> = [
  { key: 'engine', label: 'Moteur V12', effect: '+7.5 km/h max' },
  { key: 'accel', label: 'Turbo Biturbo', effect: '+12% relance' },
  { key: 'nitro', label: 'Réservoir Nitro', effect: '+12 capacité' },
  { key: 'bombs', label: 'Lance-Bombes', effect: '+1 bombe départ' },
];

const RIM_OPTIONS: Array<{ id: RimStyle; label: string }> = [
  { id: 'chrome', label: 'Chrome' },
  { id: 'matte', label: 'Noir' },
  { id: 'gold', label: 'Or' },
  { id: 'cyan', label: 'Cyan' },
];

export function TitleOverlay({
  profile,
  bestTimeFormatted,
  muted,
  activeHubTab,
  turntableDeg,
  selectedChallengeId,
  onSelectChallenge,
  onSelectLevel,
  onChangeHubTab,
  onChangeTurntableDeg,
  onStartRace,
  onToggleMute,
  onOpenSettings,
  onUpdateUsername,
  onBuyOrEquipCar,
  onSellCar,
  onPurchaseUpgrade,
  onChangePaint,
  onChangeFlag,
  onChangeCustomText,
}: TitleOverlayProps) {
  const [garageTab, setGarageTab] = useState<GarageSubTab>('buy');
  const [showChallenges, setShowChallenges] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.username);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const dragStartRef = useRef<{ x: number; startDeg: number } | null>(null);
  const levelDiff = getLevelDifficultyConfig(profile.currentLevel);
  const currentTerrain = getTerrainForLevel(profile.currentLevel);
  const totalStars = getTotalStars(profile.levelStars);
  const currentLevelStars = profile.levelStars[profile.currentLevel] ?? 0;

  const showTempMsg = (msg: string) => {
    setFeedbackMsg(msg);
    window.setTimeout(() => {
      setFeedbackMsg((prev) => (prev === msg ? null : prev));
    }, 1800);
  };

  const handleSaveUsername = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeUsername(nameDraft);
    onUpdateUsername(cleaned);
    setNameDraft(cleaned);
    setEditingName(false);
  };

  const handleOrbitDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeHubTab !== 'garage') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, startDeg: turntableDeg };
  };

  const handleOrbitMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || activeHubTab !== 'garage') return;
    const dx = e.clientX - dragStartRef.current.x;
    const next = ((dragStartRef.current.startDeg + dx * 0.9) % 360 + 360) % 360;
    onChangeTurntableDeg(Math.round(next));
  };

  const handleOrbitUp = () => {
    dragStartRef.current = null;
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between p-3 pointer-events-none">
      {/* Top Bar: Gamer Profile, Coins, Diamonds, Audio & Settings */}
      <div className="flex flex-col gap-2 pointer-events-auto">
        <div className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-[#0a1222]/92 border border-white/15 shadow-lg">
          {/* Gamer Username */}
          {editingName ? (
            <form onSubmit={handleSaveUsername} className="flex items-center gap-1 min-w-0 flex-1">
              <input
                type="text"
                value={nameDraft}
                maxLength={16}
                autoFocus
                aria-label="Nom de pilote"
                onChange={(e) => setNameDraft(e.target.value)}
                className="w-24 min-w-0 px-2 py-0.5 rounded bg-slate-900 border border-cyan-400 text-xs font-bold text-white outline-none"
              />
              <button
                type="submit"
                aria-label="Enregistrer le pseudo"
                className="p-1 rounded bg-cyan-500 text-slate-950 cursor-pointer shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNameDraft(profile.username);
                setEditingName(true);
              }}
              aria-label="Modifier le profil gamer"
              className="flex items-center gap-1.5 min-w-0 px-1.5 py-1 rounded hover:bg-white/10 text-left cursor-pointer transition-colors"
            >
              <User className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="text-xs font-extrabold tracking-wide text-white truncate max-w-[92px]">
                {profile.username}
              </span>
            </button>
          )}

          {/* Coins, Diamonds & Stars Currencies */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1" title="Pièces">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" fill="#facc15" stroke="#b45309" strokeWidth="2" />
                <circle cx="12" cy="12" r="5" fill="none" stroke="#fef08a" strokeWidth="1.5" />
              </svg>
              <span data-testid="hud-coins-balance" className="text-xs font-black text-amber-300 tabular-nums">
                {profile.coins}
              </span>
            </div>

            <div className="flex items-center gap-1" title="Diamants">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <polygon points="12,2 21,9 12,22 3,9" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.8" />
                <polygon points="12,2 16,9 12,22 8,9" fill="#bae6fd" fillOpacity="0.6" />
              </svg>
              <span data-testid="hud-diamonds-balance" className="text-xs font-black text-cyan-300 tabular-nums">
                {profile.diamonds}
              </span>
            </div>

            <div className="flex items-center gap-0.5" title="Étoiles gagnées">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
              <span data-testid="hud-stars-balance" className="text-xs font-black text-yellow-200 tabular-nums">
                {totalStars}
              </span>
            </div>
          </div>

          {/* Utility Buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 active:scale-95 text-slate-100 transition-all cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-400" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Paramètres"
              className="p-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 active:scale-95 text-cyan-300 transition-all cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Title Emblem */}
        {activeHubTab === 'race' && (
          <div className="flex flex-col items-center text-center pt-1 animate-panel-rise">
            <svg
              viewBox="0 0 340 98"
              className="w-[265px] max-w-full drop-shadow-[0_6px_16px_rgba(0,0,0,0.75)]"
              aria-label="Racing Car 2027"
            >
              <defs>
                <linearGradient id="rc27TitleGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="65%" stopColor="#dbeafe" />
                  <stop offset="100%" stopColor="#38bdf8" />
                </linearGradient>
              </defs>
              <path
                d="M14 22 L80 22 L92 10 L248 10 L260 22 L326 22 L314 32 L26 32 Z"
                fill="#0b1222"
                fillOpacity="0.9"
                stroke="#fbbf24"
                strokeWidth="1.8"
              />
              <text
                x="170"
                y="24.5"
                textAnchor="middle"
                fill="#fbbf24"
                fontSize="8.8"
                fontWeight="800"
                letterSpacing="1.3"
              >
                T{currentTerrain.index + 1} · {currentTerrain.country.toUpperCase()} · NIV. {profile.currentLevel}
              </text>
              <text
                x="170"
                y="65"
                textAnchor="middle"
                fill="url(#rc27TitleGrad)"
                stroke="#090d16"
                strokeWidth="5.5"
                paintOrder="stroke fill"
                fontSize="35"
                fontWeight="900"
                fontStyle="italic"
                letterSpacing="1.5"
              >
                RACING CAR 2027
              </text>
              <text
                x="170"
                y="86"
                textAnchor="middle"
                fill="#e2e8f0"
                stroke="#090d16"
                strokeWidth="3"
                paintOrder="stroke fill"
                fontSize="11"
                fontWeight="700"
                letterSpacing="2.4"
              >
                {bestTimeFormatted ? `RECORD ${bestTimeFormatted}` : 'PROGRESSION INFINIE · 9:16'}
              </text>
            </svg>
          </div>
        )}
      </div>

      {/* Middle Interactive 3D Drag Zone for 360° Turntable in Garage Mode */}
      {activeHubTab === 'garage' && (
        <div
          data-testid="garage-orbit-zone"
          onPointerDown={handleOrbitDown}
          onPointerMove={handleOrbitMove}
          onPointerUp={handleOrbitUp}
          onPointerCancel={handleOrbitUp}
          className="flex-1 pointer-events-auto cursor-grab active:cursor-grabbing flex flex-col justify-between py-2 touch-none"
        >
          <div className="flex items-center justify-between px-1">
            <span className="px-2.5 py-0.5 rounded bg-[#0a1222]/85 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
              Showroom 360° · Glisser la voiture
            </span>
            {feedbackMsg && (
              <span className="px-2.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase animate-panel-rise">
                {feedbackMsg}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bottom Dock: Mode Choices OR Carte de l'Afrique OR Garage 360° */}
      <div className="flex flex-col gap-2 pointer-events-auto">
        {/* Top Segmented Switch: Courses | Carte | Garage */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0a1222]/94 border border-white/15">
          <button
            type="button"
            onClick={() => {
              setShowChallenges(false);
              onChangeHubTab('race');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-black italic uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
              activeHubTab === 'race'
                ? 'bg-[#dc1e3a] text-white shadow-[0_4px_14px_rgba(220,30,58,0.45)]'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>Courses</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowChallenges(false);
              onChangeHubTab('map');
            }}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-black italic uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
              activeHubTab === 'map'
                ? 'bg-amber-400 text-slate-950 shadow-[0_4px_14px_rgba(251,191,36,0.4)]'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Map className="w-3.5 h-3.5 shrink-0" />
            <span>Carte</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeHubTab('garage')}
            className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-black italic uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 ${
              activeHubTab === 'garage'
                ? 'bg-cyan-500 text-slate-950 shadow-[0_4px_14px_rgba(6,182,212,0.4)]'
                : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>Garage</span>
          </button>
        </div>

        {activeHubTab === 'map' ? (
          <AfricaMapPanel
            profile={profile}
            onSelectLevel={onSelectLevel}
            onSelectLevelAndPlay={(lvl) => onStartRace('solo', undefined, lvl)}
          />
        ) : activeHubTab === 'race' ? (
          <div className="p-2.5 rounded-2xl bg-[#0a1222]/94 border border-white/15 flex flex-col gap-2 shadow-2xl animate-panel-rise">
            {showChallenges ? (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-black italic uppercase tracking-wider text-amber-300">
                    Contre-la-Montre · Défis
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowChallenges(false)}
                    className="text-[11px] font-bold text-slate-300 hover:text-white cursor-pointer"
                  >
                    Retour
                  </button>
                </div>
                {TIME_TRIAL_CHALLENGES.map((ch) => {
                  const done = profile.completedChallenges.includes(ch.id);
                  const active = selectedChallengeId === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => onSelectChallenge(ch.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/20 border-amber-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate flex items-center gap-1.5">
                          <span>{ch.title}</span>
                          {done && <Trophy className="w-3 h-3 text-amber-300 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          Objectif {formatRaceTime(ch.targetTimeMs)} · +{ch.rewardCoins}P · +{ch.rewardDiamonds}D
                        </div>
                      </div>
                      <span className="text-[10px] font-black uppercase text-amber-300 shrink-0">
                        {active ? 'Choisi' : 'Choisir'}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onStartRace('timetrial', selectedChallengeId)}
                  className="mt-1 w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black italic text-xs uppercase tracking-wider cursor-pointer"
                >
                  <Timer className="w-4 h-4" />
                  <span>Lancer le Défi</span>
                </button>
              </div>
            ) : (
              <>
                {/* Terrain & Level Selector with Earned Stars */}
                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#111b31] border border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      disabled={profile.currentLevel <= 1}
                      onClick={() => onSelectLevel(Math.max(1, profile.currentLevel - 1))}
                      aria-label="Niveau précédent"
                      className="p-1 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 text-white cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <div className="text-left min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-black italic uppercase tracking-wide text-white tabular-nums">
                        <span>Niveau {profile.currentLevel}</span>
                        <span className="flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                currentLevelStars >= s
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'text-slate-600'
                              }`}
                            />
                          ))}
                        </span>
                      </div>
                      <div className="text-[10px] text-cyan-300 font-semibold truncate">
                        {currentTerrain.country} · {levelDiff.tierLabel} · Top 3 requis
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={profile.currentLevel >= profile.highestLevel}
                    onClick={() => onSelectLevel(Math.min(profile.highestLevel, profile.currentLevel + 1))}
                    aria-label="Niveau suivant débloqué"
                    className="p-1 rounded bg-white/5 hover:bg-white/15 disabled:opacity-30 text-white cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  data-start="true"
                  onClick={() => onStartRace('solo')}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-[#dc1e3a] hover:bg-[#ef2342] active:scale-[0.99] text-white font-black italic text-sm tracking-wider uppercase shadow-[0_6px_20px_rgba(220,30,58,0.45)] border border-white/25 transition-all cursor-pointer"
                >
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    <Play className="w-4 h-4 fill-current" />
                    <span>Jouer Solo · Niv. {profile.currentLevel}</span>
                  </span>
                  <span className="text-[10px] not-italic font-bold text-white/90">8 Pilotes</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  {/* Online Multiplayer Explicitly Disabled for Now */}
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    data-testid="online-disabled-btn"
                    title="Jeu en ligne mondial désactivé pour le moment"
                    className="flex items-center justify-between gap-1.5 py-2.5 px-2.5 rounded-xl bg-slate-900/80 border border-white/10 text-slate-500 font-bold text-[11px] uppercase tracking-wide whitespace-nowrap cursor-not-allowed"
                  >
                    <span className="flex items-center gap-1.5 min-w-0 truncate">
                      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">En Ligne</span>
                    </span>
                    <span className="text-[9px] font-extrabold text-slate-400 shrink-0">Bientôt</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowChallenges(true)}
                    className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#1f1a10] hover:bg-[#2d2515] border border-amber-400/45 text-amber-200 font-extrabold text-xs uppercase tracking-wide whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Timer className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Défis Chrono</span>
                  </button>
                </div>

                <p className="text-[10px] font-medium text-slate-300 text-center">
                  ← → / Glisser Diriger · Espace Nitro · B Bombe · P Pause
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="p-2.5 rounded-2xl bg-[#0a1222]/94 border border-cyan-400/30 flex flex-col gap-2 shadow-2xl animate-panel-rise">
            {/* Roulette 360° Turntable Control */}
            <div className="px-2 py-1.5 rounded-lg bg-[#111c33] border border-white/10">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-cyan-300 mb-1">
                <span className="flex items-center gap-1">
                  <RotateCw className="w-3 h-3" />
                  <span>Roulette 360° · Vue Côtés</span>
                </span>
                <span className="tabular-nums text-white">{turntableDeg}°</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  aria-label="Roulette rotation voiture 360 degrés"
                  min={0}
                  max={360}
                  value={turntableDeg}
                  onChange={(e) => onChangeTurntableDeg(Number(e.target.value))}
                  className="flex-1 accent-cyan-400 cursor-pointer"
                />
                <div className="flex items-center gap-1 shrink-0">
                  {[
                    { label: 'AV', deg: 180 },
                    { label: 'G', deg: 270 },
                    { label: 'D', deg: 90 },
                    { label: 'AR', deg: 0 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onChangeTurntableDeg(preset.deg)}
                      className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-cyan-500/30 text-[10px] font-bold text-slate-200 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4 Garage Tabs: Achat | Améliorer | Peinture | Texte */}
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'buy', label: 'Marques', Icon: Car },
                  { id: 'upgrade', label: 'Améliorer', Icon: ArrowUpCircle },
                  { id: 'paint', label: 'Peinture', Icon: Paintbrush },
                  { id: 'text', label: 'Texte', Icon: Type },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setGarageTab(id)}
                  className={`flex items-center justify-center gap-1 py-1.5 px-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer border transition-colors ${
                    garageTab === id
                      ? 'bg-cyan-500/25 border-cyan-400 text-white'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Garage Sub-Tab Content */}
            <div className="max-h-[192px] overflow-y-auto pr-0.5">
              {garageTab === 'buy' && (
                <div className="flex flex-col gap-1.5">
                  {CAR_CATALOG.map((car) => {
                    const owned = profile.ownedCarIds.includes(car.id);
                    const equipped = profile.equippedCarId === car.id;
                    const canAfford =
                      profile.coins >= car.priceCoins && profile.diamonds >= car.priceDiamonds;
                    return (
                      <div
                        key={car.id}
                        className={`p-2 rounded-xl border flex flex-col gap-1.5 transition-colors ${
                          equipped
                            ? 'bg-cyan-500/15 border-cyan-400'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                              {car.brand}
                            </div>
                            <div className="text-xs font-extrabold text-white truncate">{car.name}</div>
                            <div className="text-[10px] text-slate-300 truncate">{car.tagline}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="flex items-center justify-end gap-1 text-[10px] font-black text-emerald-300 tabular-nums">
                              <Shield className="w-3 h-3" />
                              <span>Fiabilité {car.reliability}%</span>
                            </div>
                            <div className="text-[10px] font-bold text-cyan-300 tabular-nums">
                              +{car.speedBonusKmh} km/h · +{car.nitroCapacityBonus} N2O
                            </div>
                            {car.resaleCoins > 0 && (
                              <div className="text-[9px] font-bold text-slate-400 tabular-nums">
                                Vente: {car.resaleCoins} P
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Reliability Bar + Buy / Equip / Sell Actions */}
                        <div className="flex items-center gap-1.5">
                          <div className="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className="h-full bg-emerald-400"
                              style={{ width: `${car.reliability}%` }}
                            />
                          </div>

                          {owned && car.resaleCoins > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                onSellCar(car.id);
                                showTempMsg(`Vendue +${car.resaleCoins} Pièces`);
                              }}
                              className="px-2 py-1 rounded text-[10px] font-black uppercase bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-200 cursor-pointer shrink-0"
                            >
                              Vendre {car.resaleCoins}P
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={!owned && !canAfford}
                            onClick={() => {
                              onBuyOrEquipCar(car.id);
                              showTempMsg(owned ? `${car.name} équipée` : `${car.name} achetée !`);
                            }}
                            className={`px-2.5 py-1 rounded text-[10px] font-black uppercase cursor-pointer shrink-0 ${
                              equipped
                                ? 'bg-cyan-500 text-slate-950'
                                : owned
                                ? 'bg-white/15 hover:bg-white/25 text-white'
                                : canAfford
                                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {equipped
                              ? 'Équipée'
                              : owned
                              ? 'Équiper'
                              : car.priceDiamonds > 0 && car.priceCoins > 0
                              ? `${car.priceCoins}P + ${car.priceDiamonds}D`
                              : car.priceDiamonds > 0
                              ? `${car.priceDiamonds} Diam.`
                              : `${car.priceCoins} Pièces`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {garageTab === 'upgrade' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {UPGRADE_META.map((u) => {
                    const lvl = profile.upgrades[u.key];
                    const isMax = lvl >= MAX_UPGRADE_LEVEL;
                    const cost = getUpgradeCostCoins(lvl);
                    const canAfford = profile.coins >= cost;
                    return (
                      <div
                        key={u.key}
                        className="p-2 rounded-lg bg-white/5 border border-white/10 flex flex-col justify-between gap-1.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-extrabold text-white truncate">
                              {u.label}
                            </span>
                            <span className="text-[10px] font-black text-cyan-300 tabular-nums">
                              Niv.{lvl}/{MAX_UPGRADE_LEVEL}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-300">{u.effect}</div>
                        </div>
                        <button
                          type="button"
                          disabled={isMax || !canAfford}
                          onClick={() => {
                            onPurchaseUpgrade(u.key);
                            showTempMsg(`${u.label} Niv.${lvl + 1}`);
                          }}
                          className={`w-full py-1 rounded text-[10px] font-black uppercase cursor-pointer ${
                            isMax
                              ? 'bg-emerald-500/25 text-emerald-300 cursor-default'
                              : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'Max' : `Améliorer · ${cost}P`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {garageTab === 'paint' && (
                <div className="flex flex-col gap-2.5 p-1">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                      Peinture Carrosserie
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      {PAINT_SWATCHES.map((swatch) => {
                        const active = profile.carColorHex === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            aria-label={`Peinture ${swatch.label}`}
                            onClick={() =>
                              onChangePaint(swatch.hex, profile.accentColorHex, profile.rimStyle)
                            }
                            className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                              active ? 'border-white scale-110' : 'border-white/25'
                            }`}
                            style={{ backgroundColor: swatch.css }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      Jantes
                    </span>
                    <div className="flex items-center gap-1">
                      {RIM_OPTIONS.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            onChangePaint(profile.carColorHex, profile.accentColorHex, r.id)
                          }
                          className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                            profile.rimStyle === r.id
                              ? 'bg-cyan-500/25 border-cyan-400 text-white'
                              : 'bg-white/5 border-white/15 text-slate-300'
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Car 3D Flag Selector */}
                  <div>
                    <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                      <Flag className="w-3 h-3 text-cyan-300" />
                      <span>Drapeau sur la voiture</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {FLAG_OPTIONS.map((flag) => {
                        const active = profile.flagId === flag.id;
                        return (
                          <button
                            key={flag.id}
                            type="button"
                            onClick={() => {
                              onChangeFlag(flag.id);
                              showTempMsg(`Drapeau ${flag.label}`);
                            }}
                            className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[10px] font-bold truncate cursor-pointer ${
                              active
                                ? 'bg-cyan-500/25 border-cyan-400 text-white'
                                : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                            }`}
                          >
                            <span
                              className="w-3.5 h-2.5 rounded-xs shrink-0 border border-white/25"
                              style={{
                                background: `linear-gradient(90deg, ${flag.colors[0]} 33%, ${flag.colors[1]} 33% 66%, ${flag.colors[2]} 66%)`,
                              }}
                            />
                            <span className="truncate">{flag.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {garageTab === 'text' && (
                <div className="flex flex-col gap-2 p-1">
                  <div>
                    <label
                      htmlFor="car-custom-text-input"
                      className="block text-[10px] font-bold uppercase tracking-wider text-slate-300 mb-1"
                    >
                      Texte personnalisé sur capot &amp; toit (12 car. max)
                    </label>
                    <input
                      id="car-custom-text-input"
                      type="text"
                      maxLength={12}
                      value={profile.customText}
                      placeholder="EX: RC 2027"
                      onChange={(e) =>
                        onChangeCustomText(
                          sanitizeCustomText(e.target.value),
                          profile.customTextColor
                        )
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-[#13203a] border border-cyan-400/40 text-xs font-black italic tracking-wider uppercase text-white outline-none focus:border-cyan-300"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      Couleur du texte
                    </span>
                    <div className="flex items-center gap-1.5">
                      {TEXT_COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          aria-label={`Couleur texte ${sw.label}`}
                          onClick={() => onChangeCustomText(profile.customText, sw.css)}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            profile.customTextColor === sw.css
                              ? 'border-cyan-400 scale-110'
                              : 'border-white/30'
                          }`}
                          style={{ backgroundColor: sw.css }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
