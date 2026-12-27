import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  getTotalStars,
  sanitizeProfile,
  type PlayerProfile,
} from '../game/profile';
import { TROPHY_CATALOG } from '../game/trophies';
import {
  computeLeaderboardScore,
  computeOnlinePoints,
  sanitizeLeaderboardEntry,
  type LeaderboardEntry,
} from '../shared/leaderboardTypes';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

const SAVES_COLLECTION = 'saves';
const LEADERBOARD_COLLECTION = 'leaderboard';

function clampInt(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

function sanitizeLevelStarsMap(raw: Record<number, number> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  let count = 0;
  for (const [key, val] of Object.entries(raw)) {
    if (count >= 500) break;
    const lvl = Number(key);
    if (!Number.isInteger(lvl) || lvl < 1 || lvl > 999_999) continue;
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    const stars = Math.max(0, Math.min(3, Math.floor(val)));
    if (stars > 0) {
      out[String(lvl)] = stars;
      count++;
    }
  }
  return out;
}

function sanitizeIdList(arr: string[] | undefined, maxItems: number): string[] {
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

export async function saveProfileToCloud(
  profile: PlayerProfile,
  bestTimeMs: number | null
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  await user.getIdToken();
  const uid = user.uid;

  // 1. Save private cloud profile backup
  const savePath = `${SAVES_COLLECTION}/${uid}`;
  const saveRef = doc(db, SAVES_COLLECTION, uid);
  let saveExists = false;
  try {
    const existing = await getDoc(saveRef);
    saveExists = existing.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }

  const payload = buildSavePayload(uid, profile, bestTimeMs);
  if (saveExists) {
    try {
      const { ownerId: _owner, ...updatable } = payload;
      await updateDoc(saveRef, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, savePath);
    }
  } else {
    try {
      await setDoc(saveRef, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, savePath);
    }
  }

  // 2. Sync public non-PII leaderboard entry
  const lbPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  const lbRef = doc(db, LEADERBOARD_COLLECTION, uid);
  let lbExists = false;
  try {
    const existingLb = await getDoc(lbRef);
    lbExists = existingLb.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, lbPath);
  }

  const lbPayload = buildLeaderboardPayload(uid, profile, bestTimeMs);
  if (lbExists) {
    try {
      const { ownerId: _owner, isPublic: _pub, ...updatable } = lbPayload;
      await updateDoc(lbRef, {
        ...updatable,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, lbPath);
    }
  } else {
    try {
      await setDoc(lbRef, {
        ...lbPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, lbPath);
    }
  }

  return true;
}

export interface LoadedCloudSave {
  profile: PlayerProfile;
  bestTimeMs: number | null;
  updatedAtMs: number;
}

export async function loadProfileFromCloud(): Promise<LoadedCloudSave | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const uid = user.uid;
  const savePath = `${SAVES_COLLECTION}/${uid}`;

  try {
    const snap = await getDoc(doc(db, SAVES_COLLECTION, uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const profile = sanitizeProfile({
      username: data.username,
      coins: data.coins,
      diamonds: data.diamonds,
      exp: data.exp,
      driverLevel: data.driverLevel,
      currentLevel: data.currentLevel,
      highestLevel: data.highestLevel,
      equippedCarId: data.equippedCarId,
      equippedCharacterId: data.equippedCharacterId || null,
      ownedCarIds: Array.isArray(data.ownedCarIds) ? data.ownedCarIds : [],
      ownedCharacterIds: Array.isArray(data.ownedCharacterIds) ? data.ownedCharacterIds : [],
      unlockedTrophyIds: Array.isArray(data.unlockedTrophyIds) ? data.unlockedTrophyIds : [],
      completedChallenges: Array.isArray(data.completedChallenges) ? data.completedChallenges : [],
      carColorHex: data.carColorHex,
      accentColorHex: data.accentColorHex,
      rimStyle: data.rimStyle,
      flagId: data.flagId,
      customText: data.customText,
      customTextColor: data.customTextColor,
      upgrades: data.upgrades,
      levelStars: data.levelStars,
      stats: data.stats,
    });
    const bestTimeMs =
      typeof data.bestTimeMs === 'number' && data.bestTimeMs > 0
        ? Math.round(data.bestTimeMs)
        : null;
    const updatedAtMs =
      data.updatedAt && typeof data.updatedAt.toMillis === 'function'
        ? data.updatedAt.toMillis()
        : Date.now();
    return { profile, bestTimeMs, updatedAtMs };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

export async function fetchCloudLeaderboard(maxResults = 50): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, LEADERBOARD_COLLECTION),
      where('isPublic', '==', true),
      orderBy('score', 'desc'),
      limit(Math.max(1, Math.min(100, maxResults)))
    );
    const snap = await getDocs(q);
    const rows: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const entry = sanitizeLeaderboardEntry({
        id: docSnap.id,
        username: data.username,
        flagId: data.flagId,
        trophiesCount: data.trophiesCount,
        totalTrophies: data.totalTrophies,
        bestTimeMs: data.bestTimeMs > 0 ? data.bestTimeMs : null,
        currentLevel: data.currentLevel,
        highestLevel: data.highestLevel,
        driverLevel: data.driverLevel,
        totalStars: data.totalStars,
        coins: data.coins,
        onlineWins: data.onlineWins,
        onlineRaces: data.onlineRaces,
        onlinePoints: data.onlinePoints,
        score: data.score,
        source: 'cloud',
        updatedAtMs:
          data.updatedAt && typeof data.updatedAt.toMillis === 'function'
            ? data.updatedAt.toMillis()
            : Date.now(),
      });
      if (entry) rows.push(entry);
    });
    return rows;
  } catch {
    // Gracefully fall back to Express/local leaderboard if index or network unavailable
    return [];
  }
}
