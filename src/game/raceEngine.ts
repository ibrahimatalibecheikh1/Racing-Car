import {
  CAR_HALF_LENGTH,
  CAR_HALF_WIDTH,
  ONLINE_MAX_TRACK_LENGTH,
  ROAD_HALF_WIDTH,
  TRACK_LENGTH,
  getRoadZoneAt,
  sampleTrackAt,
  type RoadZoneType,
  type TrackSample,
} from './trackMath';
import {
  DEFAULT_PROFILE,
  TIME_TRIAL_CHALLENGES,
  computeRaceExpEarned,
  getCarPerformanceStats,
  getLevelDifficultyConfig,
  getOnlineRankingRewardPack,
  getStarsForPosition,
  getTerrainByIndex,
  getTerrainForLevel,
  type GameMode,
  type PlayerProfile,
} from './profile';
import type {
  OnlinePlayerSummary,
  OnlineStandingEntry,
} from '../shared/multiplayerTypes';

export type GamePhase = 'loading' | 'title' | 'playing' | 'paused' | 'gameover';

export type ObstacleVariant = 'barrier' | 'rock' | 'barrel' | 'tires';

export type TrackItemKind =
  | 'obstacle'
  | 'coin'
  | 'nitro_pad'
  | 'speed_pad'
  | 'shield_pickup'
  | 'bomb_crate'
  | 'volant';

export interface TrackItem {
  id: number;
  kind: TrackItemKind;
  obstacleVariant?: ObstacleVariant;
  s: number;
  laneX: number;
  collected: boolean;
}

export interface SpikeTrap {
  id: number;
  active: boolean;
  ownerId: string;
  ownerIsPlayer: boolean;
  s: number;
  laneX: number;
  life: number;
}

export interface BombProjectile {
  id: number;
  active: boolean;
  ownerIsPlayer: boolean;
  isDouble?: boolean;
  s: number;
  laneX: number;
  speedMps: number;
  life: number;
}

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  isRemoteHuman?: boolean;
  colorHex: number;
  accentHex: number;
  flagId: string;
  s: number; // distance along track (meters)
  laneX: number; // lateral offset from road center (-ROAD_HALF_WIDTH .. +ROAD_HALF_WIDTH)
  speedMps: number; // forward speed (meters per second)
  lateralVel: number;
  steerAngle: number; // visual wheel steer angle (-0.5..0.5)
  bodyRoll: number; // visual chassis roll
  baseTargetSpeedMps: number;
  aiStyle: 'sprinter' | 'sweeper' | 'blocker' | 'steady';
  aiLaneTarget: number;
  aiLaneTimer: number;
  rivalAbilityTimer: number;
  rivalBombsAmmo: number;
  scrapeCooldown: number;
  obstacleHitCooldown: number;
  hitFlashTimer: number;
  shieldTimer: number;
  speedBoostTimer: number;
  stunTimer: number;
  punctureTimer: number;
  flightTimer: number;
  altitudeY: number;
  explodedTimer: number;
  respawnProtectionTimer: number;
  recentBombHits: number;
  recentBombWindowTimer: number;
}

export interface RaceEvent {
  type:
    | 'spark'
    | 'bump'
    | 'overtake'
    | 'nitro_start'
    | 'draft'
    | 'finish'
    | 'coin'
    | 'nitro_pickup'
    | 'speed_pickup'
    | 'shield_pickup'
    | 'shield_block'
    | 'bomb_launch'
    | 'bomb_hit_remote'
    | 'bomb_pickup'
    | 'spike_drop'
    | 'spike_hit'
    | 'spike_hit_remote'
    | 'flight_start'
    | 'explosion'
    | 'respawn'
    | 'countdown_tick'
    | 'countdown_go';
  x: number;
  s: number;
  laneX: number;
  intensity: number; // 0..1
  targetId?: string;
  isDouble?: boolean;
}

export interface RaceSnapshot {
  mode: GameMode;
  level: number;
  terrainIndex: number;
  terrainCountry: string;
  tierLabel: string;
  levelPassed: boolean;
  starsEarned: number;
  challengeId: string | null;
  challengePassed: boolean;
  position: number;
  totalRacers: number;
  finishTimeMs: number;
  topSpeedKmh: number;
  overtakes: number;
  coinsCollected: number;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardPackName?: string;
  expEarned: number;
  bombsHit: number;
  isNewBest: boolean;
  bestTimeMs: number | null;
  onlineStandings?: OnlineStandingEntry[];
}

export interface RaceInput {
  steerAxis: number; // -1 (left) .. +1 (right)
  sliderTargetNormalized: number | null; // null if button/keyboard-only, or -1..+1 direct target lane
  runHeld?: boolean; // accelerates car (mandatory to move in online mode)
  boostHeld: boolean;
  brakeHeld: boolean;
  dropSpikeJustPressed?: boolean;
  fireBombJustPressed?: boolean;
  fireDoubleBombJustPressed?: boolean;
  steerSensitivity?: number;
}

export interface RaceWorldState {
  phase: GamePhase;
  mode: GameMode;
  level: number;
  onlineTerrainIndex?: number;
  tierLabel: string;
  challengeId: string | null;
  elapsedMs: number;
  onlineDurationMs: number;
  onlineRemainingMs: number;
  countdownSec: number;
  goBannerTimer: number;
  racers: RacerState[];
  playerIndex: number;
  playerPosition: number;
  nitro: number;
  maxNitro: number;
  isBoosting: boolean;
  isDrafting: boolean;
  topSpeedKmh: number;
  overtakes: number;
  prevPosition: number;
  cameraTrauma: number;
  hitstopTimer: number;
  bestTimeMs: number | null;
  finishSnapshot: RaceSnapshot | null;
  events: RaceEvent[];
  trackItems: TrackItem[];
  bombs: BombProjectile[];
  spikes: SpikeTrap[];
  spikeAmmo: number;
  maxSpikes: number;
  spikeCooldown: number;
  spikeRechargeTimer: number;
  bombsAmmo: number;
  maxBombs: number;
  bombCooldown: number;
  bombsHit: number;
  coinsCollected: number;
  driveDistanceMeters?: number;
  driveCoinCursorMeters?: number;
  onlineLocalCrossedFinish?: boolean;
  flightUsedInRace: boolean;
  currentRoadZone: RoadZoneType;
  playerTopSpeedBonusMps: number;
  playerAccelMultiplier: number;
  playerReliabilityFactor: number;
  playerProfileSnapshot: PlayerProfile;
}

export const MPS_TO_KMH = 3.6;
export const MAX_LANE_X = ROAD_HALF_WIDTH - CAR_HALF_WIDTH - 0.15;

const SOLO_ROSTER: Array<{
  name: string;
  colorHex: number;
  accentHex: number;
  flagId: string;
  startS: number;
  startLane: number;
  baseKmh: number;
  aiStyle: RacerState['aiStyle'];
}> = [
  { name: 'Veloce Blu', colorHex: 0x1d70e8, accentHex: 0xb6ff2e, flagId: 'ci', startS: 44, startLane: -3.2, baseKmh: 218, aiStyle: 'sweeper' },
  { name: 'Verde Corsa', colorHex: 0x18a957, accentHex: 0xffffff, flagId: 'br', startS: 48, startLane: 3.2, baseKmh: 222, aiStyle: 'blocker' },
  { name: 'Solstice V8', colorHex: 0xf59e0b, accentHex: 0x18181b, flagId: 'sn', startS: 96, startLane: -2.6, baseKmh: 228, aiStyle: 'sprinter' },
  { name: 'Kurogane RS', colorHex: 0x7c3aed, accentHex: 0x38bdf8, flagId: 'ke', startS: 144, startLane: 2.8, baseKmh: 233, aiStyle: 'sweeper' },
  { name: 'Titane Apex', colorHex: 0xe2e8f0, accentHex: 0xef4444, flagId: 'fr', startS: 192, startLane: 0.0, baseKmh: 238, aiStyle: 'sprinter' },
  { name: 'Azur Drift', colorHex: 0x06b6d4, accentHex: 0xfef08a, flagId: 'ma', startS: 14, startLane: 4.4, baseKmh: 210, aiStyle: 'steady' },
  { name: 'Obsidienne', colorHex: 0x334155, accentHex: 0xf97316, flagId: 'ml', startS: 8, startLane: -4.4, baseKmh: 206, aiStyle: 'steady' },
];

const _scratchSample: TrackSample = {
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

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickObstacleVariant(zone: RoadZoneType, roll: number): ObstacleVariant {
  if (zone === 'dirt_dune') {
    return roll < 0.45 ? 'rock' : roll < 0.78 ? 'barrel' : 'barrier';
  }
  if (zone === 'laterite') {
    return roll < 0.4 ? 'barrel' : roll < 0.75 ? 'rock' : 'tires';
  }
  if (zone === 'coastal') {
    return roll < 0.48 ? 'tires' : roll < 0.8 ? 'barrier' : 'barrel';
  }
  return roll < 0.5 ? 'barrier' : roll < 0.82 ? 'tires' : 'barrel';
}

function generateTrackItems(seed: number, mode: GameMode, level: number): TrackItem[] {
  const rand = mulberry32(seed + level * 1013);
  const diff = getLevelDifficultyConfig(level);
  const items: TrackItem[] = [];
  let nextId = 1;
  const lanes = [-5.4, -1.8, 1.8, 5.4];

  const stepMeters = mode === 'drive' ? 26 : Math.max(34, 48 - Math.floor((level - 1) * 0.8));
  const maxItemS =
    mode === 'online' || mode === 'drive' ? ONLINE_MAX_TRACK_LENGTH - 150 : TRACK_LENGTH - 110;

  if (mode === 'drive') {
    for (let s = 54; s < maxItemS; s += stepMeters) {
      const laneIdx = Math.floor(rand() * lanes.length);
      const laneX = lanes[laneIdx];
      const roll = rand();

      if (roll < 0.08) {
        items.push({ id: nextId++, kind: 'volant', s, laneX, collected: false });
      } else if (roll < 0.24) {
        items.push({
          id: nextId++,
          kind: rand() < 0.6 ? 'speed_pad' : 'nitro_pad',
          s,
          laneX,
          collected: false,
        });
      } else {
        const count = 3 + Math.floor(rand() * 2);
        for (let c = 0; c < count; c++) {
          items.push({
            id: nextId++,
            kind: 'coin',
            s: s + c * 7.5,
            laneX,
            collected: false,
          });
        }
        // Extra bonus parallel coin line sometimes
        if (roll > 0.72) {
          const altLane = lanes[(laneIdx + 2) % lanes.length];
          for (let c = 0; c < 2; c++) {
            items.push({
              id: nextId++,
              kind: 'coin',
              s: s + 4 + c * 8,
              laneX: altLane,
              collected: false,
            });
          }
        }
      }
    }
    return items;
  }

  for (let s = 68; s < maxItemS; s += stepMeters) {
    const laneIdx = Math.floor(rand() * lanes.length);
    const laneX = lanes[laneIdx];
    const roll = rand();
    const zone = getRoadZoneAt(s);

    // 10% volant (flying wings pickup) rate across track segments
    if (mode !== 'timetrial' && roll < 0.10) {
      items.push({ id: nextId++, kind: 'volant', s, laneX, collected: false });
      continue;
    }

    const remRoll = mode !== 'timetrial' ? (roll - 0.10) / 0.90 : roll;

    if (remRoll < Math.min(0.36, diff.obstacleRatio * 0.92)) {
      // Fixed intact obstacle (varied by road zone) + clean alternate lane pickup
      const obstacleVariant = pickObstacleVariant(zone, rand());
      items.push({ id: nextId++, kind: 'obstacle', obstacleVariant, s, laneX, collected: false });
      const altLane = lanes[(laneIdx + 1 + Math.floor(rand() * 2)) % lanes.length];
      items.push({ id: nextId++, kind: 'coin', s: s + 7, laneX: altLane, collected: false });
    } else if (remRoll < 0.56) {
      // Shield pickup ("Bouclier")
      items.push({ id: nextId++, kind: 'shield_pickup', s, laneX, collected: false });
    } else if (remRoll < 0.82) {
      // Speed boost pad ("Vitesse") or Nitro pad
      const padKind: TrackItemKind = rand() < 0.55 ? 'speed_pad' : 'nitro_pad';
      items.push({ id: nextId++, kind: padKind, s, laneX, collected: false });
    } else {
      // Arc of 2-3 gold coins
      const count = 2 + Math.floor(rand() * 2);
      for (let c = 0; c < count; c++) {
        items.push({
          id: nextId++,
          kind: 'coin',
          s: s + c * 10,
          laneX,
          collected: false,
        });
      }
    }
  }

  return items;
}

export interface CreateRaceOptions {
  mode?: GameMode;
  level?: number;
  challengeId?: string | null;
  profile?: PlayerProfile;
  seed?: number;
  countdownSec?: number;
  onlinePlayers?: OnlinePlayerSummary[];
  localOnlinePlayerId?: string;
  onlineDurationMs?: number;
  terrainIndex?: number;
}

export function createInitialRaceState(
  bestTimeMs: number | null = null,
  options: CreateRaceOptions = {}
): RaceWorldState {
  const mode: GameMode = options.mode ?? 'solo';
  const profile = options.profile ?? DEFAULT_PROFILE;
  const level = Math.max(1, options.level ?? profile.currentLevel ?? 1);
  const diff = getLevelDifficultyConfig(level);
  const initialCountdownSec = Math.max(0, options.countdownSec ?? 0);
  const onlineDurationMs = Math.max(60_000, options.onlineDurationMs ?? 120_000);

  const challengeId =
    mode === 'timetrial'
      ? options.challengeId ?? TIME_TRIAL_CHALLENGES[0].id
      : null;

  // Enforce 100% equal baseline specs in online mode regardless of profile equipment/upgrades
  const stats = getCarPerformanceStats(profile, mode);
  const maxNitro = stats.maxNitroCapacity;

  let playerRacer: RacerState;
  let rivals: RacerState[];

  if (mode === 'online') {
    const roster = options.onlinePlayers ?? [];
    const localSummary =
      roster.find((p) => p.id === options.localOnlinePlayerId) ?? roster[0];

    playerRacer = {
      id: localSummary?.id ?? options.localOnlinePlayerId ?? 'player',
      name: localSummary?.appearance.username ?? (profile.username || 'PILOTE_2027'),
      isPlayer: true,
      isRemoteHuman: false,
      colorHex: localSummary?.appearance.colorHex ?? profile.carColorHex,
      accentHex: localSummary?.appearance.accentHex ?? profile.accentColorHex,
      flagId: localSummary?.appearance.flagId ?? profile.flagId,
      // All online racers start on the exact same starting line s=22 and stationary until Courir is pressed
      s: 22,
      laneX: localSummary?.laneX ?? 0,
      speedMps: 0,
      lateralVel: 0,
      steerAngle: 0,
      bodyRoll: 0,
      baseTargetSpeedMps: 244 / MPS_TO_KMH,
      aiStyle: 'steady',
      aiLaneTarget: 0,
      aiLaneTimer: 0,
      rivalAbilityTimer: 0,
      rivalBombsAmmo: 0,
      scrapeCooldown: 0,
      obstacleHitCooldown: 0,
      hitFlashTimer: 0,
      shieldTimer: 0,
      speedBoostTimer: 0,
      stunTimer: 0,
      punctureTimer: 0,
      flightTimer: 0,
      altitudeY: 0,
      explodedTimer: 0,
      respawnProtectionTimer: 0,
      recentBombHits: 0,
      recentBombWindowTimer: 0,
    };

    rivals = roster
      .filter((p) => p.id !== playerRacer.id)
      .map((p) => ({
        id: p.id,
        name: p.appearance.username,
        isPlayer: false,
        isRemoteHuman: true,
        colorHex: p.appearance.colorHex,
        accentHex: p.appearance.accentHex,
        flagId: p.appearance.flagId,
        s: p.s || 22,
        laneX: p.laneX,
        speedMps: p.speedMps,
        lateralVel: 0,
        steerAngle: p.steerAngle,
        bodyRoll: p.bodyRoll,
        baseTargetSpeedMps: 244 / MPS_TO_KMH,
        aiStyle: 'steady',
        aiLaneTarget: p.laneX,
        aiLaneTimer: 0,
        rivalAbilityTimer: 0,
        rivalBombsAmmo: 0,
        scrapeCooldown: 0,
        obstacleHitCooldown: 0,
        hitFlashTimer: 0,
        shieldTimer: p.shieldActive ? 1.0 : 0,
        speedBoostTimer: p.speedBoostActive || p.isBoosting ? 1.0 : 0,
        stunTimer: p.stunned ? 1.0 : 0,
        punctureTimer: 0,
        flightTimer: p.flying ? 1.0 : 0,
        altitudeY: p.flying ? 3.4 : 0,
        explodedTimer: p.exploded ? 4.0 : 0,
        respawnProtectionTimer: 0,
        recentBombHits: 0,
        recentBombWindowTimer: 0,
      }));
  } else {
    playerRacer = {
      id: 'player',
      name: profile.username || 'PILOTE_2027',
      isPlayer: true,
      colorHex: profile.carColorHex,
      accentHex: profile.accentColorHex,
      flagId: profile.flagId,
      s: 22,
      laneX: 0,
      speedMps: initialCountdownSec > 0 ? 0 : 140 / MPS_TO_KMH,
      lateralVel: 0,
      steerAngle: 0,
      bodyRoll: 0,
      baseTargetSpeedMps: (244 + stats.topSpeedBonusKmh) / MPS_TO_KMH,
      aiStyle: 'steady',
      aiLaneTarget: 0,
      aiLaneTimer: 0,
      rivalAbilityTimer: 0,
      rivalBombsAmmo: 0,
      scrapeCooldown: 0,
      obstacleHitCooldown: 0,
      hitFlashTimer: 0,
      shieldTimer: 0,
      speedBoostTimer: 0,
      stunTimer: 0,
      punctureTimer: 0,
      flightTimer: 0,
      altitudeY: 0,
      explodedTimer: 0,
      respawnProtectionTimer: 0,
      recentBombHits: 0,
      recentBombWindowTimer: 0,
    };

    rivals =
      mode === 'timetrial' || mode === 'drive'
        ? []
        : SOLO_ROSTER.map((r, idx) => {
            const scaledBaseKmh = r.baseKmh + diff.rivalSpeedBonusKmh;
            return {
              id: `rival-${idx}`,
              name: r.name,
              isPlayer: false,
              colorHex: r.colorHex,
              accentHex: r.accentHex,
              flagId: r.flagId,
              s: r.startS,
              laneX: r.startLane,
              speedMps: initialCountdownSec > 0 ? 0 : (scaledBaseKmh * 0.72) / MPS_TO_KMH,
              lateralVel: 0,
              steerAngle: 0,
              bodyRoll: 0,
              baseTargetSpeedMps: scaledBaseKmh / MPS_TO_KMH,
              aiStyle: r.aiStyle,
              aiLaneTarget: r.startLane,
              aiLaneTimer: 1.5 + idx * 0.4,
              rivalAbilityTimer: 2.8 + idx * 1.15,
              rivalBombsAmmo: 0,
              scrapeCooldown: 0,
              obstacleHitCooldown: 0,
              hitFlashTimer: 0,
              shieldTimer: 0,
              speedBoostTimer: 0,
              stunTimer: 0,
              punctureTimer: 0,
              flightTimer: 0,
              altitudeY: 0,
              explodedTimer: 0,
              respawnProtectionTimer: 0,
              recentBombHits: 0,
              recentBombWindowTimer: 0,
            };
          });
  }

  const racers = [playerRacer, ...rivals];
  const pos = computePlayerPosition(racers, 0);
  const seed = options.seed ?? 9162027;

  return {
    phase: 'title',
    mode,
    level,
    onlineTerrainIndex: mode === 'online' ? Math.max(0, Math.floor(options.terrainIndex ?? 0)) : undefined,
    tierLabel:
      mode === 'online'
        ? 'Amis En Ligne'
        : mode === 'drive'
        ? 'Drive Libre'
        : diff.tierLabel,
    challengeId,
    elapsedMs: 0,
    onlineDurationMs,
    onlineRemainingMs: onlineDurationMs,
    countdownSec: initialCountdownSec,
    goBannerTimer: 0,
    racers,
    playerIndex: 0,
    playerPosition: pos,
    nitro: Math.min(maxNitro, 75),
    maxNitro,
    isBoosting: false,
    isDrafting: false,
    topSpeedKmh: mode === 'online' || initialCountdownSec > 0 ? 0 : 140,
    overtakes: 0,
    prevPosition: pos,
    cameraTrauma: 0,
    hitstopTimer: 0,
    bestTimeMs,
    finishSnapshot: null,
    events: [],
    trackItems: generateTrackItems(seed, mode, level),
    bombs: [],
    spikes: Array.from({ length: 16 }, (_, idx) => ({
      id: idx + 1,
      active: false,
      ownerId: '',
      ownerIsPlayer: false,
      s: 0,
      laneX: 0,
      life: 0,
    })),
    spikeAmmo: 3,
    maxSpikes: 3,
    spikeCooldown: 0,
    spikeRechargeTimer: 0,
    bombsAmmo: 0,
    maxBombs: 0,
    bombCooldown: 0,
    bombsHit: 0,
    coinsCollected: 0,
    driveDistanceMeters: 0,
    driveCoinCursorMeters: 0,
    onlineLocalCrossedFinish: false,
    flightUsedInRace: false,
    currentRoadZone: getRoadZoneAt(playerRacer.s),
    playerTopSpeedBonusMps: stats.topSpeedBonusKmh / MPS_TO_KMH,
    playerAccelMultiplier: stats.accelMultiplier,
    playerReliabilityFactor: stats.reliabilityFactor,
    playerProfileSnapshot: profile,
  };
}

export function computePlayerPosition(racers: readonly RacerState[], playerIdx: number): number {
  const playerS = racers[playerIdx].s;
  let ahead = 0;
  for (let i = 0; i < racers.length; i++) {
    if (i !== playerIdx && racers[i].s > playerS) {
      ahead++;
    }
  }
  return ahead + 1;
}

export function formatRaceTime(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalCs = Math.floor(clamped / 10);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export function stepTitleCruise(state: RaceWorldState, rawDt: number): void {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.events.length = 0;
  for (let i = 0; i < state.racers.length; i++) {
    const r = state.racers[i];
    const cruiseSpeed = r.isPlayer ? 48 : 46 + (i % 3) * 2;
    r.speedMps += (cruiseSpeed - r.speedMps) * (1 - Math.exp(-3 * dt));
    r.s += r.speedMps * dt;
    if (r.s > TRACK_LENGTH - 250) {
      for (const car of state.racers) {
        car.s -= TRACK_LENGTH - 500;
      }
    }
    sampleTrackAt(r.s, _scratchSample);
    if (r.isPlayer) {
      const targetLane = Math.sin(r.s * 0.008) * 1.4;
      r.laneX += (targetLane - r.laneX) * (1 - Math.exp(-2 * dt));
      r.bodyRoll = -_scratchSample.curvature * 18;
    } else {
      r.bodyRoll = -_scratchSample.curvature * 15;
    }
  }
}

export function stepRaceSimulation(
  state: RaceWorldState,
  rawDt: number,
  input: RaceInput
): void {
  if (state.phase !== 'playing') return;

  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  state.events.length = 0;

  state.cameraTrauma = Math.max(0, state.cameraTrauma - dt * 1.85);
  state.bombCooldown = Math.max(0, state.bombCooldown - dt);
  state.spikeCooldown = Math.max(0, state.spikeCooldown - dt);

  if (state.spikeAmmo < state.maxSpikes) {
    state.spikeRechargeTimer += dt;
    if (state.spikeRechargeTimer >= 7.5) {
      state.spikeRechargeTimer = 0;
      state.spikeAmmo = Math.min(state.maxSpikes, state.spikeAmmo + 1);
    }
  } else {
    state.spikeRechargeTimer = 0;
  }

  for (let i = 0; i < state.racers.length; i++) {
    const r = state.racers[i];
    if (r.hitFlashTimer > 0) r.hitFlashTimer = Math.max(0, r.hitFlashTimer - dt);
    if (r.scrapeCooldown > 0) r.scrapeCooldown = Math.max(0, r.scrapeCooldown - dt);
    if (r.obstacleHitCooldown > 0) r.obstacleHitCooldown = Math.max(0, r.obstacleHitCooldown - dt);
    if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
    if (r.speedBoostTimer > 0) r.speedBoostTimer = Math.max(0, r.speedBoostTimer - dt);
    if (r.stunTimer > 0) r.stunTimer = Math.max(0, r.stunTimer - dt);
    if (r.punctureTimer > 0) r.punctureTimer = Math.max(0, r.punctureTimer - dt);
    if (r.flightTimer > 0) r.flightTimer = Math.max(0, r.flightTimer - dt);
    if (r.respawnProtectionTimer > 0) {
      r.respawnProtectionTimer = Math.max(0, r.respawnProtectionTimer - dt);
    }
    if (r.recentBombWindowTimer > 0) {
      r.recentBombWindowTimer = Math.max(0, r.recentBombWindowTimer - dt);
      if (r.recentBombWindowTimer === 0) {
        r.recentBombHits = 0;
      }
    }

    const targetAlt = r.flightTimer > 0 ? 3.6 : 0;
    r.altitudeY += (targetAlt - r.altitudeY) * (1 - Math.exp(-5 * dt));

    if (r.explodedTimer > 0) {
      r.explodedTimer = Math.max(0, r.explodedTimer - dt);
      r.speedMps = 0;
      r.lateralVel = 0;
      if (r.explodedTimer === 0) {
        r.speedMps = 36;
        r.respawnProtectionTimer = 1.6;
        state.events.push({
          type: 'respawn',
          x: 0,
          s: r.s,
          laneX: r.laneX,
          intensity: 0.9,
        });
      }
    }
  }

  if (state.countdownSec > 0) {
    const prevCeil = Math.ceil(state.countdownSec);
    state.countdownSec = Math.max(0, state.countdownSec - dt);
    const nextCeil = Math.ceil(state.countdownSec);

    for (let i = 0; i < state.racers.length; i++) {
      state.racers[i].speedMps = 0;
    }

    if (nextCeil !== prevCeil) {
      const p = state.racers[state.playerIndex];
      if (nextCeil >= 1) {
        state.events.push({
          type: 'countdown_tick',
          x: 0,
          s: p.s,
          laneX: p.laneX,
          intensity: nextCeil,
        });
      } else {
        state.goBannerTimer = 0.9;
        for (let i = 0; i < state.racers.length; i++) {
          state.racers[i].speedMps = state.mode === 'online' ? 0 : 18;
        }
        state.events.push({
          type: 'countdown_go',
          x: 0,
          s: p.s,
          laneX: p.laneX,
          intensity: 1,
        });
      }
    }
    return;
  }

  if (state.goBannerTimer > 0) {
    state.goBannerTimer = Math.max(0, state.goBannerTimer - dt);
  }

  if (state.hitstopTimer > 0) {
    state.hitstopTimer = Math.max(0, state.hitstopTimer - dt);
    return;
  }

  state.elapsedMs += dt * 1000;
  if (state.mode === 'online') {
    state.onlineRemainingMs = Math.max(0, state.onlineRemainingMs - dt * 1000);
  }

  const player = state.racers[state.playerIndex];
  state.currentRoadZone = getRoadZoneAt(player.s);
  sampleTrackAt(player.s, _scratchSample);
  const trackCurv = _scratchSample.curvature;

  // Slipstream drafting behind any rival (only while moving)
  let drafting = false;
  if (player.speedMps > 5) {
    for (let i = 0; i < state.racers.length; i++) {
      if (i === state.playerIndex) continue;
      const rival = state.racers[i];
      const ds = rival.s - player.s;
      const dl = Math.abs(rival.laneX - player.laneX);
      if (ds > 3.5 && ds < 24 && dl < 1.75) {
        drafting = true;
        break;
      }
    }
  }
  state.isDrafting = drafting;

  // Forward speed, steering, boost & items
  const onlineMode = state.mode === 'online';
  // Equalized hard duel bounds for Online mode (identical min & max speed for every car)
  const ONLINE_MIN_DRIVE_MPS = 120 / MPS_TO_KMH;
  const ONLINE_NORMAL_MAX_MPS = 265 / MPS_TO_KMH;
  const ONLINE_BOOST_MAX_MPS = 315 / MPS_TO_KMH;
  const ONLINE_SUPER_PAD_MAX_MPS = 345 / MPS_TO_KMH;

  const boostMaxMps = onlineMode
    ? ONLINE_BOOST_MAX_MPS
    : 318 / MPS_TO_KMH + state.playerTopSpeedBonusMps;
  const superPadMaxMps = onlineMode
    ? ONLINE_SUPER_PAD_MAX_MPS
    : 345 / MPS_TO_KMH + state.playerTopSpeedBonusMps;
  const normalMaxMps = onlineMode
    ? drafting
      ? ONLINE_NORMAL_MAX_MPS + 12 / MPS_TO_KMH
      : ONLINE_NORMAL_MAX_MPS
    : (drafting ? 260 : 244) / MPS_TO_KMH + state.playerTopSpeedBonusMps;

  if (player.explodedTimer > 0) {
    player.explodedTimer = 0;
  }
  {
    const isRunning = onlineMode ? Boolean(input.runHeld) : true;

    // Nitro boost logic (online requires holding Accélérer so car cannot launch without gas)
    const canStartBoost = state.isBoosting ? state.nitro > 0.5 : state.nitro >= 10;
    const wantsBoost = isRunning && input.boostHeld && !input.brakeHeld && canStartBoost;
    if (wantsBoost && !state.isBoosting) {
      state.events.push({
        type: 'nitro_start',
        x: 0,
        s: player.s,
        laneX: player.laneX,
        intensity: 1,
      });
    }
    state.isBoosting = wantsBoost;

    if (state.isBoosting) {
      state.nitro = Math.max(0, state.nitro - (onlineMode ? 28 : 25) * dt);
    } else {
      const baseRegen = onlineMode ? 5.5 : 6.5;
      const draftBonus = drafting ? 18.0 : 0;
      state.nitro = Math.min(state.maxNitro, state.nitro + (baseRegen + draftBonus) * dt);
    }

    const minBrakeMps = 95 / MPS_TO_KMH;
    const flightBonusMps = player.flightTimer > 0 ? 45 / MPS_TO_KMH : 0;
    const puncturePenalty = player.punctureTimer > 0 ? 0.56 : 1.0;

    let targetSpeedMps = isRunning ? (normalMaxMps + flightBonusMps) * puncturePenalty : 0;
    let accelRate = onlineMode ? 1.85 : 1.65 * state.playerAccelMultiplier;
    if (onlineMode && !isRunning) {
      targetSpeedMps = 0;
      accelRate = 2.8;
    } else if (input.brakeHeld) {
      targetSpeedMps = minBrakeMps;
      accelRate = 3.4;
    } else if (player.flightTimer > 0) {
      targetSpeedMps = superPadMaxMps + flightBonusMps * 0.5;
      accelRate = onlineMode ? 4.4 : 4.6 * state.playerAccelMultiplier;
    } else if (player.speedBoostTimer > 0) {
      targetSpeedMps = superPadMaxMps * puncturePenalty;
      accelRate = onlineMode ? 4.0 : 4.2 * state.playerAccelMultiplier;
    } else if (state.isBoosting) {
      targetSpeedMps = boostMaxMps * puncturePenalty;
      accelRate = onlineMode ? 3.2 : 3.1 * state.playerAccelMultiplier;
    } else if (player.speedMps < 52) {
      accelRate = onlineMode ? 2.15 : 1.95 * state.playerAccelMultiplier;
    }

    const cornerDrag =
      player.flightTimer > 0 || !isRunning
        ? 0
        : Math.abs(trackCurv) * player.speedMps * (onlineMode ? 0.58 : 0.45);
    player.speedMps +=
      (targetSpeedMps - cornerDrag - player.speedMps) * (1 - Math.exp(-accelRate * dt));
    if (onlineMode) {
      if (!isRunning) {
        player.speedMps = Math.max(0, player.speedMps);
        if (player.speedMps < 0.35) {
          player.speedMps = 0;
        }
      } else {
        // Hard equalized duel ceiling & smooth ramp from 0 when accelerating
        const onlineCapMps =
          player.flightTimer > 0
            ? ONLINE_SUPER_PAD_MAX_MPS + flightBonusMps * 0.5
            : player.speedBoostTimer > 0
            ? ONLINE_SUPER_PAD_MAX_MPS
            : state.isBoosting
            ? ONLINE_BOOST_MAX_MPS
            : normalMaxMps;
        if (player.speedMps > onlineCapMps) {
          player.speedMps = onlineCapMps;
        }
        if (!input.brakeHeld && player.punctureTimer <= 0 && player.speedMps >= ONLINE_MIN_DRIVE_MPS * 0.96) {
          player.speedMps = Math.max(ONLINE_MIN_DRIVE_MPS, player.speedMps);
        }
        player.speedMps = Math.max(0, player.speedMps);
      }
    } else {
      player.speedMps = Math.max(18, player.speedMps);
    }

    const kmh = player.speedMps * MPS_TO_KMH;
    if (kmh > state.topSpeedKmh) {
      state.topSpeedKmh = kmh;
    }

    // Steering dynamics
    let desiredSteer = Math.max(-1, Math.min(1, input.steerAxis));
    if (input.sliderTargetNormalized !== null) {
      const targetLaneX = Math.max(-1, Math.min(1, input.sliderTargetNormalized)) * MAX_LANE_X;
      const laneDiff = targetLaneX - player.laneX;
      desiredSteer = Math.max(-1, Math.min(1, laneDiff * 0.48));
    }

    const steerScale = onlineMode && player.speedMps < 0.5 && !isRunning ? 0 : 1;
    const steerSpeed = 11.2 * (input.steerSensitivity ?? 1);
    const centrifugalPush =
      player.flightTimer > 0 ? 0 : -trackCurv * player.speedMps * 0.55;
    const targetLatVel = (desiredSteer * steerSpeed + centrifugalPush) * steerScale;
    player.lateralVel += (targetLatVel - player.lateralVel) * (1 - Math.exp(-11 * dt));
    player.laneX += player.lateralVel * dt;
    const stepForwardMeters = player.speedMps * dt;
    player.s += stepForwardMeters;

    if (state.mode === 'drive') {
      const nextDist = (state.driveDistanceMeters ?? 0) + stepForwardMeters;
      state.driveDistanceMeters = nextDist;
      const nextCursor = (state.driveCoinCursorMeters ?? 0) + stepForwardMeters;
      if (nextCursor >= 40) {
        const bonusCoins = Math.floor(nextCursor / 40);
        state.coinsCollected += bonusCoins;
        state.driveCoinCursorMeters = nextCursor - bonusCoins * 40;
      } else {
        state.driveCoinCursorMeters = nextCursor;
      }
      if (player.s >= ONLINE_MAX_TRACK_LENGTH - 320) {
        player.s = 22;
        for (const item of state.trackItems) {
          item.collected = false;
        }
      }
    }

    // Rear spike ("Pointe") drop to puncture rival tires
    if (input.dropSpikeJustPressed && state.spikeAmmo > 0 && state.spikeCooldown <= 0) {
      const slot = state.spikes.find((sp) => !sp.active);
      if (slot) {
        const dropS = Math.max(0, player.s - 3.6);
        slot.active = true;
        slot.ownerId = player.id;
        slot.ownerIsPlayer = true;
        slot.s = dropS;
        slot.laneX = player.laneX;
        slot.life = 14.0;
        state.spikeAmmo -= 1;
        state.spikeCooldown = 0.65;
        state.events.push({
          type: 'spike_drop',
          x: 0,
          s: dropS,
          laneX: player.laneX,
          intensity: 0.9,
        });
      }
    }

    const targetVisualSteer = desiredSteer * 0.38;
    player.steerAngle += (targetVisualSteer - player.steerAngle) * (1 - Math.exp(-14 * dt));
    const punctureWobble = player.punctureTimer > 0 ? Math.sin(player.punctureTimer * 26) * 0.13 : 0;
    const targetRoll = -desiredSteer * 0.085 - (player.flightTimer > 0 ? 0 : trackCurv * 14) + punctureWobble;
    player.bodyRoll += (targetRoll - player.bodyRoll) * (1 - Math.exp(-10 * dt));

    // Player guardrail collision
    if (Math.abs(player.laneX) > MAX_LANE_X) {
      const sign = Math.sign(player.laneX);
      player.laneX = sign * MAX_LANE_X;
      if (Math.abs(player.lateralVel) > 1.8 && player.scrapeCooldown <= 0) {
        player.speedMps *= 0.96;
        player.lateralVel = -sign * 2.2;
        player.scrapeCooldown = 0.22;
        state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.35);
        state.events.push({
          type: 'spark',
          x: sign,
          s: player.s,
          laneX: sign * ROAD_HALF_WIDTH,
          intensity: 0.75,
        });
      } else {
        player.lateralVel = 0;
      }
    }

    // Track items interaction: FIXED obstacles, coins, nitro, speed pads, shields, 10% volant
    for (let i = 0; i < state.trackItems.length; i++) {
      const item = state.trackItems[i];
      if (item.kind !== 'obstacle' && item.collected) continue;

      const ds = Math.abs(player.s - item.s);
      const dl = Math.abs(player.laneX - item.laneX);

      if (item.kind === 'obstacle') {
        if (player.altitudeY > 1.2 || player.flightTimer > 0 || player.respawnProtectionTimer > 0) {
          continue;
        }
        // Obstacles remain FIXED and INTACT (never set item.collected = true!)
        if (ds < 2.2 && dl < 1.55 && player.obstacleHitCooldown <= 0) {
          player.obstacleHitCooldown = 0.45;

          const dodgeDir =
            player.laneX === item.laneX
              ? item.laneX > 0
                ? -1
                : 1
              : Math.sign(player.laneX - item.laneX);
          player.laneX = Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, item.laneX + dodgeDir * 1.68));
          player.lateralVel = dodgeDir * 4.5;

          if (player.shieldTimer > 0) {
            player.shieldTimer = 0;
            player.hitFlashTimer = 0.14;
            state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.25);
            state.events.push({
              type: 'shield_block',
              x: 0,
              s: item.s,
              laneX: item.laneX,
              intensity: 0.9,
            });
          } else {
            const retention = 0.56 + state.playerReliabilityFactor * 0.18;
            player.speedMps = Math.max(24, player.speedMps * retention);
            player.hitFlashTimer = 0.16;
            state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.65);
            state.hitstopTimer = 0.045;
            state.events.push({
              type: 'bump',
              x: 0,
              s: item.s,
              laneX: item.laneX,
              intensity: 0.95,
            });
          }
        }
      } else if (item.kind === 'volant') {
        // 10% volant rate: can be collected repeatedly throughout the race!
        if (ds < 2.8 && dl < 1.8) {
          item.collected = true;
          state.flightUsedInRace = true;
          player.flightTimer = 5.0;
          player.speedBoostTimer = Math.max(player.speedBoostTimer, 2.8);
          state.events.push({
            type: 'flight_start',
            x: 0,
            s: item.s,
            laneX: item.laneX,
            intensity: 1,
          });
        }
      } else if (item.kind === 'coin') {
        if (ds < 2.4 && dl < 1.65) {
          item.collected = true;
          state.coinsCollected += 15;
          state.events.push({
            type: 'coin',
            x: 0,
            s: item.s,
            laneX: item.laneX,
            intensity: 0.7,
          });
        }
      } else if (item.kind === 'nitro_pad') {
        if (ds < 2.8 && dl < 1.75) {
          item.collected = true;
          state.nitro = Math.min(state.maxNitro, state.nitro + 32);
          player.speedMps = Math.min(boostMaxMps, player.speedMps + 6.5);
          state.events.push({
            type: 'nitro_pickup',
            x: 0,
            s: item.s,
            laneX: item.laneX,
            intensity: 0.9,
          });
        }
      } else if (item.kind === 'speed_pad') {
        if (ds < 2.8 && dl < 1.75) {
          item.collected = true;
          player.speedBoostTimer = 2.4;
          player.speedMps = Math.min(
            superPadMaxMps,
            Math.max(player.speedMps + 13, normalMaxMps * 1.12)
          );
          state.events.push({
            type: 'speed_pickup',
            x: 0,
            s: item.s,
            laneX: item.laneX,
            intensity: 1,
          });
        }
      } else if (item.kind === 'shield_pickup') {
        if (ds < 2.4 && dl < 1.65) {
          item.collected = true;
          player.shieldTimer = 7.5;
          state.events.push({
            type: 'shield_pickup',
            x: 0,
            s: item.s,
            laneX: item.laneX,
            intensity: 0.9,
          });
        }
      }
    }
  }

  // Update Rival racers (Remote Humans dead-reckon cleanly; AI only runs in offline solo mode)
  for (let i = 0; i < state.racers.length; i++) {
    if (i === state.playerIndex) continue;
    const rival = state.racers[i];
    sampleTrackAt(rival.s, _scratchSample);

    if (rival.explodedTimer > 0) {
      rival.speedMps = 0;
      continue;
    }

    if (rival.isRemoteHuman) {
      rival.s += rival.speedMps * dt;
      continue;
    }

    // Rival AI tactical abilities: Turbo burst and Shield activation
    if (rival.stunTimer <= 0 && rival.s > 36 && rival.s < TRACK_LENGTH - 90) {
      rival.rivalAbilityTimer -= dt;
      if (rival.rivalAbilityTimer <= 0) {
        const cooldownBase = Math.max(3.4, 6.6 - state.level * 0.1);
        rival.rivalAbilityTimer = cooldownBase + (i % 3) * 0.85;

        if (rival.shieldTimer <= 0 && (rival.aiStyle === 'blocker' || i % 2 === 1)) {
          rival.shieldTimer = 5.5;
          state.events.push({
            type: 'shield_pickup',
            x: 0,
            s: rival.s,
            laneX: rival.laneX,
            intensity: 0.65,
          });
        } else if (rival.speedBoostTimer <= 0) {
          rival.speedBoostTimer = 2.4;
          rival.speedMps += 7.5;
          state.events.push({
            type: 'speed_pickup',
            x: 0,
            s: rival.s,
            laneX: rival.laneX,
            intensity: 0.7,
          });
        }
      }
    }

    const gapToPlayer = rival.s - player.s;
    let rubberBand = 0;
    if (gapToPlayer > 160) rubberBand = -4.2;
    else if (gapToPlayer < -90) rubberBand = 5.0;

    const progressFactor = Math.min(1, rival.s / TRACK_LENGTH);
    const turboBonus = rival.speedBoostTimer > 0 ? 12.5 : 0;
    let targetMps = rival.baseTargetSpeedMps + progressFactor * 2.8 + rubberBand + turboBonus;
    if (rival.punctureTimer > 0) {
      targetMps = 22;
    } else if (rival.stunTimer > 0) {
      targetMps = 34;
    }
    const rivalAccel = rival.punctureTimer > 0 ? -5.5 : rival.stunTimer > 0 ? -4.5 : rival.speedBoostTimer > 0 ? -3.0 : -1.5;
    rival.speedMps += (targetMps - rival.speedMps) * (1 - Math.exp(rivalAccel * dt));
    rival.s += rival.speedMps * dt;

    rival.aiLaneTimer -= dt;
    if (rival.aiLaneTimer <= 0) {
      if (rival.aiStyle === 'sweeper') {
        rival.aiLaneTimer = 1.6 + ((i * 37) % 10) * 0.15;
        rival.aiLaneTarget = Math.sin(rival.s * 0.014 + i) * (MAX_LANE_X * 0.72);
      } else if (rival.aiStyle === 'blocker') {
        rival.aiLaneTimer = 0.9;
        if (player.s < rival.s && rival.s - player.s < 45) {
          rival.aiLaneTarget = Math.max(-MAX_LANE_X * 0.75, Math.min(MAX_LANE_X * 0.75, player.laneX));
        } else {
          rival.aiLaneTarget = Math.cos(rival.s * 0.01 + i) * 2.4;
        }
      } else if (rival.aiStyle === 'sprinter') {
        rival.aiLaneTimer = 2.0;
        rival.aiLaneTarget = Math.max(
          -MAX_LANE_X * 0.78,
          Math.min(MAX_LANE_X * 0.78, -Math.sign(_scratchSample.curvature || 0.001) * 2.8)
        );
      } else {
        rival.aiLaneTimer = 2.4;
        rival.aiLaneTarget = (i % 2 === 0 ? 1 : -1) * 2.0;
      }
    }

    const latDiff = rival.aiLaneTarget - rival.laneX;
    const latStep = Math.max(-4.5, Math.min(4.5, latDiff * 2.2));
    rival.lateralVel += (latStep - rival.lateralVel) * (1 - Math.exp(-6 * dt));
    rival.laneX += rival.lateralVel * dt;
    rival.bodyRoll =
      rival.punctureTimer > 0
        ? Math.sin(rival.punctureTimer * 30) * 0.22
        : rival.stunTimer > 0
        ? Math.sin(rival.stunTimer * 24) * 0.18
        : -rival.lateralVel * 0.018 - _scratchSample.curvature * 14;

    if (Math.abs(rival.laneX) > MAX_LANE_X) {
      const sign = Math.sign(rival.laneX);
      rival.laneX = sign * MAX_LANE_X;
      if (rival.scrapeCooldown <= 0) {
        rival.scrapeCooldown = 0.45;
        state.events.push({
          type: 'spark',
          x: sign,
          s: rival.s,
          laneX: sign * ROAD_HALF_WIDTH,
          intensity: 0.65,
        });
      }
    }
  }

  // Rear spike strips collision & lifetime (punctures opponent tires!)
  for (let sIdx = 0; sIdx < state.spikes.length; sIdx++) {
    const sp = state.spikes[sIdx];
    if (!sp.active) continue;
    sp.life -= dt;
    if (sp.life <= 0) {
      sp.active = false;
      continue;
    }

    for (let rIdx = 0; rIdx < state.racers.length; rIdx++) {
      const r = state.racers[rIdx];
      if (r.id === sp.ownerId) continue;
      if (r.altitudeY > 1.2 || r.flightTimer > 0 || r.explodedTimer > 0 || r.respawnProtectionTimer > 0) {
        continue;
      }
      const ds = Math.abs(r.s - sp.s);
      const dl = Math.abs(r.laneX - sp.laneX);
      if (ds < 2.2 && dl < 1.55) {
        sp.active = false;
        if (r.shieldTimer > 0) {
          r.shieldTimer = 0;
          r.hitFlashTimer = 0.14;
          state.events.push({
            type: 'shield_block',
            x: 0,
            s: sp.s,
            laneX: sp.laneX,
            intensity: 0.9,
          });
        } else {
          r.punctureTimer = 2.8;
          r.stunTimer = Math.max(r.stunTimer, 1.4);
          r.speedMps = Math.max(18, r.speedMps * 0.52);
          r.hitFlashTimer = 0.25;
          if (sp.ownerIsPlayer) {
            state.bombsHit += 1;
            if (r.isRemoteHuman) {
              state.events.push({
                type: 'spike_hit_remote',
                x: 0,
                s: r.s,
                laneX: r.laneX,
                intensity: 1,
                targetId: r.id,
              });
            }
          }
          if (r.isPlayer) {
            state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.8);
            state.hitstopTimer = 0.05;
          }
          state.events.push({
            type: 'spike_hit',
            x: 0,
            s: r.s,
            laneX: r.laneX,
            intensity: 1,
            targetId: r.id,
          });
        }
        break;
      }
    }
  }

  // Car-to-car collisions (skipped if either car is airborne)
  for (let i = 0; i < state.racers.length; i++) {
    for (let j = i + 1; j < state.racers.length; j++) {
      const a = state.racers[i];
      const b = state.racers[j];
      if (
        a.altitudeY > 1.2 ||
        b.altitudeY > 1.2 ||
        a.explodedTimer > 0 ||
        b.explodedTimer > 0 ||
        a.respawnProtectionTimer > 0 ||
        b.respawnProtectionTimer > 0
      ) {
        continue;
      }

      const ds = a.s - b.s;
      const dl = a.laneX - b.laneX;
      const minS = CAR_HALF_LENGTH * 2;
      const minL = CAR_HALF_WIDTH * 2;

      if (Math.abs(ds) < minS && Math.abs(dl) < minL) {
        const overlapS = minS - Math.abs(ds);
        const overlapL = minL - Math.abs(dl);
        const involvesPlayer = a.isPlayer || b.isPlayer;

        const battleMode = state.mode === 'online';
        const latShove = battleMode ? 5.6 : 2.8;
        const sepBoost = battleMode ? 0.62 : 0.52;

        if (overlapL <= overlapS) {
          const pushSign = dl >= 0 ? 1 : -1;
          a.laneX += pushSign * (overlapL * sepBoost);
          b.laneX -= pushSign * (overlapL * sepBoost);
          a.lateralVel += pushSign * latShove;
          b.lateralVel -= pushSign * latShove;
          if (battleMode) {
            // Fierce side-by-side rubbing slows both slightly and trades momentum
            const avgS = (a.speedMps + b.speedMps) * 0.5;
            a.speedMps = Math.max(0, a.speedMps * 0.96 + avgS * 0.02);
            b.speedMps = Math.max(0, b.speedMps * 0.96 + avgS * 0.02);
          }
          if (involvesPlayer && a.scrapeCooldown <= 0 && b.scrapeCooldown <= 0) {
            a.scrapeCooldown = battleMode ? 0.16 : 0.25;
            b.scrapeCooldown = battleMode ? 0.16 : 0.25;
            a.hitFlashTimer = battleMode ? 0.11 : 0.06;
            b.hitFlashTimer = battleMode ? 0.11 : 0.06;
            state.cameraTrauma = Math.min(1, state.cameraTrauma + (battleMode ? 0.55 : 0.35));
            state.events.push({
              type: 'spark',
              x: pushSign,
              s: (a.s + b.s) * 0.5,
              laneX: (a.laneX + b.laneX) * 0.5,
              intensity: battleMode ? 1 : 0.7,
            });
            state.events.push({
              type: 'bump',
              x: 0,
              s: (a.s + b.s) * 0.5,
              laneX: (a.laneX + b.laneX) * 0.5,
              intensity: battleMode ? 0.9 : 0.6,
            });
          }
        } else {
          const front = ds >= 0 ? a : b;
          const rear = ds >= 0 ? b : a;
          rear.s = front.s - minS - 0.05;
          const avgSpeed = (front.speedMps + rear.speedMps) * 0.5;
          const speedDiff = Math.abs(rear.speedMps - front.speedMps);
          front.speedMps = Math.max(front.speedMps, avgSpeed + (battleMode ? 4.2 : 2.5));

          if (rear.isPlayer && rear.shieldTimer > 0) {
            rear.speedMps = Math.max(rear.speedMps, avgSpeed + 1.5);
          } else {
            rear.speedMps = Math.max(battleMode ? 14 : 22, avgSpeed - (battleMode ? 5.2 : 3.5));
          }

          const nudge = rear.laneX >= front.laneX ? 1 : -1;
          rear.lateralVel += nudge * (battleMode ? 5.4 : 3.5);
          if (battleMode) {
            front.lateralVel -= nudge * 2.6;
          }

          if (involvesPlayer) {
            front.hitFlashTimer = battleMode ? 0.1 : 0.06;
            rear.hitFlashTimer = battleMode ? 0.1 : 0.06;
            const weight = Math.min(1, speedDiff / 16 + (battleMode ? 0.55 : 0.35));
            state.cameraTrauma = Math.min(1, state.cameraTrauma + (battleMode ? 0.65 : 0.45) * weight);
            if (speedDiff > (battleMode ? 5 : 8)) {
              state.hitstopTimer = 0.04;
            }
            state.events.push({
              type: 'bump',
              x: 0,
              s: rear.s + CAR_HALF_LENGTH,
              laneX: rear.laneX,
              intensity: weight,
            });
          }
        }

        a.laneX = Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, a.laneX));
        b.laneX = Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, b.laneX));
      }
    }
  }

  // Update position & overtakes
  const newPos = computePlayerPosition(state.racers, state.playerIndex);
  if (newPos < state.prevPosition) {
    state.overtakes += state.prevPosition - newPos;
    state.nitro = Math.min(state.maxNitro, state.nitro + 8);
    state.events.push({
      type: 'overtake',
      x: 0,
      s: player.s,
      laneX: player.laneX,
      intensity: 1,
    });
  }
  state.prevPosition = newPos;
  state.playerPosition = newPos;

  // Online finish chime when crossing the finish line (server finalizes once connected racers finish)
  if (state.mode === 'online' && !state.onlineLocalCrossedFinish && player.s >= TRACK_LENGTH) {
    state.onlineLocalCrossedFinish = true;
    state.events.push({
      type: 'finish',
      x: 0,
      s: player.s,
      laneX: player.laneX,
      intensity: 1,
    });
  }

  // Check finish line (offline solo & timetrial only; online finishes at server finish-line; drive is endless)
  if (state.mode !== 'online' && state.mode !== 'drive' && player.s >= TRACK_LENGTH) {
    const finishTimeMs = Math.round(state.elapsedMs);
    const isNewBest = state.bestTimeMs === null || finishTimeMs < state.bestTimeMs;
    const nextBest = isNewBest ? finishTimeMs : state.bestTimeMs;
    state.bestTimeMs = nextBest;
    state.phase = 'gameover';
    state.isBoosting = false;

    const diff = getLevelDifficultyConfig(state.level);
    const terrain = getTerrainForLevel(state.level);
    let rewardCoins = state.coinsCollected;
    let rewardDiamonds = 0;
    let challengePassed = false;
    let levelPassed = false;

    if (state.mode === 'timetrial') {
      const challenge = TIME_TRIAL_CHALLENGES.find((c) => c.id === state.challengeId);
      if (challenge && finishTimeMs <= challenge.targetTimeMs) {
        challengePassed = true;
        rewardCoins += challenge.rewardCoins;
        rewardDiamonds += challenge.rewardDiamonds;
      } else {
        rewardCoins += 150;
      }
    } else {
      levelPassed = state.playerPosition <= 3;
      const basePlaceCoins = Math.max(120, (9 - state.playerPosition) * 75);
      rewardCoins += Math.round(basePlaceCoins * diff.coinMultiplier);
      rewardDiamonds +=
        (state.playerPosition === 1 ? 6 : state.playerPosition <= 3 ? 3 : 0) +
        (levelPassed ? diff.diamondBonus : 0);
    }

    const starsEarned = getStarsForPosition(state.playerPosition, state.mode, challengePassed);
    const expEarned = computeRaceExpEarned(
      state.playerPosition,
      state.mode,
      state.playerProfileSnapshot
    );

    state.finishSnapshot = {
      mode: state.mode,
      level: state.level,
      terrainIndex: terrain.index,
      terrainCountry: terrain.country,
      tierLabel: state.tierLabel,
      levelPassed,
      starsEarned,
      challengeId: state.challengeId,
      challengePassed,
      position: state.playerPosition,
      totalRacers: state.racers.length,
      finishTimeMs,
      topSpeedKmh: Math.round(state.topSpeedKmh),
      overtakes: state.overtakes,
      coinsCollected: state.coinsCollected,
      rewardCoins,
      rewardDiamonds,
      expEarned,
      bombsHit: state.bombsHit,
      isNewBest,
      bestTimeMs: nextBest,
    };
    state.events.push({
      type: 'finish',
      x: 0,
      s: player.s,
      laneX: player.laneX,
      intensity: 1,
    });
  }
}

export function syncOnlineRemoteRacers(
  state: RaceWorldState,
  players: readonly OnlinePlayerSummary[],
  remainingMs: number,
  countdownRemainingMs: number
): void {
  if (state.mode !== 'online') return;
  state.onlineRemainingMs = Math.max(0, remainingMs);
  if (countdownRemainingMs > 0) {
    state.countdownSec = Math.min(state.countdownSec, countdownRemainingMs / 1000);
  }

  const player = state.racers[state.playerIndex];
  for (const remote of players) {
    if (remote.id === player.id) continue;
    const racer = state.racers.find((r) => r.id === remote.id);
    if (!racer) continue;

    const safeS = Number.isFinite(remote.s) ? Math.max(0, remote.s) : racer.s;
    const safeLane = Number.isFinite(remote.laneX)
      ? Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, remote.laneX))
      : racer.laneX;
    const safeSpeed = Number.isFinite(remote.speedMps) ? Math.max(0, remote.speedMps) : racer.speedMps;

    const ds = safeS - racer.s;
    if (Math.abs(ds) > 18) {
      racer.s = safeS;
    } else {
      racer.s += ds * 0.45;
    }
    racer.laneX += (safeLane - racer.laneX) * 0.45;
    racer.speedMps = safeSpeed;
    racer.steerAngle = Number.isFinite(remote.steerAngle) ? remote.steerAngle : 0;
    racer.bodyRoll = Number.isFinite(remote.bodyRoll) ? remote.bodyRoll : 0;
    racer.shieldTimer = remote.shieldActive ? Math.max(racer.shieldTimer, 0.8) : 0;
    racer.speedBoostTimer =
      remote.speedBoostActive || remote.isBoosting ? Math.max(racer.speedBoostTimer, 0.4) : 0;
    racer.stunTimer = remote.stunned ? Math.max(racer.stunTimer, 0.8) : 0;
    racer.explodedTimer = remote.exploded ? Math.max(racer.explodedTimer, 1.2) : 0;
    racer.flightTimer = remote.flying ? Math.max(racer.flightTimer, 1.2) : 0;
  }

  const newPos = computePlayerPosition(state.racers, state.playerIndex);
  state.playerPosition = newPos;
}

export function spawnRemoteOnlineBomb(
  state: RaceWorldState,
  fromPlayerId: string,
  s: number,
  laneX: number,
  speedMps: number,
  isDouble = false
): void {
  if (state.mode !== 'online') return;
  const player = state.racers[state.playerIndex];
  if (fromPlayerId === player.id) return;
  if (isDouble) {
    const inactive = state.bombs.filter((b) => !b.active);
    const offsets = [-0.65, 0.65];
    for (let k = 0; k < Math.min(2, inactive.length); k++) {
      const slot = inactive[k];
      slot.active = true;
      slot.ownerIsPlayer = false;
      slot.isDouble = true;
      slot.s = s;
      slot.laneX = Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, laneX + offsets[k]));
      slot.speedMps = speedMps;
      slot.life = 3.2;
    }
    return;
  }
  const slot = state.bombs.find((b) => !b.active);
  if (!slot) return;
  slot.active = true;
  slot.ownerIsPlayer = false;
  slot.isDouble = false;
  slot.s = s;
  slot.laneX = laneX;
  slot.speedMps = speedMps;
  slot.life = 3.2;
}

export function applyRemoteBombStruck(
  state: RaceWorldState,
  _fromPlayerId: string,
  targetPlayerId: string,
  isDouble = false
): boolean {
  if (state.mode !== 'online') return false;
  const player = state.racers[state.playerIndex];
  if (targetPlayerId !== player.id) return false;
  if (player.altitudeY > 1.2 || player.explodedTimer > 0 || player.respawnProtectionTimer > 0) {
    return false;
  }

  if (player.shieldTimer > 0) {
    player.shieldTimer = 0;
    player.hitFlashTimer = 0.14;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.25);
    return false;
  }

  const triggersExplosion = isDouble || player.recentBombHits >= 1;
  if (triggersExplosion) {
    player.explodedTimer = 4.0;
    player.speedMps = 0;
    player.recentBombHits = 0;
    player.recentBombWindowTimer = 0;
    player.hitFlashTimer = 0.3;
    state.cameraTrauma = 1.0;
    state.hitstopTimer = 0.06;
  } else {
    const retention = 0.6 + state.playerReliabilityFactor * 0.16;
    player.speedMps = Math.max(24, player.speedMps * retention);
    player.hitFlashTimer = 0.24;
    player.stunTimer = 1.4;
    player.recentBombHits = 1;
    player.recentBombWindowTimer = 4.0;
    state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.72);
    state.hitstopTimer = 0.045;
  }
  return true;
}

export function spawnRemoteOnlineSpike(
  state: RaceWorldState,
  fromPlayerId: string,
  s: number,
  laneX: number
): void {
  if (state.mode !== 'online') return;
  const player = state.racers[state.playerIndex];
  if (fromPlayerId === player.id) return;
  const slot = state.spikes.find((sp) => !sp.active);
  if (!slot) return;
  slot.active = true;
  slot.ownerId = fromPlayerId;
  slot.ownerIsPlayer = false;
  slot.s = s;
  slot.laneX = Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, laneX));
  slot.life = 14.0;
}

export function applyRemoteSpikeStruck(
  state: RaceWorldState,
  _fromPlayerId: string,
  targetPlayerId: string
): boolean {
  if (state.mode !== 'online') return false;
  const player = state.racers[state.playerIndex];
  if (targetPlayerId !== player.id) return false;
  if (player.altitudeY > 1.2 || player.flightTimer > 0 || player.respawnProtectionTimer > 0) {
    return false;
  }
  if (player.shieldTimer > 0) {
    player.shieldTimer = 0;
    player.hitFlashTimer = 0.14;
    return false;
  }
  player.punctureTimer = 2.8;
  player.stunTimer = Math.max(player.stunTimer, 1.4);
  player.speedMps = Math.max(16, player.speedMps * 0.5);
  player.hitFlashTimer = 0.24;
  state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.8);
  return true;
}

export function finalizeOnlineRaceState(
  state: RaceWorldState,
  standings: readonly OnlineStandingEntry[]
): RaceSnapshot {
  state.phase = 'gameover';
  state.isBoosting = false;
  state.onlineRemainingMs = 0;

  const localPlayer = state.racers[state.playerIndex];
  const myEntry = standings.find((e) => e.playerId === localPlayer.id);
  const position = myEntry ? myEntry.position : computePlayerPosition(state.racers, state.playerIndex);
  const totalRacers = Math.max(1, standings.length || state.racers.length);
  const isForfeit = Boolean(myEntry?.forfeited);
  const starsEarned = isForfeit ? 0 : position === 1 ? 3 : position === 2 ? 2 : position === 3 ? 1 : 0;
  const levelPassed = !isForfeit && (position === 1 || (totalRacers >= 3 && position <= 2));

  const pack = getOnlineRankingRewardPack(position);
  const rewardCoins = isForfeit ? 0 : state.coinsCollected + (myEntry?.rewardCoins ?? pack.coins);
  const rewardDiamonds = isForfeit ? 0 : (myEntry?.rewardDiamonds ?? pack.diamonds);
  const rewardPackName = isForfeit ? 'Abandon' : (myEntry?.rewardPackName ?? pack.packName);
  const expEarned = isForfeit ? 0 : computeRaceExpEarned(position, 'online', state.playerProfileSnapshot);

  const terrain = getTerrainByIndex(state.onlineTerrainIndex ?? 0);
  const actualFinishTimeMs =
    myEntry?.finishTimeMs != null && myEntry.finishTimeMs > 0
      ? myEntry.finishTimeMs
      : Math.max(0, Math.round(state.elapsedMs));
  const snap: RaceSnapshot = {
    mode: 'online',
    level: 1,
    terrainIndex: terrain.index,
    terrainCountry: terrain.country,
    tierLabel: 'En Ligne',
    levelPassed,
    starsEarned,
    challengeId: null,
    challengePassed: position === 1,
    position,
    totalRacers,
    finishTimeMs: actualFinishTimeMs,
    topSpeedKmh: Math.round(state.topSpeedKmh),
    overtakes: state.overtakes,
    coinsCollected: state.coinsCollected,
    rewardCoins,
    rewardDiamonds,
    rewardPackName,
    expEarned,
    bombsHit: state.bombsHit,
    isNewBest: false,
    bestTimeMs: state.bestTimeMs,
    onlineStandings: [...standings],
  };

  state.finishSnapshot = snap;
  state.playerPosition = position;
  return snap;
}

export function finalizeDriveSession(state: RaceWorldState): RaceSnapshot {
  state.phase = 'gameover';
  state.isBoosting = false;
  const distMeters = Math.max(0, Math.round(state.driveDistanceMeters ?? state.racers[state.playerIndex].s));
  const bonusCoins = Math.floor(distMeters / 250) * 20;
  const totalRewardCoins = Math.max(0, state.coinsCollected + bonusCoins);
  const expEarned = Math.min(200, Math.max(10, Math.round(distMeters / 120) * 5 + 15));
  const terrain = getTerrainForLevel(state.level);

  const snap: RaceSnapshot = {
    mode: 'drive',
    level: state.level,
    terrainIndex: terrain.index,
    terrainCountry: terrain.country,
    tierLabel: 'Drive Libre',
    levelPassed: true,
    starsEarned: 0,
    challengeId: null,
    challengePassed: false,
    position: 1,
    totalRacers: 1,
    finishTimeMs: Math.max(0, Math.round(state.elapsedMs)),
    topSpeedKmh: Math.round(state.topSpeedKmh),
    overtakes: 0,
    coinsCollected: state.coinsCollected,
    rewardCoins: totalRewardCoins,
    rewardDiamonds: Math.floor(distMeters / 2000),
    expEarned,
    bombsHit: 0,
    isNewBest: false,
    bestTimeMs: state.bestTimeMs,
  };

  state.finishSnapshot = snap;
  return snap;
}
