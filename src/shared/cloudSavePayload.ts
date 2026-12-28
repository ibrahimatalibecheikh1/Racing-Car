import { getTotalStars, sanitizeProfile, type PlayerProfile } from '../game/profile';
import { TROPHY_CATALOG } from '../game/trophies';
import { computeLeaderboardScore, computeOnlinePoints } from './leaderboardTypes';

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeLevelStarsMap(
  raw: Record<number, number> | undefined
): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  const keys = Object.keys(raw).sort((a, b) => Number(a) - Number(b));
  let count = 0;
  for (const key of keys) {
    if (count >= 500) break;
    const lvl = Number(key);
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 999_999) continue;
    const val = (raw as Record<string, unknown>)[key];
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    const stars = Math.max(0, Math.min(3, Math.floor(val)));
    if (stars > 0) {
      out[String(lvl)] = stars;
      count++;
    }
  }
  return out;
}

export function sanitizeIdList(arr: string[] | undefined, maxItems: number): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  for (const item of arr) {
    if (out.length >= maxItems) break;
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 48);
    if (trimmed.length > 0) out.push(trimmed);
  }
  return out;
}

export function buildSavePayload(uid: string, profile: PlayerProfile, bestTimeMs: number | null) {
  const clean = sanitizeProfile(profile);
  const safeUsername = clean.username.trim().slice(0, 16);
  const safeBestTime =
    bestTimeMs !== null && Number.isFinite(bestTimeMs) && bestTimeMs > 0
      ? clampInt(bestTimeMs, 0, 86_400_000)
      : 0;
  const safeFlag = (clean.flagId || 'sn').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'sn';
  const safeCarId = (clean.equippedCarId || 'veloce-gt').slice(0, 32) || 'veloce-gt';

  return {
    ownerId: uid,
    username: safeUsername.length >= 2 ? safeUsername : 'PILOTE_2027',
    coins: clampInt(clean.coins, 0, 9_999_999),
    diamonds: clampInt(clean.diamonds, 0, 999_999),
    exp: clampInt(clean.exp, 0, 999_999_999),
    driverLevel: clampInt(clean.driverLevel, 1, 9_999),
    currentLevel: clampInt(clean.currentLevel, 1, 999_999),
    highestLevel: clampInt(clean.highestLevel, 1, 999_999),
    equippedCarId: safeCarId,
    equippedCharacterId: (clean.equippedCharacterId ?? '').slice(0, 32),
    ownedCarIds: sanitizeIdList(clean.ownedCarIds, 24),
    ownedCharacterIds: sanitizeIdList(clean.ownedCharacterIds, 24),
    unlockedTrophyIds: sanitizeIdList(clean.unlockedTrophyIds, 64),
    completedChallenges: sanitizeIdList(clean.completedChallenges, 32),
    carColorHex: clampInt(clean.carColorHex, 0, 0xffffff),
    accentColorHex: clampInt(clean.accentColorHex, 0, 0xffffff),
    rimStyle: clean.rimStyle,
    flagId: safeFlag,
    customText: clean.customText.slice(0, 16),
    customTextColor: /^#[0-9a-fA-F]{6}$/.test(clean.customTextColor)
      ? clean.customTextColor
      : '#ffffff',
    upgrades: {
      engine: clampInt(clean.upgrades.engine, 1, 5),
      accel: clampInt(clean.upgrades.accel, 1, 5),
      nitro: clampInt(clean.upgrades.nitro, 1, 5),
      bombs: clampInt(clean.upgrades.bombs, 1, 5),
    },
    levelStars: sanitizeLevelStarsMap(clean.levelStars),
    stats: {
      racesCompleted: clampInt(clean.stats.racesCompleted, 0, 999_999),
      soloWins: clampInt(clean.stats.soloWins, 0, 999_999),
      podiums: clampInt(clean.stats.podiums, 0, 999_999),
      onlineRaces: clampInt(clean.stats.onlineRaces, 0, 999_999),
      onlineWins: clampInt(clean.stats.onlineWins, 0, 999_999),
      totalOvertakes: clampInt(clean.stats.totalOvertakes, 0, 9_999_999),
      totalCoinsCollected: clampInt(clean.stats.totalCoinsCollected, 0, 99_999_999),
      bestTopSpeedKmh: clampInt(clean.stats.bestTopSpeedKmh, 0, 999),
      flightsCompleted: clampInt(clean.stats.flightsCompleted, 0, 999_999),
      timeTrialsPassed: clampInt(clean.stats.timeTrialsPassed, 0, 999_999),
    },
    bestTimeMs: safeBestTime,
  };
}

export function buildLeaderboardPayload(
  uid: string,
  profile: PlayerProfile,
  bestTimeMs: number | null
) {
  const clean = sanitizeProfile(profile);
  const totalTrophies = TROPHY_CATALOG.length;
  const trophiesCount = clampInt(clean.unlockedTrophyIds.length, 0, totalTrophies);
  const totalStars = clampInt(getTotalStars(clean.levelStars), 0, 999_999);
  const onlineWins = clampInt(clean.stats.onlineWins, 0, 999_999);
  const onlineRaces = clampInt(Math.max(onlineWins, clean.stats.onlineRaces), onlineWins, 999_999);
  const onlinePoints = computeOnlinePoints(onlineWins, onlineRaces);
  const safeBestTime =
    bestTimeMs !== null && Number.isFinite(bestTimeMs) && bestTimeMs > 0
      ? clampInt(bestTimeMs, 1000, 86_400_000)
      : 0;
  const score = computeLeaderboardScore({
    trophiesCount,
    highestLevel: clean.highestLevel,
    driverLevel: clean.driverLevel,
    totalStars,
    onlineWins,
    onlineRaces,
    bestTimeMs: safeBestTime > 0 ? safeBestTime : null,
  });
  const safeUsername = clean.username.trim().slice(0, 16);
  const safeFlag = (clean.flagId || 'sn').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 12) || 'sn';

  return {
    ownerId: uid,
    isPublic: true,
    username: safeUsername.length >= 2 ? safeUsername : 'PILOTE_2027',
    flagId: safeFlag,
    trophiesCount,
    totalTrophies,
    bestTimeMs: safeBestTime,
    currentLevel: clampInt(clean.currentLevel, 1, 999_999),
    highestLevel: clampInt(clean.highestLevel, 1, 999_999),
    driverLevel: clampInt(clean.driverLevel, 1, 9_999),
    totalStars,
    coins: clampInt(clean.coins, 0, 9_999_999),
    onlineWins,
    onlineRaces,
    onlinePoints,
    score: clampInt(score, 0, 999_999_999),
  };
}

/**
 * Deterministic fingerprint of a player's cloud-synced state so real-time
 * auto-save skips no-op writes and never echoes back remote snapshots.
 */
export function computeSaveFingerprint(
  profile: PlayerProfile,
  bestTimeMs: number | null
): string {
  const payload = buildSavePayload('fp', profile, bestTimeMs);
  return JSON.stringify({
    ...payload,
    ownedCarIds: [...payload.ownedCarIds].sort(),
    ownedCharacterIds: [...payload.ownedCharacterIds].sort(),
    unlockedTrophyIds: [...payload.unlockedTrophyIds].sort(),
    completedChallenges: [...payload.completedChallenges].sort(),
  });
}

/**
 * Picks whether an incoming remote snapshot should overwrite the local save.
 * Returns true if the remote snapshot represents strictly more progress.
 */
export function shouldApplyRemoteCloudSave(
  local: { profile: PlayerProfile; bestTimeMs: number | null },
  remote: { profile: PlayerProfile; bestTimeMs: number | null }
): boolean {
  const lp = local.profile;
  const rp = remote.profile;
  const localProgress =
    lp.exp * 2 +
    lp.coins +
    lp.diamonds * 20 +
    getTotalStars(lp.levelStars) * 500 +
    lp.unlockedTrophyIds.length * 400 +
    lp.stats.onlineRaces * 300;
  const remoteProgress =
    rp.exp * 2 +
    rp.coins +
    rp.diamonds * 20 +
    getTotalStars(rp.levelStars) * 500 +
    rp.unlockedTrophyIds.length * 400 +
    rp.stats.onlineRaces * 300;

  if (remoteProgress !== localProgress) {
    return remoteProgress > localProgress;
  }
  const lb = local.bestTimeMs;
  const rb = remote.bestTimeMs;
  if (rb !== null && (lb === null || rb < lb)) {
    return true;
  }
  return false;
}
