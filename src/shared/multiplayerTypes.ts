export type RoomDurationMinutes = 1 | 2 | 3 | 4 | 5;

export const ALLOWED_ROOM_DURATIONS: readonly RoomDurationMinutes[] = [1, 2, 3, 4, 5];
export const MAX_ROOM_PLAYERS = 999; // Unlimited lobby rooms (UI shows ∞)
export const MIN_START_PLAYERS = 2;
export const ONLINE_FINISH_LINE_S = 5600;

export const QUICK_CHAT_PHRASES: readonly string[] = [
  'Que le meilleur gagne',
  'Je parie que tu vas perdre contre moi',
  'Tu es si rapide',
  'Tu te crois plus rapide',
  'Félicitations',
  'Courage',
];

export type RoomPhase = 'lobby' | 'racing' | 'finished';

export interface OnlinePlayerAppearance {
  username: string;
  carId: string;
  characterId?: string | null;
  colorHex: number;
  accentHex: number;
  rimStyle: 'chrome' | 'matte' | 'gold' | 'cyan';
  flagId: string;
  customText: string;
  customTextColor: string;
}

export interface OnlinePlayerSummary {
  id: string;
  slotIndex: number;
  isHost: boolean;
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
  exploded?: boolean;
  flying?: boolean;
  bombsHit: number;
  connected: boolean;
  forfeited?: boolean;
  finishedAtMs?: number | null;
}

export interface RoomStatePayload {
  code: string;
  hostId: string;
  phase: RoomPhase;
  durationMinutes: RoomDurationMinutes;
  trackIndex: number;
  maxPlayers: number;
  minPlayersToStart: number;
  seed: number;
  countdownMs: number;
  raceDurationMs: number;
  elapsedMs?: number;
  remainingMs: number;
  finishLineMeters?: number;
  players: OnlinePlayerSummary[];
}

export interface OnlineStandingEntry {
  playerId: string;
  username: string;
  position: number;
  distanceMeters: number;
  topSpeedKmh: number;
  bombsHit: number;
  flagId: string;
  colorHex: number;
  rewardPackName?: string;
  rewardCoins?: number;
  rewardDiamonds?: number;
  forfeited?: boolean;
  finishTimeMs?: number | null;
}

export type ClientToServerMessage =
  | {
      type: 'room:create';
      durationMinutes?: number;
      trackIndex?: number;
      appearance: OnlinePlayerAppearance;
    }
  | {
      type: 'room:join';
      code: string;
      appearance: OnlinePlayerAppearance;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'room:set_duration';
      durationMinutes: number;
    }
  | {
      type: 'room:set_track';
      trackIndex: number;
    }
  | {
      type: 'room:update_appearance';
      appearance: OnlinePlayerAppearance;
    }
  | {
      type: 'room:start';
    }
  | {
      type: 'room:reset_lobby';
    }
  | {
      type: 'race:telemetry';
      s: number;
      laneX: number;
      speedMps: number;
      steerAngle: number;
      bodyRoll: number;
      isBoosting: boolean;
      shieldActive: boolean;
      speedBoostActive: boolean;
      stunned: boolean;
      exploded?: boolean;
      flying?: boolean;
      topSpeedKmh: number;
    }
  | {
      type: 'race:bomb_launch';
      s: number;
      laneX: number;
      speedMps: number;
      isDouble?: boolean;
    }
  | {
      type: 'race:bomb_hit';
      targetPlayerId: string;
      isDouble?: boolean;
    }
  | {
      type: 'race:spike_drop';
      s: number;
      laneX: number;
    }
  | {
      type: 'race:spike_hit';
      targetPlayerId: string;
    }
  | {
      type: 'race:chat';
      phraseIndex: number;
    }
  | {
      type: 'matchmaking:join';
      durationMinutes?: number;
      trackIndex?: number;
      appearance: OnlinePlayerAppearance;
    }
  | {
      type: 'matchmaking:leave';
    };

export type ServerToClientMessage =
  | {
      type: 'session:welcome';
      clientId: string;
    }
  | {
      type: 'room:state';
      room: RoomStatePayload;
    }
  | {
      type: 'room:left';
    }
  | {
      type: 'room:error';
      message: string;
    }
  | {
      type: 'room:race_started';
      room: RoomStatePayload;
    }
  | {
      type: 'race:snapshot';
      remainingMs: number;
      countdownRemainingMs: number;
      players: OnlinePlayerSummary[];
    }
  | {
      type: 'race:bomb_spawned';
      fromPlayerId: string;
      s: number;
      laneX: number;
      speedMps: number;
      isDouble?: boolean;
    }
  | {
      type: 'race:bomb_struck';
      fromPlayerId: string;
      targetPlayerId: string;
      isDouble?: boolean;
    }
  | {
      type: 'race:spike_spawned';
      fromPlayerId: string;
      s: number;
      laneX: number;
    }
  | {
      type: 'race:spike_struck';
      fromPlayerId: string;
      targetPlayerId: string;
    }
  | {
      type: 'race:chat_message';
      fromPlayerId: string;
      username: string;
      flagId: string;
      text: string;
      timestampMs: number;
    }
  | {
      type: 'matchmaking:status';
      searching: boolean;
      waitingCount: number;
      roomCode?: string;
    }
  | {
      type: 'room:race_finished';
      room: RoomStatePayload;
      standings: OnlineStandingEntry[];
    };
