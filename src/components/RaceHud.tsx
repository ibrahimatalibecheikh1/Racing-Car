import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Volume2,
  VolumeX,
  Settings,
  Shield,
  Zap,
  Feather,
  ChevronLeft,
  ChevronRight,
  Flame,
  AlertTriangle,
  Crosshair,
  Eye,
  Car,
  Gauge,
  MessageCircle,
  CheckCircle2,
  X,
} from 'lucide-react';
import type { CameraView, ControlMode, SpeedUnit } from '../game/settings';
import type { GameMode } from '../game/profile';
import { QUICK_CHAT_PHRASES } from '../shared/multiplayerTypes';

export interface OnlineChatBubble {
  id: string;
  fromPlayerId: string;
  username: string;
  text: string;
  isSelf: boolean;
}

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
  punctureBanner: HTMLDivElement | null;
  spikeAmmoText: HTMLSpanElement | null;
  spikeBtn: HTMLButtonElement | null;
  countdownOverlay: HTMLDivElement | null;
  countdownText: HTMLSpanElement | null;
}

interface RaceHudProps {
  hudRefs: React.MutableRefObject<HudDomRefs>;
  mode: GameMode;
  level: number;
  onlineRoomCode?: string | null;
  muted: boolean;
  speedUnit: SpeedUnit;
  controlMode: ControlMode;
  cameraView: CameraView;
  onToggleCameraView: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onOpenSettings: () => void;
  onSteerChange: (axis: number) => void;
  onSliderInput: (normalized: number | null) => void;
  onBoostChange: (active: boolean) => void;
  onRunChange?: (active: boolean) => void;
  onDropSpike: () => void;
  onlineChatMessages?: OnlineChatBubble[];
  onSendQuickChat?: (phraseIndex: number) => void;
  onFinishDrive?: () => void;
}

export function RaceHud({
  hudRefs,
  mode,
  level,
  onlineRoomCode,
  muted,
  speedUnit,
  controlMode,
  cameraView,
  onToggleCameraView,
  onToggleMute,
  onPause,
  onOpenSettings,
  onSteerChange,
  onSliderInput,
  onBoostChange,
  onRunChange,
  onDropSpike,
  onlineChatMessages = [],
  onSendQuickChat,
  onFinishDrive,
}: RaceHudProps) {
  const [leftHeld, setLeftHeld] = useState(false);
  const [rightHeld, setRightHeld] = useState(false);
  const [nitroPressed, setNitroPressed] = useState(false);
  const [runPressed, setRunPressed] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const [sliderPos, setSliderPos] = useState(0);
  const [joystickPos, setJoystickPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [chatOpen, setChatOpen] = useState(false);

  const leftActiveRef = useRef(false);
  const rightActiveRef = useRef(false);
  const wheelDraggingRef = useRef(false);
  const sliderDraggingRef = useRef(false);
  const joystickDraggingRef = useRef(false);

  useEffect(() => {
    leftActiveRef.current = false;
    rightActiveRef.current = false;
    wheelDraggingRef.current = false;
    sliderDraggingRef.current = false;
    joystickDraggingRef.current = false;
    setLeftHeld(false);
    setRightHeld(false);
    setNitroPressed(false);
    setRunPressed(false);
    setWheelAngle(0);
    setSliderPos(0);
    setJoystickPos({ x: 0, y: 0 });
    setChatOpen(false);
  }, [mode, controlMode]);

  const syncAxis = () => {
    const axis = (rightActiveRef.current ? 1 : 0) - (leftActiveRef.current ? 1 : 0);
    onSteerChange(axis);
  };

  const handleLeft = (down: boolean) => {
    leftActiveRef.current = down;
    setLeftHeld(down);
    syncAxis();
  };

  const handleRight = (down: boolean) => {
    rightActiveRef.current = down;
    setRightHeld(down);
    syncAxis();
  };

  const updateWheelFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const dx = Math.max(-1, Math.min(1, (e.clientX - cx) / (rect.width * 0.45)));
    setWheelAngle(dx * 58);
    onSteerChange(dx);
  };

  const updateSliderFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const norm = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1));
    setSliderPos(norm);
    onSliderInput(norm);
  };

  const updateJoystickFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = rect.width * 0.36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const normX = maxR > 0 ? Math.max(-1, Math.min(1, dx / maxR)) : 0;
    const normY = maxR > 0 ? Math.max(-1, Math.min(1, dy / maxR)) : 0;
    setJoystickPos({ x: normX, y: normY });
    onSteerChange(normX);
  };

  const resetJoystick = () => {
    joystickDraggingRef.current = false;
    setJoystickPos({ x: 0, y: 0 });
    onSteerChange(0);
  };

  const safeCapture = (el: HTMLElement, pointerId: number) => {
    try {
      el.setPointerCapture(pointerId);
    } catch {
      // iOS Safari may throw on rapid multi-touch pointer capture
    }
  };

  return (
    <div className="absolute inset-0 z-30 pointer-events-none select-none">
      {/* Compact 16:9 Landscape Top Telemetry Bar */}
      <div className="absolute inset-x-0 top-0 z-30 safe-top-bar pb-1 flex items-start justify-between gap-2">
        {/* Top-Left: Position + Track Progress */}
        <div className="flex items-center gap-2">
          <div className="hud-skew-left bg-[#0c1526]/88 border-l-2 border-cyan-400 px-3 py-1 shadow-lg flex items-baseline gap-1.5">
            <span className="text-[8px] font-black tracking-widest uppercase text-cyan-300">
              {mode === 'drive' ? 'DRIVE' : mode === 'timetrial' ? 'CHRONO' : 'POS'}
            </span>
            <span
              ref={(el) => {
                hudRefs.current.positionText = el;
              }}
              data-testid="hud-position"
              className="text-[22px] font-black italic leading-none text-white tabular-nums"
            >
              {mode === 'drive' ? '∞' : mode === 'timetrial' ? '1' : mode === 'online' ? '1' : '6'}
            </span>
            <span
              ref={(el) => {
                hudRefs.current.totalRacersText = el;
              }}
              className="text-xs font-bold italic text-cyan-300/90 tabular-nums"
            >
              {mode === 'drive' ? 'm' : `/${mode === 'timetrial' ? '1' : mode === 'online' ? '2' : '8'}`}
            </span>
          </div>

          <div className="hidden sm:flex flex-col gap-0.5 w-[108px]">
            <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-wider text-amber-300">
              <span>
                {mode === 'online' && onlineRoomCode
                  ? onlineRoomCode
                  : mode === 'drive'
                  ? 'PIÈCES ∞'
                  : `NIV.${level}`}
              </span>
              <span
                ref={(el) => {
                  hudRefs.current.zoneLabelText = el;
                }}
                data-testid="hud-road-zone"
                className="text-cyan-200 truncate max-w-[68px]"
              >
                Asphalt
              </span>
            </div>
            <div className="relative h-2 flex items-center">
              <div className="w-1.5 h-1.5 rounded-full border border-white/80 bg-[#0c1526]" />
              <div className="flex-1 h-[2px] bg-white/35 relative mx-0.5">
                <div
                  ref={(el) => {
                    hudRefs.current.progressDot = el;
                  }}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-cyan-400 border border-white shadow-[0_0_8px_#38bdf8]"
                  style={{ left: '2%' }}
                />
              </div>
              <div className="w-1.5 h-1.5 rounded-full border border-white/80 bg-[#0c1526]" />
            </div>
          </div>
        </div>

        {/* Top-Center: Race Timer + Coins + Compact Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <div className="hud-skew-center bg-[#0c1526]/90 border-b-2 border-white/25 px-3.5 py-0.5 shadow-lg flex items-center gap-2">
            {mode === 'online' && (
              <span className="text-[8px] font-black uppercase tracking-widest text-cyan-300">
                ARRIVÉE
              </span>
            )}
            <span
              ref={(el) => {
                hudRefs.current.timerText = el;
              }}
              data-testid="hud-timer"
              className="text-[15px] font-extrabold italic tracking-wide text-white tabular-nums leading-tight"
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
              className="text-[10px] font-black text-amber-300 tabular-nums"
            >
              +0
            </span>
          </div>

          {mode === 'drive' && onFinishDrive && (
            <button
              type="button"
              data-testid="drive-finish-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onFinishDrive();
              }}
              className="h-7 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-200 flex items-center gap-1 text-[9.5px] font-black uppercase tracking-wider cursor-pointer shadow"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Encaisser</span>
            </button>
          )}

          {mode === 'online' && onSendQuickChat && (
            <button
              type="button"
              data-testid="online-chat-toggle-btn"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                setChatOpen((v) => !v);
              }}
              aria-label="Discussion rapide"
              className={`h-7 px-2 rounded-lg border flex items-center gap-1 text-[9.5px] font-black uppercase cursor-pointer transition-colors ${
                chatOpen
                  ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                  : 'bg-[#0c1526]/88 border-emerald-400/60 text-emerald-200 hover:bg-emerald-500/20'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Chat</span>
            </button>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              tabIndex={-1}
              data-testid="camera-view-toggle-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleCameraView();
              }}
              aria-label={cameraView === 'interior' ? 'Passer en vue extérieure' : 'Passer en vue intérieure'}
              title={cameraView === 'interior' ? 'Vue Intérieure (C)' : 'Vue Extérieure (C)'}
              className={`h-7 px-2 rounded border flex items-center gap-1 text-[9px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                cameraView === 'interior'
                  ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                  : 'bg-[#0c1526]/85 border-white/20 text-slate-200 hover:text-white'
              }`}
            >
              {cameraView === 'interior' ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Int.</span>
                </>
              ) : (
                <>
                  <Car className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Ext.</span>
                </>
              )}
            </button>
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

        {/* Top-Right: Speedometer + Nitro Gauge */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400/40 shrink-0" />
            <div className="w-[74px] h-2.5 rounded-sm border border-cyan-300/60 bg-[#0b1322]/90 overflow-hidden skew-x-[-14deg]">
              <div
                ref={(el) => {
                  hudRefs.current.nitroBarFill = el;
                }}
                className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-violet-400 transition-none origin-left"
                style={{ width: '75%' }}
              />
            </div>
          </div>

          <div className="hud-skew-right bg-[#0c1526]/88 border-r-2 border-cyan-400 px-3 py-1 text-right shadow-lg flex items-baseline gap-1">
            <span
              ref={(el) => {
                hudRefs.current.speedText = el;
              }}
              data-testid="hud-speed"
              className="text-[22px] font-black italic leading-none text-white tabular-nums"
            >
              140
            </span>
            <span className="text-[8px] font-bold tracking-widest uppercase text-cyan-300">
              {speedUnit === 'mph' ? 'MPH' : 'KM/H'}
            </span>
          </div>
        </div>
      </div>

      {/* Center Countdown & Active Event Cues */}
      <div className="absolute inset-x-0 top-12 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
        <div
          ref={(el) => {
            hudRefs.current.countdownOverlay = el;
          }}
          data-testid="race-countdown"
          className="hidden pointer-events-none select-none flex items-center justify-center opacity-85"
        >
          <span
            ref={(el) => {
              hudRefs.current.countdownText = el;
            }}
            data-testid="race-countdown-value"
            className="text-7xl font-black italic tracking-wider text-amber-300 leading-none tabular-nums [text-shadow:0_6px_22px_rgba(0,0,0,0.92)]"
          >
            3
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <div
            ref={(el) => {
              hudRefs.current.flightBanner = el;
            }}
            data-testid="flight-banner"
            className="hidden flex items-center gap-1 px-2.5 py-0.5 rounded bg-sky-500/90 border border-amber-200 text-[9px] font-black tracking-widest uppercase text-slate-950 shadow"
          >
            <Feather className="w-3 h-3" />
            <span>ENVOL · VOLANT</span>
          </div>

          <div
            ref={(el) => {
              hudRefs.current.punctureBanner = el;
            }}
            data-testid="puncture-banner"
            className="hidden flex items-center gap-1 px-2.5 py-0.5 rounded bg-rose-600/90 border border-rose-200 text-[9px] font-black tracking-widest uppercase text-white shadow"
          >
            <AlertTriangle className="w-3 h-3" />
            <span>PNEU CREVÉ !</span>
          </div>

          <div
            ref={(el) => {
              hudRefs.current.shieldBanner = el;
            }}
            className="hidden flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-600/85 border border-emerald-300/80 text-[9px] font-extrabold tracking-widest uppercase text-white shadow"
          >
            <Shield className="w-3 h-3" />
            <span>Bouclier Actif</span>
          </div>
          <div
            ref={(el) => {
              hudRefs.current.speedBanner = el;
            }}
            className="hidden flex items-center gap-1 px-2.5 py-0.5 rounded bg-lime-500/90 border border-lime-200 text-[9px] font-black tracking-widest uppercase text-slate-950 shadow"
          >
            <Zap className="w-3 h-3" />
            <span>Turbo !</span>
          </div>
          <div
            ref={(el) => {
              hudRefs.current.draftBanner = el;
            }}
            className="hidden px-2.5 py-0.5 rounded bg-cyan-500/30 border border-cyan-300/60 text-[9px] font-extrabold tracking-widest uppercase text-cyan-200"
          >
            Aspiration +Nitro
          </div>
        </div>
      </div>

      {/* Online Floating Quick Chat Bubbles */}
      {mode === 'online' && onlineChatMessages.length > 0 && (
        <div
          data-testid="online-chat-feed"
          className="absolute top-12 left-3 z-30 flex flex-col gap-1 max-w-[260px] pointer-events-none"
        >
          {onlineChatMessages.slice(-3).map((msg) => (
            <div
              key={msg.id}
              className={`px-2.5 py-1 rounded-xl border text-[10.5px] font-bold shadow-lg ${
                msg.isSelf
                  ? 'bg-cyan-500/88 border-cyan-200 text-slate-950'
                  : 'bg-[#0b1325]/92 border-emerald-400/60 text-white'
              }`}
            >
              <span className="font-black uppercase mr-1">{msg.username} :</span>
              <span>{msg.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Online Quick Chat Phrase Picker (6 exact phrases) */}
      {mode === 'online' && chatOpen && onSendQuickChat && (
        <div
          data-testid="online-chat-panel"
          className="absolute top-11 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-[540px] rounded-xl bg-[#091224]/95 border border-emerald-400/60 p-2 shadow-2xl pointer-events-auto"
        >
          <div className="flex items-center justify-between mb-1.5 px-1">
            <span className="text-[9.5px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1">
              <MessageCircle className="w-3 h-3" />
              Discussion rapide
            </span>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              aria-label="Fermer la discussion"
              className="p-0.5 rounded bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
            {QUICK_CHAT_PHRASES.map((phrase, idx) => (
              <button
                key={phrase}
                type="button"
                data-testid={`online-chat-phrase-${idx}`}
                onClick={() => {
                  onSendQuickChat(idx);
                  setChatOpen(false);
                }}
                className="px-2 py-1.5 rounded-lg bg-white/8 hover:bg-emerald-500/25 border border-white/15 hover:border-emerald-300 text-[10px] font-bold text-white text-left leading-tight cursor-pointer transition-colors"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Side Controls ("en Côte"): pinned absolutely for rock-solid iOS Safari visibility */}
      <div className="ios-touch-dock absolute inset-x-0 bottom-0 px-3.5 pb-2.5 safe-bottom-dock flex items-end justify-between gap-3 pointer-events-none">
        {/* LEFT SIDE: Online Joystick + Nitro OR Solo Steering Controls */}
        <div className="pointer-events-auto flex items-end gap-2 touch-none">
          {mode === 'online' ? (
            <>
              <div
                data-testid="online-joystick"
                onPointerDown={(e) => {
                  e.preventDefault();
                  joystickDraggingRef.current = true;
                  safeCapture(e.currentTarget, e.pointerId);
                  updateJoystickFromEvent(e);
                }}
                onPointerMove={(e) => {
                  if (joystickDraggingRef.current) updateJoystickFromEvent(e);
                }}
                onPointerUp={resetJoystick}
                onPointerCancel={resetJoystick}
                onLostPointerCapture={resetJoystick}
                aria-label="Joystick de déplacement"
                className="relative w-24 h-24 rounded-full border-2 border-cyan-300/85 bg-[#091224]/88 shadow-[0_6px_22px_rgba(0,0,0,0.55)] flex items-center justify-center cursor-grab active:cursor-grabbing touch-none shrink-0"
              >
                <div className="absolute inset-2.5 rounded-full border border-white/15 pointer-events-none" />
                <div className="absolute left-2 top-1/2 -translate-y-1/2 text-cyan-300/65 pointer-events-none">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </div>
                <div className="absolute right-2 top-1/2 -translate-y-1/2 text-cyan-300/65 pointer-events-none">
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
                <div
                  className="w-11 h-11 rounded-full border-2 border-white shadow-[0_0_16px_rgba(34,211,238,0.65)] flex items-center justify-center pointer-events-none transition-none"
                  style={{
                    backgroundColor: Math.abs(joystickPos.x) > 0.15 ? '#22d3ee' : '#0ea5e9',
                    transform: `translate3d(${joystickPos.x * 24}px, ${joystickPos.y * 14}px, 0)`,
                  }}
                >
                  <div className="w-3.5 h-3.5 rounded-full bg-white/90" />
                </div>
              </div>

              {/* Online Nitro Button (Left side beside joystick) */}
              <button
                type="button"
                data-testid="nitro-btn"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  safeCapture(e.currentTarget, e.pointerId);
                  setNitroPressed(true);
                  onBoostChange(true);
                }}
                onPointerUp={() => {
                  setNitroPressed(false);
                  onBoostChange(false);
                }}
                onPointerCancel={() => {
                  setNitroPressed(false);
                  onBoostChange(false);
                }}
                onLostPointerCapture={() => {
                  setNitroPressed(false);
                  onBoostChange(false);
                }}
                aria-label="Activer le Nitro"
                className={`px-4 h-14 rounded-2xl font-black italic text-xs tracking-wider uppercase flex items-center gap-1.5 transition-transform cursor-pointer shrink-0 touch-none ${
                  nitroPressed
                    ? 'btn-nitro-solid-active scale-95'
                    : 'btn-nitro-solid'
                }`}
              >
                <Flame className="w-5 h-5 fill-current shrink-0" />
                <span>NITRO</span>
              </button>
            </>
          ) : controlMode === 'wheel' ? (
            <div
              data-testid="wheel-steer-control"
              onPointerDown={(e) => {
                wheelDraggingRef.current = true;
                safeCapture(e.currentTarget, e.pointerId);
                updateWheelFromEvent(e);
              }}
              onPointerMove={(e) => {
                if (wheelDraggingRef.current) updateWheelFromEvent(e);
              }}
              onPointerUp={() => {
                wheelDraggingRef.current = false;
                setWheelAngle(0);
                onSteerChange(0);
              }}
              onPointerCancel={() => {
                wheelDraggingRef.current = false;
                setWheelAngle(0);
                onSteerChange(0);
              }}
              aria-label="Volant tactile"
              className="w-24 h-24 rounded-full border-4 border-cyan-300/80 bg-[#0a1222]/85 shadow-xl flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
              style={{ transform: `rotate(${wheelAngle}deg)` }}
            >
              <div className="w-full h-2.5 bg-cyan-300/65 rounded-full flex items-center justify-center">
                <div className="w-6 h-6 rounded-full bg-amber-400 border-2 border-white shadow" />
              </div>
            </div>
          ) : controlMode === 'slider' ? (
            <div
              data-testid="slider-steer-control"
              onPointerDown={(e) => {
                sliderDraggingRef.current = true;
                safeCapture(e.currentTarget, e.pointerId);
                updateSliderFromEvent(e);
              }}
              onPointerMove={(e) => {
                if (sliderDraggingRef.current) updateSliderFromEvent(e);
              }}
              onPointerUp={() => {
                sliderDraggingRef.current = false;
                setSliderPos(0);
                onSliderInput(null);
              }}
              onPointerCancel={() => {
                sliderDraggingRef.current = false;
                setSliderPos(0);
                onSliderInput(null);
              }}
              aria-label="Barre de direction"
              className="relative w-36 h-12 rounded-full bg-[#0a1222]/88 border-2 border-cyan-300/75 flex items-center px-2 cursor-ew-resize touch-none"
            >
              <div className="w-full h-1 rounded-full bg-white/25" />
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-cyan-400 border-2 border-white shadow-lg flex items-center justify-between px-1"
                style={{ left: `${50 + sliderPos * 38}%` }}
              >
                <ChevronLeft className="w-3.5 h-3.5 text-slate-950" />
                <ChevronRight className="w-3.5 h-3.5 text-slate-950" />
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                data-testid="steer-left-btn"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  safeCapture(e.currentTarget, e.pointerId);
                  handleLeft(true);
                }}
                onPointerUp={() => handleLeft(false)}
                onPointerCancel={() => handleLeft(false)}
                onLostPointerCapture={() => handleLeft(false)}
                aria-label="Tourner à gauche"
                className={`btn-steer-solid w-16 h-14 rounded-2xl flex items-center justify-center transition-transform cursor-pointer touch-none ${
                  leftHeld ? 'scale-95 bg-cyan-400 text-slate-950' : ''
                }`}
              >
                <ChevronLeft className="w-8 h-8 stroke-[3]" />
              </button>
              <button
                type="button"
                data-testid="steer-right-btn"
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.preventDefault();
                  safeCapture(e.currentTarget, e.pointerId);
                  handleRight(true);
                }}
                onPointerUp={() => handleRight(false)}
                onPointerCancel={() => handleRight(false)}
                onLostPointerCapture={() => handleRight(false)}
                aria-label="Tourner à droite"
                className={`btn-steer-solid w-16 h-14 rounded-2xl flex items-center justify-center transition-transform cursor-pointer ${
                  rightHeld ? 'scale-95 bg-cyan-400 text-slate-950' : ''
                }`}
              >
                <ChevronRight className="w-8 h-8 stroke-[3]" />
              </button>
            </>
          )}
        </div>

        {/* RIGHT SIDE: Small Round Pointe (Rear Spike) + Nitro + Side Accélérer */}
        <div className="pointer-events-auto flex items-end gap-2 touch-none">
          {/* Small Round Rear Spike Button ("Pointe") — hidden in peaceful Drive mode */}
          {mode !== 'drive' && (
            <button
              ref={(el) => {
                hudRefs.current.spikeBtn = el;
              }}
              type="button"
              data-testid="spike-btn"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                onDropSpike();
              }}
              aria-label="Lancer une pointe à l’arrière pour crever les pneus adverses"
              title="Pointe arrière (crever pneus adverses)"
              className="btn-spike-solid relative w-12 h-12 rounded-full flex flex-col items-center justify-center active:scale-90 transition-transform cursor-pointer shrink-0"
            >
              <Crosshair className="w-5 h-5" />
              <span
                ref={(el) => {
                  hudRefs.current.spikeAmmoText = el;
                }}
                data-testid="spike-ammo-count"
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 border border-white text-[10px] font-black flex items-center justify-center leading-none tabular-nums"
              >
                3
              </span>
            </button>
          )}

          {/* Nitro Button (Right side in solo/timetrial only — moved left in online) */}
          {mode !== 'online' && (
            <button
              type="button"
              data-testid="nitro-btn"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                safeCapture(e.currentTarget, e.pointerId);
                setNitroPressed(true);
                onBoostChange(true);
              }}
              onPointerUp={() => {
                setNitroPressed(false);
                onBoostChange(false);
              }}
              onPointerCancel={() => {
                setNitroPressed(false);
                onBoostChange(false);
              }}
              onLostPointerCapture={() => {
                setNitroPressed(false);
                onBoostChange(false);
              }}
              aria-label="Activer le Nitro"
              className={`px-4 h-14 rounded-2xl font-black italic text-xs tracking-wider uppercase flex items-center gap-1.5 transition-transform cursor-pointer shrink-0 touch-none ${
                nitroPressed
                  ? 'btn-nitro-solid-active scale-95'
                  : 'btn-nitro-solid'
              }`}
            >
              <Flame className="w-5 h-5 fill-current shrink-0" />
              <span>NITRO</span>
            </button>
          )}

          {/* Online Hold-to-Accelerate Button ("Accélérer") — car stays stopped until held */}
          {mode === 'online' && (
            <button
              type="button"
              data-testid="online-accel-btn"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.preventDefault();
                safeCapture(e.currentTarget, e.pointerId);
                setRunPressed(true);
                onRunChange?.(true);
              }}
              onPointerUp={() => {
                setRunPressed(false);
                onRunChange?.(false);
              }}
              onPointerCancel={() => {
                setRunPressed(false);
                onRunChange?.(false);
              }}
              onLostPointerCapture={() => {
                setRunPressed(false);
                onRunChange?.(false);
              }}
              aria-label="Accélérer la voiture"
              className={`px-4 h-16 min-w-[92px] rounded-2xl font-black italic text-xs tracking-wider uppercase flex flex-col items-center justify-center gap-0.5 transition-transform cursor-pointer shrink-0 touch-none ${
                runPressed
                  ? 'btn-accel-solid-active scale-95'
                  : 'btn-accel-solid'
              }`}
            >
              <Gauge className="w-5 h-5 shrink-0" />
              <span>Accélérer</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
