import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MPS_TO_KMH,
  applyRemoteSpikeStruck,
  createInitialRaceState,
  finalizeOnlineRaceState,
  formatRaceTime,
  spawnRemoteOnlineSpike,
  stepRaceSimulation,
  stepTitleCruise,
  syncOnlineRemoteRacers,
  type GamePhase,
  type RaceSnapshot,
  type RaceWorldState,
} from './game/raceEngine';
import {
  TIME_TRIAL_CHALLENGES,
  buyOrEquipCar,
  buyOrEquipCharacter,
  computeDriverLevelFromExp,
  getTerrainForLevel,
  getTotalStars,
  isTerrainUnlocked,
  loadProfile,
  purchaseUpgrade,
  saveProfile,
  sellCar,
  type GameMode,
  type PlayerProfile,
  type RimStyle,
  type UpgradeKey,
} from './game/profile';
import {
  convertSpeed,
  getSensitivityMultiplier,
  loadSettings,
  saveSettings,
  type GameSettings,
} from './game/settings';
import { resolveActiveWeather } from './game/weather';
import { TRACK_LENGTH, getRoadZoneLabel } from './game/trackMath';
import { createSkywayScene, type DisplayRenderInfo, type SkywaySceneController } from './game/skywayScene';
import { DynamicSoundtrackEngine } from './audio/dynamicSoundtrack';
import { IntroSplash } from './components/IntroSplash';
import { TitleOverlay, type HubTab } from './components/TitleOverlay';
import { RaceHud, type HudDomRefs, type OnlineChatBubble } from './components/RaceHud';
import { StatusModal } from './components/StatusModal';
import { SettingsModal } from './components/SettingsModal';
import { TrophiesModal } from './components/TrophiesModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { GoogleSaveModal } from './components/GoogleSaveModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OnlineRaceClient, profileToAppearance } from './network/onlineClient';
import {
  TROPHY_CATALOG,
  evaluatePassiveTrophies,
  evaluateTrophiesAfterRace,
  type TrophySpec,
} from './game/trophies';
import {
  auth,
  loadRememberedGoogleAccounts,
  onAuthStateChanged,
  rememberGoogleAccount,
  removeRememberedGoogleAccount,
  signInWithGoogle,
  signOutGoogle,
  type RememberedGoogleAccount,
  type User,
} from './firebase/firebase';
import {
  computeSaveFingerprint,
  fetchCloudLeaderboard,
  loadProfileFromCloud,
  saveProfileToCloud,
  shouldApplyRemoteCloudSave,
  subscribeToCloudSave,
} from './firebase/cloudSave';
import {
  computeLeaderboardScore,
  computeOnlinePoints,
  mergeLeaderboardLists,
  sanitizeLeaderboardEntry,
  type LeaderboardEntry,
} from './shared/leaderboardTypes';
import type { RoomDurationMinutes, RoomStatePayload } from './shared/multiplayerTypes';
import { WifiOff, Home } from 'lucide-react';

const BEST_TIME_STORAGE_KEY = 'racing_car_2027_best_ms';

function readStoredBestTime(): number | null {
  try {
    const raw = localStorage.getItem(BEST_TIME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function saveStoredBestTime(ms: number): void {
  try {
    localStorage.setItem(BEST_TIME_STORAGE_KEY, String(ms));
  } catch {
    // ignore storage failures
  }
}

function lockLandscapeOrientation(): void {
  try {
    const orientation = (
      typeof screen !== 'undefined' ? screen.orientation : undefined
    ) as (ScreenOrientation & { lock?: (mode: string) => Promise<void> }) | undefined;
    orientation?.lock?.('landscape')?.catch(() => {});
  } catch {
    // ignore orientation lock errors
  }
  try {
    const legacyScreen = screen as Screen & {
      lockOrientation?: (orientation: string | string[]) => boolean;
      mozLockOrientation?: (orientation: string | string[]) => boolean;
      msLockOrientation?: (orientation: string | string[]) => boolean;
    };
    if (typeof legacyScreen.lockOrientation === 'function') {
      legacyScreen.lockOrientation('landscape');
    } else if (typeof legacyScreen.mozLockOrientation === 'function') {
      legacyScreen.mozLockOrientation('landscape');
    } else if (typeof legacyScreen.msLockOrientation === 'function') {
      legacyScreen.msLockOrientation('landscape');
    }
  } catch {
    // ignore legacy orientation lock errors
  }
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<SkywaySceneController | null>(null);
  const soundRef = useRef<DynamicSoundtrackEngine | null>(null);

  const initialBest = readStoredBestTime();
  const initialSettings = loadSettings();
  const initialProfile = loadProfile();

  const gameStateRef = useRef<RaceWorldState>(
    createInitialRaceState(initialBest, { profile: initialProfile })
  );
  const settingsRef = useRef<GameSettings>(initialSettings);
  const profileRef = useRef<PlayerProfile>(initialProfile);

  const keysHeldRef = useRef<Set<string>>(new Set());
  const steerAxisRef = useRef<number>(0);
  const sliderTargetRef = useRef<number | null>(null);
  const touchBoostRef = useRef<boolean>(false);
  const touchRunRef = useRef<boolean>(false);
  const dropSpikeRef = useRef<boolean>(false);
  const wakeLockRef = useRef<{ release: () => Promise<void>; released?: boolean } | null>(null);

  const hudRefs = useRef<HudDomRefs>({
    positionText: null,
    totalRacersText: null,
    timerText: null,
    speedText: null,
    coinsText: null,
    zoneLabelText: null,
    nitroBarFill: null,
    progressDot: null,
    draftBanner: null,
    shieldBanner: null,
    speedBanner: null,
    flightBanner: null,
    punctureBanner: null,
    spikeAmmoText: null,
    spikeBtn: null,
    countdownOverlay: null,
    countdownText: null,
  });

  const [phase, setPhase] = useState<GamePhase>('loading');
  const [activeMode, setActiveMode] = useState<GameMode>('solo');
  const [activeLevel, setActiveLevel] = useState<number>(initialProfile.currentLevel);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(TIME_TRIAL_CHALLENGES[0].id);
  const [activeHubTab, setActiveHubTab] = useState<HubTab>('race');
  const activeHubTabRef = useRef<HubTab>('race');
  const [turntableDeg, setTurntableDeg] = useState<number>(38);
  const [muted, setMuted] = useState(false);
  const [bestTimeMs, setBestTimeMs] = useState<number | null>(initialBest);
  const [finishSnapshot, setFinishSnapshot] = useState<RaceSnapshot | null>(null);
  const [newlyUnlockedTrophies, setNewlyUnlockedTrophies] = useState<TrophySpec[]>([]);
  const [trophiesOpen, setTrophiesOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardEntries, setLeaderboardEntries] = useState<LeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [cloudSaveOpen, setCloudSaveOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [rememberedAccounts, setRememberedAccounts] = useState<RememberedGoogleAccount[]>(() =>
    loadRememberedGoogleAccounts()
  );
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string | null>(null);
  const [onlineChatMessages, setOnlineChatMessages] = useState<OnlineChatBubble[]>([]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(initialSettings);
  const [renderInfo, setRenderInfo] = useState<DisplayRenderInfo | null>(null);
  const elapsedTotalSecRef = useRef(0);
  const [profile, setProfile] = useState<PlayerProfile>(initialProfile);
  const bestTimeMsRef = useRef<number | null>(initialBest);
  bestTimeMsRef.current = bestTimeMs;

  const onlineClientRef = useRef<OnlineRaceClient | null>(null);
  const [navigatorOnline, setNavigatorOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [internetLostModal, setInternetLostModal] = useState<boolean>(false);
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [onlineClientId, setOnlineClientId] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<RoomStatePayload | null>(null);
  const onlineRoomRef = useRef<RoomStatePayload | null>(null);
  onlineRoomRef.current = onlineRoom;
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [showOnlineHub, setShowOnlineHub] = useState(false);
  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [matchmakingWaitingCount, setMatchmakingWaitingCount] = useState(0);
  const showOnlineHubRef = useRef(false);
  showOnlineHubRef.current = showOnlineHub;

  const getLocalLeaderboardId = useCallback((): string => {
    if (googleUser?.uid) return googleUser.uid;
    try {
      const key = 'racing_car_2027_player_id';
      const existing = localStorage.getItem(key);
      if (existing) return existing;
      const created = `pil_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(key, created);
      return created;
    } catch {
      return 'local_player';
    }
  }, [googleUser]);

  const buildLocalLeaderboardEntry = useCallback(
    (p: PlayerProfile, bestMs: number | null): LeaderboardEntry => {
      const id = getLocalLeaderboardId();
      const totalStars = getTotalStars(p.levelStars);
      const onlineWins = p.stats.onlineWins;
      const onlineRaces = Math.max(onlineWins, p.stats.onlineRaces);
      const onlinePoints = computeOnlinePoints(onlineWins, onlineRaces);
      const score = computeLeaderboardScore({
        trophiesCount: p.unlockedTrophyIds.length,
        highestLevel: p.highestLevel,
        driverLevel: p.driverLevel,
        totalStars,
        onlineWins,
        onlineRaces,
        bestTimeMs: bestMs,
      });
      return {
        id,
        username: p.username,
        flagId: p.flagId,
        trophiesCount: p.unlockedTrophyIds.length,
        totalTrophies: TROPHY_CATALOG.length,
        bestTimeMs: bestMs,
        currentLevel: p.currentLevel,
        highestLevel: p.highestLevel,
        driverLevel: p.driverLevel,
        totalStars,
        coins: p.coins,
        onlineWins,
        onlineRaces,
        onlinePoints,
        score,
        source: googleUser?.uid ? 'cloud' : 'local',
        updatedAtMs: Date.now(),
      };
    },
    [getLocalLeaderboardId, googleUser]
  );

  const syncAndLoadLeaderboard = useCallback(
    async (profileOverride?: PlayerProfile, bestOverride?: number | null) => {
      setLeaderboardLoading(true);
      const localEntry = buildLocalLeaderboardEntry(
        profileOverride ?? profileRef.current,
        bestOverride !== undefined ? bestOverride : bestTimeMsRef.current
      );
      let serverEntries: LeaderboardEntry[] = [];
      let cloudEntries: LeaderboardEntry[] = [];
      try {
        const res = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(localEntry),
        });
        if (res.ok) {
          const data = (await res.json()) as { entries?: Partial<LeaderboardEntry>[] };
          if (Array.isArray(data.entries)) {
            serverEntries = data.entries
              .map((item) => sanitizeLeaderboardEntry(item, undefined))
              .filter((e): e is LeaderboardEntry => e !== null);
          }
        }
      } catch {
        // Offline or server unavailable
      }
      if (navigator.onLine) {
        cloudEntries = await fetchCloudLeaderboard(50);
      }
      const merged = mergeLeaderboardLists(
        mergeLeaderboardLists(cloudEntries, serverEntries),
        [localEntry]
      );
      setLeaderboardEntries(merged);
      setLeaderboardLoading(false);
    },
    [buildLocalLeaderboardEntry]
  );

  const cloudSyncRef = useRef<{
    timer: number | null;
    lastPushedFp: string;
    inFlight: boolean;
    signingIn: boolean;
    queued: { profile: PlayerProfile; bestTimeMs: number | null } | null;
  }>({
    timer: null,
    lastPushedFp: '',
    inFlight: false,
    signingIn: false,
    queued: null,
  });

  const formatSyncClock = () =>
    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

  const syncCloudSaveSilent = useCallback(
    async (nextProfile: PlayerProfile, nextBest: number | null, force = false) => {
      if (!auth.currentUser?.emailVerified) return;
      if (cloudSyncRef.current.timer !== null) {
        window.clearTimeout(cloudSyncRef.current.timer);
        cloudSyncRef.current.timer = null;
      }
      const fp = computeSaveFingerprint(nextProfile, nextBest);
      if (!force && fp === cloudSyncRef.current.lastPushedFp) return;

      if (cloudSyncRef.current.inFlight) {
        cloudSyncRef.current.queued = { profile: nextProfile, bestTimeMs: nextBest };
        return;
      }

      cloudSyncRef.current.inFlight = true;
      try {
        const ok = await saveProfileToCloud(nextProfile, nextBest);
        if (ok) {
          cloudSyncRef.current.lastPushedFp = fp;
          setLastSyncedLabel(formatSyncClock());
          setCloudError(null);
        }
      } catch {
        // Keep local save safe even if cloud sync fails temporarily
      } finally {
        cloudSyncRef.current.inFlight = false;
        const queued = cloudSyncRef.current.queued;
        cloudSyncRef.current.queued = null;
        if (queued && auth.currentUser?.emailVerified) {
          const queuedFp = computeSaveFingerprint(queued.profile, queued.bestTimeMs);
          if (queuedFp !== cloudSyncRef.current.lastPushedFp) {
            void syncCloudSaveSilent(queued.profile, queued.bestTimeMs);
          }
        }
      }
    },
    []
  );

  const scheduleAutoCloudSave = useCallback(
    (nextProfile: PlayerProfile, nextBest: number | null) => {
      if (!auth.currentUser?.emailVerified) return;
      const fp = computeSaveFingerprint(nextProfile, nextBest);
      if (fp === cloudSyncRef.current.lastPushedFp) return;
      if (cloudSyncRef.current.timer !== null) {
        window.clearTimeout(cloudSyncRef.current.timer);
      }
      cloudSyncRef.current.timer = window.setTimeout(() => {
        cloudSyncRef.current.timer = null;
        void syncCloudSaveSilent(profileRef.current, bestTimeMsRef.current);
      }, 1200);
    },
    [syncCloudSaveSilent]
  );

  useEffect(() => {
    let unsubSnapshot: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setGoogleUser(user);
      if (user?.email) {
        setRememberedAccounts(rememberGoogleAccount(user));
      }
      if (unsubSnapshot) {
        unsubSnapshot();
        unsubSnapshot = null;
      }
      if (cloudSyncRef.current.timer !== null) {
        window.clearTimeout(cloudSyncRef.current.timer);
        cloudSyncRef.current.timer = null;
      }
      cloudSyncRef.current.queued = null;

      if (!user || !user.emailVerified) {
        cloudSyncRef.current.lastPushedFp = '';
        return;
      }

      // Real-time cloud sync: listen for remote updates and keep local changes backed up automatically
      unsubSnapshot = subscribeToCloudSave(user.uid, (remote) => {
        // Never overwrite local unsaved edits or race with an active sign-in / save
        if (
          cloudSyncRef.current.signingIn ||
          cloudSyncRef.current.timer !== null ||
          cloudSyncRef.current.inFlight ||
          cloudSyncRef.current.queued !== null
        ) {
          return;
        }
        if (!remote) {
          // Brand new account with no remote save yet: push local progress immediately
          void syncCloudSaveSilent(profileRef.current, bestTimeMsRef.current, true);
          return;
        }
        const remoteFp = computeSaveFingerprint(remote.profile, remote.bestTimeMs);
        const localFp = computeSaveFingerprint(profileRef.current, bestTimeMsRef.current);
        if (remoteFp === localFp) {
          cloudSyncRef.current.lastPushedFp = remoteFp;
          setLastSyncedLabel(formatSyncClock());
          return;
        }
        if (
          shouldApplyRemoteCloudSave(
            { profile: profileRef.current, bestTimeMs: bestTimeMsRef.current },
            { profile: remote.profile, bestTimeMs: remote.bestTimeMs }
          )
        ) {
          cloudSyncRef.current.lastPushedFp = remoteFp;
          profileRef.current = remote.profile;
          setProfile(remote.profile);
          saveProfile(remote.profile);
          sceneRef.current?.applyPlayerCustomization(remote.profile);
          if (remote.bestTimeMs !== null) {
            saveStoredBestTime(remote.bestTimeMs);
            setBestTimeMs(remote.bestTimeMs);
          }
          setLastSyncedLabel(formatSyncClock());
        } else {
          // Local progress is ahead of remote: auto-save immediately
          void syncCloudSaveSilent(profileRef.current, bestTimeMsRef.current, true);
        }
      });
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && auth.currentUser?.emailVerified) {
        if (cloudSyncRef.current.timer !== null) {
          void syncCloudSaveSilent(profileRef.current, bestTimeMsRef.current);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      unsubAuth();
      if (unsubSnapshot) unsubSnapshot();
      if (cloudSyncRef.current.timer !== null) {
        window.clearTimeout(cloudSyncRef.current.timer);
        cloudSyncRef.current.timer = null;
      }
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [syncCloudSaveSilent]);

  const handleGoogleSignIn = useCallback(async (loginHint?: string) => {
    setCloudBusy(true);
    setCloudError(null);
    setCloudStatus(null);
    if (cloudSyncRef.current.timer !== null) {
      window.clearTimeout(cloudSyncRef.current.timer);
      cloudSyncRef.current.timer = null;
    }
    cloudSyncRef.current.signingIn = true;
    let signedIn = false;
    try {
      const user = await signInWithGoogle(
        loginHint ? { loginHint, forceAccountPicker: false } : { forceAccountPicker: true }
      );
      signedIn = true;
      setGoogleUser(user);
      if (user.email) {
        setRememberedAccounts(rememberGoogleAccount(user));
      }
      if (!user.emailVerified) {
        setCloudError('Veuillez vérifier votre adresse Google pour activer la sauvegarde cloud.');
        return;
      }
      cloudSyncRef.current.inFlight = true;
      const saved = await loadProfileFromCloud();
      if (saved) {
        const mergedBest =
          saved.bestTimeMs !== null && bestTimeMsRef.current !== null
            ? Math.min(saved.bestTimeMs, bestTimeMsRef.current)
            : saved.bestTimeMs ?? bestTimeMsRef.current;
        if (
          shouldApplyRemoteCloudSave(
            { profile: profileRef.current, bestTimeMs: bestTimeMsRef.current },
            { profile: saved.profile, bestTimeMs: mergedBest }
          )
        ) {
          cloudSyncRef.current.lastPushedFp = computeSaveFingerprint(saved.profile, mergedBest);
          profileRef.current = saved.profile;
          setProfile(saved.profile);
          saveProfile(saved.profile);
          sceneRef.current?.applyPlayerCustomization(saved.profile);
          if (mergedBest !== null) {
            saveStoredBestTime(mergedBest);
            setBestTimeMs(mergedBest);
          }
          setCloudStatus('Progression restaurée · Sauvegarde auto active !');
        } else {
          await saveProfileToCloud(profileRef.current, mergedBest);
          cloudSyncRef.current.lastPushedFp = computeSaveFingerprint(
            profileRef.current,
            mergedBest
          );
          setCloudStatus('Sauvegarde automatique en temps réel active !');
        }
      } else {
        await saveProfileToCloud(profileRef.current, bestTimeMsRef.current);
        cloudSyncRef.current.lastPushedFp = computeSaveFingerprint(
          profileRef.current,
          bestTimeMsRef.current
        );
        setCloudStatus('Compte connecté · Sauvegarde auto en temps réel active !');
      }
      setLastSyncedLabel(formatSyncClock());
      void syncAndLoadLeaderboard();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setCloudError('Sélection annulée.');
      } else if (msg.includes('popup-blocked')) {
        setCloudError('Autorisez la fenêtre Google pour sélectionner votre e-mail dans la liste.');
      } else if (signedIn) {
        setCloudError('Connecté à Google, mais la synchronisation cloud a échoué. Réessayez.');
      } else {
        setCloudError('Impossible d’ouvrir la liste des comptes Google pour le moment.');
      }
    } finally {
      cloudSyncRef.current.inFlight = false;
      cloudSyncRef.current.signingIn = false;
      setCloudBusy(false);
    }
  }, [syncAndLoadLeaderboard]);

  const handleGoogleSignOut = useCallback(async () => {
    setCloudBusy(true);
    setCloudError(null);
    setCloudStatus(null);
    try {
      await signOutGoogle();
      setGoogleUser(null);
      setCloudStatus('Compte déconnecté.');
    } catch {
      setCloudError('Erreur lors de la déconnexion.');
    } finally {
      setCloudBusy(false);
    }
  }, []);

  const handleManualCloudSave = useCallback(async () => {
    setCloudBusy(true);
    setCloudError(null);
    setCloudStatus(null);
    if (cloudSyncRef.current.timer !== null) {
      window.clearTimeout(cloudSyncRef.current.timer);
      cloudSyncRef.current.timer = null;
    }
    cloudSyncRef.current.inFlight = true;
    try {
      const ok = await saveProfileToCloud(profileRef.current, bestTimeMsRef.current);
      if (ok) {
        cloudSyncRef.current.lastPushedFp = computeSaveFingerprint(
          profileRef.current,
          bestTimeMsRef.current
        );
        setLastSyncedLabel(formatSyncClock());
        setCloudStatus('Progression sauvegardée sur Google !');
        void syncAndLoadLeaderboard();
      } else {
        setCloudError('Veuillez vérifier votre adresse Google.');
      }
    } catch {
      setCloudError('Échec de la sauvegarde cloud.');
    } finally {
      cloudSyncRef.current.inFlight = false;
      setCloudBusy(false);
    }
  }, [syncAndLoadLeaderboard]);

  const handleManualCloudRestore = useCallback(async () => {
    setCloudBusy(true);
    setCloudError(null);
    setCloudStatus(null);
    if (cloudSyncRef.current.timer !== null) {
      window.clearTimeout(cloudSyncRef.current.timer);
      cloudSyncRef.current.timer = null;
    }
    cloudSyncRef.current.inFlight = true;
    try {
      const loaded = await loadProfileFromCloud();
      if (!loaded) {
        setCloudError('Aucune sauvegarde trouvée sur ce compte Google.');
        return;
      }
      const restoredBest = loaded.bestTimeMs ?? bestTimeMsRef.current;
      cloudSyncRef.current.lastPushedFp = computeSaveFingerprint(loaded.profile, restoredBest);
      profileRef.current = loaded.profile;
      setProfile(loaded.profile);
      saveProfile(loaded.profile);
      sceneRef.current?.applyPlayerCustomization(loaded.profile);
      if (loaded.bestTimeMs !== null) {
        saveStoredBestTime(loaded.bestTimeMs);
        setBestTimeMs(loaded.bestTimeMs);
      }
      setLastSyncedLabel(
        new Date(loaded.updatedAtMs).toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
      setCloudStatus('Sauvegarde Google restaurée avec succès !');
      void syncAndLoadLeaderboard(loaded.profile, loaded.bestTimeMs);
    } catch {
      setCloudError('Échec de la restauration cloud.');
    } finally {
      cloudSyncRef.current.inFlight = false;
      setCloudBusy(false);
    }
  }, [syncAndLoadLeaderboard]);

  const handleSendQuickChat = useCallback((phraseIndex: number) => {
    if (!onlineClientRef.current?.connected) return;
    soundRef.current?.playUiClick();
    onlineClientRef.current.sendIfConnected({
      type: 'race:chat',
      phraseIndex,
    });
  }, []);

  const applyProfile = useCallback(
    (next: PlayerProfile) => {
      profileRef.current = next;
      setProfile(next);
      saveProfile(next);
      sceneRef.current?.applyPlayerCustomization(next);
      scheduleAutoCloudSave(next, bestTimeMsRef.current);
      if (onlineClientRef.current?.connected) {
        onlineClientRef.current.sendIfConnected({
          type: 'room:update_appearance',
          appearance: profileToAppearance(next),
        });
      }
    },
    [scheduleAutoCloudSave]
  );

  const applySettings = useCallback(
    (next: GameSettings) => {
      settingsRef.current = next;
      setSettings(next);
      saveSettings(next);
      soundRef.current?.setMusicVolume(next.musicVolume);
      soundRef.current?.setSfxVolume(next.sfxVolume);
      soundRef.current?.setMood(next.soundtrackMood);
      sceneRef.current?.setCameraShakeEnabled(next.cameraShake);
      sceneRef.current?.setCameraView(next.cameraView);
      sceneRef.current?.setDisplayQuality(next.resolutionMode, next.graphicsQuality);
      sceneRef.current?.setWeatherMode(next.weatherMode);
      if (sceneRef.current) {
        if (gameStateRef.current.phase === 'paused' || activeHubTabRef.current === 'garage') {
          sceneRef.current.renderFrame(true);
        }
        setRenderInfo(sceneRef.current.getRenderInfo());
      }
      if (next.carColorHex !== profileRef.current.carColorHex) {
        applyProfile({
          ...profileRef.current,
          carColorHex: next.carColorHex,
        });
      }
    },
    [applyProfile]
  );

  const syncBodyState = useCallback((nextPhase: GamePhase) => {
    document.body.dataset.state = nextPhase;
    setPhase(nextPhase);
  }, []);

  const completeIntro = useCallback(() => {
    if (gameStateRef.current.phase !== 'loading') return;
    gameStateRef.current.phase = 'title';
    syncBodyState('title');
  }, [syncBodyState]);

  const startNewRace = useCallback(
    (modeOverride?: GameMode, challengeOverride?: string, levelOverride?: number) => {
      const modeToRun = modeOverride ?? activeMode;
      const challengeToRun = challengeOverride ?? selectedChallengeId;
      const requestedLevel = Math.max(1, levelOverride ?? profileRef.current.currentLevel);
      const totalStarsNow = getTotalStars(profileRef.current.levelStars);
      const requestedTerrain = getTerrainForLevel(requestedLevel);
      const levelToRun = isTerrainUnlocked(requestedTerrain.index, totalStarsNow)
        ? Math.min(requestedLevel, Math.max(1, profileRef.current.highestLevel))
        : profileRef.current.currentLevel;

      if (levelToRun !== profileRef.current.currentLevel) {
        const updated = {
          ...profileRef.current,
          currentLevel: levelToRun,
          highestLevel: Math.max(profileRef.current.highestLevel, levelToRun),
        };
        profileRef.current = updated;
        setProfile(updated);
        saveProfile(updated);
      }

      setActiveMode(modeToRun);
      setActiveLevel(levelToRun);
      activeHubTabRef.current = 'race';
      setActiveHubTab('race');
      sceneRef.current?.setGarageShowcase(false, 0, 0.24);

      lockLandscapeOrientation();
      soundRef.current?.ensureStarted();
      keysHeldRef.current.clear();
      steerAxisRef.current = 0;
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      touchRunRef.current = false;
      dropSpikeRef.current = false;

      const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
        mode: modeToRun,
        level: levelToRun,
        challengeId: challengeToRun,
        profile: profileRef.current,
        seed: Date.now() & 0xfffffff,
        countdownSec: 3.0,
      });
      fresh.phase = 'playing';
      gameStateRef.current = fresh;

      soundRef.current?.playCountdownBeep(false);
      sceneRef.current?.applyPlayerCustomization(profileRef.current);
      setFinishSnapshot(null);
      setNewlyUnlockedTrophies([]);
      syncBodyState('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [activeMode, selectedChallengeId, syncBodyState]
  );

  const startNewRaceRef = useRef(startNewRace);
  startNewRaceRef.current = startNewRace;

  const startOnlineRaceFromServer = useCallback(
    (room: RoomStatePayload) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setInternetLostModal(true);
        return;
      }
      const localId = onlineClientRef.current?.clientId ?? undefined;
      setActiveMode('online');
      setActiveLevel(1);
      activeHubTabRef.current = 'race';
      setActiveHubTab('race');
      setShowOnlineHub(false);
      setInternetLostModal(false);
      sceneRef.current?.setGarageShowcase(false, 0, 0.24);

      lockLandscapeOrientation();
      soundRef.current?.ensureStarted();
      keysHeldRef.current.clear();
      steerAxisRef.current = 0;
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      touchRunRef.current = false;
      dropSpikeRef.current = false;
      setIsSearchingMatch(false);

      const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
        mode: 'online',
        level: 1,
        terrainIndex: room.trackIndex,
        profile: profileRef.current,
        seed: room.seed,
        countdownSec: Math.max(2.5, room.countdownMs / 1000),
        onlinePlayers: room.players,
        localOnlinePlayerId: localId,
        onlineDurationMs: room.raceDurationMs,
      });
      fresh.phase = 'playing';
      gameStateRef.current = fresh;

      sceneRef.current?.applyPlayerCustomization(profileRef.current);
      fresh.racers.forEach((r, idx) => {
        if (idx === 0) return;
        const remote = room.players.find((p) => p.id === r.id);
        if (remote) {
          sceneRef.current?.applyRemoteCustomization(idx, remote.appearance);
        }
      });

      soundRef.current?.playCountdownBeep(false);
      setFinishSnapshot(null);
      setNewlyUnlockedTrophies([]);
      syncBodyState('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [syncBodyState]
  );

  const startOnlineRaceFromServerRef = useRef(startOnlineRaceFromServer);
  startOnlineRaceFromServerRef.current = startOnlineRaceFromServer;

  const triggerInternetDisconnectStop = useCallback(() => {
    const inOnlineRace =
      gameStateRef.current.mode === 'online' &&
      (gameStateRef.current.phase === 'playing' || gameStateRef.current.phase === 'paused');
    const inActiveRoom = showOnlineHubRef.current && onlineRoomRef.current !== null;
    if (!inOnlineRace && !inActiveRoom) return;

    keysHeldRef.current.clear();
    steerAxisRef.current = 0;
    sliderTargetRef.current = null;
    touchBoostRef.current = false;
    touchRunRef.current = false;
    dropSpikeRef.current = false;

    if (inOnlineRace) {
      gameStateRef.current.phase = 'paused';
      syncBodyState('paused');
    }
    setInternetLostModal(true);
  }, [syncBodyState]);

  const triggerInternetDisconnectStopRef = useRef(triggerInternetDisconnectStop);
  triggerInternetDisconnectStopRef.current = triggerInternetDisconnectStop;

  const ensureOnlineConnected = useCallback(() => {
    if (!onlineClientRef.current) {
      const client = new OnlineRaceClient();
      onlineClientRef.current = client;

      client.onStatusChange((conn) => {
        setOnlineConnected(conn);
        if (client.clientId) setOnlineClientId(client.clientId);
        if (!conn) {
          triggerInternetDisconnectStopRef.current();
        } else if (gameStateRef.current.phase === 'title') {
          setInternetLostModal(false);
        }
      });

      client.onMessage((msg) => {
        if (msg.type === 'session:welcome') {
          setOnlineClientId(msg.clientId);
        } else if (msg.type === 'room:state') {
          setOnlineRoom(msg.room);
          setOnlineError(null);
          if (
            msg.room.phase === 'lobby' &&
            gameStateRef.current.mode === 'online' &&
            gameStateRef.current.phase === 'gameover'
          ) {
            keysHeldRef.current.clear();
            steerAxisRef.current = 0;
            sliderTargetRef.current = null;
            touchBoostRef.current = false;
            touchRunRef.current = false;
            dropSpikeRef.current = false;
            const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
              mode: 'solo',
              level: profileRef.current.currentLevel,
              profile: profileRef.current,
            });
            fresh.phase = 'title';
            gameStateRef.current = fresh;
            sceneRef.current?.applyPlayerCustomization(profileRef.current);
            setFinishSnapshot(null);
            setNewlyUnlockedTrophies([]);
            setActiveMode('solo');
            setShowOnlineHub(true);
            syncBodyState('title');
          }
        } else if (msg.type === 'room:left') {
          setOnlineRoom(null);
        } else if (msg.type === 'room:error') {
          setOnlineError(msg.message);
        } else if (msg.type === 'room:race_started') {
          setOnlineRoom(msg.room);
          setOnlineError(null);
          startOnlineRaceFromServerRef.current(msg.room);
        } else if (msg.type === 'race:snapshot') {
          syncOnlineRemoteRacers(
            gameStateRef.current,
            msg.players,
            msg.remainingMs,
            msg.countdownRemainingMs
          );
        } else if (msg.type === 'room:race_finished') {
          setOnlineRoom(msg.room);
          if (gameStateRef.current.mode === 'online' && gameStateRef.current.phase !== 'gameover') {
            const snap = finalizeOnlineRaceState(gameStateRef.current, msg.standings);
            soundRef.current?.playFinishFanfare(snap.position <= 2 || snap.position === 1);

            const prevP = profileRef.current;
            const nextExp = prevP.exp + snap.expEarned;
            const baseUpdatedProfile: PlayerProfile = {
              ...prevP,
              coins: prevP.coins + snap.rewardCoins,
              diamonds: prevP.diamonds + snap.rewardDiamonds,
              exp: nextExp,
              driverLevel: computeDriverLevelFromExp(nextExp),
            };
            const trophyRes = evaluateTrophiesAfterRace(
              baseUpdatedProfile,
              snap,
              gameStateRef.current.flightUsedInRace
            );
            profileRef.current = trophyRes.profile;
            setProfile(trophyRes.profile);
            saveProfile(trophyRes.profile);
            setNewlyUnlockedTrophies(trophyRes.newlyUnlocked);
            void syncCloudSaveSilent(trophyRes.profile, bestTimeMsRef.current);
            void syncAndLoadLeaderboard(trophyRes.profile, bestTimeMsRef.current);

            setFinishSnapshot(snap);
            syncBodyState('gameover');
          }
        } else if (msg.type === 'race:chat_message') {
          const msgId = `${msg.fromPlayerId}_${msg.timestampMs}_${Math.random().toString(36).slice(2, 6)}`;
          const isSelf = msg.fromPlayerId === onlineClientRef.current?.clientId;
          setOnlineChatMessages((prev) => [
            ...prev.slice(-3),
            {
              id: msgId,
              fromPlayerId: msg.fromPlayerId,
              username: msg.username,
              text: msg.text,
              isSelf,
            },
          ]);
          window.setTimeout(() => {
            setOnlineChatMessages((prev) => prev.filter((item) => item.id !== msgId));
          }, 3800);
        } else if (msg.type === 'matchmaking:status') {
          setIsSearchingMatch(msg.searching);
          setMatchmakingWaitingCount(msg.waitingCount);
        } else if (msg.type === 'race:spike_spawned') {
          spawnRemoteOnlineSpike(gameStateRef.current, msg.fromPlayerId, msg.s, msg.laneX);
        } else if (msg.type === 'race:spike_struck') {
          const hit = applyRemoteSpikeStruck(
            gameStateRef.current,
            msg.fromPlayerId,
            msg.targetPlayerId
          );
          if (hit) soundRef.current?.playBump(0.9);
        }
      });
    }
    onlineClientRef.current.connect();
    return onlineClientRef.current;
  }, [syncAndLoadLeaderboard, syncBodyState, syncCloudSaveSilent]);

  const togglePause = useCallback(() => {
    const current = gameStateRef.current.phase;
    if (current === 'playing') {
      keysHeldRef.current.clear();
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      touchRunRef.current = false;
      gameStateRef.current.phase = 'paused';
      syncBodyState('paused');
    } else if (current === 'paused') {
      keysHeldRef.current.clear();
      gameStateRef.current.phase = 'playing';
      syncBodyState('playing');
    }
  }, [syncBodyState]);

  const returnToTitle = useCallback(() => {
    keysHeldRef.current.clear();
    steerAxisRef.current = 0;
    sliderTargetRef.current = null;
    touchBoostRef.current = false;
    touchRunRef.current = false;
    dropSpikeRef.current = false;
    sceneRef.current?.setGarageShowcase(false, 0, 0.24);

    if (onlineClientRef.current) {
      onlineClientRef.current.sendIfConnected({ type: 'matchmaking:leave' });
      if (onlineRoomRef.current) {
        onlineClientRef.current.sendIfConnected({ type: 'room:leave' });
      }
    }
    setIsSearchingMatch(false);
    setMatchmakingWaitingCount(0);
    setOnlineRoom(null);
    setOnlineError(null);
    setShowOnlineHub(false);
    setInternetLostModal(false);
    setActiveMode('solo');

    const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
      mode: 'solo',
      level: profileRef.current.currentLevel,
      profile: profileRef.current,
    });
    fresh.phase = 'title';
    gameStateRef.current = fresh;
    sceneRef.current?.applyPlayerCustomization(profileRef.current);
    activeHubTabRef.current = 'race';
    setActiveHubTab('race');
    setFinishSnapshot(null);
    syncBodyState('title');
  }, [onlineRoom, syncBodyState]);

  const handleToggleMute = useCallback(() => {
    soundRef.current?.ensureStarted();
    if (soundRef.current) {
      const next = soundRef.current.toggleMute();
      setMuted(next);
    }
  }, []);

  const handleHubTabChange = useCallback(
    (tab: HubTab) => {
      soundRef.current?.ensureStarted();
      soundRef.current?.playUiClick();
      activeHubTabRef.current = tab;
      setActiveHubTab(tab);
      if (tab === 'garage') {
        sceneRef.current?.setGarageShowcase(true, (turntableDeg * Math.PI) / 180, 0.22);
      } else {
        sceneRef.current?.setGarageShowcase(false, 0, 0.22);
      }
    },
    [turntableDeg]
  );

  const handleTurntableChange = useCallback((deg: number) => {
    setTurntableDeg(deg);
    sceneRef.current?.setGarageShowcase(true, (deg * Math.PI) / 180, 0.22);
  }, []);

  const handleSelectLevel = useCallback(
    (level: number) => {
      const totalStarsNow = getTotalStars(profileRef.current.levelStars);
      const clamped = Math.max(1, Math.min(profileRef.current.highestLevel, level));
      const targetTerrain = getTerrainForLevel(clamped);
      if (!isTerrainUnlocked(targetTerrain.index, totalStarsNow)) return;
      applyProfile({
        ...profileRef.current,
        currentLevel: clamped,
      });
    },
    [applyProfile]
  );

  const handleBuyOrEquipCar = useCallback(
    (carId: string) => {
      const res = buyOrEquipCar(profileRef.current, carId);
      if (res.ok) {
        const trophyRes = evaluatePassiveTrophies(res.profile);
        applyProfile(trophyRes.profile);
      }
    },
    [applyProfile]
  );

  const handleBuyOrEquipCharacter = useCallback(
    (characterId: string) => {
      const res = buyOrEquipCharacter(profileRef.current, characterId);
      if (res.ok) {
        applyProfile(res.profile);
      }
    },
    [applyProfile]
  );

  const handleSellCar = useCallback(
    (carId: string) => {
      const res = sellCar(profileRef.current, carId);
      if (res.ok) {
        applyProfile(res.profile);
      }
    },
    [applyProfile]
  );

  const handlePurchaseUpgrade = useCallback(
    (key: UpgradeKey) => {
      const res = purchaseUpgrade(profileRef.current, key);
      if (res.ok) {
        applyProfile(res.profile);
      }
    },
    [applyProfile]
  );

  const handleChangePaint = useCallback(
    (bodyHex: number, accentHex: number, rimStyle: RimStyle) => {
      applyProfile({
        ...profileRef.current,
        carColorHex: bodyHex,
        accentColorHex: accentHex,
        rimStyle,
      });
    },
    [applyProfile]
  );

  const handleChangeFlag = useCallback(
    (flagId: string) => {
      applyProfile({
        ...profileRef.current,
        flagId,
      });
    },
    [applyProfile]
  );

  const handleChangeCustomText = useCallback(
    (text: string, colorCss: string) => {
      applyProfile({
        ...profileRef.current,
        customText: text,
        customTextColor: colorCss,
      });
    },
    [applyProfile]
  );

  const handleUpdateUsername = useCallback(
    (username: string) => {
      applyProfile({
        ...profileRef.current,
        username,
      });
    },
    [applyProfile]
  );

  // Automatic silent landscape rotation + Screen Wake Lock (keeps phone awake during gameplay)
  useEffect(() => {
    let cancelled = false;
    const requestWakeLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      try {
        const nav = navigator as Navigator & {
          wakeLock?: {
            request: (type: 'screen') => Promise<{ release: () => Promise<void>; released?: boolean }>;
          };
        };
        if (nav.wakeLock?.request && (!wakeLockRef.current || wakeLockRef.current.released)) {
          wakeLockRef.current = await nav.wakeLock.request('screen');
        }
      } catch {
        // Safely ignore if Wake Lock API is unsupported or blocked
      }
    };

    lockLandscapeOrientation();
    void requestWakeLock();
    const onOrientationWake = () => {
      if (document.visibilityState === 'visible') {
        lockLandscapeOrientation();
        void requestWakeLock();
      }
    };
    const onFirstGesture = () => {
      lockLandscapeOrientation();
      void requestWakeLock();
    };
    document.addEventListener('visibilitychange', onOrientationWake);
    window.addEventListener('orientationchange', onOrientationWake);
    window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
    window.addEventListener('touchstart', onFirstGesture, { passive: true, once: true });
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onOrientationWake);
      window.removeEventListener('orientationchange', onOrientationWake);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('touchstart', onFirstGesture);
      wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
    };
  }, []);

  // Initialize Three.js WebGL scene, Web Audio synthesizer, input listeners & loop once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const curSettings = settingsRef.current;
    const curProfile = profileRef.current;

    const sound = new DynamicSoundtrackEngine();
    sound.setMusicVolume(curSettings.musicVolume);
    sound.setSfxVolume(curSettings.sfxVolume);
    sound.setMood(curSettings.soundtrackMood);
    soundRef.current = sound;

    const controller = createSkywayScene(container);
    controller.applyPlayerCustomization(curProfile);
    controller.setCameraShakeEnabled(curSettings.cameraShake);
    controller.setCameraView(curSettings.cameraView);
    controller.setDisplayQuality(curSettings.resolutionMode, curSettings.graphicsQuality);
    controller.setWeatherMode(curSettings.weatherMode);
    sceneRef.current = controller;
    setRenderInfo(controller.getRenderInfo());

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
        mode: 'solo',
        level: curProfile.currentLevel,
        profile: curProfile,
        countdownSec: 3.0,
      });
      fresh.phase = 'playing';
      gameStateRef.current = fresh;
      setActiveLevel(fresh.level);
      syncBodyState('playing');
    } else if (params.get('skipintro') === '1') {
      gameStateRef.current.phase = 'title';
      syncBodyState('title');
    } else {
      gameStateRef.current.phase = 'loading';
      syncBodyState('loading');
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        controller.resize(entry.contentRect.width, entry.contentRect.height);
        controller.syncFromState(gameStateRef.current, 0.001, elapsedTotalSecRef.current);
        controller.renderFrame(true);
        setRenderInfo(controller.getRenderInfo());
      }
    });
    resizeObserver.observe(container);

    controller.syncFromState(gameStateRef.current, 0.016, 0);
    controller.renderFrame(true);

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      const code = e.code;
      const currentPhase = gameStateRef.current.phase;

      if (currentPhase === 'title' && !showOnlineHubRef.current && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        startNewRaceRef.current('solo');
        return;
      }

      if (code === 'KeyP' || code === 'Escape') {
        if (currentPhase === 'playing' || currentPhase === 'paused') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (code === 'KeyC') {
        if (currentPhase === 'playing' || currentPhase === 'paused') {
          e.preventDefault();
          const nextView = settingsRef.current.cameraView === 'interior' ? 'chase' : 'interior';
          applySettings({ ...settingsRef.current, cameraView: nextView });
          soundRef.current?.playUiClick();
        }
        return;
      }

      if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') {
        if (currentPhase === 'playing') {
          dropSpikeRef.current = true;
        }
      }

      if (
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }
      keysHeldRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysHeldRef.current.delete(e.code);
    };

    const clearInputs = () => {
      keysHeldRef.current.clear();
      steerAxisRef.current = 0;
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      touchRunRef.current = false;
      dropSpikeRef.current = false;
    };

    const handleOnlineEvt = () => {
      setNavigatorOnline(true);
    };

    const handleOfflineEvt = () => {
      setNavigatorOnline(false);
      triggerInternetDisconnectStopRef.current();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    window.addEventListener('online', handleOnlineEvt);
    window.addEventListener('offline', handleOfflineEvt);
    document.addEventListener('visibilitychange', clearInputs);

    let disposed = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let elapsedTotalSec = 0;
    let lastTelemetrySentMs = 0;
    let physicsAccumulator = 0;
    const FIXED_STEP = 1 / 60;

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const clampedRawDt = Math.min(Math.max(rawDt, 0.001), 0.1);
      const dt = Math.min(clampedRawDt, 0.05);
      elapsedTotalSec += clampedRawDt;
      elapsedTotalSecRef.current = elapsedTotalSec;

      const state = gameStateRef.current;
      const activeSettings = settingsRef.current;

      if (state.phase === 'loading') {
        physicsAccumulator = 0;
        stepTitleCruise(state, dt);
      } else if (state.phase === 'title') {
        physicsAccumulator = 0;
        if (activeHubTabRef.current !== 'garage') {
          stepTitleCruise(state, dt);
        }
      } else if (state.phase === 'playing') {
        const keys = keysHeldRef.current;
        const kbSteer =
          (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
          (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
        const combinedSteer = Math.max(-1, Math.min(1, kbSteer !== 0 ? kbSteer : steerAxisRef.current));
        const boost = touchBoostRef.current || keys.has('Space');
        const brake = keys.has('ArrowDown') || keys.has('KeyS');
        const dropSpikeJustPressed = dropSpikeRef.current;
        dropSpikeRef.current = false;

        const runHeld =
          state.mode === 'online'
            ? touchRunRef.current || keys.has('ArrowUp') || keys.has('KeyW')
            : true;

        const steerSensitivity = getSensitivityMultiplier(activeSettings.steeringSensitivity);
        physicsAccumulator = Math.min(physicsAccumulator + clampedRawDt, FIXED_STEP * 4);
        const collectedEvents: typeof state.events = [];
        let stepped = false;
        let spikePending = dropSpikeJustPressed;

        while (physicsAccumulator >= FIXED_STEP && state.phase === 'playing') {
          stepRaceSimulation(state, FIXED_STEP, {
            steerAxis: combinedSteer,
            sliderTargetNormalized: sliderTargetRef.current,
            runHeld,
            boostHeld: boost,
            brakeHeld: brake,
            dropSpikeJustPressed: spikePending,
            steerSensitivity,
          });
          spikePending = false;
          stepped = true;
          physicsAccumulator -= FIXED_STEP;
          if (state.events.length > 0) {
            for (const ev of state.events) collectedEvents.push(ev);
          }
        }

        if (!stepped && state.phase === 'playing') {
          // Ensure simulation stays responsive on ultra-high-refresh (>120Hz) screens
          stepRaceSimulation(state, 0.0001, {
            steerAxis: combinedSteer,
            sliderTargetNormalized: sliderTargetRef.current,
            runHeld,
            boostHeld: boost,
            brakeHeld: brake,
            dropSpikeJustPressed: spikePending,
            steerSensitivity,
          });
          if (state.events.length > 0) {
            for (const ev of state.events) collectedEvents.push(ev);
          }
        }
        state.events = collectedEvents;

        for (const ev of state.events) {
          if (ev.type === 'spark') sound.playSpark();
          else if (ev.type === 'bump') sound.playBump(ev.intensity);
          else if (ev.type === 'nitro_start') sound.playNitroStart();
          else if (ev.type === 'overtake') sound.playOvertake();
          else if (ev.type === 'coin') sound.playCoin();
          else if (ev.type === 'nitro_pickup') sound.playPickupNitro();
          else if (ev.type === 'speed_pickup') sound.playSpeedPad();
          else if (ev.type === 'shield_pickup') sound.playShieldPickup();
          else if (ev.type === 'shield_block') sound.playShieldBlock();
          else if (ev.type === 'flight_start') sound.playFlightStart();
          else if (ev.type === 'spike_drop') {
            sound.playSpikeDrop();
            if (state.mode === 'online' && onlineClientRef.current) {
              onlineClientRef.current.sendIfConnected({
                type: 'race:spike_drop',
                s: ev.s,
                laneX: ev.laneX,
              });
            }
          } else if (ev.type === 'spike_hit_remote') {
            sound.playSpikeHit();
            if (state.mode === 'online' && onlineClientRef.current && ev.targetId) {
              onlineClientRef.current.sendIfConnected({
                type: 'race:spike_hit',
                targetPlayerId: ev.targetId,
              });
            }
          } else if (ev.type === 'spike_hit') {
            sound.playSpikeHit();
          } else if (ev.type === 'countdown_tick') sound.playCountdownBeep(false);
          else if (ev.type === 'countdown_go') sound.playCountdownBeep(true);
          else if (ev.type === 'finish') {
            sound.playFinishFanfare(state.playerPosition <= 3);
          }
        }

        const player = state.racers[state.playerIndex];
        if (state.mode === 'online' && onlineClientRef.current && nowMs - lastTelemetrySentMs >= 50) {
          lastTelemetrySentMs = nowMs;
          onlineClientRef.current.sendIfConnected({
            type: 'race:telemetry',
            s: player.s,
            laneX: player.laneX,
            speedMps: player.speedMps,
            steerAngle: player.steerAngle,
            bodyRoll: player.bodyRoll,
            isBoosting: state.isBoosting,
            shieldActive: player.shieldTimer > 0,
            speedBoostActive: player.speedBoostTimer > 0,
            stunned: player.stunTimer > 0,
            exploded: player.explodedTimer > 0,
            flying: player.flightTimer > 0 || player.altitudeY > 0.6,
            topSpeedKmh: Math.round(state.topSpeedKmh),
          });
        }

        const speedKmh = player.speedMps * MPS_TO_KMH;
        const displaySpeed = convertSpeed(speedKmh, activeSettings.speedUnit);

        if (hudRefs.current.positionText) {
          hudRefs.current.positionText.textContent = String(state.playerPosition);
        }
        if (hudRefs.current.totalRacersText) {
          hudRefs.current.totalRacersText.textContent = `/${state.racers.length}`;
        }
        if (hudRefs.current.timerText) {
          hudRefs.current.timerText.textContent = formatRaceTime(state.elapsedMs);
        }
        if (hudRefs.current.speedText) {
          hudRefs.current.speedText.textContent = String(displaySpeed);
        }
        if (hudRefs.current.coinsText) {
          hudRefs.current.coinsText.textContent = `+${state.coinsCollected}`;
        }
        if (hudRefs.current.zoneLabelText) {
          hudRefs.current.zoneLabelText.textContent = getRoadZoneLabel(state.currentRoadZone);
        }
        if (hudRefs.current.nitroBarFill) {
          const nitroPct = Math.round((state.nitro / Math.max(1, state.maxNitro)) * 100);
          hudRefs.current.nitroBarFill.style.width = `${nitroPct}%`;
        }
        if (hudRefs.current.progressDot) {
          const pct = Math.max(2, Math.min(98, (player.s / TRACK_LENGTH) * 100));
          hudRefs.current.progressDot.style.left = `${pct.toFixed(1)}%`;
        }
        if (hudRefs.current.draftBanner) {
          hudRefs.current.draftBanner.classList.toggle('hidden', !state.isDrafting);
        }
        if (hudRefs.current.shieldBanner) {
          hudRefs.current.shieldBanner.classList.toggle('hidden', player.shieldTimer <= 0);
        }
        if (hudRefs.current.speedBanner) {
          hudRefs.current.speedBanner.classList.toggle('hidden', player.speedBoostTimer <= 0);
        }
        if (hudRefs.current.flightBanner) {
          hudRefs.current.flightBanner.classList.toggle(
            'hidden',
            player.flightTimer <= 0 && player.altitudeY <= 0.6
          );
        }
        if (hudRefs.current.punctureBanner) {
          hudRefs.current.punctureBanner.classList.toggle('hidden', player.punctureTimer <= 0);
        }
        if (hudRefs.current.spikeAmmoText) {
          hudRefs.current.spikeAmmoText.textContent = String(state.spikeAmmo);
        }
        if (hudRefs.current.spikeBtn) {
          const disabledSpike = state.spikeAmmo <= 0 || state.spikeCooldown > 0;
          hudRefs.current.spikeBtn.style.opacity = disabledSpike ? '0.48' : '1';
        }
        if (hudRefs.current.countdownOverlay && hudRefs.current.countdownText) {
          const showCountdown = state.countdownSec > 0 || state.goBannerTimer > 0;
          hudRefs.current.countdownOverlay.classList.toggle('hidden', !showCountdown);
          if (state.countdownSec > 0) {
            const countVal = Math.max(1, Math.min(3, Math.ceil(state.countdownSec)));
            hudRefs.current.countdownText.textContent = String(countVal);
            hudRefs.current.countdownText.className =
              'text-7xl font-black italic tracking-wider text-amber-300/85 leading-none tabular-nums [text-shadow:0_6px_22px_rgba(0,0,0,0.92),0_1px_4px_rgba(0,0,0,0.95)]';
          } else if (state.goBannerTimer > 0) {
            hudRefs.current.countdownText.textContent = 'GO !';
            hudRefs.current.countdownText.className =
              'text-7xl font-black italic tracking-wider text-emerald-300/90 leading-none [text-shadow:0_6px_22px_rgba(0,0,0,0.92),0_1px_4px_rgba(0,0,0,0.95)]';
          }
        }

        if (state.finishSnapshot) {
          const snap = state.finishSnapshot;
          if (snap.isNewBest) {
            saveStoredBestTime(snap.finishTimeMs);
            setBestTimeMs(snap.finishTimeMs);
          }

          const prevP = profileRef.current;
          const nextLevelStars = { ...prevP.levelStars };
          if (snap.mode === 'solo' && snap.starsEarned > (nextLevelStars[snap.level] ?? 0)) {
            nextLevelStars[snap.level] = snap.starsEarned;
          }
          const nextTotalStars = getTotalStars(nextLevelStars);
          const nextLvl = snap.level + 1;
          const nextTerrain = getTerrainForLevel(nextLvl);
          const canAdvanceNext =
            snap.mode === 'solo' &&
            snap.levelPassed &&
            isTerrainUnlocked(nextTerrain.index, nextTotalStars);

          const nextChallenges =
            snap.challengePassed &&
            snap.challengeId &&
            !prevP.completedChallenges.includes(snap.challengeId)
              ? [...prevP.completedChallenges, snap.challengeId]
              : prevP.completedChallenges;

          const unlockedNextLevel = canAdvanceNext
            ? Math.max(prevP.highestLevel, nextLvl)
            : prevP.highestLevel;

          const nextCurrentLevel = canAdvanceNext ? nextLvl : prevP.currentLevel;
          const nextExp = prevP.exp + snap.expEarned;

          const baseUpdatedProfile: PlayerProfile = {
            ...prevP,
            coins: prevP.coins + snap.rewardCoins,
            diamonds: prevP.diamonds + snap.rewardDiamonds,
            exp: nextExp,
            driverLevel: computeDriverLevelFromExp(nextExp),
            currentLevel: nextCurrentLevel,
            highestLevel: unlockedNextLevel,
            levelStars: nextLevelStars,
            completedChallenges: nextChallenges,
          };
          const trophyRes = evaluateTrophiesAfterRace(
            baseUpdatedProfile,
            snap,
            state.flightUsedInRace
          );
          profileRef.current = trophyRes.profile;
          setProfile(trophyRes.profile);
          saveProfile(trophyRes.profile);
          setNewlyUnlockedTrophies(trophyRes.newlyUnlocked);
          void syncCloudSaveSilent(
            trophyRes.profile,
            snap.isNewBest ? snap.finishTimeMs : bestTimeMsRef.current
          );

          setFinishSnapshot(snap);
          syncBodyState('gameover');
        }
      } else {
        physicsAccumulator = 0;
      }

      const player = state.racers[state.playerIndex];
      const currentSpeedKmh = player.speedMps * MPS_TO_KMH;
      const isPlayerFlying = player.flightTimer > 0 || player.altitudeY > 0.35;
      sound.update(
        dt,
        state.phase,
        currentSpeedKmh,
        state.isBoosting,
        state.isDrafting,
        isPlayerFlying
      );

      controller.syncFromState(state, dt, elapsedTotalSec);
      controller.renderFrame();

      if (controller.isSoftwareGl) {
        frameId = controller.afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (controller.isSoftwareGl) {
      frameId = controller.afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      window.removeEventListener('online', handleOnlineEvt);
      window.removeEventListener('offline', handleOfflineEvt);
      document.removeEventListener('visibilitychange', clearInputs);
      controller.dispose();
      sound.dispose();
      onlineClientRef.current?.disconnect();
    };
  }, [handleToggleMute, syncBodyState, togglePause]);

  return (
    <main className="landscape-autorotate-stage bg-[#080b12] flex items-center justify-center overflow-hidden">
      {/* 16:9 Landscape Racing Viewport */}
      <div
        data-testid="landscape-viewport"
        className="landscape-viewport-frame relative overflow-hidden bg-[#12192c]"
      >
        {/* Isolated Three.js WebGL Mount */}
        <div ref={mountRef} data-testid="race-canvas-mount" className="ios-webgl-layer absolute inset-0" />

        <div className="ios-ui-layer absolute inset-0 pointer-events-none">
        <OfflineIndicator />

        {phase === 'loading' && <IntroSplash onComplete={completeIntro} />}

        {phase === 'title' && (
          <TitleOverlay
            profile={profile}
            bestTimeFormatted={bestTimeMs !== null ? formatRaceTime(bestTimeMs) : null}
            muted={muted}
            navigatorOnline={navigatorOnline}
            activeHubTab={activeHubTab}
            turntableDeg={turntableDeg}
            selectedChallengeId={selectedChallengeId}
            onSelectChallenge={setSelectedChallengeId}
            onSelectLevel={handleSelectLevel}
            onChangeHubTab={handleHubTabChange}
            onChangeTurntableDeg={handleTurntableChange}
            onStartRace={startNewRace}
            onToggleMute={handleToggleMute}
            onOpenSettings={() => {
              soundRef.current?.ensureStarted();
              setSettingsOpen(true);
            }}
            onOpenTrophies={() => {
              soundRef.current?.ensureStarted();
              soundRef.current?.playUiClick();
              setTrophiesOpen(true);
            }}
            onOpenLeaderboard={() => {
              soundRef.current?.ensureStarted();
              soundRef.current?.playUiClick();
              setLeaderboardOpen(true);
              void syncAndLoadLeaderboard();
            }}
            onOpenCloudSave={() => {
              soundRef.current?.ensureStarted();
              soundRef.current?.playUiClick();
              setCloudError(null);
              setCloudStatus(null);
              setCloudSaveOpen(true);
            }}
            cloudConnected={Boolean(googleUser?.emailVerified)}
            onUpdateUsername={handleUpdateUsername}
            onBuyOrEquipCar={handleBuyOrEquipCar}
            onBuyOrEquipCharacter={handleBuyOrEquipCharacter}
            onSellCar={handleSellCar}
            onPurchaseUpgrade={handlePurchaseUpgrade}
            onChangePaint={handleChangePaint}
            onChangeFlag={handleChangeFlag}
            onChangeCustomText={handleChangeCustomText}
            showOnline={showOnlineHub}
            onlineConnected={onlineConnected}
            onlineClientId={onlineClientId}
            onlineRoom={onlineRoom}
            onlineError={onlineError}
            isSearchingMatch={isSearchingMatch}
            matchmakingWaitingCount={matchmakingWaitingCount}
            controlMode={settings.controlMode}
            onChangeControlMode={(controlMode) =>
              applySettings({ ...settingsRef.current, controlMode })
            }
            weatherMode={settings.weatherMode}
            activeWeatherId={resolveActiveWeather(
              settings.weatherMode,
              getTerrainForLevel(profile.currentLevel).id,
              profile.currentLevel
            )}
            onChangeWeatherMode={(weatherMode) => {
              soundRef.current?.ensureStarted();
              soundRef.current?.playUiClick();
              applySettings({ ...settingsRef.current, weatherMode });
            }}
            onOpenOnline={() => {
              if (navigatorOnline) {
                ensureOnlineConnected();
              }
              setOnlineError(null);
              setShowOnlineHub(true);
            }}
            onCloseOnline={() => {
              onlineClientRef.current?.sendIfConnected({ type: 'matchmaking:leave' });
              setIsSearchingMatch(false);
              setOnlineError(null);
              setShowOnlineHub(false);
            }}
            onCreateOnlineRoom={(durationMinutes: RoomDurationMinutes, trackIndex: number) => {
              if (!navigatorOnline) return;
              const client = ensureOnlineConnected();
              client.send({
                type: 'room:create',
                durationMinutes,
                trackIndex,
                appearance: profileToAppearance(profileRef.current),
              });
            }}
            onJoinOnlineRoom={(code: string) => {
              if (!navigatorOnline) return;
              const client = ensureOnlineConnected();
              client.send({
                type: 'room:join',
                code,
                appearance: profileToAppearance(profileRef.current),
              });
            }}
            onLeaveOnlineRoom={() => {
              onlineClientRef.current?.sendIfConnected({ type: 'room:leave' });
              setOnlineRoom(null);
              setOnlineError(null);
            }}
            onSetOnlineDuration={(durationMinutes: RoomDurationMinutes) => {
              onlineClientRef.current?.send({
                type: 'room:set_duration',
                durationMinutes,
              });
            }}
            onSetOnlineTrack={(trackIndex: number) => {
              onlineClientRef.current?.send({
                type: 'room:set_track',
                trackIndex,
              });
            }}
            onStartOnlineRace={() => {
              if (!navigatorOnline) return;
              onlineClientRef.current?.send({ type: 'room:start' });
            }}
            onStartMatchmaking={(durationMinutes: RoomDurationMinutes, trackIndex: number) => {
              if (!navigatorOnline) return;
              const client = ensureOnlineConnected();
              setOnlineError(null);
              setIsSearchingMatch(true);
              client.send({
                type: 'matchmaking:join',
                durationMinutes,
                trackIndex,
                appearance: profileToAppearance(profileRef.current),
              });
            }}
            onCancelMatchmaking={() => {
              onlineClientRef.current?.sendIfConnected({ type: 'matchmaking:leave' });
              setIsSearchingMatch(false);
            }}
            onClearOnlineError={() => setOnlineError(null)}
          />
        )}

        {(phase === 'playing' || phase === 'paused') && (
          <RaceHud
            hudRefs={hudRefs}
            mode={activeMode}
            level={activeLevel}
            onlineRoomCode={onlineRoom?.code ?? null}
            muted={muted}
            speedUnit={settings.speedUnit}
            controlMode={settings.controlMode}
            cameraView={settings.cameraView}
            onToggleCameraView={() => {
              soundRef.current?.ensureStarted();
              soundRef.current?.playUiClick();
              const nextView = settingsRef.current.cameraView === 'interior' ? 'chase' : 'interior';
              applySettings({ ...settingsRef.current, cameraView: nextView });
            }}
            onToggleMute={handleToggleMute}
            onPause={togglePause}
            onOpenSettings={() => {
              soundRef.current?.ensureStarted();
              if (gameStateRef.current.phase === 'playing') {
                togglePause();
              }
              setSettingsOpen(true);
            }}
            onSteerChange={(axis) => {
              soundRef.current?.ensureStarted();
              steerAxisRef.current = axis;
            }}
            onSliderInput={(norm) => {
              soundRef.current?.ensureStarted();
              sliderTargetRef.current = norm;
            }}
            onBoostChange={(active) => {
              soundRef.current?.ensureStarted();
              touchBoostRef.current = active;
            }}
            onRunChange={(active) => {
              soundRef.current?.ensureStarted();
              touchRunRef.current = active;
            }}
            onDropSpike={() => {
              soundRef.current?.ensureStarted();
              dropSpikeRef.current = true;
            }}
            onlineChatMessages={onlineChatMessages}
            onSendQuickChat={handleSendQuickChat}
            weatherId={resolveActiveWeather(
              settings.weatherMode,
              getTerrainForLevel(activeLevel).id,
              activeLevel
            )}
          />
        )}

        {(phase === 'paused' || phase === 'gameover') && !settingsOpen && !internetLostModal && (
          <StatusModal
            mode={phase === 'paused' ? 'paused' : 'gameover'}
            snapshot={finishSnapshot}
            activeGameMode={activeMode}
            isOnlineHost={Boolean(onlineRoom && onlineClientId && onlineRoom.hostId === onlineClientId)}
            speedUnit={settings.speedUnit}
            totalStars={getTotalStars(profile.levelStars)}
            newlyUnlockedTrophies={newlyUnlockedTrophies}
            onResume={togglePause}
            onRestart={() => startNewRace(activeMode, selectedChallengeId, activeLevel)}
            onNextLevel={(nextLvl) => startNewRace('solo', undefined, nextLvl)}
            onReturnTitle={returnToTitle}
            onReturnOnlineLobby={() => {
              onlineClientRef.current?.send({ type: 'room:reset_lobby' });
            }}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {internetLostModal && (
          <div
            data-testid="internet-lost-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="internet-lost-title"
            className="absolute inset-0 z-50 flex items-center justify-center p-5 bg-black/82 pointer-events-auto"
          >
            <div className="w-full max-w-[316px] rounded-2xl border border-rose-400/70 bg-[#0b1222] p-5 text-center shadow-2xl animate-modal-in">
              <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/20 border border-rose-400 flex items-center justify-center text-rose-300">
                <WifiOff className="w-6 h-6" />
              </div>
              <h2
                id="internet-lost-title"
                className="mt-3 text-lg font-black italic uppercase tracking-wider text-rose-300"
              >
                Problème de connexion internet
              </h2>
              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                La connexion internet a été coupée. La partie en ligne a été arrêtée. Vous pouvez revenir à l’écran de jeu ou lancer un mode hors ligne.
              </p>
              <button
                type="button"
                data-testid="internet-lost-return-btn"
                onClick={returnToTitle}
                className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black italic uppercase tracking-wider text-xs cursor-pointer shadow-lg"
              >
                <Home className="w-4 h-4" />
                <span>Retour à l’écran de jeu</span>
              </button>
            </div>
          </div>
        )}

        <SettingsModal
          open={settingsOpen}
          settings={settings}
          renderInfo={renderInfo}
          onChange={applySettings}
          onClose={() => setSettingsOpen(false)}
        />

        {trophiesOpen && (
          <TrophiesModal
            profile={profile}
            onClose={() => setTrophiesOpen(false)}
          />
        )}

        <LeaderboardModal
          open={leaderboardOpen}
          entries={leaderboardEntries}
          currentUserId={getLocalLeaderboardId()}
          loading={leaderboardLoading}
          cloudConnected={Boolean(googleUser?.emailVerified)}
          onRefresh={() => void syncAndLoadLeaderboard()}
          onOpenCloudSave={() => {
            setLeaderboardOpen(false);
            setCloudError(null);
            setCloudStatus(null);
            setCloudSaveOpen(true);
          }}
          onClose={() => setLeaderboardOpen(false)}
        />

        <GoogleSaveModal
          open={cloudSaveOpen}
          user={googleUser}
          rememberedAccounts={rememberedAccounts}
          busy={cloudBusy}
          statusMessage={cloudStatus}
          errorMessage={cloudError}
          lastSyncedLabel={lastSyncedLabel}
          onSignIn={(email) => void handleGoogleSignIn(email)}
          onSwitchAccount={() => void handleGoogleSignIn(undefined)}
          onRemoveAccount={(email) => setRememberedAccounts(removeRememberedGoogleAccount(email))}
          onSignOut={() => void handleGoogleSignOut()}
          onSaveCloud={() => void handleManualCloudSave()}
          onLoadCloud={() => void handleManualCloudRestore()}
          onClose={() => setCloudSaveOpen(false)}
        />
        </div>
      </div>
    </main>
  );
}
