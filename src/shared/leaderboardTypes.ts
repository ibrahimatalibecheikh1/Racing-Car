export type LeaderboardSortKey = 'overall' | 'online' | 'time' | 'trophies';

export interface LeaderboardEntry {
  id: string;
  username: string;
  flagId: string;
  trophiesCount: number;
  totalTrophies: number;
  bestTimeMs: number | null;
  currentLevel: number;
  highestLevel: number;
  driverLevel: number;
  totalStars: number;
  coins: number;
  onlineWins: number;
  onlineRaces: number;
  onlinePoints: number;
  score: number;
  source?: 'cloud' | 'server' | 'local';
  updatedAtMs: number;
}

export function computeOnlinePoints(onlineWins: number, onlineRaces: number): number {
  const wins = Math.max(0, Math.floor(onlineWins));
  const races = Math.max(wins, Math.floor(onlineRaces));
  const losses = Math.max(0, races - wins);
  return wins * 100 + losses * 20;
}

export function computeLeaderboardScore(entry: {
  trophiesCount: number;
  highestLevel: number;
  driverLevel: number;
  totalStars: number;
  onlineWins: number;
  onlineRaces: number;
  bestTimeMs: number | null;
}): number {
  const onlinePts = computeOnlinePoints(entry.onlineWins, entry.onlineRaces);
  const timeBonus =
    entry.bestTimeMs !== null && entry.bestTimeMs > 0
      ? Math.max(0, Math.round((120_000 - Math.min(120_000, entry.bestTimeMs)) / 25))
      : 0;
  return (
    entry.trophiesCount * 250 +
    entry.totalStars * 60 +
    entry.highestLevel * 80 +
    entry.driverLevel * 90 +
    onlinePts * 2 +
    timeBonus
  );
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeLeaderboardEntry(
  raw: Partial<LeaderboardEntry> | null | undefined,
  fallbackId = 'local_player',
  nowMs: number = Date.now()
): LeaderboardEntry | null {
  if (!raw || typeof raw !== 'object') return null;

  const idRaw = typeof raw.id === 'string' ? raw.id : fallbackId;
  const id = idRaw.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 128) || fallbackId;

  const nameRaw = typeof raw.username === 'string' ? raw.username : '';
  const username =
    nameRaw.replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().slice(0, 16).toUpperCase() || 'PILOTE_2027';
  const safeUsername = username.length >= 2 ? username : 'PILOTE_2027';

  const flagId =
    typeof raw.flagId === 'string'
      ? raw.flagId.replace(/[^a-z0-9_-]/gi, '').slice(0, 12) || 'sn'
      : 'sn';

  const totalTrophies = clampInt(raw.totalTrophies, 1, 100, 14);
  const trophiesCount = clampInt(raw.trophiesCount, 0, totalTrophies, 0);
  const highestLevel = clampInt(raw.highestLevel, 1, 999_999, 1);
  const currentLevel = clampInt(raw.currentLevel, 1, highestLevel, 1);
  const driverLevel = clampInt(raw.driverLevel, 1, 9_999, 1);
  const totalStars = clampInt(raw.totalStars, 0, 999_999, 0);
  const coins = clampInt(raw.coins, 0, 9_999_999, 0);
  const onlineWins = clampInt(raw.onlineWins, 0, 999_999, 0);
  const onlineRaces = clampInt(raw.onlineRaces, onlineWins, 999_999, onlineWins);
  const onlinePoints = computeOnlinePoints(onlineWins, onlineRaces);

  const bestTimeMs =
    typeof raw.bestTimeMs === 'number' && Number.isFinite(raw.bestTimeMs) && raw.bestTimeMs > 0
      ? Math.max(1000, Math.min(86_400_000, Math.round(raw.bestTimeMs)))
      : null;

  const score = computeLeaderboardScore({
    trophiesCount,
    highestLevel,
    driverLevel,
    totalStars,
    onlineWins,
    onlineRaces,
    bestTimeMs,
  });

  const source =
    raw.source === 'cloud' || raw.source === 'server' || raw.source === 'local'
      ? raw.source
      : 'server';

  return {
    id,
    username: safeUsername,
    flagId,
    trophiesCount,
    totalTrophies,
    bestTimeMs,
    currentLevel,
    highestLevel,
    driverLevel,
    totalStars,
    coins,
    onlineWins,
    onlineRaces,
    onlinePoints,
    score,
    source,
    updatedAtMs:
      typeof raw.updatedAtMs === 'number' && Number.isFinite(raw.updatedAtMs)
        ? Math.round(raw.updatedAtMs)
        : nowMs,
  };
}

export function sortLeaderboardEntries(
  entries: readonly LeaderboardEntry[],
  sortBy: LeaderboardSortKey = 'overall'
): LeaderboardEntry[] {
  const copy = [...entries];
  copy.sort((a, b) => {
    if (sortBy === 'online') {
      if (b.onlinePoints !== a.onlinePoints) return b.onlinePoints - a.onlinePoints;
      if (b.onlineWins !== a.onlineWins) return b.onlineWins - a.onlineWins;
      return b.score - a.score;
    }
    if (sortBy === 'time') {
      const aHas = a.bestTimeMs !== null && a.bestTimeMs > 0;
      const bHas = b.bestTimeMs !== null && b.bestTimeMs > 0;
      if (aHas && bHas && a.bestTimeMs !== b.bestTimeMs) {
        return (a.bestTimeMs as number) - (b.bestTimeMs as number);
      }
      if (aHas !== bHas) return aHas ? -1 : 1;
      return b.score - a.score;
    }
    if (sortBy === 'trophies') {
      if (b.trophiesCount !== a.trophiesCount) return b.trophiesCount - a.trophiesCount;
      if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
      return b.score - a.score;
    }
    if (b.score !== a.score) return b.score - a.score;
    if (b.onlineWins !== a.onlineWins) return b.onlineWins - a.onlineWins;
    return b.updatedAtMs - a.updatedAtMs;
  });
  return copy;
}

export function mergeLeaderboardLists(
  primary: readonly LeaderboardEntry[],
  secondary: readonly LeaderboardEntry[]
): LeaderboardEntry[] {
  const byKey = new Map<string, LeaderboardEntry>();
  for (const entry of [...secondary, ...primary]) {
    const key = entry.id || entry.username;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, entry);
      continue;
    }
    // Keep entry with higher score or newer update timestamp
    if (
      entry.score > existing.score ||
      (entry.score === existing.score && entry.updatedAtMs >= existing.updatedAtMs)
    ) {
      byKey.set(key, entry);
    }
  }
  return Array.from(byKey.values());
}
