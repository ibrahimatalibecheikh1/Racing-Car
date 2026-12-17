import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MPS_TO_KMH,
  createInitialRaceState,
  formatRaceTime,
  stepRaceSimulation,
  stepTitleCruise,
  type GamePhase,
  type RaceSnapshot,
  type RaceWorldState,
} from './game/raceEngine';
import {
  TIME_TRIAL_CHALLENGES,
  buyOrEquipCar,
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
import { TRACK_LENGTH } from './game/trackMath';
import { createSkywayScene, type SkywaySceneController } from './game/skywayScene';
import { DynamicSoundtrackEngine } from './audio/dynamicSoundtrack';
import { IntroSplash } from './components/IntroSplash';
import { TitleOverlay, type HubTab } from './components/TitleOverlay';
import { RaceHud, type HudDomRefs } from './components/RaceHud';
import { StatusModal } from './components/StatusModal';
import { SettingsModal } from './components/SettingsModal';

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
  const sliderTargetRef = useRef<number | null>(null);
  const touchBoostRef = useRef<boolean>(false);
  const bombJustPressedRef = useRef<boolean>(false);

  const hudRefs = useRef<HudDomRefs>({
    positionText: null,
    totalRacersText: null,
    timerText: null,
    speedText: null,
    coinsText: null,
    bombsText: null,
    nitroBarFill: null,
    progressDot: null,
    draftBanner: null,
    shieldBanner: null,
    speedBanner: null,
    sliderThumb: null,
    sliderFill: null,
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(initialSettings);
  const [profile, setProfile] = useState<PlayerProfile>(initialProfile);

  const applyProfile = useCallback((next: PlayerProfile) => {
    profileRef.current = next;
    setProfile(next);
    saveProfile(next);
    sceneRef.current?.applyPlayerCustomization(next);
  }, []);

  const applySettings = useCallback(
    (next: GameSettings) => {
      settingsRef.current = next;
      setSettings(next);
      saveSettings(next);
      soundRef.current?.setMusicVolume(next.musicVolume);
      soundRef.current?.setSfxVolume(next.sfxVolume);
      soundRef.current?.setMood(next.soundtrackMood);
      sceneRef.current?.setCameraShakeEnabled(next.cameraShake);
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

      soundRef.current?.ensureStarted();
      keysHeldRef.current.clear();
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      bombJustPressedRef.current = false;

      const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
        mode: modeToRun,
        level: levelToRun,
        challengeId: challengeToRun,
        profile: profileRef.current,
        seed: Date.now() & 0xfffffff,
      });
      fresh.phase = 'playing';
      gameStateRef.current = fresh;

      sceneRef.current?.applyPlayerCustomization(profileRef.current);
      setFinishSnapshot(null);
      syncBodyState('playing');
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [activeMode, selectedChallengeId, syncBodyState]
  );

  const startNewRaceRef = useRef(startNewRace);
  startNewRaceRef.current = startNewRace;

  const togglePause = useCallback(() => {
    const current = gameStateRef.current.phase;
    if (current === 'playing') {
      keysHeldRef.current.clear();
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      bombJustPressedRef.current = false;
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
    sliderTargetRef.current = null;
    touchBoostRef.current = false;
    bombJustPressedRef.current = false;
    sceneRef.current?.setGarageShowcase(false, 0, 0.24);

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
  }, [syncBodyState]);

  const openMapHub = useCallback(() => {
    keysHeldRef.current.clear();
    sliderTargetRef.current = null;
    touchBoostRef.current = false;
    bombJustPressedRef.current = false;
    sceneRef.current?.setGarageShowcase(false, 0, 0.24);

    const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
      mode: 'solo',
      level: profileRef.current.currentLevel,
      profile: profileRef.current,
    });
    fresh.phase = 'title';
    gameStateRef.current = fresh;
    sceneRef.current?.applyPlayerCustomization(profileRef.current);
    activeHubTabRef.current = 'map';
    setActiveHubTab('map');
    setFinishSnapshot(null);
    syncBodyState('title');
  }, [syncBodyState]);

  const handleToggleMute = useCallback(() => {
    soundRef.current?.ensureStarted();
    if (soundRef.current) {
      const next = soundRef.current.toggleMute();
      setMuted(next);
    }
  }, []);

  const handleHubTabChange = useCallback(
    (tab: HubTab) => {
      activeHubTabRef.current = tab;
      setActiveHubTab(tab);
      if (tab === 'garage') {
        sceneRef.current?.setGarageShowcase(true, (turntableDeg * Math.PI) / 180, 0.24);
      } else {
        sceneRef.current?.setGarageShowcase(false, 0, 0.24);
      }
    },
    [turntableDeg]
  );

  const handleTurntableChange = useCallback((deg: number) => {
    setTurntableDeg(deg);
    sceneRef.current?.setGarageShowcase(true, (deg * Math.PI) / 180, 0.24);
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
    sceneRef.current = controller;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const fresh = createInitialRaceState(gameStateRef.current.bestTimeMs, {
        mode: 'solo',
        level: curProfile.currentLevel,
        profile: curProfile,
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
        controller.syncFromState(gameStateRef.current, 0.001, 0);
        controller.renderFrame();
      }
    });
    resizeObserver.observe(container);

    controller.syncFromState(gameStateRef.current, 0.016, 0);
    controller.renderFrame();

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

      if (currentPhase === 'title' && (code === 'Enter' || code === 'Space')) {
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

      if ((code === 'KeyB' || code === 'KeyF') && currentPhase === 'playing') {
        e.preventDefault();
        bombJustPressedRef.current = true;
        return;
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
      sliderTargetRef.current = null;
      touchBoostRef.current = false;
      bombJustPressedRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', clearInputs);

    let disposed = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let elapsedTotalSec = 0;

    const tick = () => {
      if (disposed) return;

      const nowMs = performance.now();
      const rawDt = (nowMs - lastTimeMs) / 1000;
      lastTimeMs = nowMs;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      elapsedTotalSec += dt;

      const state = gameStateRef.current;
      const activeSettings = settingsRef.current;

      if (state.phase === 'loading') {
        stepTitleCruise(state, dt);
      } else if (state.phase === 'title') {
        if (activeHubTabRef.current !== 'garage') {
          stepTitleCruise(state, dt);
        }
      } else if (state.phase === 'playing') {
        const keys = keysHeldRef.current;
        const left = keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0;
        const right = keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0;
        const boost =
          touchBoostRef.current ||
          keys.has('Space') ||
          keys.has('ArrowUp') ||
          keys.has('KeyW');
        const brake = keys.has('ArrowDown') || keys.has('KeyS');
        const fireBomb = bombJustPressedRef.current;
        bombJustPressedRef.current = false;

        stepRaceSimulation(state, dt, {
          steerAxis: right - left,
          sliderTargetNormalized: sliderTargetRef.current,
          boostHeld: boost,
          brakeHeld: brake,
          fireBombJustPressed: fireBomb,
          steerSensitivity: getSensitivityMultiplier(activeSettings.steeringSensitivity),
        });

        for (const ev of state.events) {
          if (ev.type === 'spark') sound.playSpark();
          else if (ev.type === 'bump') sound.playBump(ev.intensity);
          else if (ev.type === 'nitro_start') sound.playNitroStart();
          else if (ev.type === 'overtake') sound.playOvertake();
          else if (ev.type === 'coin' || ev.type === 'bomb_pickup') sound.playCoin();
          else if (ev.type === 'nitro_pickup') sound.playPickupNitro();
          else if (ev.type === 'speed_pickup') sound.playSpeedPad();
          else if (ev.type === 'shield_pickup') sound.playShieldPickup();
          else if (ev.type === 'shield_block') sound.playShieldBlock();
          else if (ev.type === 'bomb_launch') sound.playBombLaunch();
          else if (ev.type === 'explosion') sound.playExplosion();
          else if (ev.type === 'finish') {
            sound.playFinishFanfare(state.playerPosition <= 3);
          }
        }

        const player = state.racers[state.playerIndex];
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
        if (hudRefs.current.bombsText) {
          hudRefs.current.bombsText.textContent = String(state.bombsAmmo);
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

          const updatedProfile: PlayerProfile = {
            ...prevP,
            coins: prevP.coins + snap.rewardCoins,
            diamonds: prevP.diamonds + snap.rewardDiamonds,
            currentLevel: nextCurrentLevel,
            highestLevel: unlockedNextLevel,
            levelStars: nextLevelStars,
            completedChallenges: nextChallenges,
          };
          profileRef.current = updatedProfile;
          setProfile(updatedProfile);
          saveProfile(updatedProfile);

          setFinishSnapshot(snap);
          syncBodyState('gameover');
        }
      }

      const player = state.racers[state.playerIndex];
      const currentSpeedKmh = player.speedMps * MPS_TO_KMH;
      sound.update(dt, state.phase, currentSpeedKmh, state.isBoosting, state.isDrafting);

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
      document.removeEventListener('visibilitychange', clearInputs);
      controller.dispose();
      sound.dispose();
    };
  }, [handleToggleMute, syncBodyState, togglePause]);

  return (
    <main className="h-screen w-screen overflow-hidden bg-[#080b12] flex items-center justify-center">
      {/* Strict 9:16 Portrait Racing Viewport */}
      <div
        data-testid="portrait-viewport"
        className="relative h-full max-h-screen aspect-[9/16] max-w-full overflow-hidden bg-[#12192c] shadow-[0_0_60px_rgba(0,0,0,0.9)] border-x border-white/10"
      >
        {/* Isolated Three.js WebGL Mount */}
        <div ref={mountRef} data-testid="race-canvas-mount" className="absolute inset-0" />

        {phase === 'loading' && <IntroSplash onComplete={completeIntro} />}

        {phase === 'title' && (
          <TitleOverlay
            profile={profile}
            bestTimeFormatted={bestTimeMs !== null ? formatRaceTime(bestTimeMs) : null}
            muted={muted}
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
            onUpdateUsername={handleUpdateUsername}
            onBuyOrEquipCar={handleBuyOrEquipCar}
            onSellCar={handleSellCar}
            onPurchaseUpgrade={handlePurchaseUpgrade}
            onChangePaint={handleChangePaint}
            onChangeFlag={handleChangeFlag}
            onChangeCustomText={handleChangeCustomText}
          />
        )}

        {(phase === 'playing' || phase === 'paused') && (
          <RaceHud
            hudRefs={hudRefs}
            mode={activeMode}
            level={activeLevel}
            muted={muted}
            speedUnit={settings.speedUnit}
            onToggleMute={handleToggleMute}
            onPause={togglePause}
            onOpenSettings={() => {
              soundRef.current?.ensureStarted();
              if (gameStateRef.current.phase === 'playing') {
                togglePause();
              }
              setSettingsOpen(true);
            }}
            onSliderInput={(norm) => {
              soundRef.current?.ensureStarted();
              sliderTargetRef.current = norm;
            }}
            onBoostChange={(active) => {
              soundRef.current?.ensureStarted();
              touchBoostRef.current = active;
            }}
            onFireBomb={() => {
              soundRef.current?.ensureStarted();
              bombJustPressedRef.current = true;
            }}
          />
        )}

        {(phase === 'paused' || phase === 'gameover') && !settingsOpen && (
          <StatusModal
            mode={phase === 'paused' ? 'paused' : 'gameover'}
            snapshot={finishSnapshot}
            speedUnit={settings.speedUnit}
            totalStars={getTotalStars(profile.levelStars)}
            onResume={togglePause}
            onRestart={() => startNewRace(activeMode, selectedChallengeId, activeLevel)}
            onNextLevel={(nextLvl) => startNewRace('solo', undefined, nextLvl)}
            onReturnTitle={returnToTitle}
            onOpenMap={openMapHub}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        <SettingsModal
          open={settingsOpen}
          settings={settings}
          onChange={applySettings}
          onClose={() => setSettingsOpen(false)}
        />
      </div>
    </main>
  );
}
