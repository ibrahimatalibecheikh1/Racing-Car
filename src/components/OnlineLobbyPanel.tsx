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
  Search,
  Trophy,
  Loader2,
  X,
  MapPin,
} from 'lucide-react';
import {
  ALLOWED_ROOM_DURATIONS,
  type RoomDurationMinutes,
  type RoomStatePayload,
} from '../shared/multiplayerTypes';
import { FLAG_OPTIONS, getAllBaseTerrains } from '../game/profile';

interface OnlineLobbyPanelProps {
  navigatorOnline: boolean;
  connected: boolean;
  clientId: string | null;
  room: RoomStatePayload | null;
  error: string | null;
  isSearchingMatch: boolean;
  matchmakingWaitingCount: number;
  onClose: () => void;
  onCreateRoom: (durationMinutes: RoomDurationMinutes, trackIndex: number) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSetDuration: (durationMinutes: RoomDurationMinutes) => void;
  onSetTrack: (trackIndex: number) => void;
  onStartOnlineRace: () => void;
  onStartMatchmaking: (durationMinutes: RoomDurationMinutes, trackIndex: number) => void;
  onCancelMatchmaking: () => void;
  onClearError: () => void;
}

const REWARD_PACKS_PREVIEW = [
  { rank: '1er', label: 'Or Royal', coins: '5 000', diamonds: '25D', color: 'text-amber-300 border-amber-400/45 bg-amber-500/12' },
  { rank: '2e', label: 'Argent Luxe', coins: '3 000', diamonds: '15D', color: 'text-slate-200 border-slate-300/40 bg-slate-400/12' },
  { rank: '3e', label: 'Bronze Élite', coins: '1 800', diamonds: '8D', color: 'text-orange-300 border-orange-400/40 bg-orange-500/12' },
  { rank: '4e+', label: 'Participation', coins: '750', diamonds: '3D', color: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/10' },
];

export function OnlineLobbyPanel({
  navigatorOnline,
  connected,
  clientId,
  room,
  error,
  isSearchingMatch,
  matchmakingWaitingCount,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSetDuration,
  onSetTrack,
  onStartOnlineRace,
  onStartMatchmaking,
  onCancelMatchmaking,
  onClearError,
}: OnlineLobbyPanelProps) {
  const [selectedDuration, setSelectedDuration] = useState<RoomDurationMinutes>(1);
  const [selectedTrackIndex, setSelectedTrackIndex] = useState<number>(0);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const routes = getAllBaseTerrains();

  const isHost = Boolean(room && clientId && room.hostId === clientId);
  const canStart = Boolean(
    navigatorOnline && room && isHost && room.players.length >= room.minPlayersToStart
  );

  const handleCopyCode = async () => {
    if (!room) return;
    let ok = false;
    try {
      await navigator.clipboard.writeText(room.code);
      ok = true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = room.code;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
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
      className="p-2 rounded-2xl bg-[#081020]/96 border border-cyan-400/45 flex flex-col gap-1.5 shadow-2xl animate-panel-rise max-h-[322px] sm:max-h-[332px] overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shrink-0">
            <Users className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <h2 className="text-xs font-black italic uppercase tracking-wider text-white truncate">
              Salle En Ligne · ∞ Joueurs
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
                  <span className="text-emerald-300">Illimité (∞) · Packs pièces</span>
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
            if (isSearchingMatch) onCancelMatchmaking();
            if (room) onLeaveRoom();
            onClose();
          }}
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-bold text-slate-200 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Retour</span>
        </button>
      </div>

      {/* Compact Rules + Ranking Reward Packs Strip */}
      <div className="grid grid-cols-[1.2fr_2fr] gap-1.5 items-stretch">
        <div className="px-2 py-1 rounded-lg bg-cyan-500/10 border border-cyan-400/30 text-[9px] font-bold text-cyan-200 flex items-center justify-center text-center">
          Voitures égales · Départ même ligne · 1 à 5 min
        </div>
        <div
          data-testid="online-reward-packs-strip"
          className="grid grid-cols-4 gap-1"
        >
          {REWARD_PACKS_PREVIEW.map((pack) => (
            <div
              key={pack.rank}
              className={`px-1.5 py-0.5 rounded-lg border text-center leading-tight ${pack.color}`}
            >
              <div className="text-[8px] font-black uppercase flex items-center justify-center gap-0.5">
                <Trophy className="w-2.5 h-2.5 shrink-0" />
                <span>{pack.rank}</span>
              </div>
              <div className="text-[9px] font-extrabold tabular-nums">
                {pack.coins}P · {pack.diamonds}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Simultaneous Matchmaking Banner (visible before AND inside room!) */}
      {isSearchingMatch && (
        <div
          data-testid="matchmaking-status-banner"
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-amber-500/18 border border-amber-400/60 text-amber-200"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Loader2 className="w-4 h-4 animate-spin text-amber-300 shrink-0" />
            <div className="min-w-0 flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider truncate">
                Recherche d’adversaire en cours...
              </span>
              <span className="text-[9px] font-bold text-amber-100/85 tabular-nums">
                ({Math.max(1, matchmakingWaitingCount)} en file · démarrage auto dès 2 pilotes)
              </span>
            </div>
          </div>
          <button
            type="button"
            data-testid="cancel-matchmaking-banner-btn"
            onClick={onCancelMatchmaking}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/30 hover:bg-rose-500/45 border border-rose-400/60 text-[9px] font-black uppercase text-rose-100 cursor-pointer shrink-0"
          >
            <X className="w-3 h-3" />
            <span>Annuler</span>
          </button>
        </div>
      )}

      {/* Offline Restriction Banner */}
      {!navigatorOnline && (
        <div
          data-testid="online-offline-warning"
          className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/60 text-[10px] font-bold text-rose-200"
        >
          <WifiOff className="w-3.5 h-3.5 text-rose-300 shrink-0" />
          <span>Problème de connexion internet · Activez le réseau pour jouer en ligne.</span>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          data-testid="online-error-banner"
          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/55 text-[10px] font-bold text-rose-200"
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
        /* Create / Quick Match / Join in compact 2-column 16:9 layout */
        <div className="grid grid-cols-2 gap-2">
          {/* Left: Duration + Create Room + Simultaneous Matchmaking */}
          <div className="p-2 rounded-xl bg-[#0e1930] border border-cyan-400/30 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-cyan-300">
                <Clock className="w-3 h-3 text-amber-300" />
                <span>Durée (1–5 min)</span>
              </span>
              <span className="text-[9px] font-bold text-slate-400">Salle ∞ joueurs</span>
            </div>

            <div className="grid grid-cols-5 gap-1">
              {ALLOWED_ROOM_DURATIONS.map((mins) => {
                const active = selectedDuration === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    data-testid={`duration-btn-${mins}`}
                    onClick={() => setSelectedDuration(mins)}
                    className={`py-1 rounded-lg text-[10px] font-black italic border cursor-pointer transition-all ${
                      active
                        ? 'bg-amber-400 border-amber-200 text-slate-950 shadow-[0_0_10px_rgba(251,191,36,0.35)]'
                        : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5 mt-0.5">
              <button
                type="button"
                data-testid="create-room-btn"
                disabled={!navigatorOnline || isSearchingMatch}
                onClick={() => {
                  if (!navigatorOnline) return;
                  onClearError();
                  onCreateRoom(selectedDuration, selectedTrackIndex);
                }}
                className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl btn-online-cta-solid font-black italic uppercase tracking-wider text-[10px] active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Créer ({selectedDuration}m)</span>
              </button>

              {isSearchingMatch ? (
                <button
                  type="button"
                  data-testid="cancel-matchmaking-btn"
                  onClick={onCancelMatchmaking}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/60 text-rose-200 font-black italic uppercase text-[10px] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Annuler</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="quick-match-btn"
                  disabled={!navigatorOnline}
                  onClick={() => {
                    if (!navigatorOnline) return;
                    onClearError();
                    onStartMatchmaking(selectedDuration, selectedTrackIndex);
                  }}
                  className="flex items-center justify-center gap-1 py-2 px-2 rounded-xl bg-amber-400 hover:bg-amber-300 border border-amber-200 text-slate-950 font-black italic uppercase text-[10px] active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Match rapide</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Join Room by Code */}
          <form
            onSubmit={handleJoinSubmit}
            className="p-2 rounded-xl bg-[#0e1930] border border-white/15 flex flex-col gap-1.5 justify-center"
          >
            <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-amber-300">
              <UserPlus className="w-3.5 h-3.5" />
              <span>Rejoindre avec le code d’une salle</span>
            </div>
            <div className="flex items-center gap-1.5">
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
                placeholder="EX: A7K9P2"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-[#070d1c] border border-cyan-400/40 text-xs font-black tracking-[0.2em] uppercase text-white placeholder:text-slate-500 placeholder:tracking-normal outline-none focus:border-cyan-300 disabled:opacity-50"
              />
              <button
                type="submit"
                data-testid="join-room-btn"
                disabled={!navigatorOnline || joinCode.trim().length < 4}
                className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black italic uppercase text-[10px] tracking-wider cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                Rejoindre
              </button>
            </div>
          </form>

          {/* Full-width 12-Route Selector (6×2 grid — zero scroll, zero truncation) */}
          <div className="col-span-2 p-2 rounded-xl bg-[#0e1930] border border-cyan-400/25 flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-cyan-300">
                <MapPin className="w-3 h-3 shrink-0" />
                <span>Route choisie : {routes[selectedTrackIndex]?.country}</span>
              </span>
              <span className="text-[9px] font-bold text-slate-400 tabular-nums">
                {routes.length} routes disponibles
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {routes.map((route) => {
                const active = selectedTrackIndex === route.index;
                const flag = FLAG_OPTIONS.find((f) => f.id === route.flagId) ?? FLAG_OPTIONS[0];
                return (
                  <button
                    key={route.id}
                    type="button"
                    data-testid={`create-track-btn-${route.index}`}
                    onClick={() => setSelectedTrackIndex(route.index)}
                    title={`${route.country} — ${route.circuitName}`}
                    className={`px-1.5 py-1 rounded-lg border text-left transition-all cursor-pointer flex items-center gap-1 min-w-0 ${
                      active
                        ? 'bg-cyan-500/25 border-cyan-300 text-white shadow-[0_0_8px_rgba(34,211,238,0.28)]'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2 rounded-xs shrink-0 border border-white/25"
                      style={{
                        background: `linear-gradient(90deg, ${flag.colors[0]} 33%, ${flag.colors[1]} 33% 66%, ${flag.colors[2]} 66%)`,
                      }}
                    />
                    <span className="text-[9px] font-bold truncate">{route.country.split('·')[0].trim()}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Active Room Lobby View — compact 2-column for 16:9 */
        <div className="grid grid-cols-[1.05fr_1.35fr] gap-2">
          {/* Left: Room Code + Duration + Actions */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#0f1c34] border border-cyan-400/45">
              <div>
                <div className="text-[8px] font-black uppercase tracking-widest text-cyan-300">
                  Code de la salle
                </div>
                <div
                  data-testid="room-code-display"
                  className="text-lg font-black tracking-[0.22em] text-amber-300 leading-tight tabular-nums"
                >
                  {room.code}
                </div>
              </div>

              <button
                type="button"
                data-testid="copy-room-code-btn"
                onClick={handleCopyCode}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-black uppercase cursor-pointer transition-colors ${
                  copied
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                    : 'bg-white/10 hover:bg-white/15 border-white/20 text-white'
                }`}
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? 'Copié' : 'Copier'}</span>
              </button>
            </div>

            {/* Duration 1..5 min */}
            <div className="px-2 py-1.5 rounded-xl bg-[#0e1930] border border-white/12">
              <div className="flex items-center justify-between mb-1">
                <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-slate-300">
                  <Clock className="w-2.5 h-2.5 text-amber-300" />
                  <span>Durée</span>
                </span>
                <span className="text-[9px] font-bold text-cyan-300">
                  {isHost ? 'Créateur' : 'Fixée'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {ALLOWED_ROOM_DURATIONS.map((mins) => {
                  const active = room.durationMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      disabled={!isHost}
                      data-testid={`lobby-duration-${mins}`}
                      onClick={() => isHost && onSetDuration(mins)}
                      className={`py-1 rounded-lg text-[10px] font-black italic border transition-all ${
                        active
                          ? 'bg-amber-400 border-amber-200 text-slate-950'
                          : 'bg-white/5 border-white/10 text-slate-300'
                      } ${isHost ? 'cursor-pointer hover:bg-white/15' : 'cursor-default opacity-80'}`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Leave / Start Gate (kept high & visible inside left column) */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="leave-room-btn"
                onClick={onLeaveRoom}
                className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-bold uppercase text-[10px] cursor-pointer shrink-0"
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
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl font-black italic uppercase tracking-wider text-[10px] transition-all ${
                    canStart
                      ? 'btn-online-cta-solid cursor-pointer active:scale-[0.98]'
                      : 'bg-slate-800 border border-white/10 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span className="truncate">
                    {canStart
                      ? `Démarrer (${room.players.length} joueurs)`
                      : `2 min. (${room.players.length}/∞)`}
                  </span>
                </button>
              ) : (
                <div
                  data-testid="waiting-for-host-banner"
                  className="flex-1 py-2 px-2 rounded-xl bg-[#101c36] border border-cyan-400/30 text-center text-[10px] font-bold text-cyan-200 truncate"
                >
                  En attente du créateur...
                </div>
              )}
            </div>
          </div>

          {/* Right: Unlimited Players Roster */}
          <div className="px-2.5 py-1.5 rounded-xl bg-[#0e1930] border border-white/12 flex flex-col">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] font-black uppercase tracking-wider text-slate-300">
                Pilotes dans la salle
              </span>
              <span
                data-testid="room-player-count"
                className="text-[10px] font-black text-cyan-300 tabular-nums"
              >
                {room.players.length} {room.players.length > 1 ? 'joueurs' : 'joueur'} · Illimité (∞)
              </span>
            </div>

            <div className="flex flex-col gap-1 max-h-[108px] overflow-y-auto pr-0.5">
              {room.players.map((p, idx) => {
                const isMe = p.id === clientId;
                const flag = FLAG_OPTIONS.find((f) => f.id === p.appearance.flagId) ?? FLAG_OPTIONS[0];
                const cssColor = `#${p.appearance.colorHex.toString(16).padStart(6, '0')}`;
                return (
                  <div
                    key={p.id}
                    data-testid={`room-player-row-${idx}`}
                    className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg border ${
                      isMe
                        ? 'bg-cyan-500/15 border-cyan-400/50'
                        : 'bg-white/5 border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-white/40 shrink-0"
                        style={{ backgroundColor: cssColor }}
                      />
                      <span
                        className="w-3 h-2 rounded-xs shrink-0 border border-white/25"
                        style={{
                          background: `linear-gradient(90deg, ${flag.colors[0]} 33%, ${flag.colors[1]} 33% 66%, ${flag.colors[2]} 66%)`,
                        }}
                      />
                      <span className="text-[11px] font-extrabold text-white truncate">
                        {p.appearance.username}
                      </span>
                      {isMe && (
                        <span className="text-[8px] font-black uppercase text-cyan-300 shrink-0">
                          (Vous)
                        </span>
                      )}
                    </div>

                    {p.isHost && (
                      <span className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/45 text-[8px] font-black uppercase text-amber-300 shrink-0">
                        <Crown className="w-2.5 h-2.5" />
                        <span>Créateur</span>
                      </span>
                    )}
                  </div>
                );
              })}

              <div className="px-2 py-1 rounded-lg border border-dashed border-cyan-400/20 text-[9px] text-slate-400 text-center">
                Places illimitées (∞) · Partagez le code <strong className="text-amber-300">{room.code}</strong>
              </div>
            </div>
          </div>

          {/* Full-width 12-Route Selector inside Room (Host chooses, guests see locked choice) */}
          <div className="col-span-2 px-2 py-1.5 rounded-xl bg-[#0e1930] border border-cyan-400/25">
            <div className="flex items-center justify-between mb-1">
              <span className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-cyan-300 truncate">
                <MapPin className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">
                  Route de la course : {routes[room.trackIndex]?.country ?? 'Sahara'}
                </span>
              </span>
              <span className="text-[9px] font-bold text-slate-400 shrink-0">
                {isHost ? 'Choix du créateur' : 'Fixée par le créateur'}
              </span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {routes.map((route) => {
                const active = room.trackIndex === route.index;
                const flag = FLAG_OPTIONS.find((f) => f.id === route.flagId) ?? FLAG_OPTIONS[0];
                return (
                  <button
                    key={route.id}
                    type="button"
                    disabled={!isHost}
                    data-testid={`lobby-track-${route.index}`}
                    onClick={() => isHost && onSetTrack(route.index)}
                    title={`${route.country} — ${route.circuitName}`}
                    className={`px-1.5 py-0.5 rounded-lg border text-left flex items-center gap-1 min-w-0 transition-all ${
                      active
                        ? 'bg-cyan-500/25 border-cyan-300 text-white shadow-[0_0_8px_rgba(34,211,238,0.28)]'
                        : 'bg-white/5 border-white/10 text-slate-300'
                    } ${isHost ? 'cursor-pointer hover:bg-white/15' : 'cursor-default opacity-75'}`}
                  >
                    <span
                      className="w-2.5 h-2 rounded-xs shrink-0 border border-white/25"
                      style={{
                        background: `linear-gradient(90deg, ${flag.colors[0]} 33%, ${flag.colors[1]} 33% 66%, ${flag.colors[2]} 66%)`,
                      }}
                    />
                    <span className="text-[9px] font-bold truncate">{route.country.split('·')[0].trim()}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
