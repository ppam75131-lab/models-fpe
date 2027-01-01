import {
  type CharacterId,
  type ClientToServerMessage,
  type OnlineGameEvent,
  type OnlineGameStatePayload,
  type OnlineLobbyState,
  type PlayerSlot,
  type RoomSummary,
  type ServerToClientMessage,
} from './types';

export function readInviteRoomCodeFromUrl(): string | null {
  try {
    const raw = new URLSearchParams(window.location.search).get('room');
    if (!raw) return null;
    const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    return /^[A-Z0-9]{4,8}$/.test(cleaned) ? cleaned : null;
  } catch {
    return null;
  }
}

export function buildInviteUrl(roomCode: string): string {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('room', roomCode);
    return url.toString();
  } catch {
    return `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
  }
}

export function syncUrlRoomParam(roomCode: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (roomCode) {
      url.searchParams.set('room', roomCode);
    } else {
      url.searchParams.delete('room');
    }
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Ignore history API restrictions in embedded frames
  }
}

export interface MultiplayerClientCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onRoomsList?: (rooms: RoomSummary[]) => void;
  onLobbyState?: (lobby: OnlineLobbyState | null) => void;
  onGameStarted?: (state: OnlineGameStatePayload) => void;
  onGameState?: (state: OnlineGameStatePayload) => void;
  onGameEvent?: (event: OnlineGameEvent) => void;
  onError?: (message: string, code?: string) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private connectPromise: Promise<void> | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private manualDisconnect = false;

  // Kept strictly in JS memory (never written to browser storage)
  private roomCode: string | null = null;
  private playerToken: string | null = null;
  private mySlot: PlayerSlot = 0;
  private lobbyState: OnlineLobbyState | null = null;
  private rooms: RoomSummary[] = [];
  private lastError: string | null = null;

  private callbacks: MultiplayerClientCallbacks;

  constructor(callbacks: MultiplayerClientCallbacks = {}) {
    this.callbacks = callbacks;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public getRoomCode(): string | null {
    return this.roomCode;
  }

  public getMySlot(): PlayerSlot {
    return this.mySlot;
  }

  public getLobbyState(): OnlineLobbyState | null {
    return this.lobbyState;
  }

  public getRooms(): RoomSummary[] {
    return this.rooms;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public clearError(): void {
    this.lastError = null;
  }

  private getWsUrl(): string {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws`;
  }

  public async connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return;
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.manualDisconnect = false;
    this.clearReconnectTimer();

    this.connectPromise = new Promise<void>((resolve, reject) => {
      let settled = false;
      try {
        const ws = new WebSocket(this.getWsUrl());
        this.ws = ws;

        ws.onopen = () => {
          this.reconnectAttempts = 0;
          this.callbacks.onConnectionChange?.(true);
          if (this.roomCode && this.playerToken) {
            this.sendRaw({
              type: 'reconnect_room',
              code: this.roomCode,
              token: this.playerToken,
            });
          } else {
            this.sendRaw({ type: 'list_rooms' });
          }
          if (!settled) {
            settled = true;
            this.connectPromise = null;
            resolve();
          }
        };

        ws.onmessage = (evt) => {
          this.handleMessage(evt.data);
        };

        ws.onerror = () => {
          if (!settled) {
            settled = true;
            this.connectPromise = null;
            reject(new Error('Не удалось подключиться к серверу комнаты.'));
          }
        };

        ws.onclose = () => {
          const wasCurrent = this.ws === ws;
          if (wasCurrent) {
            this.ws = null;
          }
          this.callbacks.onConnectionChange?.(false);
          if (!settled) {
            settled = true;
            this.connectPromise = null;
            reject(new Error('Соединение с сервером закрыто.'));
          }
          if (!this.manualDisconnect && this.roomCode && this.playerToken) {
            this.scheduleReconnect();
          }
        };
      } catch (err) {
        this.connectPromise = null;
        reject(err instanceof Error ? err : new Error('Ошибка WebSocket'));
      }
    });

    return this.connectPromise;
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.clearReconnectTimer();
    this.roomCode = null;
    this.playerToken = null;
    this.mySlot = 0;
    this.lobbyState = null;
    this.callbacks.onLobbyState?.(null);
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
    this.connectPromise = null;
    syncUrlRoomParam(null);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || this.manualDisconnect) return;
    if (this.reconnectAttempts >= 6) {
      this.lastError = 'Потеряно соединение с сервером.';
      this.callbacks.onError?.(this.lastError, 'DISCONNECTED');
      return;
    }
    const delayMs = Math.min(4000, 500 * Math.pow(1.6, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect().catch(() => {
        if (!this.manualDisconnect && this.roomCode && this.playerToken) {
          this.scheduleReconnect();
        }
      });
    }, delayMs);
  }

  private sendRaw(msg: ClientToServerMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify(msg));
  }

  private handleMessage(rawData: unknown): void {
    if (typeof rawData !== 'string') return;
    let parsed: ServerToClientMessage;
    try {
      parsed = JSON.parse(rawData) as ServerToClientMessage;
    } catch {
      return;
    }
    if (!parsed || typeof parsed !== 'object' || !('type' in parsed)) return;

    switch (parsed.type) {
      case 'rooms_list':
        this.rooms = parsed.rooms;
        this.callbacks.onRoomsList?.(parsed.rooms);
        break;
      case 'room_joined':
        this.roomCode = parsed.code;
        this.mySlot = parsed.mySlot;
        this.playerToken = parsed.playerToken;
        this.lobbyState = parsed.lobby;
        this.lastError = null;
        syncUrlRoomParam(parsed.code);
        this.callbacks.onLobbyState?.(parsed.lobby);
        break;
      case 'lobby_state':
        this.lobbyState = parsed.lobby;
        this.mySlot = parsed.lobby.mySlot;
        this.callbacks.onLobbyState?.(parsed.lobby);
        break;
      case 'game_started':
        this.callbacks.onGameStarted?.(parsed.state);
        break;
      case 'game_state':
        this.callbacks.onGameState?.(parsed.state);
        break;
      case 'game_event':
        this.callbacks.onGameEvent?.(parsed.event);
        break;
      case 'error':
        this.lastError = parsed.message;
        if (parsed.code === 'ROOM_NOT_FOUND' || parsed.code === 'INVALID_TOKEN') {
          this.roomCode = null;
          this.playerToken = null;
          this.lobbyState = null;
          syncUrlRoomParam(null);
          this.callbacks.onLobbyState?.(null);
        }
        this.callbacks.onError?.(parsed.message, parsed.code);
        break;
    }
  }

  public async refreshRooms(): Promise<RoomSummary[]> {
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms?: RoomSummary[] };
        if (Array.isArray(data.rooms)) {
          this.rooms = data.rooms;
          this.callbacks.onRoomsList?.(data.rooms);
        }
      }
    } catch {
      // Ignore HTTP fallback error if WS will provide
    }
    if (this.isConnected()) {
      this.sendRaw({ type: 'list_rooms' });
    }
    return this.rooms;
  }

  public async createRoom(name: string, characterId: CharacterId, isPublic = true): Promise<void> {
    this.lastError = null;
    await this.connect();
    this.sendRaw({
      type: 'create_room',
      name,
      characterId,
      isPublic,
    });
  }

  public async joinRoom(code: string, name: string, characterId: CharacterId): Promise<void> {
    this.lastError = null;
    const cleanCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(cleanCode)) {
      const msg = 'Код комнаты должен содержать 4–8 латинских букв или цифр.';
      this.lastError = msg;
      this.callbacks.onError?.(msg, 'INVALID_CODE');
      return;
    }
    await this.connect();
    this.sendRaw({
      type: 'join_room',
      code: cleanCode,
      name,
      characterId,
    });
  }

  public leaveRoom(): void {
    if (this.isConnected()) {
      this.sendRaw({ type: 'leave_room' });
    }
    this.roomCode = null;
    this.playerToken = null;
    this.mySlot = 0;
    this.lobbyState = null;
    syncUrlRoomParam(null);
    this.callbacks.onLobbyState?.(null);
  }

  public updateProfile(name?: string, characterId?: CharacterId): void {
    this.sendRaw({
      type: 'update_profile',
      name,
      characterId,
    });
  }

  public setReady(ready: boolean): void {
    this.sendRaw({
      type: 'set_ready',
      ready,
    });
  }

  public startGame(): void {
    this.sendRaw({ type: 'start_game' });
  }

  public restartGame(): void {
    this.sendRaw({ type: 'restart_game' });
  }

  public returnToLobby(): void {
    this.sendRaw({ type: 'return_to_lobby' });
  }

  public sendPlayerState(
    payload: Omit<Extract<ClientToServerMessage, { type: 'player_state' }>, 'type'>
  ): void {
    this.sendRaw({
      type: 'player_state',
      ...payload,
    });
  }

  public sendPlayerAction(
    action: Extract<ClientToServerMessage, { type: 'player_action' }>['action']
  ): void {
    this.sendRaw({
      type: 'player_action',
      action,
    });
  }
}
