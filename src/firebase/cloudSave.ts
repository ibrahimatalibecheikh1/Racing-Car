import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { sanitizeProfile, type PlayerProfile } from '../game/profile';
import {
  sanitizeLeaderboardEntry,
  type LeaderboardEntry,
} from '../shared/leaderboardTypes';
import {
  buildLeaderboardPayload,
  buildSavePayload,
  computeSaveFingerprint,
  shouldApplyRemoteCloudSave,
} from '../shared/cloudSavePayload';
import { OperationType, auth, db, handleFirestoreError } from './firebase';

export { buildLeaderboardPayload, buildSavePayload, computeSaveFingerprint, shouldApplyRemoteCloudSave };

const SAVES_COLLECTION = 'saves';
const LEADERBOARD_COLLECTION = 'leaderboard';

// Serializes cloud writes per UID within a tab so rapid sign-in + auto-save never collide
const saveLocks = new Map<string, Promise<unknown>>();

function withSaveLock<T>(uid: string, task: () => Promise<T>): Promise<T> {
  const previous = saveLocks.get(uid) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  const tracked = next.finally(() => {
    if (saveLocks.get(uid) === tracked) {
      saveLocks.delete(uid);
    }
  });
  saveLocks.set(uid, tracked);
  return next;
}

export interface LoadedCloudSave {
  profile: PlayerProfile;
  bestTimeMs: number | null;
  updatedAtMs: number;
}

function parseLoadedCloudSave(data: DocumentData): LoadedCloudSave {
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
}

function summarizeSavePayload(payload: ReturnType<typeof buildSavePayload>, uid: string) {
  const expectedTopKeys = [
    'ownerId', 'username', 'coins', 'diamonds', 'exp', 'driverLevel',
    'currentLevel', 'highestLevel', 'equippedCarId', 'equippedCharacterId',
    'ownedCarIds', 'ownedCharacterIds', 'unlockedTrophyIds', 'completedChallenges',
    'carColorHex', 'accentColorHex', 'rimStyle', 'flagId', 'customText',
    'customTextColor', 'upgrades', 'levelStars', 'stats', 'bestTimeMs',
  ];
  const actualKeys = Object.keys(payload);
  const missingKeys = expectedTopKeys.filter((k) => !actualKeys.includes(k));
  const extraKeys = actualKeys.filter((k) => !expectedTopKeys.includes(k));
  const badUpgradeKeys = Object.entries(payload.upgrades)
    .filter(([, v]) => typeof v !== 'number' || !Number.isFinite(v) || v < 1 || v > 5)
    .map(([k]) => k);
  const badStatEntries = Object.entries(payload.stats)
    .filter(([, v]) => typeof v !== 'number' || !Number.isFinite(v) || v < 0);
  const badListNames = (
    [
      ['ownedCarIds', payload.ownedCarIds, 24],
      ['ownedCharacterIds', payload.ownedCharacterIds, 24],
      ['unlockedTrophyIds', payload.unlockedTrophyIds, 64],
      ['completedChallenges', payload.completedChallenges, 32],
    ] as const
  )
    .filter(([, arr, max]) => !Array.isArray(arr) || arr.length > max || (arr.length > 0 && (typeof arr[0] !== 'string' || arr[0].length > 48)))
    .map(([name]) => name);
  return {
    ownerMatchesUid: payload.ownerId === uid,
    uidValid: /^[a-zA-Z0-9_-]{1,128}$/.test(uid),
    keyCount: actualKeys.length,
    missingKeys,
    extraKeys,
    badUpgradeKeys,
    badStatEntries,
    badListNames,
    usernameLen: payload.username.length,
    carIdLen: payload.equippedCarId.length,
    charIdLen: payload.equippedCharacterId.length,
    flagLen: payload.flagId.length,
    customTextLen: payload.customText.length,
    colorValid: /^#[0-9a-fA-F]{6}$/.test(payload.customTextColor),
    rimStyle: payload.rimStyle,
    carColorHex: payload.carColorHex,
    accentColorHex: payload.accentColorHex,
    levelStarsCount: Object.keys(payload.levelStars).length,
    stats: payload.stats,
    upgrades: payload.upgrades,
    bestTimeMs: payload.bestTimeMs,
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

  return withSaveLock(uid, async () => {
    // 1. Atomically create or update private cloud profile backup
    const savePath = `${SAVES_COLLECTION}/${uid}`;
    const saveRef = doc(db, SAVES_COLLECTION, uid);
    const payload = buildSavePayload(uid, profile, bestTimeMs);
    let saveOp: OperationType = OperationType.GET;
    try {
      await runTransaction(db, async (tx) => {
        saveOp = OperationType.GET;
        const existing = await tx.get(saveRef);
        if (existing.exists()) {
          saveOp = OperationType.UPDATE;
          const { ownerId: _owner, ...updatable } = payload;
          tx.update(saveRef, {
            ...updatable,
            updatedAt: serverTimestamp(),
          });
        } else {
          saveOp = OperationType.CREATE;
          tx.set(saveRef, {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (error) {
      let emailVerifiedClaim: unknown = null;
      try {
        const tokenRes = await user.getIdTokenResult();
        emailVerifiedClaim = tokenRes.claims.email_verified ?? null;
      } catch {
        // ignore token diagnostic failure
      }
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : null;
      handleFirestoreError(error, saveOp, savePath, {
        code,
        emailVerifiedClaim,
        payloadCheck: summarizeSavePayload(payload, uid),
      });
    }

    // 2. Atomically create or update public non-PII leaderboard entry
    const lbPath = `${LEADERBOARD_COLLECTION}/${uid}`;
    const lbRef = doc(db, LEADERBOARD_COLLECTION, uid);
    const lbPayload = buildLeaderboardPayload(uid, profile, bestTimeMs);
    let lbOp: OperationType = OperationType.GET;
    try {
      await runTransaction(db, async (tx) => {
        lbOp = OperationType.GET;
        const existingLb = await tx.get(lbRef);
        if (existingLb.exists()) {
          lbOp = OperationType.UPDATE;
          const { ownerId: _owner, isPublic: _pub, ...updatable } = lbPayload;
          tx.update(lbRef, {
            ...updatable,
            updatedAt: serverTimestamp(),
          });
        } else {
          lbOp = OperationType.CREATE;
          tx.set(lbRef, {
            ...lbPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error
          ? String((error as { code: unknown }).code)
          : null;
      handleFirestoreError(error, lbOp, lbPath, { code });
    }

    return true;
  });
}

export async function loadProfileFromCloud(): Promise<LoadedCloudSave | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  const uid = user.uid;
  const savePath = `${SAVES_COLLECTION}/${uid}`;

  try {
    const snap = await getDoc(doc(db, SAVES_COLLECTION, uid));
    if (!snap.exists()) return null;
    return parseLoadedCloudSave(snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, savePath);
  }
}

/**
 * Real-time listener on the signed-in user's private save document.
 * Ignores local pending-write echoes and unverified cached misses to avoid feedback loops and create races.
 */
export function subscribeToCloudSave(
  uid: string,
  onRemoteUpdate: (saved: LoadedCloudSave | null) => void,
  onListenerError?: (err: unknown) => void
): () => void {
  const savePath = `${SAVES_COLLECTION}/${uid}`;
  const saveRef = doc(db, SAVES_COLLECTION, uid);
  return onSnapshot(
    saveRef,
    (snap) => {
      if (snap.metadata.hasPendingWrites) return;
      if (!snap.exists()) {
        if (snap.metadata.fromCache) return;
        onRemoteUpdate(null);
        return;
      }
      onRemoteUpdate(parseLoadedCloudSave(snap.data()));
    },
    (error) => {
      if (onListenerError) onListenerError(error);
      try {
        handleFirestoreError(error, OperationType.GET, savePath);
      } catch {
        // Error already logged with full FirestoreErrorInfo context
      }
    }
  );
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
