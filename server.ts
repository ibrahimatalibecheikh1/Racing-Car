import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { RoomManager } from './src/server/roomManager.ts';
import { LeaderboardStore } from './src/server/leaderboardStore.ts';
import {
  QUICK_CHAT_PHRASES,
  type ClientToServerMessage,
  type ServerToClientMessage,
} from './src/shared/multiplayerTypes.ts';
import type { LeaderboardSortKey } from './src/shared/leaderboardTypes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8kb' }));

  const leaderboardStore = new LeaderboardStore();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/leaderboard', (req, res) => {
    const sortRaw = String(req.query.sort ?? 'overall');
    const sortBy: LeaderboardSortKey =
      sortRaw === 'online' || sortRaw === 'time' || sortRaw === 'trophies' ? sortRaw : 'overall';
    const limitRaw = Number(req.query.limit ?? 50);
    const limitCount = Number.isFinite(limitRaw) ? limitRaw : 50;
    res.json({ entries: leaderboardStore.list(sortBy, limitCount) });
  });

  app.post('/api/leaderboard', (req, res) => {
    const saved = leaderboardStore.upsert(req.body ?? {});
    if (!saved) {
      res.status(400).json({ ok: false, error: 'Données de classement invalides.' });
      return;
    }
    res.json({ ok: true, entry: saved, entries: leaderboardStore.list('overall', 50) });
  });

  const server = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server,
          path: '/vite-hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    } else if (IS_PROD) {
      socket.destroy();
    }
  });

  const roomManager = new RoomManager();
  const sockets = new Map<string, WebSocket>();
  const lastChatSentAt = new Map<string, number>();
  let nextClientSeq = 1;

  function sendTo(clientId: string, payload: ServerToClientMessage) {
    const ws = sockets.get(clientId);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  function broadcastRoom(roomCode: string, payloadFactory: () => ServerToClientMessage, excludeId?: string) {
    const room = roomManager.getRoomByCode(roomCode);
    if (!room) return;
    const msgStr = JSON.stringify(payloadFactory());
    for (const p of room.players) {
      if (excludeId && p.id === excludeId) continue;
      const ws = sockets.get(p.id);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(msgStr);
      }
    }
  }

  wss.on('connection', (ws) => {
    const clientId = `p_${Date.now().toString(36)}_${nextClientSeq++}`;
    sockets.set(clientId, ws);
    sendTo(clientId, { type: 'session:welcome', clientId });

    ws.on('message', (raw) => {
      let msg: ClientToServerMessage;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 16 * 1024) return;
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') return;
        msg = parsed as ClientToServerMessage;
      } catch {
        return;
      }

      const nowMs = Date.now();

      switch (msg.type) {
        case 'room:create': {
          const res = roomManager.createRoom(
            clientId,
            msg.appearance,
            msg.durationMinutes,
            nowMs,
            msg.trackIndex
          );
          broadcastRoom(res.room.code, () => ({
            type: 'room:state',
            room: roomManager.toRoomPayload(res.room, nowMs),
          }));
          break;
        }

        case 'room:join': {
          const res = roomManager.joinRoom(clientId, msg.code, msg.appearance, nowMs);
          if (!res.ok) {
            sendTo(clientId, { type: 'room:error', message: res.error });
            return;
          }
          broadcastRoom(res.room.code, () => ({
            type: 'room:state',
            room: roomManager.toRoomPayload(res.room, nowMs),
          }));
          break;
        }

        case 'room:leave': {
          const leaveRes = roomManager.leaveRoom(clientId, nowMs);
          sendTo(clientId, { type: 'room:left' });
          if (leaveRes.finishedRoom && leaveRes.standings) {
            broadcastRoom(leaveRes.finishedRoom.code, () => ({
              type: 'room:race_finished',
              room: roomManager.toRoomPayload(leaveRes.finishedRoom!, nowMs),
              standings: leaveRes.standings!,
            }));
          } else if (leaveRes.leftRoom) {
            broadcastRoom(leaveRes.leftRoom.code, () => ({
              type: 'room:state',
              room: roomManager.toRoomPayload(leaveRes.leftRoom!, nowMs),
            }));
          }
          break;
        }

        case 'room:set_duration': {
          const res = roomManager.setRoomDuration(clientId, msg.durationMinutes);
          if (!res.ok) {
            sendTo(clientId, { type: 'room:error', message: res.error });
            return;
          }
          broadcastRoom(res.room.code, () => ({
            type: 'room:state',
            room: roomManager.toRoomPayload(res.room, nowMs),
          }));
          break;
        }

        case 'room:set_track': {
          const res = roomManager.setRoomTrack(clientId, msg.trackIndex);
          if (!res.ok) {
            sendTo(clientId, { type: 'room:error', message: res.error });
            return;
          }
          broadcastRoom(res.room.code, () => ({
            type: 'room:state',
            room: roomManager.toRoomPayload(res.room, nowMs),
          }));
          break;
        }

        case 'room:update_appearance': {
          const room = roomManager.updateAppearance(clientId, msg.appearance);
          if (room) {
            broadcastRoom(room.code, () => ({
              type: 'room:state',
              room: roomManager.toRoomPayload(room, nowMs),
            }));
          }
          break;
        }

        case 'room:start': {
          const res = roomManager.startRace(clientId, nowMs);
          if (!res.ok) {
            sendTo(clientId, { type: 'room:error', message: res.error });
            return;
          }
          broadcastRoom(res.room.code, () => ({
            type: 'room:race_started',
            room: roomManager.toRoomPayload(res.room, nowMs),
          }));
          break;
        }

        case 'room:reset_lobby': {
          const res = roomManager.resetToLobby(clientId);
          if (!res.ok) {
            sendTo(clientId, { type: 'room:error', message: res.error });
            return;
          }
          broadcastRoom(res.room.code, () => ({
            type: 'room:state',
            room: roomManager.toRoomPayload(res.room, nowMs),
          }));
          break;
        }

        case 'race:telemetry': {
          const telRes = roomManager.applyTelemetry(clientId, msg, nowMs);
          if (telRes?.justFinished && telRes.standings) {
            broadcastRoom(telRes.room.code, () => ({
              type: 'room:race_finished',
              room: roomManager.toRoomPayload(telRes.room, nowMs),
              standings: telRes.standings!,
            }));
          }
          break;
        }

        case 'race:chat': {
          const room = roomManager.getRoomForClient(clientId);
          if (!room || room.phase !== 'racing') return;
          const player = room.players.find((p) => p.id === clientId);
          if (!player || player.forfeited || !player.connected) return;
          const idx = typeof msg.phraseIndex === 'number' && Number.isInteger(msg.phraseIndex) ? msg.phraseIndex : -1;
          if (idx < 0 || idx >= QUICK_CHAT_PHRASES.length) return;
          const lastSent = lastChatSentAt.get(clientId) ?? 0;
          if (nowMs - lastSent < 800) return;
          lastChatSentAt.set(clientId, nowMs);
          const text = QUICK_CHAT_PHRASES[idx];
          broadcastRoom(room.code, () => ({
            type: 'race:chat_message',
            fromPlayerId: clientId,
            username: player.appearance.username,
            flagId: player.appearance.flagId,
            text,
            timestampMs: nowMs,
          }));
          break;
        }

        case 'race:bomb_launch': {
          const room = roomManager.getRoomForClient(clientId);
          if (!room || room.phase !== 'racing') return;
          const sVal = typeof msg.s === 'number' && Number.isFinite(msg.s) ? Math.max(0, Math.min(40_000, msg.s)) : 0;
          const laneVal =
            typeof msg.laneX === 'number' && Number.isFinite(msg.laneX) ? Math.max(-8.2, Math.min(8.2, msg.laneX)) : 0;
          const spdVal =
            typeof msg.speedMps === 'number' && Number.isFinite(msg.speedMps) ? Math.max(20, Math.min(180, msg.speedMps)) : 100;
          const isDouble = Boolean(msg.isDouble);
          broadcastRoom(
            room.code,
            () => ({
              type: 'race:bomb_spawned',
              fromPlayerId: clientId,
              s: sVal,
              laneX: laneVal,
              speedMps: spdVal,
              isDouble,
            }),
            clientId
          );
          break;
        }

        case 'race:bomb_hit': {
          if (typeof msg.targetPlayerId !== 'string') return;
          const room = roomManager.recordBombHit(clientId, msg.targetPlayerId);
          if (!room) return;
          const isDouble = Boolean(msg.isDouble);
          broadcastRoom(room.code, () => ({
            type: 'race:bomb_struck',
            fromPlayerId: clientId,
            targetPlayerId: msg.targetPlayerId,
            isDouble,
          }));
          break;
        }

        case 'race:spike_drop': {
          const room = roomManager.getRoomForClient(clientId);
          if (!room || room.phase !== 'racing') return;
          const sVal = typeof msg.s === 'number' && Number.isFinite(msg.s) ? Math.max(0, Math.min(40_000, msg.s)) : 0;
          const laneVal =
            typeof msg.laneX === 'number' && Number.isFinite(msg.laneX) ? Math.max(-8.2, Math.min(8.2, msg.laneX)) : 0;
          broadcastRoom(
            room.code,
            () => ({
              type: 'race:spike_spawned',
              fromPlayerId: clientId,
              s: sVal,
              laneX: laneVal,
            }),
            clientId
          );
          break;
        }

        case 'race:spike_hit': {
          if (typeof msg.targetPlayerId !== 'string') return;
          const room = roomManager.recordSpikeHit(clientId, msg.targetPlayerId);
          if (!room) return;
          broadcastRoom(room.code, () => ({
            type: 'race:spike_struck',
            fromPlayerId: clientId,
            targetPlayerId: msg.targetPlayerId,
          }));
          break;
        }

        case 'matchmaking:join': {
          const { room, autoStarted } = roomManager.joinMatchmaking(
            clientId,
            msg.appearance,
            msg.durationMinutes ?? 1,
            nowMs,
            msg.trackIndex
          );
          if (autoStarted) {
            broadcastRoom(room.code, () => ({
              type: 'matchmaking:status',
              searching: false,
              waitingCount: room.players.length,
              roomCode: room.code,
            }));
            broadcastRoom(room.code, () => ({
              type: 'room:race_started',
              room: roomManager.toRoomPayload(room, nowMs),
            }));
          } else {
            sendTo(clientId, {
              type: 'matchmaking:status',
              searching: true,
              waitingCount: room.players.length,
              roomCode: room.code,
            });
            broadcastRoom(room.code, () => ({
              type: 'room:state',
              room: roomManager.toRoomPayload(room, nowMs),
            }));
          }
          break;
        }

        case 'matchmaking:leave': {
          const { leftRoom } = roomManager.leaveMatchmaking(clientId, nowMs);
          sendTo(clientId, {
            type: 'matchmaking:status',
            searching: false,
            waitingCount: 0,
          });
          sendTo(clientId, { type: 'room:left' });
          if (leftRoom) {
            broadcastRoom(leftRoom.code, () => ({
              type: 'room:state',
              room: roomManager.toRoomPayload(leftRoom, nowMs),
            }));
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      sockets.delete(clientId);
      lastChatSentAt.delete(clientId);
      const nowMs = Date.now();
      const leaveRes = roomManager.leaveRoom(clientId, nowMs);
      if (leaveRes.finishedRoom && leaveRes.standings) {
        broadcastRoom(leaveRes.finishedRoom.code, () => ({
          type: 'room:race_finished',
          room: roomManager.toRoomPayload(leaveRes.finishedRoom!, nowMs),
          standings: leaveRes.standings!,
        }));
      } else if (leaveRes.leftRoom) {
        broadcastRoom(leaveRes.leftRoom.code, () => ({
          type: 'room:state',
          room: roomManager.toRoomPayload(leaveRes.leftRoom!, nowMs),
        }));
      }
    });
  });

  // Authoritative 20Hz race snapshot & timer broadcast
  const ticker = setInterval(() => {
    const nowMs = Date.now();
    const updates = roomManager.tickActiveRooms(nowMs);
    for (const upd of updates) {
      if (upd.justFinished && upd.standings) {
        broadcastRoom(upd.room.code, () => ({
          type: 'room:race_finished',
          room: roomManager.toRoomPayload(upd.room, nowMs),
          standings: upd.standings!,
        }));
      } else {
        const payload = roomManager.toRoomPayload(upd.room, nowMs);
        broadcastRoom(upd.room.code, () => ({
          type: 'race:snapshot',
          remainingMs: payload.remainingMs,
          countdownRemainingMs: payload.countdownMs,
          players: payload.players,
        }));
      }
    }
  }, 50);

  server.on('close', () => clearInterval(ticker));

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Racing Car 2027 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
