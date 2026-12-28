import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRACK_LENGTH,
  ROAD_HALF_WIDTH,
  sampleTrackAt,
  type TrackSample,
} from './trackMath';
import {
  createInitialRaceState,
  stepRaceSimulation,
  stepTitleCruise,
  formatRaceTime,
  MAX_LANE_X,
  MPS_TO_KMH,
} from './raceEngine';
import {
  DEFAULT_SETTINGS,
  sanitizeSettings,
  convertSpeed,
  getSensitivityMultiplier,
} from './settings';
import {
  DEFAULT_PROFILE,
  buyOrEquipCar,
  getLevelDifficultyConfig,
  getStarsForPosition,
  getTerrainByIndex,
  getTerrainForLevel,
  getTotalStars,
  isTerrainUnlocked,
  purchaseUpgrade,
  sanitizeCustomText,
  sanitizeUsername,
  sellCar,
} from './profile';

test('sampleTrackAt produces unit orthogonal basis vectors along the skyway', () => {
  const sample: TrackSample = {
    s: 0,
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: -1,
    rx: 1,
    ry: 0,
    rz: 0,
    ux: 0,
    uy: 1,
    uz: 0,
    heading: 0,
    curvature: 0,
  };

  for (const s of [0, 600, 1800, 3600, 5600]) {
    sampleTrackAt(s, sample);
    const tMag = Math.hypot(sample.tx, sample.ty, sample.tz);
    const rMag = Math.hypot(sample.rx, sample.ry, sample.rz);
    const uMag = Math.hypot(sample.ux, sample.uy, sample.uz);
    assert.ok(Math.abs(tMag - 1) < 1e-4, `tangent unit length at s=${s}`);
    assert.ok(Math.abs(rMag - 1) < 1e-4, `right unit length at s=${s}`);
    assert.ok(Math.abs(uMag - 1) < 1e-4, `up unit length at s=${s}`);
    const dotTR = sample.tx * sample.rx + sample.ty * sample.ry + sample.tz * sample.rz;
    assert.ok(Math.abs(dotTR) < 1e-4, `tangent perpendicular to right at s=${s}`);
  }
});

test('formatRaceTime renders MM:SS.cc cleanly', () => {
  assert.equal(formatRaceTime(0), '00:00.00');
  assert.equal(formatRaceTime(84450), '01:24.45');
  assert.equal(formatRaceTime(125090), '02:05.09');
});

test('car survives opening frames without input and stays inside guardrails', () => {
  const state = createInitialRaceState(null);
  state.phase = 'playing';

  for (let i = 0; i < 180; i++) {
    stepRaceSimulation(state, 1 / 60, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      boostHeld: false,
      brakeHeld: false,
    });
  }

  const player = state.racers[state.playerIndex];
  assert.ok(player.s > 100, 'player advances smoothly without input');
  assert.ok(Math.abs(player.laneX) <= ROAD_HALF_WIDTH, 'player remains within road width');
  assert.equal(state.phase, 'playing');
});

test('steering and nitro boost alter laneX, speed, and nitro reserve', () => {
  const state = createInitialRaceState(null);
  state.phase = 'playing';
  state.trackItems = [];
  const startNitro = state.nitro;

  for (let i = 0; i < 45; i++) {
    stepRaceSimulation(state, 1 / 60, {
      steerAxis: 1,
      sliderTargetNormalized: null,
      boostHeld: true,
      brakeHeld: false,
    });
  }

  const player = state.racers[state.playerIndex];
  assert.ok(player.laneX > 1.0, 'steering right moves car to positive laneX');
  assert.ok(player.laneX <= MAX_LANE_X, 'guardrail clamps laneX');
  assert.ok(player.speedMps * MPS_TO_KMH > 235, 'nitro pushes speed past normal cruise');
  assert.ok(state.nitro < startNitro, 'nitro depletes while boosting');
});

test('crossing TRACK_LENGTH transitions to gameover and freezes snapshot', () => {
  const state = createInitialRaceState(95000);
  state.phase = 'playing';
  state.racers[state.playerIndex].s = TRACK_LENGTH - 2;
  state.elapsedMs = 62000;

  stepRaceSimulation(state, 0.05, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: true,
    brakeHeld: false,
  });

  assert.equal(state.phase, 'gameover');
  assert.ok(state.finishSnapshot !== null);
  assert.equal(state.finishSnapshot.isNewBest, true);
  assert.equal(state.bestTimeMs, state.finishSnapshot.finishTimeMs);
});

test('title cruise wraps smoothly without leaving track bounds', () => {
  const state = createInitialRaceState(null);
  state.racers[0].s = TRACK_LENGTH - 240;
  stepTitleCruise(state, 0.05);
  assert.ok(state.racers[0].s < 1000, 'title cruise loops back smoothly');
});

test('settings sanitization clamps volumes and falls back on invalid values', () => {
  const clean = sanitizeSettings({
    musicVolume: 1.5,
    sfxVolume: -0.4,
    soundtrackMood: 'invalid' as 'synthwave',
    steeringSensitivity: 'high',
    cameraShake: false,
    speedUnit: 'mph',
    carColorHex: 0x1d70e8,
  });

  assert.equal(clean.musicVolume, 1);
  assert.equal(clean.sfxVolume, 0);
  assert.equal(clean.soundtrackMood, DEFAULT_SETTINGS.soundtrackMood);
  assert.equal(clean.steeringSensitivity, 'high');
  assert.equal(clean.cameraShake, false);
  assert.equal(clean.speedUnit, 'mph');
  assert.equal(clean.carColorHex, 0x1d70e8);
});

test('convertSpeed and getSensitivityMultiplier compute expected values', () => {
  assert.equal(convertSpeed(200, 'kmh'), 200);
  assert.equal(convertSpeed(161, 'mph'), 100);
  assert.ok(getSensitivityMultiplier('high') > getSensitivityMultiplier('normal'));
  assert.ok(getSensitivityMultiplier('low') < getSensitivityMultiplier('normal'));
});

test('obstacles stay fixed and intact after impact, shield absorbs impact, and speed pads boost velocity without slowdown items', () => {
  const state = createInitialRaceState(null, { mode: 'solo', seed: 42 });
  state.phase = 'playing';

  // Ensure zero slowdown items exist in generated tracks
  assert.equal(
    state.trackItems.some((item) => (item.kind as string) === 'slowdown'),
    false,
    'slowdown items must be completely removed'
  );

  const player = state.racers[0];
  player.speedMps = 68;

  // Collect coin, speed_pad, and shield_pickup
  state.trackItems = [
    { id: 1, kind: 'coin', s: player.s + 0.5, laneX: 0, collected: false },
    { id: 2, kind: 'speed_pad', s: player.s + 0.9, laneX: 0, collected: false },
    { id: 3, kind: 'shield_pickup', s: player.s + 1.2, laneX: 0, collected: false },
  ];
  stepRaceSimulation(state, 0.03, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.equal(state.coinsCollected, 15);
  assert.ok(player.speedBoostTimer > 1.5, 'speed pad grants turbo speed boost');
  assert.ok(player.shieldTimer > 5.0, 'shield pickup grants protective shield');

  // Hit a fixed obstacle WHILE shielded: obstacle stays intact (collected === false), shield absorbs it with zero speed loss
  const fixedObstacle = { id: 4, kind: 'obstacle' as const, s: player.s + 0.7, laneX: player.laneX, collected: false };
  state.trackItems = [fixedObstacle];
  const speedWithShield = player.speedMps;
  stepRaceSimulation(state, 0.03, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.equal(fixedObstacle.collected, false, 'fixed obstacle must remain intact after collision');
  assert.equal(player.shieldTimer, 0, 'shield is consumed absorbing impact');
  assert.ok(player.speedMps >= speedWithShield * 0.95, 'shield prevents speed crash');

  // Hit the same fixed obstacle unshielded after cooldown: obstacle STILL stays intact and slows car
  player.obstacleHitCooldown = 0;
  fixedObstacle.s = player.s + 0.7;
  fixedObstacle.laneX = player.laneX;
  const speedBeforeCrash = player.speedMps;
  stepRaceSimulation(state, 0.03, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.equal(fixedObstacle.collected, false, 'fixed obstacle remains intact even unshielded');
  assert.ok(player.speedMps < speedBeforeCrash * 0.85, 'unshielded obstacle collision slows player');
});

test('bomb crates and bomb projectiles are completely removed from simulation', () => {
  const state = createInitialRaceState(null, { mode: 'solo', seed: 7 });
  state.phase = 'playing';

  assert.equal(
    state.trackItems.some((it) => it.kind === 'bomb_crate'),
    false,
    'no bomb crates generated on track'
  );
  assert.equal(state.bombsAmmo, 0);
  assert.equal(state.maxBombs, 0);

  stepRaceSimulation(state, 0.03, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
    fireBombJustPressed: true,
    fireDoubleBombJustPressed: true,
  });
  assert.equal(state.bombs.length, 0, 'no bomb projectiles spawned');
  assert.equal(state.bombsHit, 0);
});

test('garage buy/sell, infinite level difficulty progression, and text sanitization work cleanly', () => {
  assert.equal(sanitizeUsername('  turbo_fox!! '), 'TURBO_FOX');
  assert.equal(sanitizeCustomText('rc 2027 racing extra'), 'RC 2027 RACI');

  const buyRes = buyOrEquipCar({ ...DEFAULT_PROFILE, coins: 1500 }, 'kurogane-r');
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.profile.coins, 400);
  assert.equal(buyRes.profile.equippedCarId, 'kurogane-r');

  const upRes = purchaseUpgrade(buyRes.profile, 'engine');
  assert.equal(upRes.ok, true);
  assert.equal(upRes.profile.upgrades.engine, 2);
  assert.equal(upRes.profile.coins, 150);

  const sellRes = sellCar(upRes.profile, 'kurogane-r');
  assert.equal(sellRes.ok, true);
  assert.equal(sellRes.earnedCoins, 720);
  assert.equal(sellRes.profile.coins, 870);
  assert.equal(sellRes.profile.equippedCarId, 'veloce-gt');

  const lvl1 = getLevelDifficultyConfig(1);
  const lvl12 = getLevelDifficultyConfig(12);
  const lvl50 = getLevelDifficultyConfig(50);
  const lvl65 = getLevelDifficultyConfig(65);
  assert.ok(lvl12.rivalSpeedBonusKmh > lvl1.rivalSpeedBonusKmh, 'difficulty scales with level');
  assert.ok(lvl50.coinMultiplier > lvl12.coinMultiplier, 'rewards scale into infinite levels');
  assert.equal(lvl50.tierLabel, 'Maître');
  assert.equal(lvl65.tierLabel, 'Infini');
});

test('podium awards 3/2/1 stars for 1st/2nd/3rd and marks 4th+ as defeat (0 stars, levelPassed=false)', () => {
  assert.equal(getStarsForPosition(1, 'solo', false), 3);
  assert.equal(getStarsForPosition(2, 'solo', false), 2);
  assert.equal(getStarsForPosition(3, 'solo', false), 1);
  assert.equal(getStarsForPosition(4, 'solo', false), 0);
  assert.equal(getStarsForPosition(6, 'solo', false), 0);

  // Finish race in 4th place -> lost (rejouer)
  const lostState = createInitialRaceState(null, { mode: 'solo', level: 5 });
  lostState.phase = 'playing';
  lostState.trackItems = [];
  lostState.racers[1].s = TRACK_LENGTH + 30;
  lostState.racers[2].s = TRACK_LENGTH + 20;
  lostState.racers[3].s = TRACK_LENGTH + 10;
  lostState.racers[0].s = TRACK_LENGTH - 1;
  stepRaceSimulation(lostState, 0.05, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.equal(lostState.phase, 'gameover');
  assert.equal(lostState.finishSnapshot?.position, 4);
  assert.equal(lostState.finishSnapshot?.levelPassed, false);
  assert.equal(lostState.finishSnapshot?.starsEarned, 0);

  // Finish race in 2nd place -> 2 stars and level passed
  const podiumState = createInitialRaceState(null, { mode: 'solo', level: 14 });
  podiumState.phase = 'playing';
  podiumState.trackItems = [];
  podiumState.racers[1].s = TRACK_LENGTH + 20;
  podiumState.racers[0].s = TRACK_LENGTH - 1;
  stepRaceSimulation(podiumState, 0.05, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.equal(podiumState.phase, 'gameover');
  assert.equal(podiumState.finishSnapshot?.position, 2);
  assert.equal(podiumState.finishSnapshot?.levelPassed, true);
  assert.equal(podiumState.finishSnapshot?.starsEarned, 2);
});

test('Africa terrain map assigns 20 levels per country and gates each new terrain by +32 stars', () => {
  const t0 = getTerrainByIndex(0);
  const t1 = getTerrainByIndex(1);
  const t2 = getTerrainByIndex(2);

  assert.equal(t0.country, 'Afrique · Sahara');
  assert.equal(t0.levelStart, 1);
  assert.equal(t0.levelEnd, 20);
  assert.equal(t0.requiredStars, 0);

  assert.equal(t1.country, 'Maroc');
  assert.equal(t1.levelStart, 21);
  assert.equal(t1.levelEnd, 40);
  assert.equal(t1.requiredStars, 32);

  assert.equal(t2.country, 'Côte d’Ivoire');
  assert.equal(t2.levelStart, 41);
  assert.equal(t2.levelEnd, 60);
  assert.equal(t2.requiredStars, 64);

  assert.equal(getTerrainForLevel(1).index, 0);
  assert.equal(getTerrainForLevel(20).index, 0);
  assert.equal(getTerrainForLevel(21).index, 1);
  assert.equal(getTerrainForLevel(41).index, 2);

  assert.equal(isTerrainUnlocked(0, 0), true);
  assert.equal(isTerrainUnlocked(1, 31), false);
  assert.equal(isTerrainUnlocked(1, 32), true);
  assert.equal(isTerrainUnlocked(2, 63), false);
  assert.equal(isTerrainUnlocked(2, 64), true);

  const total = getTotalStars({ 1: 3, 2: 2, 3: 1 });
  assert.equal(total, 6);
});

test('rivals deploy turbo boosts and shields without bombs during solo races', () => {
  const state = createInitialRaceState(null, { mode: 'solo', level: 8, seed: 101 });
  state.phase = 'playing';
  state.trackItems = [];

  const player = state.racers[0];
  const rival = state.racers[1];

  rival.s = player.s - 18;
  rival.laneX = player.laneX;
  rival.rivalAbilityTimer = 0.01;

  let sawRivalShieldOrBoost = false;

  for (let i = 0; i < 360; i++) {
    stepRaceSimulation(state, 1 / 60, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      boostHeld: false,
      brakeHeld: false,
    });
    if (state.racers.some((r) => !r.isPlayer && (r.shieldTimer > 0 || r.speedBoostTimer > 0))) {
      sawRivalShieldOrBoost = true;
    }
  }

  assert.equal(state.bombs.length, 0, 'rivals never deploy bombs');
  assert.equal(sawRivalShieldOrBoost, true, 'rivals should activate turbo or shields');

  // Verify player shield blocks an obstacle impact
  player.shieldTimer = 4;
  const speedBeforeBlock = player.speedMps;
  state.trackItems = [
    { id: 99, kind: 'obstacle', obstacleVariant: 'barrier', s: player.s + 0.4, laneX: player.laneX, collected: false },
  ];
  stepRaceSimulation(state, 0.02, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.equal(player.shieldTimer, 0, 'player shield absorbs obstacle collision');
  assert.ok(player.speedMps >= speedBeforeBlock * 0.9, 'shielded player keeps velocity');
});

test('race starts with 3, 2, 1, GO! countdown holding racers at grid before launch', () => {
  const state = createInitialRaceState(null, { mode: 'solo', level: 1, countdownSec: 3.0 });
  state.phase = 'playing';

  const player = state.racers[0];
  const initialPlayerS = player.s;
  assert.equal(player.speedMps, 0, 'player should hold stationary on grid during countdown');

  let sawTick2 = false;
  let sawTick1 = false;
  let sawGo = false;

  // Step 2.5 seconds -> still holding in countdown (3 -> 2 -> 1)
  for (let i = 0; i < 50; i++) {
    stepRaceSimulation(state, 0.05, {
      steerAxis: 1,
      sliderTargetNormalized: null,
      boostHeld: true,
      brakeHeld: false,
    });
    for (const ev of state.events) {
      if (ev.type === 'countdown_tick' && ev.intensity === 2) sawTick2 = true;
      if (ev.type === 'countdown_tick' && ev.intensity === 1) sawTick1 = true;
    }
  }
  assert.equal(sawTick2, true, 'should emit countdown tick for 2');
  assert.equal(sawTick1, true, 'should emit countdown tick for 1');
  assert.equal(player.s, initialPlayerS, 'car must not advance before GO!');
  assert.equal(state.elapsedMs, 0, 'race clock waits for GO!');

  // Step past 3.0s -> GO! fires and cars accelerate forward (0.5s remaining + 0.75s driving)
  for (let i = 0; i < 25; i++) {
    stepRaceSimulation(state, 0.05, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      boostHeld: true,
      brakeHeld: false,
    });
    if (state.events.some((ev) => ev.type === 'countdown_go')) {
      sawGo = true;
    }
  }
  assert.equal(sawGo, true, 'should emit countdown_go event at 0');
  assert.ok(state.goBannerTimer > 0, 'GO! banner stays visible briefly after launch');
  assert.ok(player.s > initialPlayerS + 10, 'cars launch down the track after GO!');
  assert.ok(state.elapsedMs > 0, 'race timer advances after GO!');
});

test('circuit length and time-trial targets span 1 to 2 minutes of racing', async () => {
  const { TIME_TRIAL_CHALLENGES } = await import('./profile');
  assert.equal(TRACK_LENGTH, 5600);
  for (const ch of TIME_TRIAL_CHALLENGES) {
    assert.ok(ch.targetTimeMs >= 60_000 && ch.targetTimeMs <= 120_000, `${ch.id} target is between 1 and 2 minutes`);
  }
});

test('online mode spawns only connected human friends (zero AI bots) and finalizes server standings', async () => {
  const { finalizeOnlineRaceState, syncOnlineRemoteRacers } = await import('./raceEngine');
  const mockPlayers = [
    {
      id: 'host-1',
      slotIndex: 0,
      isHost: true,
      appearance: {
        username: 'HOST',
        carId: 'veloce-gt',
        colorHex: 0xb80e2a,
        accentHex: 0x111827,
        rimStyle: 'chrome' as const,
        flagId: 'sn',
        customText: 'HOST',
        customTextColor: '#ffffff',
      },
      s: 22,
      laneX: -3,
      speedMps: 0,
      steerAngle: 0,
      bodyRoll: 0,
      isBoosting: false,
      shieldActive: false,
      speedBoostActive: false,
      stunned: false,
      bombsHit: 0,
      connected: true,
    },
    {
      id: 'friend-2',
      slotIndex: 1,
      isHost: false,
      appearance: {
        username: 'AMI_2',
        carId: 'kurogane-r',
        colorHex: 0x1d70e8,
        accentHex: 0xffffff,
        rimStyle: 'cyan' as const,
        flagId: 'ci',
        customText: 'AMI 2',
        customTextColor: '#ffffff',
      },
      s: 22,
      laneX: 3,
      speedMps: 0,
      steerAngle: 0,
      bodyRoll: 0,
      isBoosting: false,
      shieldActive: false,
      speedBoostActive: false,
      stunned: false,
      bombsHit: 0,
      connected: true,
    },
  ];

  const onlineState = createInitialRaceState(null, {
    mode: 'online',
    onlinePlayers: mockPlayers,
    localOnlinePlayerId: 'host-1',
    onlineDurationMs: 180_000,
    countdownSec: 0,
    seed: 12345,
  });
  onlineState.phase = 'playing';

  assert.equal(onlineState.racers.length, 2, 'zero AI bots added in online mode');
  assert.equal(onlineState.racers[0].id, 'host-1');
  assert.equal(onlineState.racers[1].isRemoteHuman, true);

  syncOnlineRemoteRacers(
    onlineState,
    [{ ...mockPlayers[1], s: 120, laneX: 1.5, speedMps: 65 }],
    175_000,
    0
  );
  assert.ok(onlineState.racers[1].s > 50, 'remote human racer reconciles toward server snapshot');

  const snap = finalizeOnlineRaceState(onlineState, [
    {
      playerId: 'host-1',
      username: 'HOST',
      position: 1,
      distanceMeters: 4200,
      topSpeedKmh: 265,
      bombsHit: 1,
      flagId: 'sn',
      colorHex: 0xb80e2a,
    },
    {
      playerId: 'friend-2',
      username: 'AMI_2',
      position: 2,
      distanceMeters: 3980,
      topSpeedKmh: 254,
      bombsHit: 0,
      flagId: 'ci',
      colorHex: 0x1d70e8,
    },
  ]);

  assert.equal(onlineState.phase, 'gameover');
  assert.equal(snap.position, 1);
  assert.equal(snap.starsEarned, 3);
  assert.equal(snap.onlineStandings?.length, 2);
});

test('6 animated drivers include Andingla plus exact EXP/prices, boost EXP, and online mode equalizes all cars', async () => {
  const {
    CHARACTER_CATALOG,
    buyOrEquipCharacter,
    computeRaceExpEarned,
    getCarPerformanceStats,
    getOnlineRankingRewardPack,
  } = await import('./profile');

  assert.equal(CHARACTER_CATALOG.length, 6);
  const andingla = CHARACTER_CATALOG.find((c) => c.id === 'andingla');
  const cherif = CHARACTER_CATALOG.find((c) => c.id === 'cherif-kane');
  const abdou = CHARACTER_CATALOG.find((c) => c.id === 'abdou-faye');
  const ogo = CHARACTER_CATALOG.find((c) => c.id === 'ogo');
  const city = CHARACTER_CATALOG.find((c) => c.id === 'ndiaye-city');
  const nopp = CHARACTER_CATALOG.find((c) => c.id === 'ndiaye-nopp');

  assert.ok(andingla && cherif && abdou && ogo && city && nopp);
  assert.equal(andingla.priceCoins, 0);
  assert.equal(andingla.priceDiamonds, 0);
  assert.equal(DEFAULT_PROFILE.equippedCharacterId, 'andingla');
  assert.equal(cherif.priceCoins, 35000);
  assert.equal(cherif.priceDiamonds, 1000);
  assert.equal(cherif.expIsMultiplier, true);
  assert.equal(cherif.expBonusValue, 1000);

  assert.equal(abdou.priceCoins, 16000);
  assert.equal(abdou.priceDiamonds, 700);
  assert.equal(abdou.expBonusValue, 500);

  for (const c of [ogo, city, nopp]) {
    assert.equal(c.priceCoins, 12000);
    assert.equal(c.priceDiamonds, 450);
    assert.equal(c.expBonusValue, 350);
  }

  // Buy & equip Chérif Kane
  const richProfile = { ...DEFAULT_PROFILE, coins: 40000, diamonds: 1500 };
  const res = buyOrEquipCharacter(richProfile, 'cherif-kane');
  assert.equal(res.ok, true);
  assert.equal(res.profile.coins, 5000);
  assert.equal(res.profile.diamonds, 500);
  assert.equal(res.profile.equippedCharacterId, 'cherif-kane');

  // EXP multiplier vs flat bonus (stock profile with no driver equipped vs equipped drivers)
  const noDriverProfile = { ...DEFAULT_PROFILE, equippedCharacterId: null };
  assert.equal(computeRaceExpEarned(1, 'solo', noDriverProfile), 120);
  assert.equal(computeRaceExpEarned(1, 'solo', res.profile), 120_000);
  assert.equal(computeRaceExpEarned(1, 'solo', { ...DEFAULT_PROFILE, equippedCharacterId: 'abdou-faye' }), 620);
  assert.equal(computeRaceExpEarned(1, 'solo', { ...DEFAULT_PROFILE, equippedCharacterId: 'ogo' }), 470);
  assert.equal(computeRaceExpEarned(1, 'online', res.profile), 140);

  // Online ranking coin reward packs
  assert.equal(getOnlineRankingRewardPack(1).coins, 5000);
  assert.equal(getOnlineRankingRewardPack(2).coins, 3000);
  assert.equal(getOnlineRankingRewardPack(3).coins, 1800);
  assert.equal(getOnlineRankingRewardPack(6).coins, 750);

  // Solo uses upgrades + character; Online forces 100% equal baseline stats
  const maxedProfile = {
    ...res.profile,
    equippedCarId: 'valhalla-z',
    upgrades: { engine: 5, accel: 5, nitro: 5, bombs: 5 },
  };
  const soloStats = getCarPerformanceStats(maxedProfile, 'solo');
  const onlineStatsMaxed = getCarPerformanceStats(maxedProfile, 'online');
  const onlineStatsStock = getCarPerformanceStats(DEFAULT_PROFILE, 'online');

  assert.ok(soloStats.topSpeedBonusKmh > onlineStatsMaxed.topSpeedBonusKmh);
  assert.deepEqual(onlineStatsMaxed, onlineStatsStock, 'online mode equalizes all cars');
});

test('track includes dirt dunes, 4 road zones, 4 obstacle variants, zero animals, and ~10% multi-use volant', async () => {
  const { getRoadZoneAt } = await import('./trackMath');

  assert.equal(getRoadZoneAt(200), 'asphalt');
  assert.equal(getRoadZoneAt(900), 'dirt_dune');
  assert.equal(getRoadZoneAt(1700), 'laterite');
  assert.equal(getRoadZoneAt(2500), 'coastal');

  const state = createInitialRaceState(null, { mode: 'solo', level: 4, seed: 99 });
  state.phase = 'playing';

  const volantCount = state.trackItems.filter((it) => it.kind === 'volant').length;
  assert.ok(volantCount >= 1 && volantCount <= 22, 'volant flight pickup spawns at ~10% rate');

  assert.equal(
    state.trackItems.some((it) => (it.kind as string) === 'animal'),
    false,
    'dangerous road animals are completely removed'
  );

  const variants = new Set(
    state.trackItems
      .filter((it) => it.kind === 'obstacle')
      .map((it) => it.obstacleVariant)
  );
  assert.ok(variants.size >= 4, 'track spawns all 4 obstacle variants');

  // Test Volant pickup lifts car over obstacle safely
  const player = state.racers[0];
  state.flightUsedInRace = false;
  state.trackItems = [
    { id: 101, kind: 'volant', s: player.s + 0.5, laneX: player.laneX, collected: false },
    { id: 102, kind: 'obstacle', obstacleVariant: 'rock', s: player.s + 6, laneX: player.laneX, collected: false },
  ];
  for (let i = 0; i < 12; i++) {
    stepRaceSimulation(state, 0.04, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      boostHeld: false,
      brakeHeld: false,
    });
  }
  assert.equal(state.flightUsedInRace, true);
  assert.ok(player.flightTimer > 4, 'volant triggers multi-second flight');
  assert.ok(player.altitudeY > 2.5, 'car lifts into the air to fly over obstacles');
  assert.equal(player.hitFlashTimer, 0, 'flying car clears ground obstacles without crashing');
});

test('online mode requires Accélérer while solo mode auto-accelerates', () => {
  const onlineState = createInitialRaceState(null, {
    mode: 'online',
    countdownSec: 0,
    seed: 55,
  });
  onlineState.phase = 'playing';
  onlineState.trackItems = [];

  const onlinePlayer = onlineState.racers[0];
  const startS = onlinePlayer.s;

  // 1. Online mode stays completely stopped when Accélérer (runHeld) is NOT held
  for (let i = 0; i < 60; i++) {
    stepRaceSimulation(onlineState, 1 / 60, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      runHeld: false,
      boostHeld: true, // even nitro must NOT launch without gas
      brakeHeld: false,
    });
  }
  assert.equal(onlinePlayer.speedMps, 0, 'online car stays stopped when Accélérer is released');
  assert.equal(onlinePlayer.s, startS, 'online car does not move without Accélérer');

  // 2. Holding Accélérer launches and accelerates cleanly
  for (let i = 0; i < 180; i++) {
    stepRaceSimulation(onlineState, 1 / 60, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      runHeld: true,
      boostHeld: false,
      brakeHeld: false,
    });
  }
  assert.ok(onlinePlayer.speedMps > 55, 'online car accelerates once Accélérer is held');
  assert.ok(onlinePlayer.s > startS + 80, 'online car advances down the track while accelerating');

  // 3. Releasing Accélérer slows the car back down toward 0
  const peakSpeed = onlinePlayer.speedMps;
  for (let i = 0; i < 90; i++) {
    stepRaceSimulation(onlineState, 1 / 60, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      runHeld: false,
      boostHeld: false,
      brakeHeld: false,
    });
  }
  assert.ok(onlinePlayer.speedMps < peakSpeed * 0.25, 'releasing Accélérer decelerates firmly');

  // 4. Solo mode still auto-accelerates even with runHeld: false
  const soloState = createInitialRaceState(null, { mode: 'solo', countdownSec: 0 });
  soloState.phase = 'playing';
  soloState.trackItems = [];
  const soloStartS = soloState.racers[0].s;
  for (let i = 0; i < 30; i++) {
    stepRaceSimulation(soloState, 1 / 60, {
      steerAxis: 0,
      sliderTargetNormalized: null,
      runHeld: false,
      boostHeld: false,
      brakeHeld: false,
    });
  }
  assert.ok(soloState.racers[0].s > soloStartS + 15, 'solo mode continues auto-accelerating');
});

test('online mode equalizes max speed, amplifies car-to-car battle, and forfeits leavers', async () => {
  const { RoomManager } = await import('../server/roomManager');
  const { sanitizeProfile } = await import('./profile');

  // Equalized max speed even with maxed engine upgrades
  const stockState = createInitialRaceState(null, {
    mode: 'online',
    countdownSec: 0,
    seed: 55,
    profile: sanitizeProfile({ upgrades: { engine: 0, accel: 0, nitro: 0, bombs: 0 } }),
  });
  const maxedState = createInitialRaceState(null, {
    mode: 'online',
    countdownSec: 0,
    seed: 55,
    profile: sanitizeProfile({ upgrades: { engine: 5, accel: 5, nitro: 5, bombs: 5 } }),
  });
  stockState.phase = 'playing';
  maxedState.phase = 'playing';
  stockState.trackItems = [];
  maxedState.trackItems = [];
  for (let i = 0; i < 600; i++) {
    const inp = { steerAxis: 0, sliderTargetNormalized: null, runHeld: true, boostHeld: false, brakeHeld: false };
    stepRaceSimulation(stockState, 1 / 60, inp);
    stepRaceSimulation(maxedState, 1 / 60, inp);
  }
  assert.ok(
    Math.abs(stockState.racers[0].speedMps - maxedState.racers[0].speedMps) < 0.01,
    'online max speed must be identical across players'
  );

  // Fierce car-to-car battle shove & sparks
  const battleState = createInitialRaceState(null, {
    mode: 'online',
    countdownSec: 0,
    seed: 77,
    onlinePlayers: [
      {
        id: 'p1',
        slotIndex: 0,
        isHost: true,
        appearance: {
          username: 'A',
          carId: 'veloce-gt',
          colorHex: 0xff0000,
          accentHex: 0x111111,
          rimStyle: 'chrome',
          flagId: 'sn',
          customText: 'A',
          customTextColor: '#ffffff',
        },
        s: 100,
        laneX: 0,
        speedMps: 60,
        steerAngle: 0,
        bodyRoll: 0,
        isBoosting: false,
        shieldActive: false,
        speedBoostActive: false,
        stunned: false,
        bombsHit: 0,
        connected: true,
      },
      {
        id: 'p2',
        slotIndex: 1,
        isHost: false,
        appearance: {
          username: 'B',
          carId: 'veloce-gt',
          colorHex: 0x00ff00,
          accentHex: 0x111111,
          rimStyle: 'chrome',
          flagId: 'fr',
          customText: 'B',
          customTextColor: '#ffffff',
        },
        s: 100,
        laneX: 0.9,
        speedMps: 60,
        steerAngle: 0,
        bodyRoll: 0,
        isBoosting: false,
        shieldActive: false,
        speedBoostActive: false,
        stunned: false,
        bombsHit: 0,
        connected: true,
      },
    ],
    localOnlinePlayerId: 'p1',
  });
  battleState.phase = 'playing';
  battleState.trackItems = [];
  battleState.racers[0].s = 100;
  battleState.racers[0].laneX = 0;
  battleState.racers[0].speedMps = 60;
  battleState.racers[1].s = 100;
  battleState.racers[1].laneX = 0.9;
  battleState.racers[1].speedMps = 60;
  stepRaceSimulation(battleState, 1 / 60, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    runHeld: true,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.ok(battleState.events.some((e) => e.type === 'bump'), 'side-by-side contact triggers battle bump');
  assert.ok(battleState.events.some((e) => e.type === 'spark'), 'side-by-side contact triggers battle sparks');

  // RoomManager forfeit on leave during active race
  const rm = new RoomManager();
  const baseApp = {
    username: 'P1',
    carId: 'veloce-gt',
    colorHex: 0xff0000,
    accentHex: 0x111111,
    rimStyle: 'chrome' as const,
    flagId: 'sn',
    customText: 'P1',
    customTextColor: '#ffffff',
  };
  const { room } = rm.createRoom('p1', baseApp, 2, 1000, 0);
  rm.joinRoom('p2', room.code, { ...baseApp, username: 'P2' }, 1050);
  const started = rm.startRace('p1', 1100);
  assert.equal(started.ok, true);
  // Give leaver higher distance to verify forfeit STILL ranks them last
  rm.applyTelemetry('p1', { s: 900, laneX: 0, speedMps: 70, steerAngle: 0, bodyRoll: 0, isBoosting: false, shieldActive: false, speedBoostActive: false, stunned: false, topSpeedKmh: 252 });
  rm.applyTelemetry('p2', { s: 400, laneX: 0, speedMps: 60, steerAngle: 0, bodyRoll: 0, isBoosting: false, shieldActive: false, speedBoostActive: false, stunned: false, topSpeedKmh: 216 });

  const leaveRes = rm.leaveRoom('p1', 5000);
  assert.ok(leaveRes.finishedRoom, 'leaving during active race immediately finishes the room');
  assert.equal(leaveRes.finishedRoom.phase, 'finished');
  assert.ok(leaveRes.standings && leaveRes.standings.length === 2);
  assert.equal(leaveRes.standings[0].playerId, 'p2', 'remaining player wins automatically');
  assert.equal(leaveRes.standings[0].forfeited, false);
  assert.equal(leaveRes.standings[1].playerId, 'p1', 'leaver is strictly ranked last');
  assert.equal(leaveRes.standings[1].forfeited, true);
  assert.equal(leaveRes.standings[1].rewardPackName, 'Abandon');
  assert.equal(leaveRes.standings[1].rewardCoins, 0);
});

test('rear spike (pointe) punctures rival tires', () => {
  const state = createInitialRaceState(null, { mode: 'solo', countdownSec: 0, seed: 12 });
  state.phase = 'playing';
  state.trackItems = [];

  const player = state.racers[0];
  const rival = state.racers[1];
  const startAmmo = state.spikeAmmo;
  assert.equal(startAmmo, 3);

  // Drop a spike behind the player
  stepRaceSimulation(state, 0.03, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
    dropSpikeJustPressed: true,
  });
  assert.equal(state.spikeAmmo, 2, 'dropping a spike consumes 1 ammo');
  const activeSpike = state.spikes.find((sp) => sp.active);
  assert.ok(activeSpike, 'active spike exists on track');

  // Position rival right onto the spike
  rival.s = activeSpike.s - 0.1;
  rival.laneX = activeSpike.laneX;
  rival.speedMps = 62;
  rival.shieldTimer = 0;
  rival.flightTimer = 0;
  stepRaceSimulation(state, 0.03, {
    steerAxis: 0,
    sliderTargetNormalized: null,
    boostHeld: false,
    brakeHeld: false,
  });
  assert.ok(rival.punctureTimer > 0, 'rival running over spike gets punctured tire');
  assert.equal(activeSpike.active, false, 'spike is consumed on tire puncture');
});

test('12 distinct scenic routes support online track selection and trophies unlock cleanly', async () => {
  const { getAllBaseTerrains, getTerrainByIndex, ROUTE_COUNT, sanitizeProfile } = await import('./profile');
  const { evaluateTrophiesAfterRace, evaluatePassiveTrophies } = await import('./trophies');

  assert.equal(ROUTE_COUNT, 12);
  const terrains = getAllBaseTerrains();
  assert.equal(terrains.length, 12);
  assert.equal(new Set(terrains.map((t) => t.id)).size, 12);
  assert.equal(getTerrainByIndex(9).id, 'bresil-rio');

  const onlineState = createInitialRaceState(null, {
    mode: 'online',
    terrainIndex: 7,
    seed: 123,
  });
  assert.equal(onlineState.onlineTerrainIndex, 7);

  const profile = sanitizeProfile({ coins: 100 });
  const afterRace = evaluateTrophiesAfterRace(
    profile,
    {
      mode: 'solo',
      level: 1,
      terrainIndex: 0,
      terrainCountry: 'Afrique',
      tierLabel: 'Facile',
      levelPassed: true,
      starsEarned: 3,
      challengeId: null,
      challengePassed: false,
      position: 1,
      totalRacers: 6,
      finishTimeMs: 42000,
      topSpeedKmh: 295,
      overtakes: 5,
      coinsCollected: 40,
      rewardCoins: 300,
      rewardDiamonds: 2,
      expEarned: 120,
      bombsHit: 0,
      isNewBest: true,
      bestTimeMs: 42000,
    },
    false
  );
  const unlockedIds = new Set(afterRace.profile.unlockedTrophyIds);
  assert.ok(unlockedIds.has('first_race'));
  assert.ok(unlockedIds.has('first_win'));
  assert.ok(unlockedIds.has('speed_280'));
  assert.ok(afterRace.profile.coins > profile.coins);

  const afterCar = evaluatePassiveTrophies({
    ...afterRace.profile,
    ownedCarIds: ['gt-horizon', 'phantom-rs'],
  });
  assert.ok(afterCar.profile.unlockedTrophyIds.includes('car_collector'));
});

test('settings sanitization preserves valid controlMode and falls back to buttons', () => {
  assert.equal(sanitizeSettings({ controlMode: 'wheel' }).controlMode, 'wheel');
  assert.equal(sanitizeSettings({ controlMode: 'slider' }).controlMode, 'slider');
  assert.equal(sanitizeSettings({ controlMode: 'infinity' as 'buttons' }).controlMode, 'buttons');
});

test('settings sanitization validates resolutionMode and graphicsQuality and adapts DPR to phone', async () => {
  const { computeRenderPixelRatio } = await import('./settings');
  assert.equal(sanitizeSettings({ resolutionMode: 'low', graphicsQuality: 'low' }).resolutionMode, 'low');
  assert.equal(sanitizeSettings({ resolutionMode: 'ultra', graphicsQuality: 'high' }).graphicsQuality, 'high');
  assert.equal(
    sanitizeSettings({ resolutionMode: '8k' as 'auto', graphicsQuality: 'mega' as 'auto' }).resolutionMode,
    'auto'
  );
  assert.equal(
    sanitizeSettings({ resolutionMode: '8k' as 'auto', graphicsQuality: 'mega' as 'auto' }).graphicsQuality,
    'auto'
  );

  // Small phone (844x390, DPR 3): low < medium < high <= ultra
  const lowDpr = computeRenderPixelRatio({
    resolutionMode: 'low',
    adaptiveTier: 'medium',
    devicePixelRatio: 3,
    viewportWidth: 844,
    viewportHeight: 390,
    isMobile: true,
  });
  const medDpr = computeRenderPixelRatio({
    resolutionMode: 'medium',
    adaptiveTier: 'medium',
    devicePixelRatio: 3,
    viewportWidth: 844,
    viewportHeight: 390,
    isMobile: true,
  });
  const highDpr = computeRenderPixelRatio({
    resolutionMode: 'high',
    adaptiveTier: 'medium',
    devicePixelRatio: 3,
    viewportWidth: 844,
    viewportHeight: 390,
    isMobile: true,
  });
  const ultraDpr = computeRenderPixelRatio({
    resolutionMode: 'ultra',
    adaptiveTier: 'medium',
    devicePixelRatio: 3,
    viewportWidth: 844,
    viewportHeight: 390,
    isMobile: true,
  });
  assert.ok(lowDpr < medDpr && medDpr <= highDpr && highDpr < ultraDpr);
  assert.ok(ultraDpr <= 2.5);

  // Auto mode scales with adaptiveTier
  const autoLow = computeRenderPixelRatio({
    resolutionMode: 'auto',
    adaptiveTier: 'low',
    devicePixelRatio: 2,
    viewportWidth: 844,
    viewportHeight: 390,
    isMobile: true,
  });
  const autoHigh = computeRenderPixelRatio({
    resolutionMode: 'auto',
    adaptiveTier: 'high',
    devicePixelRatio: 2,
    viewportWidth: 844,
    viewportHeight: 390,
    isMobile: true,
  });
  assert.ok(autoLow < autoHigh);
});

test('weather presets cover all 6 conditions, auto-weather adapts per terrain, and settings sanitize weatherMode', async () => {
  const {
    WEATHER_MODES,
    WEATHER_SPECS,
    getNextWeatherMode,
    getWeatherParticleCount,
    isWeatherId,
    isWeatherMode,
    resolveActiveWeather,
    resolveAutoWeather,
  } = await import('./weather');
  const { DEFAULT_SETTINGS, sanitizeSettings } = await import('./settings');

  assert.equal(DEFAULT_SETTINGS.weatherMode, 'auto');
  assert.equal(WEATHER_MODES.length, 7);
  assert.equal(isWeatherMode('auto'), true);
  assert.equal(isWeatherId('auto'), false);
  assert.equal(isWeatherId('storm'), true);
  assert.equal(isWeatherMode('tornado'), false);

  for (const id of ['sunny', 'rain', 'storm', 'snow', 'fog', 'sandstorm'] as const) {
    const spec = WEATHER_SPECS[id];
    assert.ok(spec.label.length > 0);
    assert.ok(spec.fogDensityMult > 0);
    if (spec.particleKind === 'none') {
      assert.equal(getWeatherParticleCount(spec, 'low'), 0);
      assert.equal(getWeatherParticleCount(spec, 'high'), 0);
    } else {
      assert.ok(getWeatherParticleCount(spec, 'low') > 0);
      assert.ok(getWeatherParticleCount(spec, 'low') < getWeatherParticleCount(spec, 'medium'));
      assert.ok(getWeatherParticleCount(spec, 'medium') < getWeatherParticleCount(spec, 'high'));
    }
  }

  // Terrain-appropriate auto weather
  assert.equal(resolveAutoWeather('afrique-sahara', 2), 'sandstorm');
  assert.equal(resolveAutoWeather('islande-aurore', 1), 'snow');
  assert.equal(resolveAutoWeather('ci-abidjan', 1), 'rain');
  assert.equal(resolveAutoWeather('ci-abidjan', 3), 'storm');
  assert.equal(resolveAutoWeather('japon-tokyo', 3), 'fog');
  assert.equal(resolveActiveWeather('snow', 'afrique-sahara', 1), 'snow');
  assert.equal(resolveActiveWeather('auto', 'islande-aurore', 1), 'snow');
  assert.equal(resolveActiveWeather('auto', 'afrique-sahara-2', 2), 'sandstorm');

  // Wet road sheen on rain/storm vs sunny
  assert.ok(WEATHER_SPECS.rain.roadRoughnessScale < WEATHER_SPECS.sunny.roadRoughnessScale);
  assert.ok(WEATHER_SPECS.storm.roadRoughnessScale < WEATHER_SPECS.rain.roadRoughnessScale);
  assert.equal(WEATHER_SPECS.storm.lightning, true);
  assert.equal(WEATHER_SPECS.sunny.lightning, false);

  // Cycle order wraps cleanly
  assert.equal(getNextWeatherMode('auto'), 'sunny');
  assert.equal(getNextWeatherMode('sandstorm'), 'auto');

  // Sanitization rejects invalid weatherMode values
  assert.equal(sanitizeSettings({ weatherMode: 'storm' }).weatherMode, 'storm');
  assert.equal(
    sanitizeSettings({ weatherMode: 'invalid' as never }).weatherMode,
    'auto'
  );
});

test('quick chat exposes exact 6 requested French phrases', async () => {
  const { QUICK_CHAT_PHRASES } = await import('../shared/multiplayerTypes');
  assert.deepEqual(QUICK_CHAT_PHRASES, [
    'Que le meilleur gagne',
    'Je parie que tu vas perdre contre moi',
    'Tu es si rapide',
    'Tu te crois plus rapide',
    'Félicitations',
    'Courage',
  ]);
});

test('leaderboardTypes sanitizes, computes points/score, sorts all modes, and merges entries cleanly', async () => {
  const {
    computeOnlinePoints,
    computeLeaderboardScore,
    sanitizeLeaderboardEntry,
    sortLeaderboardEntries,
    mergeLeaderboardLists,
  } = await import('../shared/leaderboardTypes');

  assert.equal(computeOnlinePoints(3, 5), 3 * 100 + 2 * 20);
  const rawA = sanitizeLeaderboardEntry({
    id: 'alice!!',
    username: '  alice_pro!! ',
    flagId: 'fr',
    trophiesCount: 10,
    totalTrophies: 14,
    bestTimeMs: 58_500,
    currentLevel: 8,
    highestLevel: 12,
    driverLevel: 5,
    totalStars: 24,
    onlineWins: 4,
    onlineRaces: 6,
    updatedAtMs: 1000,
  });
  assert.ok(rawA);
  assert.equal(rawA.id, 'alice');
  assert.equal(rawA.username, 'ALICE_PRO');
  assert.equal(rawA.onlinePoints, 440);
  assert.equal(rawA.score, computeLeaderboardScore(rawA));

  const rawB = sanitizeLeaderboardEntry({
    id: 'bob',
    username: 'BOB',
    flagId: 'sn',
    trophiesCount: 12,
    totalTrophies: 14,
    bestTimeMs: 65_000,
    currentLevel: 4,
    highestLevel: 6,
    driverLevel: 3,
    totalStars: 18,
    onlineWins: 1,
    onlineRaces: 2,
    updatedAtMs: 2000,
  });
  assert.ok(rawB);

  const byOverall = sortLeaderboardEntries([rawB, rawA], 'overall');
  assert.equal(byOverall[0].id, 'alice');

  const byOnline = sortLeaderboardEntries([rawB, rawA], 'online');
  assert.equal(byOnline[0].id, 'alice');

  const byTime = sortLeaderboardEntries([rawB, rawA], 'time');
  assert.equal(byTime[0].id, 'alice');

  const byTrophies = sortLeaderboardEntries([rawA, rawB], 'trophies');
  assert.equal(byTrophies[0].id, 'bob');

  const rawBNewer = sanitizeLeaderboardEntry({
    ...rawB,
    onlineWins: 5,
    onlineRaces: 6,
    updatedAtMs: 3000,
  });
  assert.ok(rawBNewer);
  const merged = mergeLeaderboardLists([rawBNewer], [rawA, rawB]);
  assert.equal(merged.length, 2);
  assert.equal(merged.find((e) => e.id === 'bob')?.onlineWins, 5);
});

test('cloudSavePayload fingerprint is deterministic and remote merge prefers strictly richer progress', async () => {
  const { computeSaveFingerprint, shouldApplyRemoteCloudSave } = await import(
    '../shared/cloudSavePayload'
  );
  const { sanitizeProfile } = await import('./profile');

  const p1 = sanitizeProfile({ coins: 1500, ownedCarIds: ['veloce-gt', 'kurogane-r'] });
  const p1Reordered = sanitizeProfile({ coins: 1500, ownedCarIds: ['kurogane-r', 'veloce-gt'] });
  const p2 = sanitizeProfile({ coins: 1850, ownedCarIds: ['veloce-gt', 'kurogane-r'] });

  assert.equal(
    computeSaveFingerprint(p1, 72000),
    computeSaveFingerprint(p1Reordered, 72000),
    'array order should not trigger redundant cloud writes'
  );
  assert.notEqual(
    computeSaveFingerprint(p1, 72000),
    computeSaveFingerprint(p2, 72000),
    'coin change must invalidate fingerprint for real-time auto-save'
  );
  assert.notEqual(
    computeSaveFingerprint(p1, 72000),
    computeSaveFingerprint(p1, 71500),
    'new best time must invalidate fingerprint'
  );

  assert.equal(
    shouldApplyRemoteCloudSave(
      { profile: p1, bestTimeMs: 75000 },
      { profile: p2, bestTimeMs: 75000 }
    ),
    true,
    'richer remote save should be applied'
  );
  assert.equal(
    shouldApplyRemoteCloudSave(
      { profile: p2, bestTimeMs: 75000 },
      { profile: p1, bestTimeMs: 75000 }
    ),
    false,
    'older/poorer remote save must not overwrite local progress'
  );
  assert.equal(
    shouldApplyRemoteCloudSave(
      { profile: p1, bestTimeMs: 75000 },
      { profile: p1, bestTimeMs: 71000 }
    ),
    true,
    'faster remote record breaks tie in favor of remote'
  );
});




