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

test('RoomManager creates rooms with unique code, enforces 2-5 min duration, and gates start at >= 2 players', () => {
  const mgr = new RoomManager();
  assert.deepEqual(ALLOWED_ROOM_DURATIONS, [2, 3, 4, 5]);
  assert.equal(MAX_ROOM_PLAYERS, 5);
  assert.equal(MIN_START_PLAYERS, 2);
  assert.equal(sanitizeDurationMinutes(4), 4);
  assert.equal(sanitizeDurationMinutes(99), 2);
  assert.equal(normalizeRoomCode(' a7k-9p2 '), 'A7K9P2');

  const created = mgr.createRoom('host-1', { ...BASE_APPEARANCE, username: 'ALPHA' }, 3, 1000);
  const code = created.room.code;
  assert.equal(code.length, 6);
  assert.equal(created.room.durationMinutes, 3);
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

  // Host CAN update duration to 5 min
  const hostDur = mgr.setRoomDuration('host-1', 5);
  assert.equal(hostDur.ok, true);
  if (hostDur.ok) assert.equal(hostDur.room.durationMinutes, 5);

  // Host CAN start when >= 2 players are in the room
  const started = mgr.startRace('host-1', 4000);
  assert.equal(started.ok, true);
  if (started.ok) {
    assert.equal(started.room.phase, 'racing');
    assert.equal(started.room.raceEndAtMs - started.room.raceStartAtMs, 5 * 60_000);
  }
});

test('RoomManager caps rooms strictly at 5 human players and computes distance standings', () => {
  const mgr = new RoomManager();
  const created = mgr.createRoom('p1', { ...BASE_APPEARANCE, username: 'P1' }, 2, 1000);
  const code = created.room.code;

  for (const id of ['p2', 'p3', 'p4', 'p5']) {
    const res = mgr.joinRoom(id, code, { ...BASE_APPEARANCE, username: id.toUpperCase() }, 1200);
    assert.equal(res.ok, true);
  }
  assert.equal(created.room.players.length, 5);

  // 6th player is rejected
  const p6 = mgr.joinRoom('p6', code, { ...BASE_APPEARANCE, username: 'P6' }, 1300);
  assert.equal(p6.ok, false);

  // Start race at t=2000 (countdown 3s -> raceStart=5000, raceEnd=125000)
  const started = mgr.startRace('p1', 2000);
  assert.equal(started.ok, true);
  if (started.ok) {
    for (const pl of started.room.players) {
      assert.equal(pl.s, 22, 'every online racer starts on the exact same starting line');
    }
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

  const updates = mgr.tickActiveRooms(126_000);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].justFinished, true);
  assert.equal(updates[0].standings?.[0].playerId, 'p2');
  assert.equal(updates[0].standings?.[0].position, 1);
  assert.equal(updates[0].standings?.[1].playerId, 'p1');
  assert.equal(updates[0].standings?.[1].position, 2);
});
