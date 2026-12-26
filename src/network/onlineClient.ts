import type { PlayerProfile } from '../game/profile';
import type {
  ClientToServerMessage,
  OnlinePlayerAppearance,
  ServerToClientMessage,
} from '../shared/multiplayerTypes';

export function profileToAppearance(profile: PlayerProfile): OnlinePlayerAppearance {
  return {
    username: profile.username || 'PILOTE_2027',
    carId: profile.equippedCarId || 'veloce-gt',
    characterId: profile.equippedCharacterId ?? null,
    colorHex: profile.carColorHex,
    accentHex: profile.accentColorHex,
    rimStyle: profile.rimStyle,
    flagId: profile.flagId,
    customText: profile.customText || profile.username || 'RC 2027',
    customTextColor: profile.customTextColor || '#ffffff',
  };
}

export type OnlineMessageHandler = (msg: ServerToClientMessage) => void;
export type OnlineStatusHandler = (connected: boolean) => void;

export class OnlineRaceClient {
  private ws: WebSocket | null = null;
  private messageListeners = new Set<OnlineMessageHandler>();
  private statusListeners = new Set<OnlineStatusHandler>();
  private pendingQueue: ClientToServerMessage[] = [];
  private manualClose = false;
  private reconnectTimer: number | null = null;
  public clientId: string | null = null;
  public connected = false;

  public connect(): void {
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    this.manualClose = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.connected = true;
      this.emitStatus(true);
      while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
        const msg = this.pendingQueue.shift();
        if (msg) ws.send(JSON.stringify(msg));
      }
    });

    ws.addEventListener('message', (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as ServerToClientMessage;
        if (!parsed || typeof parsed.type !== 'string') return;
        if (parsed.type === 'session:welcome') {
          this.clientId = parsed.clientId;
        }
        for (const listener of this.messageListeners) {
          listener(parsed);
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    ws.addEventListener('close', () => {
      if (this.ws !== ws) return;
      this.ws = null;
      this.connected = false;
      this.emitStatus(false);
      if (!this.manualClose && this.messageListeners.size > 0) {
        if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          if (!this.manualClose) this.connect();
        }, 1200);
      }
    });
  }

  public disconnect(): void {
    this.manualClose = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
    this.clientId = null;
    this.pendingQueue = [];
    this.emitStatus(false);
  }

  public send(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      if (this.pendingQueue.length >= 16) this.pendingQueue.shift();
      this.pendingQueue.push(msg);
      this.connect();
      return;
    }
    if (this.ws.readyState === WebSocket.CONNECTING) {
      if (this.pendingQueue.length >= 16) this.pendingQueue.shift();
      this.pendingQueue.push(msg);
      return;
    }
    this.ws.send(JSON.stringify(msg));
  }

  public sendIfConnected(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(msg));
  }

  public onMessage(handler: OnlineMessageHandler): () => void {
    this.messageListeners.add(handler);
    return () => {
      this.messageListeners.delete(handler);
    };
  }

  public onStatusChange(handler: OnlineStatusHandler): () => void {
    this.statusListeners.add(handler);
    return () => {
      this.statusListeners.delete(handler);
    };
  }

  private emitStatus(connected: boolean): void {
    for (const listener of this.statusListeners) {
      listener(connected);
    }
  }
}
