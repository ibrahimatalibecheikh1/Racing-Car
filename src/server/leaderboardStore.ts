import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizeLeaderboardEntry,
  sortLeaderboardEntries,
  type LeaderboardEntry,
  type LeaderboardSortKey,
} from '../shared/leaderboardTypes.ts';

const MAX_STORED_ENTRIES = 200;

export class LeaderboardStore {
  private filePath: string;
  private entries = new Map<string, LeaderboardEntry>();

  constructor(dataDir: string = path.resolve(process.cwd(), 'data')) {
    this.filePath = path.join(dataDir, 'leaderboard.json');
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!fs.existsSync(this.filePath)) return;
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      for (const item of parsed) {
        const clean = sanitizeLeaderboardEntry(item, undefined);
        if (clean) this.entries.set(clean.id, { ...clean, source: 'server' });
      }
    } catch {
      // Ignore corrupt or missing file safely
    }
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const list = sortLeaderboardEntries(Array.from(this.entries.values()), 'overall').slice(
        0,
        MAX_STORED_ENTRIES
      );
      fs.writeFileSync(this.filePath, JSON.stringify(list, null, 2), 'utf8');
    } catch {
      // Keep running in memory if filesystem is read-only
    }
  }

  public upsert(raw: Partial<LeaderboardEntry>, nowMs: number = Date.now()): LeaderboardEntry | null {
    const clean = sanitizeLeaderboardEntry(
      { ...raw, source: 'server', updatedAtMs: nowMs },
      undefined,
      nowMs
    );
    if (!clean) return null;

    const existing = this.entries.get(clean.id);
    if (existing) {
      const mergedBestTime =
        existing.bestTimeMs !== null && clean.bestTimeMs !== null
          ? Math.min(existing.bestTimeMs, clean.bestTimeMs)
          : clean.bestTimeMs ?? existing.bestTimeMs;
      const merged = sanitizeLeaderboardEntry(
        {
          ...clean,
          bestTimeMs: mergedBestTime,
          trophiesCount: Math.max(existing.trophiesCount, clean.trophiesCount),
          highestLevel: Math.max(existing.highestLevel, clean.highestLevel),
          driverLevel: Math.max(existing.driverLevel, clean.driverLevel),
          totalStars: Math.max(existing.totalStars, clean.totalStars),
          onlineWins: Math.max(existing.onlineWins, clean.onlineWins),
          onlineRaces: Math.max(existing.onlineRaces, clean.onlineRaces),
          source: 'server',
          updatedAtMs: nowMs,
        },
        clean.id,
        nowMs
      );
      if (merged) {
        this.entries.set(merged.id, merged);
        this.saveToDisk();
        return merged;
      }
    }

    this.entries.set(clean.id, clean);
    if (this.entries.size > MAX_STORED_ENTRIES) {
      const kept = sortLeaderboardEntries(Array.from(this.entries.values()), 'overall').slice(
        0,
        MAX_STORED_ENTRIES
      );
      this.entries = new Map(kept.map((e) => [e.id, e]));
    }
    this.saveToDisk();
    return clean;
  }

  public list(sortBy: LeaderboardSortKey = 'overall', limitCount = 50): LeaderboardEntry[] {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limitCount)));
    return sortLeaderboardEntries(Array.from(this.entries.values()), sortBy).slice(0, safeLimit);
  }
}
