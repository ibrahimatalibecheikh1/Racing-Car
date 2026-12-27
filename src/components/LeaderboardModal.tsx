import { useEffect, useMemo, useState } from 'react';
import {
  X,
  Trophy,
  Timer,
  Users,
  Award,
  RefreshCw,
  Cloud,
  CheckCircle2,
} from 'lucide-react';
import { formatRaceTime } from '../game/raceEngine';
import { getFlagSpec } from '../game/profile';
import {
  sortLeaderboardEntries,
  type LeaderboardEntry,
  type LeaderboardSortKey,
} from '../shared/leaderboardTypes';

interface LeaderboardModalProps {
  open: boolean;
  entries: LeaderboardEntry[];
  currentUserId: string;
  loading: boolean;
  cloudConnected: boolean;
  onRefresh: () => void;
  onOpenCloudSave: () => void;
  onClose: () => void;
}

const SORT_TABS: Array<{ key: LeaderboardSortKey; label: string; Icon: typeof Trophy }> = [
  { key: 'overall', label: 'Général', Icon: Award },
  { key: 'online', label: 'En ligne', Icon: Users },
  { key: 'time', label: 'Chrono', Icon: Timer },
  { key: 'trophies', label: 'Succès', Icon: Trophy },
];

export function LeaderboardModal({
  open,
  entries,
  currentUserId,
  loading,
  cloudConnected,
  onRefresh,
  onOpenCloudSave,
  onClose,
}: LeaderboardModalProps) {
  const [sortBy, setSortBy] = useState<LeaderboardSortKey>('overall');

  const sorted = useMemo(() => sortLeaderboardEntries(entries, sortBy), [entries, sortBy]);
  const myRank = useMemo(() => {
    const idx = sorted.findIndex((e) => e.id === currentUserId);
    return idx >= 0 ? idx + 1 : null;
  }, [sorted, currentUserId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid="leaderboard-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-modal-title"
      className="absolute inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/82 pointer-events-auto"
    >
      <div className="w-full max-w-[760px] h-full max-h-[360px] rounded-2xl border border-cyan-400/50 bg-[#091224] text-slate-100 shadow-2xl flex flex-col overflow-hidden animate-modal-in">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#0c1830] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="leaderboard-modal-title"
                className="text-sm font-black italic uppercase tracking-wider text-white truncate"
              >
                Classement des Pilotes
              </h2>
              <p className="text-[9.5px] text-slate-300 truncate">
                {sorted.length} pilote{sorted.length > 1 ? 's' : ''} classé{sorted.length > 1 ? 's' : ''}
                {myRank !== null ? ` · Votre rang : #${myRank}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Actualiser le classement"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[10px] font-bold text-slate-200 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Actualiser</span>
            </button>
            <button
              type="button"
              onClick={onOpenCloudSave}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-black cursor-pointer ${
                cloudConnected
                  ? 'bg-emerald-500/20 border-emerald-400/55 text-emerald-200'
                  : 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/25'
              }`}
            >
              {cloudConnected ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              )}
              <span>Google</span>
            </button>
            <button
              type="button"
              data-testid="leaderboard-close-btn"
              onClick={onClose}
              aria-label="Fermer le classement"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sort Tabs */}
        <div className="grid grid-cols-4 gap-1.5 px-3 py-1.5 border-b border-white/10 bg-[#0a1428] shrink-0">
          {SORT_TABS.map(({ key, label, Icon }) => {
            const active = sortBy === key;
            return (
              <button
                key={key}
                type="button"
                data-testid={`leaderboard-tab-${key}`}
                onClick={() => setSortBy(key)}
                className={`flex items-center justify-center gap-1 py-1 rounded-lg border text-[10px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                  active
                    ? 'bg-cyan-500/25 border-cyan-400 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Table Header */}
        <div className="grid grid-cols-[36px_1.5fr_0.7fr_0.9fr_0.9fr_0.9fr_0.8fr] gap-1 px-3 py-1 bg-[#0d1930] border-b border-white/10 text-[9px] font-black uppercase tracking-wider text-slate-400 shrink-0">
          <span>#</span>
          <span>Pilote</span>
          <span className="text-center">Succès</span>
          <span className="text-center">Chrono</span>
          <span className="text-center">Niveau</span>
          <span className="text-center">En ligne</span>
          <span className="text-right">Score</span>
        </div>

        {/* Scrollable Rows */}
        <div className="flex-1 min-h-0 overflow-y-auto px-2.5 py-1.5 flex flex-col gap-1">
          {sorted.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4 gap-1.5 text-slate-300">
              <Trophy className="w-7 h-7 text-amber-300/60" />
              <div className="text-xs font-bold">
                {loading ? 'Chargement du classement…' : 'Aucun joueur enregistré pour le moment.'}
              </div>
              <div className="text-[10px] text-slate-400">
                Connectez votre compte Google ou terminez une course pour apparaître ici.
              </div>
            </div>
          ) : (
            sorted.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = entry.id === currentUserId;
              const flag = getFlagSpec(entry.flagId);
              return (
                <div
                  key={`${entry.id}_${idx}`}
                  data-testid={isMe ? 'leaderboard-self-row' : undefined}
                  className={`grid grid-cols-[36px_1.5fr_0.7fr_0.9fr_0.9fr_0.9fr_0.8fr] gap-1 items-center px-2 py-1.5 rounded-lg border text-[10.5px] ${
                    isMe
                      ? 'bg-cyan-500/20 border-cyan-400/70 text-white'
                      : rank === 1
                      ? 'bg-amber-500/12 border-amber-400/45 text-white'
                      : 'bg-white/5 border-white/10 text-slate-200'
                  }`}
                >
                  <span
                    className={`font-black italic tabular-nums ${
                      rank === 1
                        ? 'text-amber-300'
                        : rank === 2
                        ? 'text-slate-200'
                        : rank === 3
                        ? 'text-orange-300'
                        : 'text-slate-400'
                    }`}
                  >
                    #{rank}
                  </span>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-1 py-0.5 rounded bg-slate-900 border border-white/15 text-[8px] font-black text-cyan-300 shrink-0">
                      {flag.shortCode}
                    </span>
                    <span className="font-extrabold truncate">{entry.username}</span>
                    {isMe && (
                      <span className="px-1 py-0.5 rounded bg-cyan-400 text-slate-950 text-[8px] font-black shrink-0">
                        VOUS
                      </span>
                    )}
                  </div>

                  <span className="text-center font-bold text-amber-300 tabular-nums">
                    {entry.trophiesCount}/{entry.totalTrophies}
                  </span>

                  <span className="text-center font-bold text-cyan-200 tabular-nums">
                    {entry.bestTimeMs ? formatRaceTime(entry.bestTimeMs) : '—'}
                  </span>

                  <span className="text-center font-bold text-emerald-300 tabular-nums">
                    N.{entry.driverLevel} · C.{entry.highestLevel}
                  </span>

                  <span className="text-center font-bold text-slate-200 tabular-nums">
                    {entry.onlineWins}V / {entry.onlineRaces}C
                  </span>

                  <span className="text-right font-black text-amber-200 tabular-nums">
                    {entry.score.toLocaleString('fr-FR')}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
