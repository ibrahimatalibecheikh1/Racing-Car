import React, { useState } from 'react';
import {
  Users,
  Copy,
  Check,
  Clock,
  Play,
  LogOut,
  Crown,
  ArrowLeft,
  UserPlus,
  Wifi,
  WifiOff,
  AlertCircle,
} from 'lucide-react';
import {
  ALLOWED_ROOM_DURATIONS,
  MAX_ROOM_PLAYERS,
  type RoomDurationMinutes,
  type RoomStatePayload,
} from '../shared/multiplayerTypes';
import { FLAG_OPTIONS } from '../game/profile';

interface OnlineLobbyPanelProps {
  navigatorOnline: boolean;
  connected: boolean;
  clientId: string | null;
  room: RoomStatePayload | null;
  error: string | null;
  onClose: () => void;
  onCreateRoom: (durationMinutes: RoomDurationMinutes) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSetDuration: (durationMinutes: RoomDurationMinutes) => void;
  onStartOnlineRace: () => void;
  onClearError: () => void;
}

export function OnlineLobbyPanel({
  navigatorOnline,
  connected,
  clientId,
  room,
  error,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSetDuration,
  onStartOnlineRace,
  onClearError,
}: OnlineLobbyPanelProps) {
  const [selectedDuration, setSelectedDuration] = useState<RoomDurationMinutes>(2);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const isHost = Boolean(room && clientId && room.hostId === clientId);
  const canStart = Boolean(
    navigatorOnline && room && isHost && room.players.length >= room.minPlayersToStart
  );

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    if (!cleaned) return;
    onClearError();
    onJoinRoom(cleaned);
  };

  return (
    <div
      data-testid="online-lobby-panel"
      className="p-3 rounded-2xl bg-[#081020]/96 border border-cyan-400/45 flex flex-col gap-2.5 shadow-2xl animate-panel-rise"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-cyan-300" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs font-black italic uppercase tracking-wider text-white truncate">
              Salle Amis · Temps Réel
            </h2>
            <div className="flex items-center gap-1 text-[10px] font-bold">
              {!navigatorOnline ? (
                <>
                  <WifiOff className="w-3 h-3 text-rose-400 shrink-0" />
                  <span className="text-rose-300">Connexion Internet requise</span>
                </>
              ) : connected ? (
                <>
                  <Wifi className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="text-emerald-300">Serveur connecté · 2 à 5 joueurs max</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />
                  <span className="text-amber-300">Connexion au serveur...</span>
                </>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            if (room) onLeaveRoom();
            onClose();
          }}
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-bold text-slate-200 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Retour</span>
        </button>
      </div>

      {/* Equal Cars & Same Starting Line Rule Notice */}
      <div className="px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-400/30 text-[10px] font-bold text-cyan-200 text-center">
        Voitures à égalité · Départ sur la même ligne
      </div>

      {/* Offline Restriction Banner */}
      {!navigatorOnline && (
        <div
          data-testid="online-offline-warning"
          className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-rose-500/20 border border-rose-400/60 text-[11px] font-bold text-rose-200"
        >
          <WifiOff className="w-4 h-4 text-rose-300 shrink-0" />
          <span>Problème de connexion internet · Activez le réseau pour jouer en ligne.</span>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          data-testid="online-error-banner"
          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-rose-500/20 border border-rose-400/55 text-[11px] font-bold text-rose-200"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            className="text-[10px] uppercase font-black text-rose-300 hover:text-white cursor-pointer shrink-0"
          >
            OK
          </button>
        </div>
      )}

      {!room ? (
        /* Create OR Join Room View */
        <div className="flex flex-col gap-2.5">
          {/* Create Room Section */}
          <div className="p-2.5 rounded-xl bg-[#0e1930] border border-cyan-400/30 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-cyan-300">
                Créer une salle privée
              </span>
              <span className="text-[10px] font-bold text-slate-400">
                Sans IA · Amis uniquement
              </span>
            </div>

            <div>
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-300 mb-1.5">
                <Clock className="w-3 h-3 text-amber-300" />
                <span>Durée du parcours :</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ALLOWED_ROOM_DURATIONS.map((mins) => {
                  const active = selectedDuration === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      data-testid={`duration-btn-${mins}`}
                      onClick={() => setSelectedDuration(mins)}
                      className={`py-1.5 rounded-lg text-xs font-black italic border cursor-pointer transition-all ${
                        active
                          ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.4)]'
                          : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                      }`}
                    >
                      {mins} min
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-testid="create-room-btn"
              disabled={!navigatorOnline}
              onClick={() => {
                if (!navigatorOnline) return;
                onClearError();
                onCreateRoom(selectedDuration);
              }}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-400 hover:from-cyan-400 hover:to-emerald-300 disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 text-slate-950 font-black italic uppercase tracking-wider text-xs shadow-lg active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
            >
              <Users className="w-4 h-4" />
              <span>Créer une salle ({selectedDuration} min)</span>
            </button>
          </div>

          {/* Join Room by Code Section */}
          <form
            onSubmit={handleJoinSubmit}
            className="p-2.5 rounded-xl bg-[#0e1930] border border-white/15 flex flex-col gap-2"
          >
            <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-amber-300">
              <UserPlus className="w-3.5 h-3.5" />
              <span>Rejoindre avec le code d’un ami</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                data-testid="room-code-input"
                aria-label="Saisir le code de salle"
                maxLength={8}
                disabled={!navigatorOnline}
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                }
                placeholder="CODE (EX: A7K9P2)"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#070d1c] border border-cyan-400/40 text-sm font-black tracking-[0.2em] uppercase text-white placeholder:text-slate-500 placeholder:tracking-normal outline-none focus:border-cyan-300 disabled:opacity-50"
              />
              <button
                type="submit"
                data-testid="join-room-btn"
                disabled={!navigatorOnline || joinCode.trim().length < 4}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black italic uppercase text-xs tracking-wider cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                Rejoindre
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Active Room Lobby View */
        <div className="flex flex-col gap-2.5">
          {/* Room Code Share Card */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0f1c34] border border-cyan-400/45">
            <div>
              <div className="text-[9px] font-black uppercase tracking-widest text-cyan-300">
                Code de la salle à partager
              </div>
              <div
                data-testid="room-code-display"
                className="text-xl font-black tracking-[0.26em] text-amber-300 leading-tight tabular-nums"
              >
                {room.code}
              </div>
            </div>

            <button
              type="button"
              data-testid="copy-room-code-btn"
              onClick={handleCopyCode}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-black uppercase cursor-pointer transition-colors ${
                copied
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                  : 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
              }`}
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copié !' : 'Copier'}</span>
            </button>
          </div>

          {/* Room Duration Setting (Creator editable, Friends view-only) */}
          <div className="px-2.5 py-2 rounded-xl bg-[#0e1930] border border-white/12">
            <div className="flex items-center justify-between mb-1.5">
              <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-slate-300">
                <Clock className="w-3 h-3 text-amber-300" />
                <span>Durée du parcours</span>
              </span>
              <span className="text-[10px] font-bold text-cyan-300">
                {isHost ? 'Modifiable (Créateur)' : 'Réglé par le créateur'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {ALLOWED_ROOM_DURATIONS.map((mins) => {
                const active = room.durationMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    disabled={!isHost}
                    data-testid={`lobby-duration-${mins}`}
                    onClick={() => isHost && onSetDuration(mins)}
                    className={`py-1 rounded-lg text-[11px] font-black italic border transition-all ${
                      active
                        ? 'bg-amber-400 border-amber-200 text-slate-950'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    } ${isHost ? 'cursor-pointer hover:bg-white/15' : 'cursor-default opacity-80'}`}
                  >
                    {mins} min
                  </button>
                );
              })}
            </div>
          </div>

          {/* Joined Friends Roster (max 5 slots) */}
          <div className="px-2.5 py-2 rounded-xl bg-[#0e1930] border border-white/12">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
                Pilotes dans la salle
              </span>
              <span
                data-testid="room-player-count"
                className="text-[11px] font-black text-cyan-300 tabular-nums"
              >
                {room.players.length} / {MAX_ROOM_PLAYERS} joueurs
              </span>
            </div>

            <div className="flex flex-col gap-1 max-h-[126px] overflow-y-auto pr-0.5">
              {room.players.map((p, idx) => {
                const isMe = p.id === clientId;
                const flag = FLAG_OPTIONS.find((f) => f.id === p.appearance.flagId) ?? FLAG_OPTIONS[0];
                const cssColor = `#${p.appearance.colorHex.toString(16).padStart(6, '0')}`;
                return (
                  <div
                    key={p.id}
                    data-testid={`room-player-row-${idx}`}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border ${
                      isMe
                        ? 'bg-cyan-500/15 border-cyan-400/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                        style={{ backgroundColor: cssColor }}
                      />
                      <span
                        className="w-3.5 h-2.5 rounded-xs shrink-0 border border-white/25"
                        style={{
                          background: `linear-gradient(90deg, ${flag.colors[0]} 33%, ${flag.colors[1]} 33% 66%, ${flag.colors[2]} 66%)`,
                        }}
                      />
                      <span className="text-xs font-extrabold text-white truncate">
                        {p.appearance.username}
                      </span>
                      {isMe && (
                        <span className="text-[9px] font-black uppercase text-cyan-300 shrink-0">
                          (Vous)
                        </span>
                      )}
                    </div>

                    {p.isHost && (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/45 text-[9px] font-black uppercase text-amber-300 shrink-0">
                        <Crown className="w-2.5 h-2.5" />
                        <span>Créateur</span>
                      </span>
                    )}
                  </div>
                );
              })}

              {Array.from({ length: Math.max(0, MAX_ROOM_PLAYERS - room.players.length) }).map(
                (_, emptyIdx) => (
                  <div
                    key={`empty-${emptyIdx}`}
                    className="flex items-center justify-between px-2 py-1 rounded-lg border border-dashed border-white/10 text-[10px] text-slate-500"
                  >
                    <span>Place libre · Partagez le code {room.code}</span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Host Start Gate (>= 2 players) OR Waiting Banner */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="leave-room-btn"
              onClick={onLeaveRoom}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold uppercase text-[11px] cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Quitter</span>
            </button>

            {isHost ? (
              <button
                type="button"
                data-testid="start-online-race-btn"
                disabled={!canStart}
                onClick={onStartOnlineRace}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl font-black italic uppercase tracking-wider text-xs transition-all ${
                  canStart
                    ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.45)] cursor-pointer active:scale-[0.98]'
                    : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>
                  {canStart
                    ? `Démarrer (${room.players.length}/${MAX_ROOM_PLAYERS})`
                    : `2 joueurs min. (${room.players.length}/${MAX_ROOM_PLAYERS})`}
                </span>
              </button>
            ) : (
              <div
                data-testid="waiting-for-host-banner"
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#101c36] border border-cyan-400/30 text-center text-[11px] font-bold text-cyan-200"
              >
                En attente du créateur pour démarrer...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
