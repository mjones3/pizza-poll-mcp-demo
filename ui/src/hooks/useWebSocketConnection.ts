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

export interface UseWebSocketConnectionOptions {
  pollId: string;
  autoConnect?: boolean;
  onPollUpdate?: (data: PollUpdateEvent) => void;
  onVoteCast?: (data: VoteCastEvent) => void;
  onParticipantCount?: (data: ParticipantCountUpdate) => void;
  onConnectionStatus?: (data: ConnectionStatus) => void;
  onError?: (error: WebSocketError) => void;
}

export interface UseWebSocketConnectionReturn {
  connectionState: ConnectionState;
  isConnected: boolean;
  participantCount: number;
  lastSync: Date | null;
  connect: () => void;
  disconnect: () => void;
  joinPoll: () => Promise<void>;
  leavePoll: () => Promise<void>;
  requestSync: () => void;
  reconnectAttempts: number;
  error: string | null;
}

export const useWebSocketConnection = (
  options: UseWebSocketConnectionOptions
): UseWebSocketConnectionReturn => {
  const {
    pollId,
    autoConnect = true,
    onPollUpdate,
    onVoteCast,
    onParticipantCount,
    onConnectionStatus,
    onError,
  } = options;

  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");
  const [participantCount, setParticipantCount] = useState(0);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [reconnectAttempts, setReconnectAttempts] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const isConnected = connectionState === "connected";
  const hasJoinedPoll = useRef(false);
  const isInitialized = useRef(false);

  // Handle poll updates
  const handlePollUpdate = useCallback(
    (data: PollUpdateEvent) => {
      console.log("🔄 Poll update received in hook:", data);
      setLastSync(new Date());
      setError(null); // Clear any previous errors
      onPollUpdate?.(data);
    },
    [onPollUpdate]
  );

  // Handle vote cast events
  const handleVoteCast = useCallback(
    (data: VoteCastEvent) => {
      console.log("🗳️ Vote cast received in hook:", data);
      setLastSync(new Date());
      onVoteCast?.(data);
    },
    [onVoteCast]
  );

  // Handle participant count updates
  const handleParticipantCount = useCallback(
    (data: ParticipantCountUpdate) => {
      console.log("👥 Participant count update in hook:", data);
      setParticipantCount(data.participantCount);
      onParticipantCount?.(data);
    },
    [onParticipantCount]
  );

  // Handle connection status updates
  const handleConnectionStatus = useCallback(
    (data: ConnectionStatus) => {
      console.log("🔗 Connection status update in hook:", data);
      setParticipantCount(data.participantCount);
      // Ensure lastSync is a Date object, convert from string if needed
      setLastSync(
        data.lastSync instanceof Date ? data.lastSync : new Date(data.lastSync)
      );
      onConnectionStatus?.(data);
    },
    [onConnectionStatus]
  );

  // Handle WebSocket errors
  const handleError = useCallback(
    (wsError: WebSocketError) => {
      console.error("❌ WebSocket error in hook:", wsError);
      setError(wsError.message);
      onError?.(wsError);
    },
    [onError]
  );

  // Handle connection events
  const handleConnect = useCallback(() => {
    console.log("✅ Connected in hook");
    setConnectionState("connected");
    setError(null);
    setReconnectAttempts(0);

    // Auto-join poll if we haven't already
    if (!hasJoinedPoll.current) {
      // We'll handle joining in the effect below
    } else {
      // If we were already in a poll and reconnected, request sync
      console.log("🔄 Reconnected - requesting data sync");
      websocketService.requestSync();
    }
  }, []);

  const handleDisconnect = useCallback((reason: string) => {
    console.log("❌ Disconnected in hook:", reason);
    setConnectionState("disconnected");
    hasJoinedPoll.current = false;

    // Set error message for unexpected disconnections
    if (reason !== "io client disconnect") {
      setError(`Connection lost: ${reason}`);
    }
  }, []);

  const handleReconnect = useCallback((attemptNumber: number) => {
    console.log("🔄 Reconnect attempt in hook:", attemptNumber);
    setReconnectAttempts(attemptNumber);
    setConnectionState("reconnecting");
  }, []);

  const handleReconnectError = useCallback((reconnectError: Error) => {
    console.error("❌ Reconnect error in hook:", reconnectError);
    setError(`Reconnection failed: ${reconnectError.message}`);
  }, []);

  // Connect to WebSocket
  const connect = useCallback(() => {
    console.log("🔌 Connecting WebSocket from hook");
    setError(null);
    websocketService.connect();
  }, []);

  // Disconnect from WebSocket
  const disconnect = useCallback(() => {
    console.log("🔌 Disconnecting WebSocket from hook");
    websocketService.disconnect();
    hasJoinedPoll.current = false;
    setConnectionState("disconnected");
    setError(null);
  }, []);

  // Join poll room
  const joinPoll = useCallback(async () => {
    try {
      console.log(`🏠 Joining poll ${pollId} from hook`);
      await websocketService.joinPoll(pollId);
      hasJoinedPoll.current = true;
      setError(null);
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to join poll";
      console.error("❌ Failed to join poll:", errorMessage);
      setError(errorMessage);
    }
  }, [pollId]);

  // Leave poll room
  const leavePoll = useCallback(async () => {
    try {
      console.log("🚪 Leaving poll from hook");
      await websocketService.leavePoll();
      hasJoinedPoll.current = false;
    } catch (err) {
      console.error("❌ Failed to leave poll:", err);
    }
  }, []);

  // Request data sync
  const requestSync = useCallback(() => {
    console.log("🔄 Requesting sync from hook");
    websocketService.requestSync();
  }, []);

  // Set up event listeners
  useEffect(() => {
    if (isInitialized.current) return;

    console.log("🔧 Setting up WebSocket event listeners");

    websocketService.setEventListeners({
      onPollUpdate: handlePollUpdate,
      onVoteCast: handleVoteCast,
      onParticipantCount: handleParticipantCount,
      onConnectionStatus: handleConnectionStatus,
      onError: handleError,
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
    handleError,
    handleConnect,
    handleDisconnect,
    handleReconnect,
    handleReconnectError,
  ]);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect && !websocketService.isConnected()) {
      console.log("🚀 Auto-connecting WebSocket");
      connect();
    }

    // Cleanup on unmount
    return () => {
      console.log("🧹 Cleaning up WebSocket connection");
      leavePoll();
    };
  }, [autoConnect, connect, leavePoll]);

  // Monitor connection state changes
  useEffect(() => {
    const interval = setInterval(() => {
      const currentState = websocketService.getConnectionState();
      if (currentState !== connectionState) {
        setConnectionState(currentState);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [connectionState]);

  // Auto-join poll when connected
  useEffect(() => {
    if (isConnected && !hasJoinedPoll.current) {
      joinPoll();
    }
  }, [isConnected, joinPoll]);

  return {
    connectionState,
    isConnected,
    participantCount,
    lastSync,
    connect,
    disconnect,
    joinPoll,
    leavePoll,
    requestSync,
    reconnectAttempts,
    error,
  };
};
