import React, { useEffect, useRef, useState } from 'react';
import {
  Settings,
  Volume2,
  VolumeX,
  Play,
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
  Star,
  ShoppingCart,
  Route,
  Users,
  WifiOff,
  Gamepad2,
  CircleDot,
  MoveHorizontal,
  X,
  BarChart3,
  Cloud,
} from 'lucide-react';
import {
  CAR_CATALOG,
  CHARACTER_CATALOG,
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
import type { ControlMode } from '../game/settings';
import { formatRaceTime } from '../game/raceEngine';
import { OnlineLobbyPanel } from './OnlineLobbyPanel';
import { PWAInstallButton } from './PWAInstallButton';
import { TROPHY_CATALOG } from '../game/trophies';
import {
  WEATHER_MODES,
  WEATHER_SPECS,
  type WeatherId,
  type WeatherMode,
} from '../game/weather';
import { WeatherIcon } from './WeatherIcon';
import type { RoomDurationMinutes, RoomStatePayload } from '../shared/multiplayerTypes';

export type HubTab = 'race' | 'garage';
export type GarageSubTab = 'buy' | 'drivers' | 'upgrade' | 'paint' | 'text';

interface TitleOverlayProps {
  profile: PlayerProfile;
  bestTimeFormatted: string | null;
  muted: boolean;
  navigatorOnline: boolean;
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
  onOpenTrophies: () => void;
  onOpenLeaderboard: () => void;
  onOpenCloudSave: () => void;
  cloudConnected: boolean;
  onUpdateUsername: (name: string) => void;
  onBuyOrEquipCar: (carId: string) => void;
  onBuyOrEquipCharacter: (characterId: string) => void;
  onSellCar: (carId: string) => void;
  onPurchaseUpgrade: (key: UpgradeKey) => void;
  onChangePaint: (bodyHex: number, accentHex: number, rimStyle: RimStyle) => void;
  onChangeFlag: (flagId: string) => void;
  onChangeCustomText: (text: string, colorCss: string) => void;
  showOnline: boolean;
  onlineConnected: boolean;
  onlineClientId: string | null;
  onlineRoom: RoomStatePayload | null;
  onlineError: string | null;
  isSearchingMatch: boolean;
  matchmakingWaitingCount: number;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  weatherMode: WeatherMode;
  activeWeatherId: WeatherId;
  onChangeWeatherMode: (mode: WeatherMode) => void;
  onOpenOnline: () => void;
  onCloseOnline: () => void;
  onCreateOnlineRoom: (duration: RoomDurationMinutes, trackIndex: number) => void;
  onJoinOnlineRoom: (code: string) => void;
  onLeaveOnlineRoom: () => void;
  onSetOnlineDuration: (duration: RoomDurationMinutes) => void;
  onSetOnlineTrack: (trackIndex: number) => void;
  onStartOnlineRace: () => void;
  onStartMatchmaking: (duration: RoomDurationMinutes, trackIndex: number) => void;
  onCancelMatchmaking: () => void;
  onClearOnlineError: () => void;
}

const UPGRADE_META: Array<{ key: UpgradeKey; label: string; effect: string }> = [
  { key: 'engine', label: 'Moteur V12', effect: '+7.5 km/h max' },
  { key: 'accel', label: 'Turbo Biturbo', effect: '+12% relance' },
  { key: 'nitro', label: 'Réservoir Nitro', effect: '+12 capacité' },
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
  navigatorOnline,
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
  onOpenTrophies,
  onOpenLeaderboard,
  onOpenCloudSave,
  cloudConnected,
  onUpdateUsername,
  onBuyOrEquipCar,
  onBuyOrEquipCharacter,
  onSellCar,
  onPurchaseUpgrade,
  onChangePaint,
  onChangeFlag,
  onChangeCustomText,
  showOnline,
  onlineConnected,
  onlineClientId,
  onlineRoom,
  onlineError,
  isSearchingMatch,
  matchmakingWaitingCount,
  controlMode,
  onChangeControlMode,
  weatherMode,
  activeWeatherId,
  onChangeWeatherMode,
  onOpenOnline,
  onCloseOnline,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onLeaveOnlineRoom,
  onSetOnlineDuration,
  onSetOnlineTrack,
  onStartOnlineRace,
  onStartMatchmaking,
  onCancelMatchmaking,
  onClearOnlineError,
}: TitleOverlayProps) {
  const [garageTab, setGarageTab] = useState<GarageSubTab>('buy');
  const [showChallenges, setShowChallenges] = useState(false);
  const [showPilotageModal, setShowPilotageModal] = useState(false);
  const [showWeatherMenu, setShowWeatherMenu] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.username);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!showPilotageModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setShowPilotageModal(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showPilotageModal]);

  const dragStartRef = useRef<{ x: number; startDeg: number } | null>(null);
  const levelDiff = getLevelDifficultyConfig(profile.currentLevel);
  const currentTerrain = getTerrainForLevel(profile.currentLevel);
  const totalStars = getTotalStars(profile.levelStars);
  const currentLevelStars = profile.levelStars[profile.currentLevel] ?? 0;
  const equippedCar = CAR_CATALOG.find((c) => c.id === profile.equippedCarId) ?? CAR_CATALOG[0];
  const equippedDriver = CHARACTER_CATALOG.find((c) => c.id === profile.equippedCharacterId) ?? null;
  const isChoiceHub = activeHubTab === 'race' && !showChallenges && !showOnline;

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
    <div className="ios-ui-layer absolute inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-3 safe-top-bar safe-bottom-dock pointer-events-none">
      {/* Atmospheric Choice Hub Framing with subtle kinetic speed streaks */}
      {isChoiceHub && (
        <div
          data-testid="choice-hub-backdrop"
          className="absolute inset-0 pointer-events-none select-none overflow-hidden"
          aria-hidden="true"
        >
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#060b16] via-[#060b16]/82 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#050914] via-[#070d1d]/90 via-[76%] to-transparent" />
          {/* Ambient motion speed lines */}
          <div
            className="animate-speed-streak absolute bottom-[26%] left-0 h-[1.5px] w-36 bg-gradient-to-r from-transparent via-cyan-400/55 to-transparent"
            style={{ animationDuration: '3.2s', animationDelay: '0s' }}
          />
          <div
            className="animate-speed-streak absolute bottom-[19%] left-0 h-[1px] w-48 bg-gradient-to-r from-transparent via-amber-300/45 to-transparent"
            style={{ animationDuration: '4.1s', animationDelay: '1.1s' }}
          />
          <div
            className="animate-speed-streak absolute bottom-[12%] left-0 h-[1.5px] w-28 bg-gradient-to-r from-transparent via-emerald-400/40 to-transparent"
            style={{ animationDuration: '2.8s', animationDelay: '2.0s' }}
          />
        </div>
      )}

      {/* Top Bar: Gamer Profile, Pilot EXP, Coins, Diamonds, Stars, Audio & Settings */}
      <div className="relative z-10 flex flex-col gap-2 pointer-events-auto">
        <div className="flex items-center justify-between gap-1 px-2 py-1.5 rounded-xl bg-[#0a1222]/96 border border-white/15 shadow-lg">
          {/* Gamer Username + Pilot Level */}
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
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setNameDraft(profile.username);
                  setEditingName(true);
                }}
                aria-label="Modifier le profil gamer"
                className="flex items-center gap-1 min-w-0 px-1 py-0.5 rounded hover:bg-white/10 text-left cursor-pointer transition-colors"
              >
                <User className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span className="text-[11px] font-extrabold tracking-wide text-white truncate max-w-[74px]">
                  {profile.username}
                </span>
              </button>
              <span
                data-testid="hud-driver-exp"
                title={`${profile.exp} EXP`}
                className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] font-black uppercase text-emerald-300 tabular-nums shrink-0"
              >
                N.{profile.driverLevel} · {profile.exp}XP
              </span>
            </div>
          )}

          {/* Coins, Diamonds & Stars Currencies */}
          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-0.5" title="Pièces">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="9.5" fill="#facc15" stroke="#b45309" strokeWidth="2" />
                <circle cx="12" cy="12" r="5" fill="none" stroke="#fef08a" strokeWidth="1.5" />
              </svg>
              <span data-testid="hud-coins-balance" className="text-[11px] font-black text-amber-300 tabular-nums">
                {profile.coins}
              </span>
            </div>

            <div className="flex items-center gap-0.5" title="Diamants">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" aria-hidden="true">
                <polygon points="12,2 21,9 12,22 3,9" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.8" />
                <polygon points="12,2 16,9 12,22 8,9" fill="#bae6fd" fillOpacity="0.6" />
              </svg>
              <span data-testid="hud-diamonds-balance" className="text-[11px] font-black text-cyan-300 tabular-nums">
                {profile.diamonds}
              </span>
            </div>

            <div className="flex items-center gap-0.5" title="Étoiles gagnées">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
              <span data-testid="hud-stars-balance" className="text-[11px] font-black text-yellow-200 tabular-nums">
                {totalStars}
              </span>
            </div>
          </div>

          {/* Utility Buttons (Classement + Trophées + Google + Boutique + Audio + Paramètres) */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              data-testid="top-leaderboard-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLeaderboard();
              }}
              aria-label="Ouvrir le classement des utilisateurs"
              title="Classement"
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-emerald-400/55 bg-emerald-500/15 hover:bg-emerald-500/25 active:scale-95 text-emerald-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span className="hidden md:inline text-[9px] font-black uppercase tracking-tight">Rang</span>
            </button>
            <button
              type="button"
              data-testid="top-trophies-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenTrophies();
              }}
              aria-label="Ouvrir les trophées et succès"
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-yellow-400/55 bg-yellow-500/15 hover:bg-yellow-500/25 active:scale-95 text-yellow-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="text-[9px] font-black tabular-nums text-amber-300">
                {profile.unlockedTrophyIds.length}/{TROPHY_CATALOG.length}
              </span>
            </button>
            <button
              type="button"
              data-testid="top-cloud-save-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCloudSave();
              }}
              aria-label="Sauvegarde Google"
              title={cloudConnected ? 'Sauvegarde Google connectée' : 'Connecter Sauvegarde Google'}
              className={`relative flex items-center gap-1 px-1.5 py-1 rounded-lg border active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                cloudConnected
                  ? 'border-emerald-400/65 bg-emerald-500/20 text-emerald-200'
                  : 'border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200'
              }`}
            >
              <Cloud className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden lg:inline text-[9px] font-black uppercase tracking-tight">Google</span>
              {cloudConnected && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              )}
            </button>
            <button
              type="button"
              data-testid="top-shop-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setGarageTab('buy');
                onChangeHubTab('garage');
              }}
              aria-label="Ouvrir la boutique"
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-amber-400/60 bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 text-amber-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline text-[9px] font-black uppercase tracking-tight">Boutique</span>
            </button>
            <PWAInstallButton />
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
              data-testid="top-settings-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Paramètres"
              className="flex items-center gap-1 px-1.5 py-1 rounded-lg border border-cyan-400/55 bg-cyan-500/20 hover:bg-cyan-500/30 active:scale-95 text-cyan-200 transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="text-[9px] font-black uppercase tracking-tight">Param.</span>
            </button>
          </div>
        </div>

        {/* Compact 16:9 Title Emblem */}
        {activeHubTab === 'race' && !showOnline && (
          <div className="flex items-center justify-between gap-2 animate-panel-rise">
            <div className="emblem-sheen px-4 py-1.5 rounded-xl bg-[#070d1c]/90 border border-cyan-400/45 shadow-[0_8px_22px_rgba(0,0,0,0.85)] flex items-center gap-3">
              <div>
                <span className="block text-[8px] font-black uppercase tracking-[0.18em] text-amber-300 leading-none">
                  T{currentTerrain.index + 1} · {currentTerrain.country.toUpperCase()} · NIV. {profile.currentLevel}
                </span>
                <h1 className="text-[19px] sm:text-[22px] font-black italic tracking-wider text-white leading-tight drop-shadow">
                  RACING CAR <span className="text-cyan-400">2027</span>
                </h1>
              </div>
              {bestTimeFormatted && (
                <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-[9px] font-bold tracking-wider uppercase text-cyan-200 tabular-nums">
                  {bestTimeFormatted}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {/* Compact Live Weather Selector */}
              <div className="relative">
                <button
                  type="button"
                  data-testid="title-weather-btn"
                  onClick={() => setShowWeatherMenu((v) => !v)}
                  aria-label="Choisir la météo"
                  title={`Météo : ${weatherMode === 'auto' ? `Auto (${WEATHER_SPECS[activeWeatherId].label})` : WEATHER_SPECS[activeWeatherId].label}`}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070d1c]/90 border border-white/20 hover:border-cyan-300/70 text-white cursor-pointer shadow-lg transition-colors"
                >
                  <span style={{ color: WEATHER_SPECS[activeWeatherId].accentCss }}>
                    <WeatherIcon mode={activeWeatherId} className="w-4 h-4 shrink-0" />
                  </span>
                  <div className="leading-tight text-left hidden sm:block">
                    <div className="text-[8px] font-black uppercase tracking-wider text-slate-400">
                      {weatherMode === 'auto' ? 'Météo Auto' : 'Météo'}
                    </div>
                    <div
                      className="text-[10.5px] font-extrabold leading-none"
                      style={{ color: WEATHER_SPECS[activeWeatherId].accentCss }}
                    >
                      {WEATHER_SPECS[activeWeatherId].shortLabel}
                    </div>
                  </div>
                </button>

                {showWeatherMenu && (
                  <div
                    data-testid="title-weather-menu"
                    className="absolute right-0 top-full mt-1.5 z-50 p-1.5 rounded-xl bg-[#091224]/96 border border-cyan-400/45 shadow-2xl grid grid-cols-4 sm:grid-cols-7 gap-1 min-w-[236px] sm:min-w-[392px]"
                  >
                    {WEATHER_MODES.map((opt) => {
                      const active = weatherMode === opt.id;
                      const accent = opt.id === 'auto' ? '#38bdf8' : WEATHER_SPECS[opt.id].accentCss;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-testid={`title-weather-opt-${opt.id}`}
                          onClick={() => {
                            onChangeWeatherMode(opt.id);
                            setShowWeatherMenu(false);
                          }}
                          className={`px-1.5 py-1.5 rounded-lg border text-center flex flex-col items-center gap-0.5 cursor-pointer transition-all active:scale-95 ${
                            active
                              ? 'border-cyan-300 bg-cyan-500/25 text-white'
                              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <span style={{ color: active ? accent : undefined }}>
                            <WeatherIcon mode={opt.id} className="w-3.5 h-3.5" />
                          </span>
                          <span className="text-[8.5px] font-bold leading-none whitespace-nowrap">
                            {opt.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {equippedDriver && (
                <button
                  type="button"
                  data-testid="active-driver-chip"
                  onClick={() => setShowPilotageModal(true)}
                  className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-[#070d1c]/90 border border-amber-400/45 hover:border-amber-300 text-left cursor-pointer shadow-lg transition-colors"
                >
                  <div
                    className="w-8 h-8 rounded-lg overflow-hidden border shrink-0 bg-slate-900"
                    style={{ borderColor: equippedDriver.accentCss }}
                  >
                    {!failedPortraits[equippedDriver.id] ? (
                      <img
                        src={equippedDriver.portraitUrl}
                        alt={equippedDriver.name}
                        onError={() =>
                          setFailedPortraits((prev) => ({ ...prev, [equippedDriver.id]: true }))
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <span className="text-[10px] font-black text-white flex items-center justify-center w-full h-full">
                        {equippedDriver.name.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="leading-tight hidden sm:block">
                    <div className="text-[9px] font-black uppercase text-amber-300">Pilote actif</div>
                    <div className="text-[11px] font-extrabold text-white">{equippedDriver.name}</div>
                  </div>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Unobstructed 3D Car & Roadside Supporters Showcase in Choice Hub */}
      {isChoiceHub && <div className="relative z-10 flex-1 pointer-events-none" />}

      {/* Middle Interactive 3D Drag Zone for 360° Turntable in Garage Mode */}
      {activeHubTab === 'garage' && (
        <div
          data-testid="garage-orbit-zone"
          onPointerDown={handleOrbitDown}
          onPointerMove={handleOrbitMove}
          onPointerUp={handleOrbitUp}
          onPointerCancel={handleOrbitUp}
          className="relative z-10 flex-1 pointer-events-auto cursor-grab active:cursor-grabbing flex flex-col justify-between py-2 touch-none"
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

      {/* Bottom Dock: Choice Grid + Action Bar OR Garage 360° */}
      <div className="relative z-10 flex flex-col gap-2 pointer-events-auto">
        {!isChoiceHub && activeHubTab !== 'garage' && !showOnline && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0a1222]/94 border border-white/15">
            <button
              type="button"
              onClick={() => {
                setShowChallenges(false);
                onCloseOnline();
                onChangeHubTab('race');
              }}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-black italic uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 bg-[#dc1e3a] text-white shadow-[0_4px_14px_rgba(220,30,58,0.45)]"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>Courses</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeHubTab('garage')}
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-black italic uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 text-slate-300 hover:text-white hover:bg-white/5"
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span>Garage</span>
            </button>
          </div>
        )}

        {activeHubTab === 'race' ? (
          showOnline ? (
            <OnlineLobbyPanel
              navigatorOnline={navigatorOnline}
              connected={onlineConnected}
              clientId={onlineClientId}
              room={onlineRoom}
              error={onlineError}
              isSearchingMatch={isSearchingMatch}
              matchmakingWaitingCount={matchmakingWaitingCount}
              onClose={onCloseOnline}
              onCreateRoom={onCreateOnlineRoom}
              onJoinRoom={onJoinOnlineRoom}
              onLeaveRoom={onLeaveOnlineRoom}
              onSetDuration={onSetOnlineDuration}
              onSetTrack={onSetOnlineTrack}
              onStartOnlineRace={onStartOnlineRace}
              onStartMatchmaking={onStartMatchmaking}
              onCancelMatchmaking={onCancelMatchmaking}
              onClearError={onClearOnlineError}
            />
          ) : showChallenges ? (
            <div className="p-2.5 rounded-2xl bg-[#0a1222]/96 border border-white/15 flex flex-col gap-1.5 shadow-2xl animate-panel-rise">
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
            <div className="flex flex-col gap-1.5 animate-panel-rise">
              {/* Horizontal 16:9 Level Selector + 3 Mode Choice Cards */}
              <div className="grid grid-cols-[1fr_2.6fr] gap-1.5 items-stretch">
                {/* Compact Level Selector */}
                <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-[#091224]/95 border border-white/15 shadow-lg">
                  <button
                    type="button"
                    disabled={profile.currentLevel <= 1}
                    onClick={() => onSelectLevel(Math.max(1, profile.currentLevel - 1))}
                    aria-label="Niveau précédent"
                    className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <div className="text-center min-w-0 px-1">
                    <div className="flex items-center justify-center gap-1 text-xs font-black italic uppercase tracking-wide text-white tabular-nums">
                      <span>Niv. {profile.currentLevel}</span>
                      <span className="flex items-center gap-0.5">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-2.5 h-2.5 ${
                              currentLevelStars >= s
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-600'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <div className="text-[9px] text-cyan-300 font-semibold truncate">
                      {currentTerrain.country} · {levelDiff.tierLabel}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={profile.currentLevel >= profile.highestLevel}
                    onClick={() => onSelectLevel(Math.min(profile.highestLevel, profile.currentLevel + 1))}
                    aria-label="Niveau suivant débloqué"
                    className="p-1 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white cursor-pointer disabled:cursor-not-allowed shrink-0"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 3-Column Mode Cards: Solo | En Ligne | Défi Chrono */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onStartRace('solo')}
                    className="group mode-card-motion mode-card-motion-delay-1 p-2 rounded-xl bg-gradient-to-br from-[#0e1c38]/96 via-[#0d172c]/96 to-[#082438]/95 hover:from-[#152a52] hover:to-[#0d344e] border border-cyan-400/50 hover:border-cyan-300 text-left flex flex-col justify-between gap-1.5 shadow-lg cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-black uppercase tracking-[0.14em] text-cyan-300">
                        Solo
                      </span>
                      <Route className="w-3.5 h-3.5 text-cyan-300 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:scale-110" />
                    </div>
                    <div>
                      <div className="text-[11px] font-black italic uppercase text-white leading-tight truncate">
                        Campagne
                      </div>
                      <div className="text-[8.5px] font-semibold text-slate-300 truncate tabular-nums">
                        Niv. {profile.currentLevel} · 8 Pilotes
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="online-enable-btn"
                    onClick={() => {
                      setShowChallenges(false);
                      onOpenOnline();
                    }}
                    className={`group mode-card-motion mode-card-motion-delay-2 p-2 rounded-xl bg-gradient-to-br from-[#0d172c]/96 to-[#0a2626]/95 border text-left flex flex-col justify-between gap-1.5 shadow-lg cursor-pointer ${
                      navigatorOnline
                        ? 'border-emerald-400/55 hover:border-emerald-300 hover:to-[#0e3633]'
                        : 'border-rose-400/45 hover:border-rose-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[9px] font-black uppercase tracking-[0.14em] ${
                          navigatorOnline ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {navigatorOnline ? 'Live · ∞' : 'Hors ligne'}
                      </span>
                      {navigatorOnline ? (
                        <Users className="w-3.5 h-3.5 text-emerald-300 shrink-0 transition-transform duration-200 group-hover:scale-110" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      )}
                    </div>
                    <div>
                      <div className="text-[11px] font-black italic uppercase text-white leading-tight truncate">
                        En Ligne
                      </div>
                      <div className="text-[8.5px] font-semibold text-slate-300 truncate tabular-nums">
                        {navigatorOnline ? 'Arrivée 5,6 km' : 'Internet requis'}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowChallenges(true)}
                    className="group mode-card-motion mode-card-motion-delay-3 p-2 rounded-xl bg-gradient-to-br from-[#0d172c]/96 via-[#141c30]/96 to-[#291e12]/95 hover:to-[#382714] border border-amber-400/45 hover:border-amber-300 text-left flex flex-col justify-between gap-1.5 shadow-lg cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[9px] font-black uppercase tracking-[0.14em] text-amber-300">
                        Chrono
                      </span>
                      <Timer className="w-3.5 h-3.5 text-amber-300 shrink-0 transition-transform duration-200 group-hover:rotate-12 group-hover:scale-110" />
                    </div>
                    <div>
                      <div className="text-[11px] font-black italic uppercase text-white leading-tight truncate">
                        Défi Chrono
                      </div>
                      <div className="text-[8.5px] font-semibold text-slate-300 truncate">
                        Record
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Bottom 3-Action Navigation Dock: Garage | Course (Centered) | Pilotage */}
              <div className="grid grid-cols-[1fr_1.9fr_1fr] items-stretch gap-1.5 px-2 py-1 rounded-xl bg-[#070d1c]/98 border border-white/15 shadow-2xl">
                <button
                  type="button"
                  data-testid="bottom-garage-btn"
                  onClick={() => {
                    setGarageTab('paint');
                    onChangeHubTab('garage');
                  }}
                  className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg hover:bg-white/5 text-slate-200 hover:text-white cursor-pointer transition-all active:scale-95"
                >
                  <Wrench className="w-4 h-4 text-cyan-300" />
                  <span className="text-[9px] font-bold uppercase tracking-tight">Garage</span>
                </button>

                <button
                  type="button"
                  data-testid="bottom-course-btn"
                  data-start="true"
                  onClick={() => onStartRace('solo')}
                  className="btn-course-solid btn-course-motion relative z-10 flex items-center justify-center gap-2 py-2 px-4 rounded-xl font-black italic active:scale-[0.97] transition-transform cursor-pointer opacity-100 visible"
                >
                  <Play className="w-4 h-4 fill-[#020617] text-[#020617] shrink-0" />
                  <div className="flex flex-col items-start leading-none">
                    <span className="text-[12px] uppercase tracking-wider text-[#020617]">Course</span>
                    <span className="text-[8px] not-italic font-extrabold uppercase tracking-wider text-[#0f172a] mt-0.5 tabular-nums">
                      Niveau {profile.currentLevel}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  data-testid="bottom-pilotage-btn"
                  onClick={() => setShowPilotageModal(true)}
                  className="flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg hover:bg-white/5 text-amber-200 hover:text-white cursor-pointer transition-all active:scale-95"
                >
                  <Gamepad2 className="w-4 h-4 text-amber-300" />
                  <span className="text-[9px] font-bold uppercase tracking-tight">Pilotage</span>
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="p-1.5 sm:p-2 rounded-2xl bg-[#0a1222]/92 border border-cyan-400/35 flex flex-col gap-1.5 shadow-2xl animate-panel-rise">
            {/* Compact single-row Courses/Garage switcher + Roulette 360° Turntable */}
            <div className="flex items-center gap-2 px-2 py-1 rounded-xl bg-[#111c33]/95 border border-white/10">
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowChallenges(false);
                    onCloseOnline();
                    onChangeHubTab('race');
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-[#dc1e3a] hover:bg-[#ef2b48] text-white text-[10px] font-black italic uppercase tracking-wide whitespace-nowrap cursor-pointer shadow"
                >
                  <Play className="w-3 h-3 fill-current shrink-0" />
                  <span>Courses</span>
                </button>
                <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-500 text-slate-950 text-[10px] font-black italic uppercase tracking-wide whitespace-nowrap">
                  <Wrench className="w-3 h-3 shrink-0" />
                  <span>Garage</span>
                </span>
              </div>

              <div className="flex-1 flex items-center gap-1.5 min-w-0">
                <RotateCw className="w-3 h-3 text-cyan-300 shrink-0" />
                <input
                  type="range"
                  aria-label="Roulette rotation voiture 360 degrés"
                  min={0}
                  max={360}
                  value={turntableDeg}
                  onChange={(e) => onChangeTurntableDeg(Number(e.target.value))}
                  className="flex-1 accent-cyan-400 cursor-pointer min-w-[60px]"
                />
                <span className="text-[10px] font-black tabular-nums text-white w-8 text-right shrink-0">
                  {turntableDeg}°
                </span>
              </div>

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
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black cursor-pointer transition-colors ${
                      Math.abs(turntableDeg - preset.deg) < 12
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-white/10 hover:bg-cyan-500/30 text-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Garage Tabs: Marques | Pilotes | Améliorer | Peinture | Texte */}
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'buy', label: 'Marques', Icon: Car },
                  { id: 'drivers', label: 'Pilotes', Icon: Users },
                  { id: 'upgrade', label: 'Amél.', Icon: ArrowUpCircle },
                  { id: 'paint', label: 'Peinture', Icon: Paintbrush },
                  { id: 'text', label: 'Texte', Icon: Type },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`garage-tab-${id}`}
                  onClick={() => setGarageTab(id)}
                  className={`flex items-center justify-center gap-1 py-1 px-1 rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer border transition-colors ${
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

            {/* Compact Garage Sub-Tab Content (leaves upper 360° car showcase fully unobstructed) */}
            <div className="max-h-[76px] sm:max-h-[96px] lg:max-h-[126px] overflow-y-auto pr-0.5">
              {garageTab === 'drivers' && (
                <div data-testid="garage-drivers-tab" className="flex flex-col gap-1.5">
                  {CHARACTER_CATALOG.map((char) => {
                    const owned = profile.ownedCharacterIds.includes(char.id);
                    const equipped = profile.equippedCharacterId === char.id;
                    const canAfford =
                      profile.coins >= char.priceCoins && profile.diamonds >= char.priceDiamonds;
                    return (
                      <div
                        key={char.id}
                        data-testid={`driver-card-${char.id}`}
                        className={`p-2 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                          equipped
                            ? 'bg-amber-500/15 border-amber-400'
                            : 'bg-white/5 border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 bg-slate-900 flex items-center justify-center"
                            style={{ borderColor: char.accentCss }}
                          >
                            {!failedPortraits[char.id] ? (
                              <img
                                src={char.portraitUrl}
                                alt={char.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedPortraits((prev) => ({ ...prev, [char.id]: true }))
                                }
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <span className="text-xs font-black text-white">
                                {char.name.slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-white truncate">
                                {char.name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-[9px] font-black text-emerald-300 shrink-0">
                                {char.expBadge}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-300 truncate">{char.role}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[9px] font-bold text-cyan-300">
                              <Car className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                +{char.speedBonusKmh} km/h · Près de {equippedCar.name}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`driver-action-${char.id}`}
                          disabled={!owned && !canAfford}
                          onClick={() => {
                            onBuyOrEquipCharacter(char.id);
                            showTempMsg(
                              equipped
                                ? `${char.name} retiré`
                                : owned
                                ? `${char.name} équipé`
                                : `${char.name} recruté !`
                            );
                          }}
                          className={`px-2 py-1.5 rounded-lg text-[9px] font-black uppercase text-center leading-tight shrink-0 cursor-pointer ${
                            equipped
                              ? 'bg-emerald-400 text-slate-950'
                              : owned
                              ? 'bg-white/15 hover:bg-white/25 text-white'
                              : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {equipped ? (
                            'Équipé'
                          ) : owned ? (
                            'Équiper'
                          ) : (
                            <span className="flex flex-col">
                              <span>{char.priceCoins.toLocaleString('fr-FR')} P</span>
                              <span>{char.priceDiamonds.toLocaleString('fr-FR')} D</span>
                            </span>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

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
                  {UPGRADE_META.map((u, uIdx) => {
                    const lvl = profile.upgrades[u.key];
                    const isMax = lvl >= MAX_UPGRADE_LEVEL;
                    const cost = getUpgradeCostCoins(lvl);
                    const canAfford = profile.coins >= cost;
                    return (
                      <div
                        key={u.key}
                        className={`p-2 rounded-lg bg-white/5 border border-white/10 flex flex-col justify-between gap-1.5 ${
                          uIdx === 2 ? 'col-span-2' : ''
                        }`}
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

      {/* Pilotage & Pilote Preference Modal */}
      {showPilotageModal && (
        <div
          data-testid="pilotage-modal"
          onClick={() => setShowPilotageModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pilotage-modal-title"
          className="absolute inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-black/82 pointer-events-auto overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-[680px] max-h-full rounded-2xl border border-amber-400/50 bg-[#0b1222] text-slate-100 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/10 bg-[#0e172a] shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-300/50 flex items-center justify-center text-amber-300">
                  <Gamepad2 className="w-4 h-4" />
                </div>
                <div>
                  <h2 id="pilotage-modal-title" className="text-sm font-black italic uppercase tracking-wider text-white">
                    Pilotage &amp; Pilote Préféré
                  </h2>
                  <p className="text-[10px] text-slate-400">
                    Choisis ton style de conduite et le pilote qui conduira ta voiture
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-testid="close-pilotage-modal-btn"
                onClick={() => setShowPilotageModal(false)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 flex flex-col gap-2.5">
            {/* Driving Control Style */}
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 mb-1">
                1. Commande de conduite préférée
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'buttons', label: 'Boutons < >', desc: 'Flèches à gauche · Auto-vitesse' },
                    { id: 'wheel', label: 'Volant tactile', desc: 'Tourne le volant à gauche' },
                    { id: 'slider', label: 'Glisser', desc: 'Barre horizontale rapide' },
                  ] as Array<{ id: ControlMode; label: string; desc: string }>
                ).map((opt) => {
                  const active = controlMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`pilotage-control-${opt.id}`}
                      onClick={() => onChangeControlMode(opt.id)}
                      className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2 ${
                        active
                          ? 'bg-amber-400/20 border-amber-300 text-white shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                          : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#070d1c] border border-white/15 flex items-center justify-center text-amber-300 shrink-0">
                        {opt.id === 'buttons' ? (
                          <span className="flex items-center">
                            <ChevronLeft className="w-3.5 h-3.5" />
                            <ChevronRight className="w-3.5 h-3.5" />
                          </span>
                        ) : opt.id === 'wheel' ? (
                          <CircleDot className="w-4 h-4" />
                        ) : (
                          <MoveHorizontal className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-black truncate">{opt.label}</div>
                        <div className="text-[9px] text-slate-400 truncate">{opt.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Preferred Driver Grid (incl. Andingla) */}
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-amber-300 mb-1.5">
                2. Pilote qui conduira ta voiture ({equippedCar.name})
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CHARACTER_CATALOG.map((char) => {
                  const owned = profile.ownedCharacterIds.includes(char.id);
                  const equipped = profile.equippedCharacterId === char.id;
                  const canAfford =
                    profile.coins >= char.priceCoins && profile.diamonds >= char.priceDiamonds;
                  return (
                    <button
                      key={char.id}
                      type="button"
                      data-testid={`pilotage-driver-${char.id}`}
                      disabled={!owned && !canAfford}
                      onClick={() => onBuyOrEquipCharacter(char.id)}
                      className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                        equipped
                          ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.28)] cursor-pointer'
                          : owned
                          ? 'bg-white/5 border-white/15 hover:bg-white/10 cursor-pointer'
                          : canAfford
                          ? 'bg-amber-500/12 border-amber-400/50 hover:bg-amber-500/20 cursor-pointer'
                          : 'bg-slate-900/70 border-white/10 opacity-65 cursor-not-allowed'
                      }`}
                    >
                      <div
                        className="w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 bg-slate-950 flex items-center justify-center"
                        style={{ borderColor: char.accentCss }}
                      >
                        {!failedPortraits[char.id] ? (
                          <img
                            src={char.portraitUrl}
                            alt={char.name}
                            onError={() =>
                              setFailedPortraits((prev) => ({ ...prev, [char.id]: true }))
                            }
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="text-xs font-black text-white">
                            {char.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-black text-white truncate">{char.name}</div>
                        <div className="text-[9px] font-bold text-emerald-300">{char.expBadge} · +{char.speedBonusKmh} km/h</div>
                        <div className="mt-0.5 text-[9px] font-black uppercase">
                          {equipped ? (
                            <span className="text-emerald-300">Au volant</span>
                          ) : owned ? (
                            <span className="text-cyan-300">Choisir</span>
                          ) : (
                            <span className="text-amber-300">
                              {char.priceCoins.toLocaleString('fr-FR')}P · {char.priceDiamonds}D
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            </div>

            <div className="flex justify-end px-3.5 py-2 border-t border-white/10 bg-[#0e172a] shrink-0">
              <button
                type="button"
                onClick={() => setShowPilotageModal(false)}
                className="px-6 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black italic uppercase text-xs tracking-wider cursor-pointer"
              >
                Valider mon choix
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
