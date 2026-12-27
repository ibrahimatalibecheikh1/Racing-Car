import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RoomManager,
  normalizeRoomCode,
  sanitizeDurationMinutes,
} from './roomManager.ts';
import {
  ALLOWED_ROOM_DURATIONS,
  MAX_ROOM_PLAYERS,
  MIN_START_PLAYERS,
  ONLINE_FINISH_LINE_S,
} from '../shared/multiplayerTypes.ts';

const BASE_APPEARANCE = {
  username: 'PILOTE',
  carId: 'veloce-gt',
  colorHex: 0xb80e2a,
  accentHex: 0x111827,
  rimStyle: 'chrome' as const,
  flagId: 'sn',
  customText: 'RC 2027',
  customTextColor: '#ffffff',
};

test('RoomManager creates rooms with unique code, enforces 1-5 min duration, and gates start at >= 2 players', () => {
  const mgr = new RoomManager();
  assert.deepEqual(ALLOWED_ROOM_DURATIONS, [1, 2, 3, 4, 5]);
  assert.equal(MAX_ROOM_PLAYERS, 999);
  assert.equal(MIN_START_PLAYERS, 2);
  assert.equal(sanitizeDurationMinutes(1), 1);
  assert.equal(sanitizeDurationMinutes(4), 4);
  assert.equal(sanitizeDurationMinutes(99), 2);
  assert.equal(normalizeRoomCode(' a7k-9p2 '), 'A7K9P2');

  const created = mgr.createRoom('host-1', { ...BASE_APPEARANCE, username: 'ALPHA' }, 1, 1000);
  const code = created.room.code;
  assert.equal(code.length, 6);
  assert.equal(created.room.durationMinutes, 1);
  assert.equal(created.room.players.length, 1);

  // Host alone CANNOT start (< 2 players)
  const blockedStart = mgr.startRace('host-1', 2000);
  assert.equal(blockedStart.ok, false);

  // Friend 2 joins via code -> now 2 players
  const j2 = mgr.joinRoom('friend-2', code.toLowerCase(), { ...BASE_APPEARANCE, username: 'BRAVO' }, 2500);
  assert.equal(j2.ok, true);
  if (j2.ok) assert.equal(j2.room.players.length, 2);

  // Non-host friend CANNOT change duration or start race
  const nonHostDur = mgr.setRoomDuration('friend-2', 5);
  assert.equal(nonHostDur.ok, false);
  const nonHostStart = mgr.startRace('friend-2', 3000);
  assert.equal(nonHostStart.ok, false);

  // Host CAN update duration to 1 min
  const hostDur = mgr.setRoomDuration('host-1', 1);
  assert.equal(hostDur.ok, true);
  if (hostDur.ok) assert.equal(hostDur.room.durationMinutes, 1);

  // Host CAN start when >= 2 players are in the room
  const started = mgr.startRace('host-1', 4000);
  assert.equal(started.ok, true);
  if (started.ok) {
    assert.equal(started.room.phase, 'racing');
    assert.equal(started.room.raceEndAtMs - started.room.raceStartAtMs, 60_000);
  }
});

test('RoomManager allows unlimited (>5) players with staggered starting grid and awards ranking coin packs', () => {
  const mgr = new RoomManager();
  const created = mgr.createRoom('p1', { ...BASE_APPEARANCE, username: 'P1' }, 1, 1000);
  const code = created.room.code;

  for (const id of ['p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']) {
    const res = mgr.joinRoom(id, code, { ...BASE_APPEARANCE, username: id.toUpperCase() }, 1200);
    assert.equal(res.ok, true);
  }
  assert.equal(created.room.players.length, 8, 'more than 5 players can join the same lobby');

  // Start race at t=2000 (countdown 3s -> raceStart=5000, raceEnd=65000)
  const started = mgr.startRace('p1', 2000);
  assert.equal(started.ok, true);
  if (started.ok) {
    assert.equal(started.room.players.length, 8);
    // First row (slots 0..4) share the front line s = 22
    assert.equal(started.room.players[0].s, 22);
    assert.equal(started.room.players[4].s, 22);
    // Second row (slots 5..7) starts neatly staggered behind
    assert.ok(started.room.players[5].s < 22);
  }

  mgr.applyTelemetry('p1', {
    s: 1200,
    laneX: 0,
    speedMps: 68,
    steerAngle: 0,
    bodyRoll: 0,
    isBoosting: false,
    shieldActive: false,
    speedBoostActive: false,
    stunned: false,
    exploded: false,
    flying: false,
    topSpeedKmh: 245,
  });
  mgr.applyTelemetry('p2', {
    s: 1480,
    laneX: 1.2,
    speedMps: 74,
    steerAngle: 0,
    bodyRoll: 0,
    isBoosting: true,
    shieldActive: false,
    speedBoostActive: true,
    stunned: false,
    exploded: false,
    flying: false,
    topSpeedKmh: 280,
  });
  mgr.applyTelemetry('p3', {
    s: 1350,
    laneX: -1.0,
    speedMps: 70,
    steerAngle: 0,
    bodyRoll: 0,
    isBoosting: false,
    shieldActive: false,
    speedBoostActive: false,
    stunned: false,
    exploded: false,
    flying: false,
    topSpeedKmh: 260,
  });

  mgr.recordSpikeHit('p2', 'p1');

  // Timer expiry MUST NOT end an online race before players cross the finish line
  const tickAfterTimer = mgr.tickActiveRooms(66_000);
  assert.equal(tickAfterTimer.length, 1);
  assert.equal(tickAfterTimer[0].justFinished, false);
  assert.equal(created.room.phase, 'racing');
  assert.equal(mgr.toRoomPayload(created.room, 66_000).elapsedMs, 61_000);

  // Finish line completion: p2 crosses first even though p3 reports higher s later
  const makeTel = (s: number, topSpeedKmh = 260) => ({
    s,
    laneX: 0,
    speedMps: 72,
    steerAngle: 0,
    bodyRoll: 0,
    isBoosting: false,
    shieldActive: false,
    speedBoostActive: false,
    stunned: false,
    exploded: false,
    flying: false,
    topSpeedKmh,
  });

  assert.equal(mgr.applyTelemetry('p2', makeTel(ONLINE_FINISH_LINE_S + 5, 280), 68_000)?.justFinished, false);
  assert.equal(mgr.applyTelemetry('p3', makeTel(ONLINE_FINISH_LINE_S + 150, 260), 70_000)?.justFinished, false);
  assert.equal(mgr.applyTelemetry('p1', makeTel(ONLINE_FINISH_LINE_S + 20, 245), 72_000)?.justFinished, false);
  assert.equal(mgr.applyTelemetry('p4', makeTel(ONLINE_FINISH_LINE_S + 10), 74_000)?.justFinished, false);
  assert.equal(mgr.applyTelemetry('p5', makeTel(ONLINE_FINISH_LINE_S + 10), 75_000)?.justFinished, false);
  assert.equal(mgr.applyTelemetry('p6', makeTel(ONLINE_FINISH_LINE_S + 10), 76_000)?.justFinished, false);
  assert.equal(mgr.applyTelemetry('p7', makeTel(ONLINE_FINISH_LINE_S + 10), 77_000)?.justFinished, false);

  const finalRes = mgr.applyTelemetry('p8', makeTel(ONLINE_FINISH_LINE_S + 10), 78_000);
  assert.ok(finalRes);
  assert.equal(finalRes.justFinished, true);
  assert.equal(created.room.phase, 'finished');
  const standings = finalRes.standings ?? [];
  assert.equal(standings[0].playerId, 'p2');
  assert.equal(standings[0].position, 1);
  assert.equal(standings[0].finishTimeMs, 63_000);
  assert.equal(standings[0].rewardPackName, 'Pack Or Royal');
  assert.equal(standings[0].rewardCoins, 5000);
  assert.equal(standings[1].playerId, 'p3');
  assert.equal(standings[1].finishTimeMs, 65_000);
  assert.equal(standings[1].rewardPackName, 'Pack Argent Luxe');
  assert.equal(standings[2].playerId, 'p1');
  assert.equal(standings[2].finishTimeMs, 67_000);
  assert.equal(standings[2].rewardPackName, 'Pack Bronze Élite');
  assert.equal(standings[3].rewardPackName, 'Pack Participation');
});

test('RoomManager simultaneous matchmaking pairs two waiting players and starts race automatically', () => {
  const mgr = new RoomManager();
  const q1 = mgr.joinMatchmaking('q1', { ...BASE_APPEARANCE, username: 'SEARCH1' }, 1, 1000);
  assert.equal(q1.autoStarted, false);
  assert.equal(q1.room.players.length, 1);

  const q2 = mgr.joinMatchmaking('q2', { ...BASE_APPEARANCE, username: 'SEARCH2' }, 1, 1500);
  assert.equal(q2.autoStarted, true);
  assert.equal(q2.room.phase, 'racing');
  assert.equal(q2.room.players.length, 2);
  assert.equal(q2.room.durationMinutes, 1);
});
