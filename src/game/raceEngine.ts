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
  getStarsForPosition,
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
  expEarned: number;
  bombsHit: number;
  isNewBest: boolean;
  bestTimeMs: number | null;
  onlineStandings?: OnlineStandingEntry[];
}

export interface RaceInput {
  steerAxis: number; // -1 (left) .. +1 (right)
  sliderTargetNormalized: number | null; // null if keyboard-only, or -1..+1 direct target lane
  boostHeld: boolean;
  brakeHeld: boolean;
  fireBombJustPressed?: boolean;
  fireDoubleBombJustPressed?: boolean;
  steerSensitivity?: number;
}

export interface RaceWorldState {
  phase: GamePhase;
  mode: GameMode;
  level: number;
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
  bombsAmmo: number;
  maxBombs: number;
  bombCooldown: number;
  bombsHit: number;
  coinsCollected: number;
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
  { name: 'Veloce Blu', colorHex: 0x1d70e8, accentHex: 0xb6ff2e, flagId: 'ci', startS: 44, startLane: -2.1, baseKmh: 218, aiStyle: 'sweeper' },
  { name: 'Verde Corsa', colorHex: 0x18a957, accentHex: 0xffffff, flagId: 'br', startS: 48, startLane: 2.1, baseKmh: 222, aiStyle: 'blocker' },
  { name: 'Solstice V8', colorHex: 0xf59e0b, accentHex: 0x18181b, flagId: 'sn', startS: 96, startLane: -1.6, baseKmh: 228, aiStyle: 'sprinter' },
  { name: 'Kurogane RS', colorHex: 0x7c3aed, accentHex: 0x38bdf8, flagId: 'ke', startS: 144, startLane: 1.8, baseKmh: 233, aiStyle: 'sweeper' },
  { name: 'Titane Apex', colorHex: 0xe2e8f0, accentHex: 0xef4444, flagId: 'fr', startS: 192, startLane: 0.0, baseKmh: 238, aiStyle: 'sprinter' },
  { name: 'Azur Drift', colorHex: 0x06b6d4, accentHex: 0xfef08a, flagId: 'ma', startS: 14, startLane: 2.4, baseKmh: 210, aiStyle: 'steady' },
  { name: 'Obsidienne', colorHex: 0x334155, accentHex: 0xf97316, flagId: 'ml', startS: 8, startLane: -2.4, baseKmh: 206, aiStyle: 'steady' },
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
  const lanes = [-3.3, -1.2, 1.2, 3.3];

  const stepMeters = Math.max(34, 48 - Math.floor((level - 1) * 0.8));
  const maxItemS = mode === 'online' ? ONLINE_MAX_TRACK_LENGTH - 150 : TRACK_LENGTH - 110;

  // Very rare winged "Volant" pickup: max 1 per race (placed once mid-race when not timetrial)
  const volantSpawnS =
    mode !== 'timetrial' && rand() < 0.85
      ? 1450 + Math.floor(rand() * 2100)
      : -1;
  let volantPlaced = false;

  for (let s = 68; s < maxItemS; s += stepMeters) {
    const laneIdx = Math.floor(rand() * lanes.length);
    const laneX = lanes[laneIdx];
    const roll = rand();
    const zone = getRoadZoneAt(s);

    if (!volantPlaced && volantSpawnS > 0 && s >= volantSpawnS) {
      volantPlaced = true;
      items.push({ id: nextId++, kind: 'volant', s, laneX, collected: false });
      continue;
    }

    if (roll < diff.obstacleRatio) {
      // Fixed intact obstacle (varied by road zone) + clean alternate lane pickup
      const obstacleVariant = pickObstacleVariant(zone, rand());
      items.push({ id: nextId++, kind: 'obstacle', obstacleVariant, s, laneX, collected: false });
      const altLane = lanes[(laneIdx + 1 + Math.floor(rand() * 2)) % lanes.length];
      items.push({ id: nextId++, kind: 'coin', s: s + 7, laneX: altLane, collected: false });
    } else if (roll < diff.obstacleRatio + 0.16) {
      // Shield pickup ("Bouclier")
      items.push({ id: nextId++, kind: 'shield_pickup', s, laneX, collected: false });
    } else if (roll < diff.obstacleRatio + 0.34) {
      // Speed boost pad ("Vitesse") or Nitro pad
      const padKind: TrackItemKind = rand() < 0.55 ? 'speed_pad' : 'nitro_pad';
      items.push({ id: nextId++, kind: padKind, s, laneX, collected: false });
    } else if (roll < diff.obstacleRatio + 0.46 && mode !== 'timetrial') {
      // Bomb refill crate
      items.push({ id: nextId++, kind: 'bomb_crate', s, laneX, collected: false });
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
      // All online racers start on the exact same starting line s=22
      s: 22,
      laneX: localSummary?.laneX ?? 0,
      speedMps: initialCountdownSec > 0 ? 0 : 140 / MPS_TO_KMH,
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
        s: 22,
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
      flightTimer: 0,
      altitudeY: 0,
      explodedTimer: 0,
      respawnProtectionTimer: 0,
      recentBombHits: 0,
      recentBombWindowTimer: 0,
    };

    rivals =
      mode === 'timetrial'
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
              rivalBombsAmmo: 2 + Math.floor((level - 1) / 4),
              scrapeCooldown: 0,
              obstacleHitCooldown: 0,
              hitFlashTimer: 0,
              shieldTimer: 0,
              speedBoostTimer: 0,
              stunTimer: 0,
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
    tierLabel: mode === 'online' ? 'Amis En Ligne' : diff.tierLabel,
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
    topSpeedKmh: initialCountdownSec > 0 ? 0 : 140,
    overtakes: 0,
    prevPosition: pos,
    cameraTrauma: 0,
    hitstopTimer: 0,
    bestTimeMs,
    finishSnapshot: null,
    events: [],
    trackItems: generateTrackItems(seed, mode, level),
    bombs: Array.from({ length: 16 }, (_, i) => ({
      id: i,
      active: false,
      ownerIsPlayer: true,
      isDouble: false,
      s: 0,
      laneX: 0,
      speedMps: 0,
      life: 0,
    })),
    bombsAmmo: mode === 'timetrial' ? 0 : stats.startingBombs,
    maxBombs: mode === 'timetrial' ? 0 : stats.startingBombs + 3,
    bombCooldown: 0,
    bombsHit: 0,
    coinsCollected: 0,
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

  for (let i = 0; i < state.racers.length; i++) {
    const r = state.racers[i];
    if (r.hitFlashTimer > 0) r.hitFlashTimer = Math.max(0, r.hitFlashTimer - dt);
    if (r.scrapeCooldown > 0) r.scrapeCooldown = Math.max(0, r.scrapeCooldown - dt);
    if (r.obstacleHitCooldown > 0) r.obstacleHitCooldown = Math.max(0, r.obstacleHitCooldown - dt);
    if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
    if (r.speedBoostTimer > 0) r.speedBoostTimer = Math.max(0, r.speedBoostTimer - dt);
    if (r.stunTimer > 0) r.stunTimer = Math.max(0, r.stunTimer - dt);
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
          state.racers[i].speedMps = 18;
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

  // Slipstream drafting behind any rival
  let drafting = false;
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
  state.isDrafting = drafting;

  // Bomb launch actions (Single Bomb or Double Bomb)
  if (player.explodedTimer <= 0 && state.bombCooldown <= 0 && state.mode !== 'timetrial') {
    if (input.fireDoubleBombJustPressed && state.bombsAmmo >= 2) {
      const inactive = state.bombs.filter((b) => !b.active);
      if (inactive.length >= 2) {
        state.bombsAmmo -= 2;
        state.bombCooldown = 0.55;
        const offsets = [-0.65, 0.65];
        for (let k = 0; k < 2; k++) {
          const slot = inactive[k];
          slot.active = true;
          slot.ownerIsPlayer = true;
          slot.isDouble = true;
          slot.s = player.s + 3.2;
          slot.laneX = Math.max(-MAX_LANE_X, Math.min(MAX_LANE_X, player.laneX + offsets[k]));
          slot.speedMps = Math.max(player.speedMps + 48, 108);
          slot.life = 3.2;
        }
        state.events.push({
          type: 'bomb_launch',
          x: 0,
          s: player.s + 3.2,
          laneX: player.laneX,
          intensity: 1,
          isDouble: true,
        });
      }
    } else if (input.fireBombJustPressed && state.bombsAmmo >= 1) {
      const slot = state.bombs.find((b) => !b.active);
      if (slot) {
        state.bombsAmmo -= 1;
        state.bombCooldown = 0.45;
        slot.active = true;
        slot.ownerIsPlayer = true;
        slot.isDouble = false;
        slot.s = player.s + 3.2;
        slot.laneX = player.laneX;
        slot.speedMps = Math.max(player.speedMps + 44, 102);
        slot.life = 3.2;
        state.events.push({
          type: 'bomb_launch',
          x: 0,
          s: slot.s,
          laneX: slot.laneX,
          intensity: 1,
          isDouble: false,
        });
      }
    }
  }

  // Forward speed, steering, boost & items (suspended cleanly during 4s explosion recovery)
  const boostMaxMps = 318 / MPS_TO_KMH + state.playerTopSpeedBonusMps;
  const superPadMaxMps = 345 / MPS_TO_KMH + state.playerTopSpeedBonusMps;
  const normalMaxMps = (drafting ? 260 : 244) / MPS_TO_KMH + state.playerTopSpeedBonusMps;

  if (player.explodedTimer > 0) {
    state.isBoosting = false;
    player.speedMps = 0;
    player.lateralVel = 0;
  } else {
    // Nitro boost logic
    const canStartBoost = state.isBoosting ? state.nitro > 0.5 : state.nitro >= 10;
    const wantsBoost = input.boostHeld && !input.brakeHeld && canStartBoost;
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
      state.nitro = Math.max(0, state.nitro - 25 * dt);
    } else {
      const baseRegen = 6.5;
      const draftBonus = drafting ? 18.0 : 0;
      state.nitro = Math.min(state.maxNitro, state.nitro + (baseRegen + draftBonus) * dt);
    }

    const minBrakeMps = 95 / MPS_TO_KMH;
    const flightBonusMps = player.flightTimer > 0 ? 45 / MPS_TO_KMH : 0;

    let targetSpeedMps = normalMaxMps + flightBonusMps;
    let accelRate = 1.45 * state.playerAccelMultiplier;
    if (input.brakeHeld) {
      targetSpeedMps = minBrakeMps;
      accelRate = 3.4;
    } else if (player.flightTimer > 0) {
      targetSpeedMps = superPadMaxMps + flightBonusMps * 0.5;
      accelRate = 4.6 * state.playerAccelMultiplier;
    } else if (player.speedBoostTimer > 0) {
      targetSpeedMps = superPadMaxMps;
      accelRate = 4.2 * state.playerAccelMultiplier;
    } else if (state.isBoosting) {
      targetSpeedMps = boostMaxMps;
      accelRate = 3.1 * state.playerAccelMultiplier;
    } else if (player.speedMps < 52) {
      accelRate = 1.95 * state.playerAccelMultiplier;
    }

    const cornerDrag =
      player.flightTimer > 0 ? 0 : Math.abs(trackCurv) * player.speedMps * 0.45;
    player.speedMps +=
      (targetSpeedMps - cornerDrag - player.speedMps) * (1 - Math.exp(-accelRate * dt));
    player.speedMps = Math.max(18, player.speedMps);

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

    const steerSpeed = 11.2 * (input.steerSensitivity ?? 1);
    const centrifugalPush =
      player.flightTimer > 0 ? 0 : -trackCurv * player.speedMps * 0.55;
    const targetLatVel = desiredSteer * steerSpeed + centrifugalPush;
    player.lateralVel += (targetLatVel - player.lateralVel) * (1 - Math.exp(-11 * dt));
    player.laneX += player.lateralVel * dt;
    player.s += player.speedMps * dt;

    const targetVisualSteer = desiredSteer * 0.38;
    player.steerAngle += (targetVisualSteer - player.steerAngle) * (1 - Math.exp(-14 * dt));
    const targetRoll = -desiredSteer * 0.085 - (player.flightTimer > 0 ? 0 : trackCurv * 14);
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

    // Track items interaction: FIXED intact obstacles + collectable coins, nitro, speeds, shields, bombs, rare volant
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
        if (ds < 2.8 && dl < 1.8 && !state.flightUsedInRace) {
          item.collected = true;
          state.flightUsedInRace = true;
          player.flightTimer = 5.5;
          player.speedBoostTimer = Math.max(player.speedBoostTimer, 3.0);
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
      } else if (item.kind === 'bomb_crate') {
        if (ds < 2.4 && dl < 1.65) {
          item.collected = true;
          state.bombsAmmo = Math.min(state.maxBombs, state.bombsAmmo + 1);
          state.events.push({
            type: 'bomb_pickup',
            x: 0,
            s: item.s,
            laneX: item.laneX,
            intensity: 0.8,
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

    // Rival AI tactical abilities: Bomb launch, Turbo burst, and Shield activation
    if (rival.stunTimer <= 0 && rival.s > 36 && rival.s < TRACK_LENGTH - 90) {
      rival.rivalAbilityTimer -= dt;
      if (rival.rivalAbilityTimer <= 0) {
        const cooldownBase = Math.max(3.4, 6.6 - state.level * 0.1);
        rival.rivalAbilityTimer = cooldownBase + (i % 3) * 0.85;

        const distToPlayer = player.s - rival.s;
        const nearPlayerBehind = distToPlayer > 5 && distToPlayer < 46;
        const nearPlayerAhead = distToPlayer < -5 && distToPlayer > -34;

        if ((nearPlayerBehind || nearPlayerAhead) && rival.rivalBombsAmmo > 0) {
          const slot = state.bombs.find((b) => !b.active);
          if (slot) {
            rival.rivalBombsAmmo -= 1;
            slot.active = true;
            slot.ownerIsPlayer = false;
            slot.isDouble = false;
            slot.laneX = rival.laneX;
            if (nearPlayerBehind) {
              slot.s = rival.s + 3.2;
              slot.speedMps = Math.max(rival.speedMps + 34, 92);
            } else {
              slot.s = rival.s - 3.2;
              slot.speedMps = Math.max(18, rival.speedMps * 0.42);
            }
            slot.life = 2.8;
            state.events.push({
              type: 'bomb_launch',
              x: 0,
              s: slot.s,
              laneX: slot.laneX,
              intensity: 0.75,
            });
          }
        } else if (rival.shieldTimer <= 0 && (rival.aiStyle === 'blocker' || i % 2 === 1)) {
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
    if (rival.stunTimer > 0) {
      targetMps = 34;
    }
    const rivalAccel = rival.stunTimer > 0 ? -4.5 : rival.speedBoostTimer > 0 ? -3.0 : -1.5;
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
      rival.stunTimer > 0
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

  // Update thrown bomb projectiles (player bombs vs rivals; rival bombs vs player)
  for (let b = 0; b < state.bombs.length; b++) {
    const bomb = state.bombs[b];
    if (!bomb.active) continue;
    bomb.life -= dt;
    const maxSBound = state.mode === 'online' ? ONLINE_MAX_TRACK_LENGTH : TRACK_LENGTH;
    if (bomb.life <= 0 || bomb.s > maxSBound + 40 || bomb.s < -20) {
      bomb.active = false;
      continue;
    }

    if (bomb.ownerIsPlayer) {
      let nearestRival: RacerState | null = null;
      let nearestDist = 75;
      for (let i = 0; i < state.racers.length; i++) {
        if (i === state.playerIndex) continue;
        const r = state.racers[i];
        if (r.explodedTimer > 0 || r.altitudeY > 1.2) continue;
        const ds = r.s - bomb.s;
        if (ds > -1 && ds < nearestDist && Math.abs(r.laneX - bomb.laneX) < 3.2) {
          nearestDist = ds;
          nearestRival = r;
        }
      }
      if (nearestRival) {
        bomb.laneX += (nearestRival.laneX - bomb.laneX) * (1 - Math.exp(-6.5 * dt));
      }
      bomb.s += bomb.speedMps * dt;

      for (let i = 0; i < state.racers.length; i++) {
        if (i === state.playerIndex) continue;
        const r = state.racers[i];
        if (r.altitudeY > 1.2 || r.explodedTimer > 0 || r.respawnProtectionTimer > 0) continue;
        if (Math.abs(bomb.s - r.s) < 3.4 && Math.abs(bomb.laneX - r.laneX) < 1.95) {
          bomb.active = false;
          if (r.shieldTimer > 0) {
            r.shieldTimer = 0;
            r.hitFlashTimer = 0.14;
            state.events.push({
              type: 'shield_block',
              x: 0,
              s: r.s,
              laneX: r.laneX,
              intensity: 0.85,
            });
          } else {
            const triggersExplosion = Boolean(bomb.isDouble) || r.recentBombHits >= 1;
            if (triggersExplosion) {
              r.explodedTimer = 4.0;
              r.speedMps = 0;
              r.recentBombHits = 0;
              r.recentBombWindowTimer = 0;
              r.hitFlashTimer = 0.28;
            } else {
              r.stunTimer = 1.85;
              r.recentBombHits = 1;
              r.recentBombWindowTimer = 4.0;
              r.hitFlashTimer = 0.22;
              r.speedMps = Math.max(26, r.speedMps * 0.5);
            }
            state.bombsHit += 1;
            state.cameraTrauma = Math.min(1, state.cameraTrauma + (triggersExplosion ? 0.55 : 0.3));
            state.events.push({
              type: 'explosion',
              x: 0,
              s: r.s,
              laneX: r.laneX,
              intensity: 1,
              isDouble: triggersExplosion,
            });
            if (r.isRemoteHuman) {
              state.events.push({
                type: 'bomb_hit_remote',
                x: 0,
                s: r.s,
                laneX: r.laneX,
                intensity: 1,
                targetId: r.id,
                isDouble: triggersExplosion,
              });
            }
          }
          break;
        }
      }
    } else {
      // Rival bomb targeting lane near player
      if (Math.abs(player.s - bomb.s) < 38 && player.explodedTimer <= 0 && player.altitudeY <= 1.2) {
        bomb.laneX += (player.laneX - bomb.laneX) * (1 - Math.exp(-2.2 * dt));
      }
      bomb.s += bomb.speedMps * dt;

      if (
        player.altitudeY <= 1.2 &&
        player.explodedTimer <= 0 &&
        player.respawnProtectionTimer <= 0 &&
        Math.abs(bomb.s - player.s) < 2.9 &&
        Math.abs(bomb.laneX - player.laneX) < 1.75
      ) {
        bomb.active = false;
        if (player.shieldTimer > 0) {
          player.shieldTimer = 0;
          player.hitFlashTimer = 0.14;
          state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.25);
          state.events.push({
            type: 'shield_block',
            x: 0,
            s: player.s,
            laneX: player.laneX,
            intensity: 0.95,
          });
        } else {
          const triggersExplosion = Boolean(bomb.isDouble) || player.recentBombHits >= 1;
          if (triggersExplosion) {
            player.explodedTimer = 4.0;
            player.speedMps = 0;
            player.recentBombHits = 0;
            player.recentBombWindowTimer = 0;
            player.hitFlashTimer = 0.3;
            state.cameraTrauma = 1.0;
            state.hitstopTimer = 0.06;
          } else {
            const retention = 0.58 + state.playerReliabilityFactor * 0.18;
            player.speedMps = Math.max(24, player.speedMps * retention);
            player.recentBombHits = 1;
            player.recentBombWindowTimer = 4.0;
            player.hitFlashTimer = 0.24;
            state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.72);
            state.hitstopTimer = 0.045;
          }
          state.events.push({
            type: 'explosion',
            x: 0,
            s: player.s,
            laneX: player.laneX,
            intensity: 1,
            isDouble: triggersExplosion,
          });
        }
      }
    }
  }

  // Car-to-car collisions (skipped if either car is airborne or recovering from explosion)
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

        if (overlapL <= overlapS) {
          const pushSign = dl >= 0 ? 1 : -1;
          a.laneX += pushSign * (overlapL * 0.52);
          b.laneX -= pushSign * (overlapL * 0.52);
          a.lateralVel += pushSign * 2.8;
          b.lateralVel -= pushSign * 2.8;
          if (involvesPlayer && a.scrapeCooldown <= 0 && b.scrapeCooldown <= 0) {
            a.scrapeCooldown = 0.25;
            b.scrapeCooldown = 0.25;
            a.hitFlashTimer = 0.06;
            b.hitFlashTimer = 0.06;
            state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.35);
            state.events.push({
              type: 'bump',
              x: 0,
              s: (a.s + b.s) * 0.5,
              laneX: (a.laneX + b.laneX) * 0.5,
              intensity: 0.6,
            });
          }
        } else {
          const front = ds >= 0 ? a : b;
          const rear = ds >= 0 ? b : a;
          rear.s = front.s - minS - 0.05;
          const avgSpeed = (front.speedMps + rear.speedMps) * 0.5;
          const speedDiff = Math.abs(rear.speedMps - front.speedMps);
          front.speedMps = Math.max(front.speedMps, avgSpeed + 2.5);

          if (rear.isPlayer && rear.shieldTimer > 0) {
            rear.speedMps = Math.max(rear.speedMps, avgSpeed + 1.5);
          } else {
            rear.speedMps = Math.max(22, avgSpeed - 3.5);
          }

          const nudge = rear.laneX >= front.laneX ? 1 : -1;
          rear.lateralVel += nudge * 3.5;

          if (involvesPlayer) {
            front.hitFlashTimer = 0.06;
            rear.hitFlashTimer = 0.06;
            const weight = Math.min(1, speedDiff / 18 + 0.35);
            state.cameraTrauma = Math.min(1, state.cameraTrauma + 0.45 * weight);
            if (speedDiff > 8) {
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

  // Check finish line (offline solo & timetrial only; online finishes via server timer)
  if (state.mode !== 'online' && player.s >= TRACK_LENGTH) {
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

    const ds = remote.s - racer.s;
    if (Math.abs(ds) > 18) {
      racer.s = remote.s;
    } else {
      racer.s += ds * 0.45;
    }
    racer.laneX += (remote.laneX - racer.laneX) * 0.45;
    racer.speedMps = remote.speedMps;
    racer.steerAngle = remote.steerAngle;
    racer.bodyRoll = remote.bodyRoll;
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
  const starsEarned = position === 1 ? 3 : position === 2 ? 2 : position === 3 ? 1 : 0;
  const levelPassed = position === 1 || (totalRacers >= 3 && position <= 2);

  const rewardCoins = state.coinsCollected + Math.max(160, (totalRacers - position + 2) * 140);
  const rewardDiamonds = position === 1 ? 8 : position === 2 ? 4 : position === 3 ? 2 : 1;
  const expEarned = computeRaceExpEarned(position, 'online', state.playerProfileSnapshot);

  const snap: RaceSnapshot = {
    mode: 'online',
    level: 1,
    terrainIndex: 0,
    terrainCountry: 'Multijoueur Amis',
    tierLabel: 'En Ligne',
    levelPassed,
    starsEarned,
    challengeId: null,
    challengePassed: position === 1,
    position,
    totalRacers,
    finishTimeMs: state.onlineDurationMs,
    topSpeedKmh: Math.round(state.topSpeedKmh),
    overtakes: state.overtakes,
    coinsCollected: state.coinsCollected,
    rewardCoins,
    rewardDiamonds,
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
