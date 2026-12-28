import { useEffect, useState } from 'react';
import { SlidersHorizontal, Music, Gauge, Paintbrush, RotateCcw, X, Check, ChevronLeft, ChevronRight, CircleDot, MoveHorizontal, Monitor, Smartphone, Cpu } from 'lucide-react';
import {
  CAR_COLOR_PRESETS,
  DEFAULT_SETTINGS,
  type CameraView,
  type ControlMode,
  type GameSettings,
  type GraphicsQuality,
  type ResolutionMode,
  type SoundtrackMood,
  type SpeedUnit,
  type SteeringSensitivity,
} from '../game/settings';
import type { DisplayRenderInfo } from '../game/skywayScene';
import { WEATHER_MODES, WEATHER_SPECS } from '../game/weather';
import { WeatherIcon } from './WeatherIcon';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  renderInfo?: DisplayRenderInfo | null;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

type SettingsTab = 'audio' | 'drive' | 'display' | 'style';

const MOOD_OPTIONS: Array<{ id: SoundtrackMood; label: string; bpm: string }> = [
  { id: 'synthwave', label: 'Synthwave', bpm: '124 BPM' },
  { id: 'turbo', label: 'Turbo 142', bpm: '136 BPM' },
  { id: 'nocturne', label: 'Nocturne', bpm: '118 BPM' },
];

const SENSITIVITY_OPTIONS: Array<{ id: SteeringSensitivity; label: string }> = [
  { id: 'low', label: 'Douce' },
  { id: 'normal', label: 'Normale' },
  { id: 'high', label: 'Sportive' },
];

const RESOLUTION_OPTIONS: Array<{ id: ResolutionMode; label: string; hint: string }> = [
  { id: 'auto', label: 'Auto', hint: 'Selon tél.' },
  { id: 'low', label: 'Éco', hint: '540p' },
  { id: 'medium', label: 'HD', hint: '720p' },
  { id: 'high', label: 'Full HD', hint: '1080p' },
  { id: 'ultra', label: 'Natif', hint: 'Max' },
];

const GRAPHICS_OPTIONS: Array<{ id: GraphicsQuality; label: string; hint: string }> = [
  { id: 'auto', label: 'Auto', hint: 'Adaptatif' },
  { id: 'low', label: 'Fluide', hint: 'Max FPS' },
  { id: 'medium', label: 'Équilibré', hint: 'Recommandé' },
  { id: 'high', label: 'Élevé', hint: 'Ombres +' },
];

const TIER_LABEL_FR: Record<'low' | 'medium' | 'high', string> = {
  low: 'Fluide',
  medium: 'Équilibré',
  high: 'Élevé',
};

const EQ_BARS = [0.6, 0.95, 0.72, 1.0, 0.65, 0.88, 0.52];

export function SettingsModal({ open, settings, renderInfo, onChange, onClose }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('audio');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  const musicPct = Math.round(settings.musicVolume * 100);
  const sfxPct = Math.round(settings.sfxVolume * 100);

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-black/80 overflow-hidden pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in w-full max-w-[540px] max-h-full rounded-2xl border border-cyan-400/35 bg-[#0b1222] text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
      >
        {/* Motorsport Header with Accent Bar */}
        <div className="relative overflow-hidden px-3.5 pt-2.5 pb-2 border-b border-white/10 bg-[#101a30] shrink-0">
          <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#dc1e3a] via-amber-400 to-cyan-400" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </div>
              <div className="flex items-baseline gap-2">
                <h2 id="settings-modal-title" className="text-sm font-black italic uppercase tracking-wider text-white">
                  Paramètres
                </h2>
                <p className="hidden sm:block text-[9.5px] font-medium text-slate-400">
                  Audio, conduite, affichage &amp; style
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer les paramètres"
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-transform active:scale-90 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Animated Tab Bar */}
          <div className="mt-2 grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-[#080d19] border border-white/10">
            {(
              [
                { id: 'audio', label: 'Audio', Icon: Music },
                { id: 'drive', label: 'Conduite', Icon: Gauge },
                { id: 'display', label: 'Affichage', Icon: Monitor },
                { id: 'style', label: 'Style', Icon: Paintbrush },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-1.5 py-1.5 rounded-md text-[11px] font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                    active
                      ? 'bg-cyan-500 text-slate-950 shadow-[0_2px_10px_rgba(6,182,212,0.45)]'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2.5 text-xs">
          {activeTab === 'audio' && (
            <div key="audio" className="animate-panel-rise space-y-4">
              {/* Live Animated Sound Equalizer */}
              <div className="p-3 rounded-xl bg-[#111a2e] border border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
                    Bande Sonore
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    {MOOD_OPTIONS.find((m) => m.id === settings.soundtrackMood)?.label} ·{' '}
                    {MOOD_OPTIONS.find((m) => m.id === settings.soundtrackMood)?.bpm}
                  </div>
                </div>
                <div className="flex items-end gap-1 h-7" aria-hidden="true">
                  {EQ_BARS.map((heightRatio, idx) => (
                    <div
                      key={idx}
                      className={`w-1.5 rounded-full bg-gradient-to-t from-cyan-500 to-amber-300 ${
                        settings.musicVolume > 0.02 ? 'animate-eq-bar' : 'opacity-30'
                      }`}
                      style={{
                        height: `${Math.round(heightRatio * 26)}px`,
                        animationDelay: `${idx * 95}ms`,
                      }}
                    />
                  ))}
                </div>
              </div>

              {/* Animated Volume Bars */}
              <div className="space-y-3.5">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-300 mb-1.5">
                    <label htmlFor="music-vol-range" className="font-semibold">
                      Volume musique dynamique
                    </label>
                    <span className="font-black tabular-nums text-cyan-300">{musicPct}%</span>
                  </div>
                  <div className="relative h-5 flex items-center">
                    <div className="w-full h-2.5 rounded-full bg-slate-900 border border-white/15 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-blue-400 transition-all duration-150"
                        style={{ width: `${musicPct}%` }}
                      />
                    </div>
                    <div
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-cyan-400 shadow-[0_0_8px_rgba(56,189,248,0.75)] transition-all duration-150"
                      style={{ left: `${Math.max(4, Math.min(96, musicPct))}%` }}
                    />
                    <input
                      id="music-vol-range"
                      type="range"
                      min={0}
                      max={100}
                      value={musicPct}
                      onChange={(e) => update({ musicVolume: Number(e.target.value) / 100 })}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-slate-300 mb-1.5">
                    <label htmlFor="sfx-vol-range" className="font-semibold">
                      Volume moteur &amp; effets
                    </label>
                    <span className="font-black tabular-nums text-amber-300">{sfxPct}%</span>
                  </div>
                  <div className="relative h-5 flex items-center">
                    <div className="w-full h-2.5 rounded-full bg-slate-900 border border-white/15 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-rose-400 transition-all duration-150"
                        style={{ width: `${sfxPct}%` }}
                      />
                    </div>
                    <div
                      className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-white border-2 border-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)] transition-all duration-150"
                      style={{ left: `${Math.max(4, Math.min(96, sfxPct))}%` }}
                    />
                    <input
                      id="sfx-vol-range"
                      type="range"
                      min={0}
                      max={100}
                      value={sfxPct}
                      onChange={(e) => update({ sfxVolume: Number(e.target.value) / 100 })}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Mood Selector */}
              <div>
                <span className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                  Ambiance musicale
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {MOOD_OPTIONS.map((m) => {
                    const active = settings.soundtrackMood === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => update({ soundtrackMood: m.id })}
                        className={`py-2 px-2 rounded-lg border text-center transition-all duration-150 active:scale-95 cursor-pointer ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/20 text-white shadow-[0_0_14px_rgba(6,182,212,0.3)]'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold">{m.label}</div>
                        <div className="text-[9px] text-slate-400 tabular-nums">{m.bpm}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'drive' && (
            <div key="drive" className="animate-panel-rise space-y-3">
              <div>
                <span className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                  Mode de pilotage préféré
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'buttons', label: 'Boutons < >', desc: 'Flèches latérales' },
                      { id: 'wheel', label: 'Volant', desc: 'Volant tactile' },
                      { id: 'slider', label: 'Glisser', desc: 'Barre fluide' },
                    ] as Array<{ id: ControlMode; label: string; desc: string }>
                  ).map((opt) => {
                    const active = settings.controlMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`settings-control-${opt.id}`}
                        onClick={() => update({ controlMode: opt.id })}
                        className={`py-2 px-2 rounded-lg border text-center transition-all duration-150 active:scale-95 cursor-pointer flex flex-col items-center gap-0.5 ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-amber-300">
                          {opt.id === 'buttons' ? (
                            <>
                              <ChevronLeft className="w-3.5 h-3.5" />
                              <ChevronRight className="w-3.5 h-3.5" />
                            </>
                          ) : opt.id === 'wheel' ? (
                            <CircleDot className="w-3.5 h-3.5" />
                          ) : (
                            <MoveHorizontal className="w-3.5 h-3.5" />
                          )}
                        </div>
                        <span className="text-[11px] font-black">{opt.label}</span>
                        <span className="text-[9px] text-slate-400">{opt.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                  Vue caméra en course
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'interior', label: 'Intérieur (Cockpit)' },
                      { id: 'chase', label: 'Extérieur (Proche)' },
                    ] as Array<{ id: CameraView; label: string }>
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      data-testid={`settings-camera-${v.id}`}
                      onClick={() => update({ cameraView: v.id })}
                      className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-all duration-150 active:scale-95 cursor-pointer ${
                        settings.cameraView === v.id
                          ? 'border-cyan-400 bg-cyan-500/25 text-white shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                  Sensibilité de direction
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {SENSITIVITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update({ steeringSensitivity: opt.id })}
                      className={`py-2 px-2 rounded-lg border text-[11px] font-bold transition-all duration-150 active:scale-95 cursor-pointer ${
                        settings.steeringSensitivity === opt.id
                          ? 'border-cyan-400 bg-cyan-500/25 text-white shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#111a2e] border border-white/10 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-white">Unité compteur</div>
                  <div className="text-[10px] text-slate-400">Vitesse affichée en course</div>
                </div>
                <div className="flex gap-1 p-0.5 rounded-lg bg-[#080d19] border border-white/10">
                  {(['kmh', 'mph'] as SpeedUnit[]).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => update({ speedUnit: u })}
                      className={`px-3 py-1 rounded-md text-[11px] font-black uppercase transition-all duration-150 cursor-pointer ${
                        settings.speedUnit === u
                          ? 'bg-cyan-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {u === 'kmh' ? 'KM/H' : 'MPH'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Animated Toggle Switch */}
              <div className="p-3 rounded-xl bg-[#111a2e] border border-white/10 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-bold text-white">Secousses caméra</div>
                  <div className="text-[10px] text-slate-400">Effet de choc sur collisions</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.cameraShake}
                  aria-label="Secousses caméra (chocs)"
                  onClick={() => update({ cameraShake: !settings.cameraShake })}
                  className={`relative w-12 h-6 rounded-full border transition-colors duration-200 cursor-pointer ${
                    settings.cameraShake
                      ? 'bg-cyan-500/80 border-cyan-300'
                      : 'bg-slate-800 border-white/15'
                  }`}
                >
                  <span
                    className={`block w-4.5 h-4.5 rounded-full bg-white shadow transition-transform duration-200 ${
                      settings.cameraShake ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'display' && (
            <div key="display" className="animate-panel-rise space-y-1.5">
              {/* Detected Phone Screen & Live Active Render Resolution */}
              <div className="px-2.5 py-1 rounded-lg bg-[#111a2e] border border-cyan-400/25 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-5 h-5 rounded-md bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
                    <Smartphone className="w-3 h-3" />
                  </div>
                  <div className="min-w-0 flex items-baseline gap-2">
                    <div className="text-[10px] font-extrabold text-white truncate">
                      {renderInfo
                        ? `${renderInfo.cssWidth}×${renderInfo.cssHeight} · Rendu ${renderInfo.renderWidth}×${renderInfo.renderHeight}`
                        : 'Résolution adaptée'}
                    </div>
                    <div className="hidden sm:block text-[8.5px] text-cyan-200/80 tabular-nums truncate">
                      {renderInfo
                        ? `${renderInfo.pixelRatio}× · ${TIER_LABEL_FR[renderInfo.effectiveTier]}`
                        : 'Auto actif'}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/40 text-[8px] font-black uppercase tracking-wider text-emerald-300">
                  {settings.graphicsQuality === 'auto' && settings.resolutionMode === 'auto'
                    ? 'Auto'
                    : 'Manuel'}
                </span>
              </div>

              {/* Resolution Selector */}
              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[10px] font-semibold text-slate-300">
                    Résolution de l’écran
                  </span>
                  <span className="text-[8.5px] text-slate-400">
                    Adaptée au téléphone
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {RESOLUTION_OPTIONS.map((opt) => {
                    const active = settings.resolutionMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`settings-res-${opt.id}`}
                        onClick={() => update({ resolutionMode: opt.id })}
                        className={`py-1 px-1 rounded-lg border text-center transition-all duration-150 active:scale-95 cursor-pointer flex flex-col items-center gap-0.5 ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/25 text-white shadow-[0_0_12px_rgba(6,182,212,0.3)]'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="text-[9.5px] font-black leading-tight whitespace-nowrap">
                          {opt.label}
                        </span>
                        <span className="text-[8px] text-slate-400 leading-tight whitespace-nowrap">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Graphics Quality Selector */}
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <Cpu className="w-3 h-3 text-amber-300" />
                  <span className="text-[10px] font-semibold text-slate-300">
                    Qualité graphique
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {GRAPHICS_OPTIONS.map((opt) => {
                    const active = settings.graphicsQuality === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`settings-gfx-${opt.id}`}
                        onClick={() => update({ graphicsQuality: opt.id })}
                        className={`py-1 px-1.5 rounded-lg border text-center transition-all duration-150 active:scale-95 cursor-pointer flex flex-col items-center gap-0.5 ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 text-white shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <span className="text-[9.5px] font-black leading-tight whitespace-nowrap">
                          {opt.label}
                        </span>
                        <span className="text-[8px] text-slate-400 leading-tight whitespace-nowrap">
                          {opt.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weather Selector */}
              <div>
                <div className="flex items-center justify-between mb-0.5">
                  <div className="flex items-center gap-1.5">
                    <WeatherIcon mode={settings.weatherMode} className="w-3 h-3 text-cyan-300" />
                    <span className="text-[10px] font-semibold text-slate-300">
                      Météo
                    </span>
                  </div>
                  <span className="text-[8.5px] text-cyan-300 font-bold">
                    {settings.weatherMode === 'auto'
                      ? 'Auto (selon terrain)'
                      : WEATHER_SPECS[settings.weatherMode].label}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {WEATHER_MODES.map((opt) => {
                    const active = settings.weatherMode === opt.id;
                    const accent = opt.id === 'auto' ? '#38bdf8' : WEATHER_SPECS[opt.id].accentCss;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`settings-weather-${opt.id}`}
                        title={opt.label}
                        onClick={() => update({ weatherMode: opt.id })}
                        className={`py-1 px-0.5 rounded-lg border text-center transition-all duration-150 active:scale-95 cursor-pointer flex flex-col items-center gap-0.5 ${
                          active
                            ? 'border-cyan-300 bg-cyan-500/20 text-white shadow-[0_0_10px_rgba(56,189,248,0.28)]'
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
              </div>
            </div>
          )}

          {activeTab === 'style' && (
            <div key="style" className="animate-panel-rise space-y-4">
              <div>
                <div className="text-[11px] font-semibold text-slate-300 mb-2">
                  Peinture rapide carrosserie
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {CAR_COLOR_PRESETS.map((preset) => {
                    const active = settings.carColorHex === preset.hex;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-label={`Couleur ${preset.label}`}
                        title={preset.label}
                        onClick={() => update({ carColorHex: preset.hex })}
                        className={`h-11 rounded-xl border-2 flex items-center justify-center transition-transform duration-150 cursor-pointer ${
                          active
                            ? 'border-white scale-105 shadow-[0_0_16px_rgba(56,189,248,0.6)]'
                            : 'border-white/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: preset.css }}
                      >
                        {active && <Check className="w-4 h-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#111a2e] border border-white/10 text-[11px] text-slate-300 leading-relaxed">
                Les jantes, le drapeau national et le texte personnalisé se règlent directement dans le <strong className="text-cyan-300">Garage 360°</strong>.
              </div>
            </div>
          )}

        </div>

        {/* Pinned Footer Controls */}
        <div className="flex items-center gap-2 px-3.5 py-2 border-t border-white/10 bg-[#101a30] shrink-0">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 active:scale-95 text-slate-300 font-bold text-[11px] uppercase tracking-wider transition-all cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Défaut</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-lg bg-[#dc1e3a] hover:bg-[#ef2342] active:scale-[0.98] text-white font-black italic uppercase tracking-wider text-xs shadow-[0_6px_18px_rgba(220,30,58,0.4)] transition-all cursor-pointer"
          >
            Valider
          </button>
        </div>
      </div>
    </div>
  );
}
