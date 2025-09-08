import { io, Socket } from "socket.io-client";

// Types for WebSocket events (matching backend)
export interface JoinPollEvent {
  pollId: string;
}

export interface LeavePollEvent {
  pollId: string;
}

export interface ConnectionStatus {
  isConnected: boolean;
  participantCount: number;
  lastSync: Date;
}

export interface ParticipantCountUpdate {
  pollId: string;
  participantCount: number;
  timestamp: string;
}

export interface PollUpdateEvent {
  pollId: string;
  title: string;
  description?: string;
  options: Array<{
    id: string;
    text: string;
    icon: string;
    votes: number;
    percentage: number;
  }>;
  totalVotes: number;
  isActive: boolean;
  updatedAt: string;
}

export interface VoteCastEvent {
  pollId: string;
  optionId: string;
  sessionId: string;
  totalVotes: number;
  options: Array<{
    id: string;
    text: string;
    icon: string;
    votes: number;
    percentage: number;
  }>;
  timestamp: string;
  conflictResolution?: {
    previousVote: {
      optionId: string;
      votedAt: string;
    } | null;
    newVote: {
      optionId: string;
      votedAt: string;
    };
    resolved: boolean;
  };
}

export interface WebSocketError {
  code: string;
  message: string;
  timestamp: string;
  context?: Record<string, any>;
}

// Event listeners type
export interface WebSocketEventListeners {
  onPollUpdate?: (data: PollUpdateEvent) => void;
  onVoteCast?: (data: VoteCastEvent) => void;
  onParticipantCount?: (data: ParticipantCountUpdate) => void;
  onConnectionStatus?: (data: ConnectionStatus) => void;
  onError?: (error: WebSocketError) => void;
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onReconnect?: (attemptNumber: number) => void;
  onReconnectError?: (error: Error) => void;
}

export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

class WebSocketService {
  private socket: Socket | null = null;
  private listeners: WebSocketEventListeners = {};
  private connectionState: ConnectionState = "disconnected";
  private currentPollId: string | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000; // Start with 1 second
  private maxReconnectDelay = 30000; // Max 30 seconds
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // WebSocket service initialized
  }

  /**
   * Initialize WebSocket connection
   */
  connect(serverUrl?: string): void {
    if (this.socket?.connected) {
      console.log("🔌 WebSocket already connected");
      return;
    }

    const url =
      serverUrl || import.meta.env.VITE_WS_URL || "http://localhost:3001";

    console.log("🔌 Connecting to WebSocket server:", url);
    this.setConnectionState("connecting");

    this.socket = io(url, {
      transports: ["websocket", "polling"],
      timeout: 20000,
      reconnection: false, // We'll handle reconnection manually
      forceNew: true,
    });

    this.setupEventHandlers();
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.socket) {
      console.log("🔌 Disconnecting from WebSocket server");
      this.socket.disconnect();
      this.socket = null;
    }

    this.setConnectionState("disconnected");
    this.currentPollId = null;
    this.reconnectAttempts = 0;
  }

  /**
   * Join a poll room for real-time updates
   */
  async joinPoll(pollId: string): Promise<void> {
    if (!this.socket?.connected) {
      throw new Error("WebSocket not connected");
    }

    console.log(`🏠 Joining poll room: ${pollId}`);
    this.currentPollId = pollId;

    this.socket.emit("join-poll", { pollId });
  }

  /**
   * Leave the current poll room
   */
  async leavePoll(): Promise<void> {
    if (!this.socket?.connected || !this.currentPollId) {
      return;
    }

    console.log(`🚪 Leaving poll room: ${this.currentPollId}`);
    this.socket.emit("leave-poll", { pollId: this.currentPollId });
    this.currentPollId = null;
  }

  /**
   * Request sync of current poll data
   */
  requestSync(): void {
    if (!this.socket?.connected || !this.currentPollId) {
      console.warn("⚠️ Cannot request sync: not connected or no active poll");
      return;
    }

    console.log("🔄 Requesting data sync");
    this.socket.emit("request-sync", { pollId: this.currentPollId });
  }

  /**
   * Set event listeners
   */
  setEventListeners(listeners: WebSocketEventListeners): void {
    this.listeners = { ...this.listeners, ...listeners };
  }

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Get current poll ID
   */
  getCurrentPollId(): string | null {
    return this.currentPollId;
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.socket?.connected || false;
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    // Connection events
    this.socket.on("connect", () => {
      console.log("✅ WebSocket connected");
      this.setConnectionState("connected");
      this.reconnectAttempts = 0;
      this.reconnectDelay = 1000; // Reset delay

      this.listeners.onConnect?.();

      // Rejoin poll if we were in one
      if (this.currentPollId) {
        this.joinPoll(this.currentPollId);
      }
    });

    this.socket.on("disconnect", (reason) => {
      console.log("❌ WebSocket disconnected:", reason);
      this.setConnectionState("disconnected");
      this.listeners.onDisconnect?.(reason);

      // Auto-reconnect for certain disconnect reasons
      if (this.shouldReconnect(reason)) {
        this.scheduleReconnect();
      }
    });

    this.socket.on("connect_error", (error) => {
      console.error("❌ WebSocket connection error:", error);
      this.setConnectionState("error");
      this.listeners.onReconnectError?.(error);

      // Schedule reconnect on connection error
      this.scheduleReconnect();
    });

    // Poll-related events
    this.socket.on("poll-update", (data: PollUpdateEvent) => {
      console.log("📊 Poll update received:", data);
      this.listeners.onPollUpdate?.(data);
    });

    this.socket.on("vote-cast", (data: VoteCastEvent) => {
      console.log("🗳️ Vote cast event received:", data);
      this.listeners.onVoteCast?.(data);
    });

    this.socket.on("participant-count", (data: ParticipantCountUpdate) => {
      console.log("👥 Participant count update:", data);
      this.listeners.onParticipantCount?.(data);
    });

    this.socket.on("connection-status", (data: ConnectionStatus) => {
      console.log("🔗 Connection status update:", data);
      this.listeners.onConnectionStatus?.(data);
    });

    this.socket.on("error", (error: WebSocketError) => {
      console.error("❌ WebSocket error:", error);
      this.listeners.onError?.(error);
    });
  }

  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState !== state) {
      console.log(
        `🔄 Connection state changed: ${this.connectionState} -> ${state}`
      );
      this.connectionState = state;
    }
  }

  private shouldReconnect(reason: string): boolean {
    // Don't reconnect for intentional disconnections
    const noReconnectReasons = ["io server disconnect", "io client disconnect"];

    return (
      !noReconnectReasons.includes(reason) &&
      this.reconnectAttempts < this.maxReconnectAttempts
    );
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error("❌ Max reconnection attempts reached");
      this.setConnectionState("error");
      return;
    }

    this.reconnectAttempts++;
    this.setConnectionState("reconnecting");

    console.log(
      `🔄 Scheduling reconnect attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts} in ${this.reconnectDelay}ms`
    );

    this.reconnectTimer = setTimeout(() => {
      console.log(`🔄 Reconnect attempt ${this.reconnectAttempts}`);

      // Disconnect existing socket if any
      if (this.socket) {
        this.socket.disconnect();
        this.socket = null;
      }

      // Try to reconnect
      this.connect();

      this.listeners.onReconnect?.(this.reconnectAttempts);

      // Exponential backoff with jitter
      this.reconnectDelay = Math.min(
        this.reconnectDelay * 2 + Math.random() * 1000,
        this.maxReconnectDelay
      );
    }, this.reconnectDelay);
  }
}

// Export singleton instance
export const websocketService = new WebSocketService();
