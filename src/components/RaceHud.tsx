import React, { useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX, Settings, Shield, Zap, Feather } from 'lucide-react';
import type { SpeedUnit } from '../game/settings';
import type { GameMode } from '../game/profile';
import {
  INFINITY_AMP_X,
  INFINITY_AMP_Y,
  buildInfinitySvgPath,
  createInfinityGestureState,
  resetInfinityGesture,
  sampleInfinityPoint,
  stepInfinityGesture,
  type InfinityGestureState,
} from '../game/infinityControl';

export interface HudDomRefs {
  positionText: HTMLSpanElement | null;
  totalRacersText: HTMLSpanElement | null;
  timerText: HTMLSpanElement | null;
  speedText: HTMLSpanElement | null;
  coinsText: HTMLSpanElement | null;
  zoneLabelText: HTMLSpanElement | null;
  nitroBarFill: HTMLDivElement | null;
  progressDot: HTMLDivElement | null;
  draftBanner: HTMLDivElement | null;
  shieldBanner: HTMLDivElement | null;
  speedBanner: HTMLDivElement | null;
  flightBanner: HTMLDivElement | null;
  countdownOverlay: HTMLDivElement | null;
  countdownText: HTMLSpanElement | null;
  infinityOrb: SVGGElement | null;
  infinityTrail: SVGPolylineElement | null;
  infinityActivePath: SVGPathElement | null;
  infinityStatusText: HTMLSpanElement | null;
}

const INF_SCALE_X = 98 / INFINITY_AMP_X;
const INF_SCALE_Y = 34 / INFINITY_AMP_Y;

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
  onRunChange: (active: boolean) => void;
  onBoostChange: (active: boolean) => void;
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
  onRunChange,
  onBoostChange,
}: RaceHudProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);
  const gestureRef = useRef<InfinityGestureState>(createInfinityGestureState());
  const [runPressed, setRunPressed] = useState(false);

  const infinityPathD = useMemo(
    () => buildInfinitySvgPath(INF_SCALE_X, INF_SCALE_Y),
    []
  );

  const arrowMarkers = useMemo(() => {
    const sampleAngles = [Math.PI * 0.28, Math.PI * 0.72, Math.PI * 1.28, Math.PI * 1.72];
    return sampleAngles.map((angle, idx) => {
      const p0 = sampleInfinityPoint(angle);
      const p1 = sampleInfinityPoint(angle + 0.06);
      const x0 = p0.nx * INF_SCALE_X;
      const y0 = p0.ny * INF_SCALE_Y;
      const x1 = p1.nx * INF_SCALE_X;
      const y1 = p1.ny * INF_SCALE_Y;
      const deg = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;
      return { id: idx, x: x0, y: y0, deg };
    });
  }, []);

  function getNormalizedFromPointer(clientX: number, clientY: number): { nx: number; ny: number } | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const svgPt = pt.matrixTransform(ctm.inverse());
      return { nx: svgPt.x / INF_SCALE_X, ny: svgPt.y / INF_SCALE_Y };
    }
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / Math.max(1, rect.width)) * 240 - 120;
    const vy = ((clientY - rect.top) / Math.max(1, rect.height)) * 96 - 48;
    return { nx: vx / INF_SCALE_X, ny: vy / INF_SCALE_Y };
  }

  function applyInfinityVisuals(
    vx: number,
    vy: number,
    state: InfinityGestureState,
    statusLabel: string,
    statusTone: 'idle' | 'ok' | 'warn'
  ) {
    const orb = hudRefs.current.infinityOrb;
    if (orb) {
      orb.setAttribute('transform', `translate(${vx.toFixed(1)}, ${vy.toFixed(1)})`);
      const circle = orb.querySelector('circle');
      if (circle) {
        circle.setAttribute(
          'stroke',
          statusTone === 'warn'
            ? 'rgba(251, 191, 36, 0.72)'
            : statusTone === 'ok'
            ? 'rgba(34, 211, 238, 0.80)'
            : 'rgba(255, 255, 255, 0.68)'
        );
      }
    }
    const trail = hudRefs.current.infinityTrail;
    if (trail) {
      const pts = state.trail
        .map((p) => `${(p.x * INF_SCALE_X).toFixed(1)},${(p.y * INF_SCALE_Y).toFixed(1)}`)
        .join(' ');
      trail.setAttribute('points', pts);
      trail.setAttribute(
        'stroke',
        statusTone === 'warn' ? 'rgba(251, 191, 36, 0.62)' : 'rgba(56, 189, 248, 0.62)'
      );
    }
    const activePath = hudRefs.current.infinityActivePath;
    if (activePath) {
      activePath.setAttribute(
        'stroke',
        statusTone === 'warn'
          ? 'rgba(251, 191, 36, 0.50)'
          : statusTone === 'ok'
          ? 'rgba(34, 211, 238, 0.56)'
          : 'rgba(226, 232, 240, 0.38)'
      );
    }
    const label = hudRefs.current.infinityStatusText;
    if (label) {
      label.textContent = statusLabel;
      label.style.color =
        statusTone === 'warn'
          ? 'rgba(252, 211, 77, 0.78)'
          : statusTone === 'ok'
          ? 'rgba(103, 232, 249, 0.76)'
          : 'rgba(255, 255, 255, 0.65)';
    }
  }

  function updateFromPointer(clientX: number, clientY: number, isDownEvent: boolean) {
    const normPt = getNormalizedFromPointer(clientX, clientY);
    if (!normPt) return;

    const result = stepInfinityGesture(gestureRef.current, normPt.nx, normPt.ny, isDownEvent);
    gestureRef.current = result.state;
    onSliderInput(result.steerNormalized);

    if (result.onTrack) {
      applyInfinityVisuals(
        result.curvePoint.nx * INF_SCALE_X,
        result.curvePoint.ny * INF_SCALE_Y,
        result.state,
        result.steerNormalized !== null && Math.abs(result.steerNormalized) > 0.2
          ? result.steerNormalized < 0
            ? '∞ GAUCHE'
            : '∞ DROITE'
          : '∞ CENTRÉ',
        'ok'
      );
    } else {
      applyInfinityVisuals(
        normPt.nx * INF_SCALE_X,
        normPt.ny * INF_SCALE_Y,
        result.state,
        'SUIVEZ LE SIGNE ∞',
        'warn'
      );
    }
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY, true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return;
    updateFromPointer(e.clientX, e.clientY, false);
  }

  function handlePointerUp() {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    gestureRef.current = resetInfinityGesture();
    onSliderInput(null);
    applyInfinityVisuals(0, 0, gestureRef.current, 'GLISSER EN ∞', 'idle');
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
              {mode === 'online' ? '0' : '140'}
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

      {/* Bottom Steering Dock: Nitro + Courir (Online only) + Infinity Sign (∞) Gesture Pad */}
      <div className="px-3.5 safe-bottom-dock flex flex-col items-center gap-2">
        <div
          className={`w-full flex items-center gap-2 px-1 ${
            mode === 'online' ? 'justify-between' : 'justify-end'
          }`}
        >
          <div className="flex items-center gap-1.5 shrink-0 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={() => onBoostChange(true)}
              onPointerUp={() => onBoostChange(false)}
              onPointerCancel={() => onBoostChange(false)}
              onPointerLeave={() => onBoostChange(false)}
              aria-label="Activer le Nitro"
              className="px-3.5 py-2 rounded-lg bg-[#06b6d4] hover:bg-[#22d3ee] active:scale-95 text-[#020617] border border-[#a5f3fc] font-black italic text-[11px] tracking-wider uppercase shadow-md cursor-pointer"
            >
              NITRO
            </button>
          </div>

          {mode === 'online' && (
            <button
              type="button"
              data-testid="online-run-btn"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                setRunPressed(true);
                onRunChange(true);
              }}
              onPointerUp={() => {
                setRunPressed(false);
                onRunChange(false);
              }}
              onPointerCancel={() => {
                setRunPressed(false);
                onRunChange(false);
              }}
              onPointerLeave={() => {
                setRunPressed(false);
                onRunChange(false);
              }}
              aria-label="Appuyer pour courir"
              className={`pointer-events-auto relative z-10 touch-none select-none opacity-100 visible flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-black italic text-xs tracking-wider uppercase transition-transform cursor-pointer ${
                runPressed ? 'btn-courir-solid-active scale-95' : 'btn-courir-solid'
              }`}
            >
              <Play className="w-4 h-4 fill-[#020617] text-[#020617] shrink-0" />
              <span className="text-[#020617]">COURIR</span>
            </button>
          )}
        </div>

        {/* Cardless Low-Opacity Infinity Sign (∞) Gesture Steering Zone */}
        <div
          ref={padRef}
          data-testid="infinity-steering-pad"
          role="application"
          aria-label="Zone de conduite en signe infini"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="pointer-events-auto relative w-full h-[108px] bg-transparent border-0 shadow-none cursor-crosshair touch-none select-none overflow-hidden flex flex-col items-center pt-1 pb-0.5 px-1"
        >
          {/* Subtle Header Label (no box, low opacity) */}
          <span
            ref={(el) => {
              hudRefs.current.infinityStatusText = el;
            }}
            data-testid="infinity-status-text"
            className="shrink-0 text-[9px] font-black uppercase tracking-[0.2em] text-white/65 [text-shadow:0_1px_6px_rgba(0,0,0,0.9)] leading-none mb-0.5 pointer-events-none"
          >
            GLISSER EN ∞
          </span>

          <svg
            ref={svgRef}
            viewBox="-122 -50 244 100"
            preserveAspectRatio="xMidYMid meet"
            className="w-full flex-1 min-h-0 pointer-events-none"
          >
            {/* Subtle dark halo for contrast on bright car paint */}
            <path
              d={infinityPathD}
              fill="none"
              stroke="rgba(2, 6, 23, 0.34)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Low-opacity ∞ guide rail */}
            <path
              ref={(el) => {
                hudRefs.current.infinityActivePath = el;
              }}
              d={infinityPathD}
              fill="none"
              stroke="rgba(226, 232, 240, 0.38)"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Faint dashed centerline inside ∞ */}
            <path
              d={infinityPathD}
              fill="none"
              stroke="rgba(255, 255, 255, 0.24)"
              strokeWidth="1"
              strokeDasharray="4 6"
            />

            {/* Subtle directional chevrons along the ∞ loops */}
            {arrowMarkers.map((m) => (
              <g key={m.id} transform={`translate(${m.x.toFixed(1)}, ${m.y.toFixed(1)}) rotate(${m.deg.toFixed(1)})`}>
                <path
                  d="M -3 -3 L 3 0 L -3 3"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.55)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            ))}

            {/* Faint Left / Right loop labels */}
            <text
              x="-60"
              y="4"
              textAnchor="middle"
              fill="rgba(255, 255, 255, 0.52)"
              fontSize="10"
              fontWeight="900"
              fontStyle="italic"
            >
              G
            </text>
            <text
              x="60"
              y="4"
              textAnchor="middle"
              fill="rgba(255, 255, 255, 0.52)"
              fontSize="10"
              fontWeight="900"
              fontStyle="italic"
            >
              D
            </text>

            {/* Subtle live finger trail */}
            <polyline
              ref={(el) => {
                hudRefs.current.infinityTrail = el;
              }}
              points=""
              fill="none"
              stroke="rgba(56, 189, 248, 0.62)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.78"
            />

            {/* Semi-transparent sliding puck */}
            <g
              ref={(el) => {
                hudRefs.current.infinityOrb = el;
              }}
              transform="translate(0, 0)"
            >
              <circle
                cx="0"
                cy="0"
                r="9.5"
                fill="rgba(15, 23, 42, 0.34)"
                stroke="rgba(255, 255, 255, 0.68)"
                strokeWidth="2.2"
              />
              <circle cx="0" cy="0" r="3.4" fill="rgba(56, 189, 248, 0.85)" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
