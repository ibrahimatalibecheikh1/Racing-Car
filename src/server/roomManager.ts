import {
  ALLOWED_ROOM_DURATIONS,
  MAX_ROOM_PLAYERS,
  MIN_START_PLAYERS,
  ONLINE_FINISH_LINE_S,
  type OnlinePlayerAppearance,
  type OnlinePlayerSummary,
  type OnlineStandingEntry,
  type RoomDurationMinutes,
  type RoomPhase,
  type RoomStatePayload,
} from '../shared/multiplayerTypes.ts';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_RIM_STYLES = new Set(['chrome', 'matte', 'gold', 'cyan']);
export const ONLINE_TRACK_COUNT = 12;

export interface InternalPlayerRecord {
  id: string;
  slotIndex: number;
  appearance: OnlinePlayerAppearance;
  s: number;
  laneX: number;
  speedMps: number;
  steerAngle: number;
  bodyRoll: number;
  isBoosting: boolean;
  shieldActive: boolean;
  speedBoostActive: boolean;
  stunned: boolean;
  exploded: boolean;
  flying: boolean;
  topSpeedKmh: number;
  bombsHit: number;
  connected: boolean;
  forfeited?: boolean;
  finishedAtMs?: number | null;
}

export interface InternalRoom {
  code: string;
  hostId: string;
  phase: RoomPhase;
  durationMinutes: RoomDurationMinutes;
  trackIndex: number;
  seed: number;
  countdownMs: number;
  raceStartAtMs: number;
  raceEndAtMs: number;
  isMatchmaking?: boolean;
  players: InternalPlayerRecord[];
  lastStandings: OnlineStandingEntry[];
}

export function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

export function sanitizeDurationMinutes(raw: unknown): RoomDurationMinutes {
  if (typeof raw === 'number' && ALLOWED_ROOM_DURATIONS.includes(raw as RoomDurationMinutes)) {
    return raw as RoomDurationMinutes;
  }
  return 2;
}

export function sanitizeTrackIndex(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const idx = Math.floor(raw);
    return Math.max(0, Math.min(ONLINE_TRACK_COUNT - 1, idx));
  }
  return 0;
}

export function sanitizeAppearance(raw: Partial<OnlinePlayerAppearance> | null | undefined): OnlinePlayerAppearance {
  const cleanStr = (val: unknown, maxLen: number, fallback: string) => {
    if (typeof val !== 'string') return fallback;
    const stripped = val.replace(/[^\p{L}\p{N}_\- ]/gu, '').trim().slice(0, maxLen).toUpperCase();
    return stripped || fallback;
  };
  const safeColor = (val: unknown, fallback: number) =>
    typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(0xffffff, Math.floor(val))) : fallback;

  const rimRaw = typeof raw?.rimStyle === 'string' && VALID_RIM_STYLES.has(raw.rimStyle) ? raw.rimStyle : 'chrome';
  const textColorRaw =
    typeof raw?.customTextColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.customTextColor)
      ? raw.customTextColor
      : '#ffffff';

  return {
    username: cleanStr(raw?.username, 16, 'PILOTE_2027'),
    carId: typeof raw?.carId === 'string' ? raw.carId.slice(0, 24) : 'veloce-gt',
    characterId: typeof raw?.characterId === 'string' ? raw.characterId.slice(0, 24) : null,
    colorHex: safeColor(raw?.colorHex, 0xb80e2a),
    accentHex: safeColor(raw?.accentHex, 0x111827),
    rimStyle: rimRaw as OnlinePlayerAppearance['rimStyle'],
    flagId: typeof raw?.flagId === 'string' ? raw.flagId.replace(/[^a-z0-9_-]/gi, '').slice(0, 12) || 'sn' : 'sn',
    customText: typeof raw?.customText === 'string' ? raw.customText.replace(/[^\p{L}\p{N}\-_ ]/gu, '').trim().slice(0, 12).toUpperCase() : 'PILOTE 2027',
    customTextColor: textColorRaw,
  };
}

function clampFinite(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private clientRoomMap = new Map<string, string>();

  private generateUniqueCode(): string {
    for (let attempt = 0; attempt < 40; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `RC${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  private getStartGridPos(slotIndex: number): { s: number; laneX: number } {
    // First 5 racers share the exact starting line s=22; additional racers (unlimited lobby) stagger cleanly behind
    const laneSlots = [-5.4, -2.7, 0.0, 2.7, 5.4];
    const row = Math.floor(slotIndex / laneSlots.length);
    return {
      s: Math.max(4, 22 - row * 6.5),
      laneX: laneSlots[slotIndex % laneSlots.length],
    };
  }

  public toRoomPayload(room: InternalRoom, nowMs: number = Date.now()): RoomStatePayload {
    const raceDurationMs = room.durationMinutes * 60_000;
    const countdownMs = room.phase === 'racing' ? Math.max(0, room.raceStartAtMs - nowMs) : 0;
    const elapsedMs =
      room.phase === 'racing' || room.phase === 'finished'
        ? Math.max(0, Math.min(nowMs, room.phase === 'finished' ? Math.max(room.raceEndAtMs, room.raceStartAtMs) : nowMs) - room.raceStartAtMs)
        : 0;
    const remainingMs =
      room.phase === 'racing'
        ? Math.max(0, room.raceEndAtMs - Math.max(nowMs, room.raceStartAtMs))
        : room.phase === 'finished'
        ? 0
        : raceDurationMs;

    const players: OnlinePlayerSummary[] = room.players.map((p) => ({
      id: p.id,
      slotIndex: p.slotIndex,
      isHost: p.id === room.hostId,
      appearance: p.appearance,
      s: p.s,
      laneX: p.laneX,
      speedMps: p.speedMps,
      steerAngle: p.steerAngle,
      bodyRoll: p.bodyRoll,
      isBoosting: p.isBoosting,
      shieldActive: p.shieldActive,
      speedBoostActive: p.speedBoostActive,
      stunned: p.stunned,
      exploded: p.exploded,
      flying: p.flying,
      bombsHit: p.bombsHit,
      connected: p.connected,
      forfeited: Boolean(p.forfeited),
      finishedAtMs: p.finishedAtMs ?? null,
    }));

    return {
      code: room.code,
      hostId: room.hostId,
      phase: room.phase,
      durationMinutes: room.durationMinutes,
      trackIndex: room.trackIndex,
      maxPlayers: MAX_ROOM_PLAYERS,
      minPlayersToStart: MIN_START_PLAYERS,
      seed: room.seed,
      countdownMs,
      raceDurationMs,
      elapsedMs,
      remainingMs,
      finishLineMeters: ONLINE_FINISH_LINE_S,
      players,
    };
  }

  public getRoomForClient(clientId: string): InternalRoom | undefined {
    const code = this.clientRoomMap.get(clientId);
    return code ? this.rooms.get(code) : undefined;
  }

  public getRoomByCode(code: string): InternalRoom | undefined {
    return this.rooms.get(normalizeRoomCode(code));
  }

  public createRoom(
    clientId: string,
    appearanceRaw: Partial<OnlinePlayerAppearance> | undefined,
    durationRaw: unknown,
    nowMs: number = Date.now(),
    trackIndexRaw: unknown = 0
  ): { ok: true; room: InternalRoom } {
    this.leaveRoom(clientId, nowMs);

    const code = this.generateUniqueCode();
    const durationMinutes = sanitizeDurationMinutes(durationRaw);
    const trackIndex = sanitizeTrackIndex(trackIndexRaw);
    const appearance = sanitizeAppearance(appearanceRaw);
    const grid = this.getStartGridPos(0);

    const room: InternalRoom = {
      code,
      hostId: clientId,
      phase: 'lobby',
      durationMinutes,
      trackIndex,
      seed: (Math.floor(Math.random() * 0x7fffffff) ^ nowMs) >>> 0,
      countdownMs: 3000,
      raceStartAtMs: 0,
      raceEndAtMs: 0,
      lastStandings: [],
      players: [
        {
          id: clientId,
          slotIndex: 0,
          appearance,
          s: grid.s,
          laneX: grid.laneX,
          speedMps: 0,
          steerAngle: 0,
          bodyRoll: 0,
          isBoosting: false,
          shieldActive: false,
          speedBoostActive: false,
          stunned: false,
          exploded: false,
          flying: false,
          topSpeedKmh: 0,
          bombsHit: 0,
          connected: true,
          forfeited: false,
        },
      ],
    };

    this.rooms.set(code, room);
    this.clientRoomMap.set(clientId, code);
    return { ok: true, room };
  }

  public joinRoom(
    clientId: string,
    codeRaw: string,
    appearanceRaw: Partial<OnlinePlayerAppearance> | undefined,
    nowMs: number = Date.now()
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const code = normalizeRoomCode(codeRaw);
    if (code.length < 4) {
      return { ok: false, error: 'Veuillez saisir un code de salle valide.' };
    }

    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Aucune salle trouvée pour le code ${code}.` };
    }

    const existing = room.players.find((p) => p.id === clientId);
    if (existing) {
      existing.appearance = sanitizeAppearance(appearanceRaw);
      existing.connected = true;
      return { ok: true, room };
    }

    if (room.phase !== 'lobby') {
      return { ok: false, error: 'La course est déjà lancée dans cette salle.' };
    }

    this.leaveRoom(clientId, nowMs);

    const usedSlots = new Set(room.players.map((p) => p.slotIndex));
    let slotIndex = 0;
    while (usedSlots.has(slotIndex)) {
      slotIndex++;
    }
    const grid = this.getStartGridPos(slotIndex);

    room.players.push({
      id: clientId,
      slotIndex,
      appearance: sanitizeAppearance(appearanceRaw),
      s: grid.s,
      laneX: grid.laneX,
      speedMps: 0,
      steerAngle: 0,
      bodyRoll: 0,
      isBoosting: false,
      shieldActive: false,
      speedBoostActive: false,
      stunned: false,
      exploded: false,
      flying: false,
      topSpeedKmh: 0,
      bombsHit: 0,
      connected: true,
      forfeited: false,
    });
    this.clientRoomMap.set(clientId, code);
    return { ok: true, room };
  }

  public leaveRoom(
    clientId: string,
    _nowMs: number = Date.now()
  ): {
    leftRoom?: InternalRoom;
    deletedCode?: string;
    finishedRoom?: InternalRoom;
    standings?: OnlineStandingEntry[];
  } {
    const code = this.clientRoomMap.get(clientId);
    if (!code) return {};
    this.clientRoomMap.delete(clientId);

    const room = this.rooms.get(code);
    if (!room) return {};

    // If a race is actively running, leaving/disconnecting forfeits the leaver and ends the race immediately.
    if (room.phase === 'racing') {
      const leaver = room.players.find((p) => p.id === clientId);
      if (leaver) {
        leaver.connected = false;
        leaver.forfeited = true;
        leaver.speedMps = 0;
        leaver.isBoosting = false;
        leaver.speedBoostActive = false;
      }

      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected) {
        this.rooms.delete(code);
        return { deletedCode: code };
      }

      room.phase = 'finished';
      room.raceEndAtMs = Math.min(room.raceEndAtMs, _nowMs);
      const standings = this.computeStandings(room);
      room.lastStandings = standings;

      if (room.hostId === clientId) {
        const nextHost = room.players.find((p) => p.connected);
        if (nextHost) {
          room.hostId = nextHost.id;
        }
      }

      return { finishedRoom: room, standings };
    }

    room.players = room.players.filter((p) => p.id !== clientId);
    if (room.players.length === 0) {
      this.rooms.delete(code);
      return { deletedCode: code };
    }

    if (room.hostId === clientId) {
      room.hostId = room.players[0].id;
    }

    return { leftRoom: room };
  }

  public setRoomDuration(
    clientId: string,
    durationRaw: unknown
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const room = this.getRoomForClient(clientId);
    if (!room) return { ok: false, error: 'Vous n’êtes dans aucune salle.' };
    if (room.hostId !== clientId) {
      return { ok: false, error: 'Seul le créateur de la salle peut modifier la durée.' };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, error: 'Impossible de changer la durée pendant la course.' };
    }
    if (typeof durationRaw !== 'number' || !ALLOWED_ROOM_DURATIONS.includes(durationRaw as RoomDurationMinutes)) {
      return { ok: false, error: 'Durée invalide (choisissez 1, 2, 3, 4 ou 5 minutes).' };
    }

    room.durationMinutes = durationRaw as RoomDurationMinutes;
    return { ok: true, room };
  }

  public setRoomTrack(
    clientId: string,
    trackIndexRaw: unknown
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const room = this.getRoomForClient(clientId);
    if (!room) return { ok: false, error: 'Vous n’êtes dans aucune salle.' };
    if (room.hostId !== clientId) {
      return { ok: false, error: 'Seul le créateur de la salle peut choisir la route.' };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, error: 'Impossible de changer la route pendant la course.' };
    }
    room.trackIndex = sanitizeTrackIndex(trackIndexRaw);
    return { ok: true, room };
  }

  public updateAppearance(clientId: string, appearanceRaw: Partial<OnlinePlayerAppearance>): InternalRoom | undefined {
    const room = this.getRoomForClient(clientId);
    if (!room) return undefined;
    const player = room.players.find((p) => p.id === clientId);
    if (!player) return undefined;
    player.appearance = sanitizeAppearance(appearanceRaw);
    return room;
  }

  public startRace(
    clientId: string,
    nowMs: number = Date.now()
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const room = this.getRoomForClient(clientId);
    if (!room) return { ok: false, error: 'Vous n’êtes dans aucune salle.' };
    if (room.hostId !== clientId) {
      return { ok: false, error: 'Seul le créateur de la salle peut démarrer la course.' };
    }
    if (room.players.length < MIN_START_PLAYERS) {
      return {
        ok: false,
        error: `Minimum ${MIN_START_PLAYERS} joueurs requis pour démarrer (${room.players.length} présent).`,
      };
    }
    if (room.phase === 'racing') {
      return { ok: false, error: 'La course a déjà commencé.' };
    }

    room.phase = 'racing';
    room.seed = (Math.floor(Math.random() * 0x7fffffff) ^ nowMs) >>> 0;
    room.countdownMs = 3000;
    room.raceStartAtMs = nowMs + 3000;
    room.raceEndAtMs = room.raceStartAtMs + room.durationMinutes * 60_000;
    room.lastStandings = [];

    room.players.forEach((p, idx) => {
      p.slotIndex = idx;
      const grid = this.getStartGridPos(idx);
      p.s = grid.s;
      p.laneX = grid.laneX;
      p.speedMps = 0;
      p.steerAngle = 0;
      p.bodyRoll = 0;
      p.isBoosting = false;
      p.shieldActive = false;
      p.speedBoostActive = false;
      p.stunned = false;
      p.exploded = false;
      p.flying = false;
      p.topSpeedKmh = 0;
      p.bombsHit = 0;
      p.forfeited = false;
      p.finishedAtMs = null;
    });

    return { ok: true, room };
  }

  public resetToLobby(
    clientId: string
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const room = this.getRoomForClient(clientId);
    if (!room) return { ok: false, error: 'Salle introuvable.' };
    if (room.hostId !== clientId) {
      return { ok: false, error: 'Seul le créateur peut relancer le salon.' };
    }

    room.phase = 'lobby';
    room.players = room.players.filter((p) => p.connected);
    room.players.forEach((p, idx) => {
      p.slotIndex = idx;
      const grid = this.getStartGridPos(idx);
      p.s = grid.s;
      p.laneX = grid.laneX;
      p.speedMps = 0;
      p.isBoosting = false;
      p.shieldActive = false;
      p.speedBoostActive = false;
      p.stunned = false;
      p.exploded = false;
      p.flying = false;
      p.bombsHit = 0;
      p.forfeited = false;
      p.finishedAtMs = null;
    });
    return { ok: true, room };
  }

  public applyTelemetry(
    clientId: string,
    telemetry: {
      s: unknown;
      laneX: unknown;
      speedMps: unknown;
      steerAngle: unknown;
      bodyRoll: unknown;
      isBoosting: unknown;
      shieldActive: unknown;
      speedBoostActive: unknown;
      stunned: unknown;
      exploded?: unknown;
      flying?: unknown;
      topSpeedKmh: unknown;
    },
    nowMs: number = Date.now()
  ): { room: InternalRoom; justFinished: boolean; standings?: OnlineStandingEntry[] } | undefined {
    const room = this.getRoomForClient(clientId);
    if (!room || room.phase !== 'racing') return undefined;
    const player = room.players.find((p) => p.id === clientId);
    if (!player || player.forfeited || !player.connected) return undefined;

    player.s = clampFinite(telemetry.s, 0, 40_000, player.s);
    player.laneX = clampFinite(telemetry.laneX, -8.2, 8.2, player.laneX);
    player.speedMps = clampFinite(telemetry.speedMps, 0, 140, player.speedMps);
    player.steerAngle = clampFinite(telemetry.steerAngle, -0.6, 0.6, 0);
    player.bodyRoll = clampFinite(telemetry.bodyRoll, -0.5, 0.5, 0);
    player.isBoosting = Boolean(telemetry.isBoosting);
    player.shieldActive = Boolean(telemetry.shieldActive);
    player.speedBoostActive = Boolean(telemetry.speedBoostActive);
    player.stunned = Boolean(telemetry.stunned);
    player.exploded = Boolean(telemetry.exploded);
    player.flying = Boolean(telemetry.flying);
    player.topSpeedKmh = Math.max(player.topSpeedKmh, clampFinite(telemetry.topSpeedKmh, 0, 450, 0));

    if (player.finishedAtMs == null && player.s >= ONLINE_FINISH_LINE_S) {
      player.finishedAtMs = Math.max(room.raceStartAtMs, nowMs);
    }

    const activePlayers = room.players.filter((p) => p.connected && !p.forfeited);
    if (activePlayers.length > 0 && activePlayers.every((p) => p.finishedAtMs != null)) {
      room.phase = 'finished';
      room.raceEndAtMs = nowMs;
      const standings = this.computeStandings(room);
      room.lastStandings = standings;
      return { room, justFinished: true, standings };
    }

    return { room, justFinished: false };
  }

  public recordBombHit(attackerId: string, targetPlayerId: string): InternalRoom | undefined {
    const room = this.getRoomForClient(attackerId);
    if (!room || room.phase !== 'racing') return undefined;
    const attacker = room.players.find((p) => p.id === attackerId);
    const target = room.players.find((p) => p.id === targetPlayerId);
    if (!attacker || !target || attacker.id === target.id) return undefined;
    attacker.bombsHit += 1;
    return room;
  }

  public recordSpikeHit(attackerId: string, targetPlayerId: string): InternalRoom | undefined {
    return this.recordBombHit(attackerId, targetPlayerId);
  }

  public joinMatchmaking(
    clientId: string,
    appearanceRaw: Partial<OnlinePlayerAppearance> | undefined,
    durationRaw: unknown,
    nowMs: number = Date.now(),
    trackIndexRaw: unknown = 0
  ): { room: InternalRoom; autoStarted: boolean } {
    const existingRoom = this.getRoomForClient(clientId);
    if (existingRoom && existingRoom.isMatchmaking && existingRoom.phase === 'lobby') {
      const p = existingRoom.players.find((pl) => pl.id === clientId);
      if (p) p.appearance = sanitizeAppearance(appearanceRaw);
      const autoStarted = existingRoom.players.length >= MIN_START_PLAYERS;
      if (autoStarted) {
        this.startRace(existingRoom.hostId, nowMs);
      }
      return { room: existingRoom, autoStarted };
    }

    const openMatchRoom = [...this.rooms.values()].find(
      (r) => r.isMatchmaking && r.phase === 'lobby'
    );

    if (openMatchRoom) {
      this.joinRoom(clientId, openMatchRoom.code, appearanceRaw, nowMs);
      const autoStarted = openMatchRoom.players.length >= MIN_START_PLAYERS;
      if (autoStarted) {
        this.startRace(openMatchRoom.hostId, nowMs);
      }
      return { room: openMatchRoom, autoStarted };
    }

    const created = this.createRoom(clientId, appearanceRaw, durationRaw ?? 1, nowMs, trackIndexRaw);
    created.room.isMatchmaking = true;
    return { room: created.room, autoStarted: false };
  }

  public leaveMatchmaking(clientId: string, nowMs: number = Date.now()): { leftRoom?: InternalRoom } {
    const room = this.getRoomForClient(clientId);
    if (!room || !room.isMatchmaking) return {};
    const { leftRoom } = this.leaveRoom(clientId, nowMs);
    return { leftRoom };
  }

  public computeStandings(room: InternalRoom): OnlineStandingEntry[] {
    const sorted = [...room.players].sort((a, b) => {
      if (Boolean(a.forfeited) !== Boolean(b.forfeited)) {
        return a.forfeited ? 1 : -1;
      }
      const aFin = a.finishedAtMs != null;
      const bFin = b.finishedAtMs != null;
      if (aFin && bFin) {
        return (a.finishedAtMs as number) - (b.finishedAtMs as number);
      }
      if (aFin !== bFin) return aFin ? -1 : 1;
      return b.s - a.s;
    });
    return sorted.map((p, idx) => {
      const position = idx + 1;
      const isForfeit = Boolean(p.forfeited);
      const pack = isForfeit
        ? { name: 'Abandon', coins: 0, diamonds: 0 }
        : position === 1
        ? { name: 'Pack Or Royal', coins: 5000, diamonds: 25 }
        : position === 2
        ? { name: 'Pack Argent Luxe', coins: 3000, diamonds: 15 }
        : position === 3
        ? { name: 'Pack Bronze Élite', coins: 1800, diamonds: 8 }
        : { name: 'Pack Participation', coins: 750, diamonds: 3 };
      const finishTimeMs =
        p.finishedAtMs != null ? Math.max(0, Math.round(p.finishedAtMs - room.raceStartAtMs)) : null;
      return {
        playerId: p.id,
        username: p.appearance.username,
        position,
        distanceMeters: Math.round(p.s),
        topSpeedKmh: Math.round(p.topSpeedKmh),
        bombsHit: p.bombsHit,
        flagId: p.appearance.flagId,
        colorHex: p.appearance.colorHex,
        rewardPackName: pack.name,
        rewardCoins: pack.coins,
        rewardDiamonds: pack.diamonds,
        forfeited: isForfeit,
        finishTimeMs,
      };
    });
  }

  public tickActiveRooms(_nowMs: number = Date.now()): Array<{
    room: InternalRoom;
    justFinished: boolean;
    standings?: OnlineStandingEntry[];
  }> {
    const updates: Array<{
      room: InternalRoom;
      justFinished: boolean;
      standings?: OnlineStandingEntry[];
    }> = [];

    for (const room of this.rooms.values()) {
      if (room.phase !== 'racing') continue;
      // Online races do NOT end when the countdown timer expires:
      // racers must cross the finish line (or forfeit).
      const activePlayers = room.players.filter((p) => p.connected && !p.forfeited);
      if (activePlayers.length > 0 && activePlayers.every((p) => p.finishedAtMs != null)) {
        room.phase = 'finished';
        room.raceEndAtMs = _nowMs;
        const standings = this.computeStandings(room);
        room.lastStandings = standings;
        updates.push({ room, justFinished: true, standings });
      } else {
        updates.push({ room, justFinished: false });
      }
    }

    return updates;
  }
}
