import { useState, useEffect, useCallback, useRef } from "react";
import {
  websocketService,
  type ConnectionState,
  type PollUpdateEvent,
  type VoteCastEvent,
  type ParticipantCountUpdate,
  type ConnectionStatus,
  type WebSocketError,
} from "../services/websocketService";

export interface PollUpdateData {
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

export interface VoteUpdateData {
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

export interface UsePizzaWebSocketOptions {
  pollId?: string;
  autoConnect?: boolean;
  autoJoinPoll?: boolean;
  onPollUpdate?: (data: PollUpdateData) => void;
  onVoteUpdate?: (data: VoteUpdateData) => void;
  onParticipantCountChange?: (count: number) => void;
  onConnectionChange?: (state: ConnectionState) => void;
  onError?: (error: WebSocketError | string) => void;
  reconnectOnError?: boolean;
  maxReconnectAttempts?: number;
}

export interface UsePizzaWebSocketReturn {
  // Connection state
  connectionState: ConnectionState;
  isConnected: boolean;
  isConnecting: boolean;
  isReconnecting: boolean;

  // Poll state
  isInPoll: boolean;
  participantCount: number;
  lastSync: Date | null;
  lastUpdate: Date | null;

  // Error state
  error: string | null;
  reconnectAttempts: number;

  // Actions
  connect: () => void;
  disconnect: () => void;
  joinPoll: () => Promise<boolean>;
  leavePoll: () => Promise<boolean>;
  requestSync: () => void;
  clearError: () => void;

  // Utilities
  getConnectionInfo: () => {
    state: ConnectionState;
    participantCount: number;
    lastSync: Date | null;
    error: string | null;
  };
}

export const usePizzaWebSocket = (
  options: UsePizzaWebSocketOptions = {}
): UsePizzaWebSocketReturn => {
  const {
    pollId = "pizza-poll-2024",
    autoConnect = true,
    autoJoinPoll = true,
    onPollUpdate,
    onVoteUpdate,
    onParticipantCountChange,
    onConnectionChange,
    onError,
    reconnectOnError = true,
    maxReconnectAttempts = 5,
  } = options;

  // Connection state
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");
  const [participantCount, setParticipantCount] = useState(0);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);

  // Internal state
  const isInPollRef = useRef(false);
  const isInitialized = useRef(false);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Derived state
  const isConnected = connectionState === "connected";
  const isConnecting = connectionState === "connecting";
  const isReconnecting = connectionState === "reconnecting";
  const isInPoll = isInPollRef.current;

  // Clear error state
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Handle poll updates
  const handlePollUpdate = useCallback(
    (data: PollUpdateEvent) => {
      console.log("📊 Pizza WebSocket: Poll update received:", data);

      setLastUpdate(new Date());
      setLastSync(new Date());
      clearError();

      const pollUpdateData: PollUpdateData = {
        pollId: data.pollId,
        title: data.title,
        description: data.description,
        options: data.options,
        totalVotes: data.totalVotes,
        isActive: data.isActive,
        updatedAt: data.updatedAt,
      };

      onPollUpdate?.(pollUpdateData);
    },
    [onPollUpdate, clearError]
  );

  // Handle vote cast events
  const handleVoteCast = useCallback(
    (data: VoteCastEvent) => {
      console.log("🗳️ Pizza WebSocket: Vote cast received:", data);

      setLastUpdate(new Date());

      const voteUpdateData: VoteUpdateData = {
        pollId: data.pollId,
        optionId: data.optionId,
        sessionId: data.sessionId,
        totalVotes: data.totalVotes,
        options: data.options,
        timestamp: data.timestamp,
        conflictResolution: data.conflictResolution,
      };

      onVoteUpdate?.(voteUpdateData);
    },
    [onVoteUpdate]
  );

  // Handle participant count updates
  const handleParticipantCount = useCallback(
    (data: ParticipantCountUpdate) => {
      console.log("👥 Pizza WebSocket: Participant count update:", data);

      setParticipantCount(data.participantCount);
      onParticipantCountChange?.(data.participantCount);
    },
    [onParticipantCountChange]
  );

  // Handle connection status updates
  const handleConnectionStatus = useCallback((data: ConnectionStatus) => {
    console.log("🔗 Pizza WebSocket: Connection status update:", data);

    setParticipantCount(data.participantCount);
    // Ensure lastSync is a Date object, convert from string if needed
    setLastSync(
      data.lastSync instanceof Date ? data.lastSync : new Date(data.lastSync)
    );
  }, []);

  // Handle WebSocket errors
  const handleWebSocketError = useCallback(
    (wsError: WebSocketError) => {
      console.error("❌ Pizza WebSocket: Error received:", wsError);

      const errorMessage = wsError.message || "WebSocket error occurred";
      setError(errorMessage);
      onError?.(wsError);
    },
    [onError]
  );

  // Handle connection events
  const handleConnect = useCallback(() => {
    console.log("✅ Pizza WebSocket: Connected");

    setConnectionState("connected");
    setReconnectAttempts(0);
    clearError();

    onConnectionChange?.("connected");

    // Auto-join poll if enabled and not already in poll
    if (autoJoinPoll && !isInPollRef.current) {
      // Delay joining slightly to ensure connection is stable
      setTimeout(() => {
        joinPoll();
      }, 100);
    }
  }, [autoJoinPoll, onConnectionChange, clearError]);

  const handleDisconnect = useCallback(
    (reason: string) => {
      console.log("❌ Pizza WebSocket: Disconnected:", reason);

      setConnectionState("disconnected");
      isInPollRef.current = false;

      onConnectionChange?.("disconnected");

      // Set error for unexpected disconnections
      if (reason !== "io client disconnect") {
        const errorMessage = `Connection lost: ${reason}`;
        setError(errorMessage);
        onError?.(errorMessage);

        // Auto-reconnect if enabled
        if (reconnectOnError && reconnectAttempts < maxReconnectAttempts) {
          scheduleReconnect();
        }
      }
    },
    [
      reconnectOnError,
      reconnectAttempts,
      maxReconnectAttempts,
      onConnectionChange,
      onError,
    ]
  );

  const handleReconnect = useCallback(
    (attemptNumber: number) => {
      console.log("🔄 Pizza WebSocket: Reconnect attempt:", attemptNumber);

      setConnectionState("reconnecting");
      setReconnectAttempts(attemptNumber);

      onConnectionChange?.("reconnecting");
    },
    [onConnectionChange]
  );

  const handleReconnectError = useCallback(
    (reconnectError: Error) => {
      console.error("❌ Pizza WebSocket: Reconnect error:", reconnectError);

      const errorMessage = `Reconnection failed: ${reconnectError.message}`;
      setError(errorMessage);
      onError?.(errorMessage);
    },
    [onError]
  );

  // Schedule reconnection with exponential backoff
  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }

    const delay = Math.min(1000 * Math.pow(2, reconnectAttempts), 30000); // Max 30 seconds

    console.log(
      `🔄 Pizza WebSocket: Scheduling reconnect in ${delay}ms (attempt ${
        reconnectAttempts + 1
      })`
    );

    reconnectTimeoutRef.current = setTimeout(() => {
      connect();
    }, delay);
  }, [reconnectAttempts]);

  // Connect to WebSocket
  const connect = useCallback(() => {
    console.log("🔌 Pizza WebSocket: Connecting...");

    setConnectionState("connecting");
    clearError();

    websocketService.connect();
  }, [clearError]);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    console.log("🔌 Pizza WebSocket: Disconnecting...");

    // Clear reconnect timeout
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }

    websocketService.disconnect();
    isInPollRef.current = false;
    setConnectionState("disconnected");
    setReconnectAttempts(0);
    clearError();
  }, [clearError]);

  // Join poll room
  const joinPoll = useCallback(async (): Promise<boolean> => {
    if (!isConnected) {
      console.warn("⚠️ Pizza WebSocket: Cannot join poll - not connected");
      return false;
    }

    if (isInPollRef.current) {
      console.log("ℹ️ Pizza WebSocket: Already in poll");
      return true;
    }

    try {
      console.log(`🏠 Pizza WebSocket: Joining poll ${pollId}`);

      await websocketService.joinPoll(pollId);
      isInPollRef.current = true;
      clearError();

      console.log("✅ Pizza WebSocket: Successfully joined poll");
      return true;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to join poll";
      console.error("❌ Pizza WebSocket: Failed to join poll:", errorMessage);

      setError(errorMessage);
      onError?.(errorMessage);
      return false;
    }
  }, [isConnected, pollId, clearError, onError]);

  // Leave poll room
  const leavePoll = useCallback(async (): Promise<boolean> => {
    if (!isInPollRef.current) {
      console.log("ℹ️ Pizza WebSocket: Not in poll");
      return true;
    }

    try {
      console.log("🚪 Pizza WebSocket: Leaving poll");

      await websocketService.leavePoll();
      isInPollRef.current = false;

      console.log("✅ Pizza WebSocket: Successfully left poll");
      return true;
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to leave poll";
      console.error("❌ Pizza WebSocket: Failed to leave poll:", errorMessage);

      setError(errorMessage);
      onError?.(errorMessage);
      return false;
    }
  }, [onError]);

  // Request data sync
  const requestSync = useCallback(() => {
    if (!isConnected || !isInPollRef.current) {
      console.warn(
        "⚠️ Pizza WebSocket: Cannot request sync - not connected or not in poll"
      );
      return;
    }

    console.log("🔄 Pizza WebSocket: Requesting data sync");
    websocketService.requestSync();
  }, [isConnected]);

  // Get connection info
  const getConnectionInfo = useCallback(() => {
    return {
      state: connectionState,
      participantCount,
      lastSync,
      error,
    };
  }, [connectionState, participantCount, lastSync, error]);

  // Set up event listeners
  useEffect(() => {
    if (isInitialized.current) return;

    console.log("🔧 Pizza WebSocket: Setting up event listeners");

    websocketService.setEventListeners({
      onPollUpdate: handlePollUpdate,
      onVoteCast: handleVoteCast,
      onParticipantCount: handleParticipantCount,
      onConnectionStatus: handleConnectionStatus,
      onError: handleWebSocketError,
      onConnect: handleConnect,
      onDisconnect: handleDisconnect,
      onReconnect: handleReconnect,
      onReconnectError: handleReconnectError,
    });

    isInitialized.current = true;
  }, [
    handlePollUpdate,
    handleVoteCast,
    handleParticipantCount,
    handleConnectionStatus,
    handleWebSocketError,
    handleConnect,
    handleDisconnect,
    handleReconnect,
    handleReconnectError,
  ]);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect && !websocketService.isConnected()) {
      console.log("🚀 Pizza WebSocket: Auto-connecting");
      connect();
    }

    // Cleanup on unmount
    return () => {
      console.log("🧹 Pizza WebSocket: Cleaning up");

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }

      leavePoll();
    };
  }, [autoConnect, connect, leavePoll]);

  // Monitor connection state changes
  useEffect(() => {
    const interval = setInterval(() => {
      const currentState = websocketService.getConnectionState();
      if (currentState !== connectionState) {
        setConnectionState(currentState);
        onConnectionChange?.(currentState);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [connectionState, onConnectionChange]);

  return {
    // Connection state
    connectionState,
    isConnected,
    isConnecting,
    isReconnecting,

    // Poll state
    isInPoll,
    participantCount,
    lastSync,
    lastUpdate,

    // Error state
    error,
    reconnectAttempts,

    // Actions
    connect,
    disconnect,
    joinPoll,
    leavePoll,
    requestSync,
    clearError,

    // Utilities
    getConnectionInfo,
  };
};
