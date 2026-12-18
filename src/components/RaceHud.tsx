import React, { useRef } from 'react';
import { Pause, Volume2, VolumeX, Settings, Bomb, Shield, Zap, Flame, Feather } from 'lucide-react';
import type { SpeedUnit } from '../game/settings';
import type { GameMode } from '../game/profile';

export interface HudDomRefs {
  positionText: HTMLSpanElement | null;
  totalRacersText: HTMLSpanElement | null;
  timerText: HTMLSpanElement | null;
  speedText: HTMLSpanElement | null;
  coinsText: HTMLSpanElement | null;
  bombsText: HTMLSpanElement | null;
  zoneLabelText: HTMLSpanElement | null;
  nitroBarFill: HTMLDivElement | null;
  progressDot: HTMLDivElement | null;
  draftBanner: HTMLDivElement | null;
  shieldBanner: HTMLDivElement | null;
  speedBanner: HTMLDivElement | null;
  flightBanner: HTMLDivElement | null;
  explosionOverlay: HTMLDivElement | null;
  explosionTimerText: HTMLSpanElement | null;
  countdownOverlay: HTMLDivElement | null;
  countdownText: HTMLSpanElement | null;
  sliderThumb: HTMLDivElement | null;
  sliderFill: HTMLDivElement | null;
}

interface RaceHudProps {
  hudRefs: React.MutableRefObject<HudDomRefs>;
  mode: GameMode;
  level: number;
  onlineRoomCode?: string | null;
  muted: boolean;
  speedUnit: SpeedUnit;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onSliderInput: (normalized: number | null) => void;
  onBoostChange: (active: boolean) => void;
  onFireBomb: () => void;
  onFireDoubleBomb: () => void;
}

export function RaceHud({
  hudRefs,
  mode,
  level,
  onlineRoomCode,
  muted,
  speedUnit,
  onToggleMute,
  onPause,
  onOpenSettings,
  onSliderInput,
  onBoostChange,
  onFireBomb,
  onFireDoubleBomb,
}: RaceHudProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  function updateFromPointer(clientX: number) {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const usableHalf = Math.max(1, rect.width * 0.44);
    const center = rect.left + rect.width * 0.5;
    const norm = Math.max(-1, Math.min(1, (clientX - center) / usableHalf));
    onSliderInput(norm);

    if (hudRefs.current.sliderThumb) {
      const pct = 50 + norm * 38;
      hudRefs.current.sliderThumb.style.left = `${pct}%`;
    }
    if (hudRefs.current.sliderFill) {
      const fillPct = Math.max(6, Math.min(96, 50 + norm * 42));
      hudRefs.current.sliderFill.style.width = `${fillPct}%`;
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    updateFromPointer(e.clientX);
  }

  function handlePointerUp() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    onSliderInput(null);
    if (hudRefs.current.sliderThumb) {
      hudRefs.current.sliderThumb.style.left = '50%';
    }
    if (hudRefs.current.sliderFill) {
      hudRefs.current.sliderFill.style.width = '50%';
    }
  }

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Top Perimeter Telemetry Cluster */}
      <div className="px-2.5 pt-2.5 flex items-start justify-between gap-1.5">
        {/* Top-Left: Position + Level + Route Progress Line */}
        <div className="flex flex-col gap-1.5 w-[116px]">
          <div className="hud-skew-left bg-[#0c1526]/88 border-l-2 border-cyan-400 px-2.5 py-1.5 shadow-lg">
            <div className="flex items-center justify-between text-[9px] font-bold tracking-widest uppercase leading-none">
              <span className="text-cyan-300">
                {mode === 'timetrial' ? 'CHRONO' : mode === 'online' ? 'AMIS' : 'POSITION'}
              </span>
              <span className="text-amber-300 tabular-nums">
                {mode === 'online' && onlineRoomCode ? onlineRoomCode : `NIV.${level}`}
              </span>
            </div>
            <div className="flex items-baseline gap-0.5 mt-0.5">
              <span
                ref={(el) => {
                  hudRefs.current.positionText = el;
                }}
                data-testid="hud-position"
                className="text-[26px] font-black italic leading-none text-white tabular-nums"
              >
                {mode === 'timetrial' ? '1' : mode === 'online' ? '1' : '6'}
              </span>
              <span
                ref={(el) => {
                  hudRefs.current.totalRacersText = el;
                }}
                className="text-sm font-bold italic text-cyan-300/90 tabular-nums"
              >
                /{mode === 'timetrial' ? '1' : mode === 'online' ? '2' : '8'}
              </span>
            </div>
          </div>

          {/* Horizontal Track Progress Line */}
          <div className="relative h-3 flex items-center px-1">
            <div className="w-2 h-2 rounded-full border border-white/80 bg-[#0c1526]" />
            <div className="flex-1 h-[2px] bg-white/35 relative mx-0.5">
              <div
                ref={(el) => {
                  hudRefs.current.progressDot = el;
                }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-cyan-400 border border-white shadow-[0_0_8px_#38bdf8]"
                style={{ left: '2%' }}
              />
            </div>
            <div className="w-2 h-2 rounded-full border border-white/80 bg-[#0c1526]" />
          </div>
        </div>

        {/* Top-Center: Race Timer + Collected Coins + Mini Buttons */}
        <div className="flex flex-col items-center gap-1">
          <div className="hud-skew-center bg-[#0c1526]/90 border-b-2 border-white/25 px-4 py-1 shadow-lg flex flex-col items-center">
            {mode === 'online' && (
              <span className="text-[8px] font-black uppercase tracking-widest text-amber-300 leading-none mb-0.5">
                TEMPS RESTANT
              </span>
            )}
            <span
              ref={(el) => {
                hudRefs.current.timerText = el;
              }}
              data-testid="hud-timer"
              className="text-[17px] font-extrabold italic tracking-wide text-white tabular-nums leading-tight"
            >
              00:00.00
            </span>
          </div>

          <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-[#0c1526]/85 border border-amber-400/35">
            <svg viewBox="0 0 24 24" className="w-3 h-3 shrink-0" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" fill="#facc15" stroke="#b45309" strokeWidth="2" />
            </svg>
            <span
              ref={(el) => {
                hudRefs.current.coinsText = el;
              }}
              data-testid="hud-race-coins"
              className="text-[11px] font-black text-amber-300 tabular-nums"
            >
              +0
            </span>
          </div>

          <div className="px-2 py-0.5 rounded bg-[#0c1526]/85 border border-cyan-400/35 max-w-[146px]">
            <span
              ref={(el) => {
                hudRefs.current.zoneLabelText = el;
              }}
              data-testid="hud-road-zone"
              className="block truncate text-[9px] font-extrabold uppercase tracking-wider text-cyan-200"
            >
              Autoroute Asphalt
            </span>
          </div>

          <div className="flex items-center gap-1 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="w-7 h-7 rounded bg-[#0c1526]/85 border border-white/20 flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              aria-label="Paramètres"
              className="w-7 h-7 rounded bg-[#0c1526]/85 border border-white/20 flex items-center justify-center text-cyan-300 hover:text-white cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause"
              className="w-7 h-7 rounded bg-[#0c1526]/85 border border-white/20 flex items-center justify-center text-slate-200 hover:text-white cursor-pointer"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Top-Right: Speedometer + Nitro Boost Bar */}
        <div className="flex flex-col items-end gap-1.5 w-[114px]">
          <div className="hud-skew-right bg-[#0c1526]/88 border-r-2 border-cyan-400 px-2.5 py-1.5 text-right shadow-lg w-full">
            <div
              ref={(el) => {
                hudRefs.current.speedText = el;
              }}
              data-testid="hud-speed"
              className="text-[26px] font-black italic leading-none text-white tabular-nums"
            >
              140
            </div>
            <div className="text-[9px] font-bold tracking-widest uppercase text-cyan-300 leading-none mt-0.5">
              {speedUnit === 'mph' ? 'MPH' : 'KM/H'}
            </div>
          </div>

          <div className="flex items-center gap-1 w-full justify-end">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 text-cyan-400 fill-current" aria-hidden="true">
              <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
            </svg>
            <div className="w-[82px] h-2.5 rounded-sm border border-cyan-300/60 bg-[#0b1322]/90 overflow-hidden skew-x-[-14deg]">
              <div
                ref={(el) => {
                  hudRefs.current.nitroBarFill = el;
                }}
                className="h-full bg-cyan-400 transition-none origin-left"
                style={{ width: '75%' }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 3, 2, 1, GO! Starting Grid Overlay (cardless + semi-transparent) + Active Event Cues */}
      <div className="flex flex-col items-center gap-2">
        <div
          ref={(el) => {
            hudRefs.current.countdownOverlay = el;
          }}
          data-testid="race-countdown"
          className="hidden pointer-events-none select-none flex items-center justify-center opacity-80"
        >
          <span
            ref={(el) => {
              hudRefs.current.countdownText = el;
            }}
            data-testid="race-countdown-value"
            className="text-7xl font-black italic tracking-wider text-amber-300/85 leading-none tabular-nums [text-shadow:0_6px_22px_rgba(0,0,0,0.92),0_1px_4px_rgba(0,0,0,0.95)]"
          >
            3
          </span>
        </div>

        <div
          ref={(el) => {
            hudRefs.current.explosionOverlay = el;
          }}
          data-testid="explosion-respawn-overlay"
          className="hidden pointer-events-none select-none flex flex-col items-center gap-1 px-4 py-2.5 rounded-xl bg-rose-950/92 border border-orange-400/80 shadow-[0_0_24px_rgba(249,115,22,0.55)]"
        >
          <div className="flex items-center gap-1.5 text-sm font-black italic uppercase tracking-widest text-orange-300">
            <Flame className="w-4 h-4 text-orange-400" />
            <span>EXPLOSION !</span>
          </div>
          <span
            ref={(el) => {
              hudRefs.current.explosionTimerText = el;
            }}
            className="text-xs font-extrabold uppercase tracking-wider text-white tabular-nums"
          >
            Reprise dans 4s
          </span>
        </div>

        <div
          ref={(el) => {
            hudRefs.current.flightBanner = el;
          }}
          data-testid="flight-banner"
          className="hidden flex items-center gap-1.5 px-3 py-0.5 rounded bg-sky-500/90 border border-amber-200 text-[10px] font-black tracking-widest uppercase text-slate-950 shadow"
        >
          <Feather className="w-3 h-3" />
          <span>ENVOL · VOLANT</span>
        </div>

        <div
          ref={(el) => {
            hudRefs.current.shieldBanner = el;
          }}
          className="hidden flex items-center gap-1.5 px-3 py-0.5 rounded bg-emerald-600/85 border border-emerald-300/80 text-[10px] font-extrabold tracking-widest uppercase text-white shadow"
        >
          <Shield className="w-3 h-3" />
          <span>Bouclier Actif</span>
        </div>
        <div
          ref={(el) => {
            hudRefs.current.speedBanner = el;
          }}
          className="hidden flex items-center gap-1.5 px-3 py-0.5 rounded bg-lime-500/90 border border-lime-200 text-[10px] font-black tracking-widest uppercase text-slate-950 shadow"
        >
          <Zap className="w-3 h-3" />
          <span>Vitesse Turbo !</span>
        </div>
        <div
          ref={(el) => {
            hudRefs.current.draftBanner = el;
          }}
          className="hidden px-3 py-0.5 rounded bg-cyan-500/25 border border-cyan-300/60 text-[10px] font-extrabold tracking-widest uppercase text-cyan-200"
        >
          Aspiration +Nitro
        </div>
      </div>

      {/* Bottom Steering Dock + Nitro + Bomb Launcher (Zero bottom instruction text) */}
      <div className="px-4 pb-4 flex flex-col items-center gap-2">
        <div className="w-full flex items-center justify-end gap-2 px-1">
          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
            {mode !== 'timetrial' && (
              <>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="fire-double-bomb-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFireDoubleBomb();
                  }}
                  aria-label="Lancer une double bombe"
                  className="flex items-center gap-1 px-2 py-1 rounded bg-rose-600/95 hover:bg-rose-500 active:scale-95 text-white border border-amber-300/60 font-black italic text-[10px] tracking-wider uppercase shadow-md cursor-pointer"
                >
                  <Flame className="w-3 h-3 text-amber-300" />
                  <span>2x BOMBE</span>
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="fire-bomb-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFireBomb();
                  }}
                  aria-label="Lancer une bombe"
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-orange-500/95 hover:bg-orange-400 active:scale-95 text-slate-950 font-black italic text-[10px] tracking-wider uppercase shadow-md cursor-pointer"
                >
                  <Bomb className="w-3.5 h-3.5" />
                  <span>BOMBE</span>
                  <span
                    ref={(el) => {
                      hudRefs.current.bombsText = el;
                    }}
                    data-testid="hud-bombs"
                    className="tabular-nums font-black"
                  >
                    3
                  </span>
                </button>
              </>
            )}

            <button
              type="button"
              tabIndex={-1}
              onPointerDown={() => onBoostChange(true)}
              onPointerUp={() => onBoostChange(false)}
              onPointerCancel={() => onBoostChange(false)}
              onPointerLeave={() => onBoostChange(false)}
              aria-label="Activer le Nitro"
              className="px-2.5 py-1 rounded bg-cyan-500/90 hover:bg-cyan-400 active:scale-95 text-slate-950 font-black italic text-[10px] tracking-wider uppercase shadow-md cursor-pointer"
            >
              NITRO
            </button>
          </div>
        </div>

        {/* Interactive Slider Track */}
        <div
          ref={trackRef}
          data-testid="steering-slider"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="pointer-events-auto relative w-full h-11 rounded-full border border-white/30 bg-[#0d1626]/85 shadow-[0_4px_18px_rgba(0,0,0,0.55)] cursor-ew-resize touch-none overflow-hidden"
        >
          <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-2.5 rounded-full bg-slate-800/90 border border-white/15 overflow-hidden">
            <div
              ref={(el) => {
                hudRefs.current.sliderFill = el;
              }}
              className="h-full bg-cyan-400/80"
              style={{ width: '50%' }}
            />
          </div>

          <div
            ref={(el) => {
              hudRefs.current.sliderThumb = el;
            }}
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-16 h-8 rounded-full bg-slate-100 border-2 border-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.85)] flex items-center justify-center pointer-events-none"
            style={{ left: '50%' }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-slate-800" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 11V4a1 1 0 1 1 2 0v6h1a2 2 0 0 1 2 2v1.5a4.5 4.5 0 0 1-4.5 4.5H11a4 4 0 0 1-3.5-2.1L6 13a1 1 0 0 1 1.6-1.1L9.5 13V6a1 1 0 1 1 2 0v5h.5z" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
