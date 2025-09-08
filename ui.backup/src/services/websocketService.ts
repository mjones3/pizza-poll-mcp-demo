import { io, Socket } from "socket.io-client";
import { usePollStore } from "../stores/pollStore";
import { useVotingStore } from "../stores/votingStore";
import { useConnectionStore } from "../stores/connectionStore";
import { Poll, WebSocketMessage } from "../stores/types";
import { errorService } from "./errorService";

export interface ServerToClientEvents {
  // Server to Client events
  "poll-update": (pollData: Poll) => void;
  "vote-cast": (data: {
    pollId: string;
    optionId: string;
    newCount: number;
  }) => void;
  "participant-count": (count: number) => void;
  "connection-status": (status: {
    isConnected: boolean;
    participantCount: number;
  }) => void;
  error: (error: { code: string; message: string }) => void;
  "sync-complete": (data: { pollId: string; poll: Poll }) => void;
}

export interface ClientToServerEvents {
  // Client to Server events
  "join-poll": (pollId: string) => void;
  "leave-poll": (pollId: string) => void;
  "cast-vote": (data: { pollId: string; optionId: string }) => void;
  "request-sync": (pollId: string) => void;
}

class WebSocketService {
  private socket: Socket<ServerToClientEvents, ClientToServerEvents> | null =
    null;
  private url: string;
  private currentPollId: string | null = null;
  private messageQueue: WebSocketMessage[] = [];
  private isOffline: boolean = false;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private maxReconnectAttempts: number = 10;
  private baseReconnectDelay: number = 1000;
  private maxReconnectDelay: number = 30000;
  private connectionHealthCheckInterval: NodeJS.Timeout | null = null;
  private lastPingTime: number = 0;
  private pingTimeout: NodeJS.Timeout | null = null;

  constructor(url: string = "http://localhost:3001") {
    this.url = url;
    this.setupOfflineDetection();
    this.setupConnectionHealthCheck();
  }

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        this.socket = io(this.url, {
          autoConnect: true,
          reconnection: true,
          reconnectionAttempts: 5,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 30000,
          timeout: 20000,
          forceNew: true,
        });

        this.socket.on("connect", () => {
          console.log("Socket.io connected");
          useConnectionStore.getState().setConnected(true);
          useConnectionStore.getState().resetReconnectAttempts();
          this.processMessageQueue();
          resolve();
        });

        this.socket.on("disconnect", (reason) => {
          console.log("Socket.io disconnected:", reason);
          useConnectionStore.getState().setConnected(false);

          // Handle different disconnect reasons
          if (reason === "io server disconnect") {
            // Server initiated disconnect, reconnect manually
            this.socket?.connect();
          }
        });

        this.socket.on("connect_error", (error) => {
          console.error("Socket.io connection error:", error);
          useConnectionStore.getState().setConnected(false);
          useConnectionStore.getState().incrementReconnectAttempts();

          // Log error with context
          errorService.logError(error, "WEBSOCKET_CONNECTION_ERROR", {
            url: this.url,
            reconnectAttempts: useConnectionStore.getState().reconnectAttempts,
            isOffline: this.isOffline,
          });

          // Start manual reconnection if automatic reconnection fails
          this.scheduleReconnection();

          reject(error);
        });

        this.socket.on("reconnect", (attemptNumber) => {
          console.log(`Socket.io reconnected after ${attemptNumber} attempts`);
          useConnectionStore.getState().setConnected(true);
          useConnectionStore.getState().resetReconnectAttempts();

          // Rejoin current poll if we were in one
          if (this.currentPollId) {
            this.joinPoll(this.currentPollId);
          }
        });

        this.socket.on("reconnect_attempt", (attemptNumber) => {
          console.log(`Socket.io reconnection attempt ${attemptNumber}`);
          useConnectionStore.getState().setReconnecting(true);
          useConnectionStore.getState().incrementReconnectAttempts();
        });

        this.socket.on("reconnect_failed", () => {
          console.error("Socket.io reconnection failed");
          useConnectionStore.getState().setConnected(false);
          useConnectionStore.getState().setReconnecting(false);

          // Log critical error
          errorService.logError(
            new Error("WebSocket reconnection failed after maximum attempts"),
            "WEBSOCKET_RECONNECTION_FAILED",
            {
              url: this.url,
              maxAttempts: this.maxReconnectAttempts,
              isOffline: this.isOffline,
            }
          );

          // Start manual reconnection with exponential backoff
          this.scheduleReconnection();
        });

        // Set up event handlers
        this.setupEventHandlers();
      } catch (error) {
        reject(error);
      }
    });
  }

  disconnect(): void {
    // Clear any pending reconnection attempts
    this.clearReconnectionTimer();
    this.clearConnectionHealthCheck();

    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    useConnectionStore.getState().setConnected(false);
  }

  joinPoll(pollId: string): void {
    this.currentPollId = pollId;
    if (this.socket?.connected) {
      this.socket.emit("join-poll", pollId);
    } else {
      // Queue the join request
      this.queueMessage("join-poll", pollId);
    }
  }

  leavePoll(pollId: string): void {
    if (this.socket?.connected) {
      this.socket.emit("leave-poll", pollId);
    }
    if (this.currentPollId === pollId) {
      this.currentPollId = null;
    }
  }

  castVote(pollId: string, optionId: string): void {
    const votingStore = useVotingStore.getState();
    const connectionStore = useConnectionStore.getState();

    // Add optimistic update
    votingStore.addOptimisticVote(optionId);
    votingStore.setCurrentVote(optionId);
    votingStore.setVoting(true);

    // Update poll store optimistically
    usePollStore.getState().incrementVoteCount(pollId, optionId);

    if (connectionStore.isFullyOnline()) {
      // Send immediately if fully online
      this.socket?.emit("cast-vote", { pollId, optionId });
    } else if (this.isOffline) {
      // Store as offline vote if browser is offline
      const voteId = votingStore.addOfflineVote(pollId, optionId);
      console.log(`Vote queued offline: ${voteId} for option ${optionId}`);

      // Show user notification about offline vote
      this.notifyOfflineVote(optionId);
    } else {
      // Queue vote for when connection is restored (disconnected but online)
      votingStore.addPendingVote(optionId);
      this.queueMessage("cast-vote", { pollId, optionId });
    }
  }

  requestSync(pollId: string): void {
    if (this.socket?.connected) {
      this.socket.emit("request-sync", pollId);
    } else {
      this.queueMessage("request-sync", pollId);
    }
  }

  private setupEventHandlers(): void {
    if (!this.socket) return;

    this.socket.on("poll-update", (pollData: Poll) => {
      this.handlePollUpdate(pollData);
    });

    this.socket.on("vote-cast", (data) => {
      this.handleVoteCast(data);
    });

    this.socket.on("participant-count", (count: number) => {
      useConnectionStore.getState().setParticipantCount(count);
    });

    this.socket.on("connection-status", (status) => {
      useConnectionStore.getState().setConnected(status.isConnected);
      useConnectionStore
        .getState()
        .setParticipantCount(status.participantCount);
    });

    this.socket.on("error", (error) => {
      this.handleError(error);
    });

    this.socket.on("sync-complete", (data) => {
      this.handleSyncComplete(data);
    });
  }

  private queueMessage(event: keyof ClientToServerEvents, data: any): void {
    const message: WebSocketMessage = {
      type: event,
      payload: data,
      timestamp: new Date(),
    };
    this.messageQueue.push(message);
  }

  private handlePollUpdate(pollData: Poll): void {
    const pollStore = usePollStore.getState();
    const votingStore = useVotingStore.getState();

    // Clear optimistic votes since we got real data
    votingStore.clearOptimisticVotes();
    votingStore.setVoting(false);

    pollStore.setPoll(pollData);
    useConnectionStore.getState().updateLastSync();
  }

  private handleVoteCast(data: {
    pollId: string;
    optionId: string;
    newCount: number;
  }): void {
    const { pollId, optionId, newCount } = data;
    const pollStore = usePollStore.getState();
    const votingStore = useVotingStore.getState();

    // Update the actual vote count
    pollStore.updateVoteCount(pollId, optionId, newCount);

    // Clear optimistic vote for this option
    if (votingStore.hasOptimisticVote(optionId)) {
      votingStore.removeOptimisticVote(optionId);
    }

    // Remove from pending votes if it was queued
    votingStore.removePendingVote(optionId);
    votingStore.setVoting(false);
    useConnectionStore.getState().updateLastSync();
  }

  private handleError(error: { code: string; message: string }): void {
    console.error("Socket.io error:", error);
    const pollStore = usePollStore.getState();
    const votingStore = useVotingStore.getState();

    // Log error with context
    errorService.logError(new Error(error.message), `WEBSOCKET_${error.code}`, {
      code: error.code,
      currentPollId: this.currentPollId,
      isConnected: this.isConnected,
      timestamp: new Date().toISOString(),
    });

    // Handle specific error types with appropriate recovery actions
    switch (error.code) {
      case "VOTE_ERROR":
      case "VOTE_SUBMISSION_ERROR":
        // Rollback the most recent optimistic vote
        const currentVote = votingStore.currentVote;
        if (currentVote) {
          votingStore.rollbackOptimisticVote(currentVote);
          usePollStore
            .getState()
            .decrementVoteCount(this.currentPollId || "", currentVote);
        }

        // Set user-friendly error message
        pollStore.setError(
          "Your vote could not be submitted. Please try again."
        );

        // Attempt to retry the vote after a short delay
        if (currentVote && this.currentPollId) {
          setTimeout(() => {
            this.castVoteWithRetry(this.currentPollId!, currentVote, 2);
          }, 2000);
        }
        break;

      case "NOT_FOUND":
      case "POLL_NOT_FOUND":
        // Poll doesn't exist, clear current poll
        pollStore.clearPoll();
        pollStore.setError("The poll you're looking for doesn't exist.");
        break;

      case "POLL_INACTIVE":
        // Poll is no longer active
        pollStore.setError("This poll is no longer active.");
        break;

      case "CONNECTION_ERROR":
      case "INTERNAL_ERROR":
        // Server error, attempt to reconnect
        pollStore.setError("Connection error. Attempting to reconnect...");
        this.scheduleReconnection();
        break;

      case "FORBIDDEN":
        pollStore.setError("You don't have permission to perform this action.");
        break;

      case "RATE_LIMITED":
        pollStore.setError("You're voting too quickly. Please wait a moment.");
        break;

      case "DATABASE_ERROR":
        pollStore.setError(
          "Server is experiencing issues. Please try again later."
        );
        // Schedule reconnection after a longer delay for database errors
        setTimeout(() => {
          this.scheduleReconnection();
        }, 5000);
        break;

      default:
        pollStore.setError("An unexpected error occurred. Please try again.");
        // For unknown errors, attempt to reconnect
        this.scheduleReconnection();
        break;
    }

    votingStore.setVoting(false);
  }

  private handleSyncComplete(data: { pollId: string; poll: Poll }): void {
    const { pollId, poll } = data;
    const pollStore = usePollStore.getState();
    const votingStore = useVotingStore.getState();

    // Update with authoritative data
    pollStore.setPoll(poll);

    // Clear all optimistic updates
    votingStore.clearOptimisticVotes();
    votingStore.setVoting(false);
    useConnectionStore.getState().updateLastSync();

    console.log("Sync completed for poll:", pollId);
  }

  private processMessageQueue(): void {
    const votingStore = useVotingStore.getState();

    // Send any queued messages
    while (this.messageQueue.length > 0 && this.socket?.connected) {
      const message = this.messageQueue.shift();
      if (message) {
        (this.socket as any).emit(message.type, message.payload);
      }
    }

    // Send any pending votes
    if (
      votingStore.hasPendingVotes() &&
      this.currentPollId &&
      this.socket?.connected
    ) {
      votingStore.pendingVotes.forEach((optionId) => {
        this.socket?.emit("cast-vote", {
          pollId: this.currentPollId!,
          optionId,
        });
      });
      votingStore.clearPendingVotes();
    }

    // Process offline votes if we're back online
    if (!this.isOffline && this.socket?.connected) {
      this.processOfflineVotes();
    }
  }

  private setupOfflineDetection(): void {
    // Listen for online/offline events
    window.addEventListener("online", () => {
      console.log("Browser came online");
      this.isOffline = false;
      useConnectionStore.getState().setOffline(false);

      // Attempt to reconnect and sync offline data
      if (this.socket && !this.socket.connected) {
        this.socket.connect();
      }

      // Process offline votes when coming back online
      this.processOfflineVotes();
    });

    window.addEventListener("offline", () => {
      console.log("Browser went offline");
      this.isOffline = true;
      useConnectionStore.getState().setOffline(true);
      useConnectionStore.getState().setConnected(false);
    });

    // Initial offline state
    this.isOffline = !navigator.onLine;
    useConnectionStore.getState().setOffline(this.isOffline);
  }

  // Getter for connection status
  get isConnected(): boolean {
    return this.socket?.connected === true && !this.isOffline;
  }

  // Getter for socket instance (for advanced usage)
  get socketInstance(): Socket<
    ServerToClientEvents,
    ClientToServerEvents
  > | null {
    return this.socket;
  }

  /**
   * Schedule a reconnection attempt with exponential backoff
   */
  private scheduleReconnection(): void {
    if (this.reconnectTimer) {
      return; // Already scheduled
    }

    const connectionStore = useConnectionStore.getState();
    const attempts = connectionStore.reconnectAttempts;

    if (attempts >= this.maxReconnectAttempts) {
      console.error("Maximum reconnection attempts reached");
      errorService.logError(
        new Error("Maximum WebSocket reconnection attempts reached"),
        "WEBSOCKET_MAX_RECONNECT_ATTEMPTS",
        {
          attempts,
          maxAttempts: this.maxReconnectAttempts,
        }
      );
      return;
    }

    // Calculate delay with exponential backoff
    const delay = Math.min(
      this.baseReconnectDelay * Math.pow(2, attempts),
      this.maxReconnectDelay
    );

    console.log(
      `Scheduling reconnection in ${delay}ms (attempt ${attempts + 1})`
    );
    connectionStore.setReconnecting(true);

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;

      try {
        if (!this.isOffline && !this.isConnected) {
          console.log("Attempting manual reconnection...");
          await this.connect();
        }
      } catch (error) {
        console.error("Manual reconnection failed:", error);
        connectionStore.incrementReconnectAttempts();

        // Schedule next attempt
        this.scheduleReconnection();
      }
    }, delay);
  }

  /**
   * Clear reconnection timer
   */
  private clearReconnectionTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * Setup connection health check
   */
  private setupConnectionHealthCheck(): void {
    this.connectionHealthCheckInterval = setInterval(() => {
      this.performHealthCheck();
    }, 30000); // Check every 30 seconds
  }

  /**
   * Clear connection health check
   */
  private clearConnectionHealthCheck(): void {
    if (this.connectionHealthCheckInterval) {
      clearInterval(this.connectionHealthCheckInterval);
      this.connectionHealthCheckInterval = null;
    }
  }

  /**
   * Perform connection health check
   */
  private performHealthCheck(): void {
    if (!this.socket || !this.socket.connected) {
      return;
    }

    // Send ping and wait for pong
    this.lastPingTime = Date.now();

    // Clear existing ping timeout
    if (this.pingTimeout) {
      clearTimeout(this.pingTimeout);
    }

    // Set timeout for ping response
    this.pingTimeout = setTimeout(() => {
      console.warn("WebSocket ping timeout - connection may be stale");
      errorService.logError(
        new Error("WebSocket ping timeout"),
        "WEBSOCKET_PING_TIMEOUT",
        {
          lastPingTime: this.lastPingTime,
          currentTime: Date.now(),
        }
      );

      // Force reconnection
      if (this.socket) {
        this.socket.disconnect();
        this.scheduleReconnection();
      }
    }, 10000); // 10 second timeout

    // Socket.io automatically handles ping/pong, but we can listen for pong
    this.socket.on("pong", () => {
      if (this.pingTimeout) {
        clearTimeout(this.pingTimeout);
        this.pingTimeout = null;
      }

      const latency = Date.now() - this.lastPingTime;
      console.log(`WebSocket ping: ${latency}ms`);

      // Update connection store with health info
      useConnectionStore.getState().updateLastSync();
    });

    // Emit ping (Socket.io handles this automatically, but we can trigger it)
    this.socket.emit("ping" as any);
  }

  /**
   * Force reconnection (public method)
   */
  public forceReconnect(): Promise<void> {
    console.log("Forcing WebSocket reconnection...");

    // Clear any existing timers
    this.clearReconnectionTimer();

    // Disconnect current socket
    if (this.socket) {
      this.socket.disconnect();
    }

    // Reset reconnection attempts
    useConnectionStore.getState().resetReconnectAttempts();

    // Attempt to reconnect
    return this.connect();
  }

  /**
   * Get connection diagnostics
   */
  public getConnectionDiagnostics(): {
    isConnected: boolean;
    isOffline: boolean;
    reconnectAttempts: number;
    lastPingTime: number;
    currentPollId: string | null;
    queuedMessages: number;
  } {
    const connectionStore = useConnectionStore.getState();

    return {
      isConnected: this.isConnected,
      isOffline: this.isOffline,
      reconnectAttempts: connectionStore.reconnectAttempts,
      lastPingTime: this.lastPingTime,
      currentPollId: this.currentPollId,
      queuedMessages: this.messageQueue.length,
    };
  }

  /**
   * Process offline votes when connection is restored
   */
  private async processOfflineVotes(): Promise<void> {
    const votingStore = useVotingStore.getState();
    const offlineVotes = Object.values(votingStore.offlineVotes);

    if (offlineVotes.length === 0) {
      return;
    }

    console.log(`Processing ${offlineVotes.length} offline votes`);

    // Wait a bit for connection to stabilize
    await new Promise((resolve) => setTimeout(resolve, 1000));

    for (const vote of offlineVotes) {
      try {
        await this.syncOfflineVote(vote);
      } catch (error) {
        console.error(`Failed to sync offline vote ${vote.id}:`, error);
        // Move to conflicted votes for manual resolution
        votingStore.addConflictedVote(vote);
      }

      // Remove from offline votes regardless of success/failure
      votingStore.removeOfflineVote(vote.id);
    }

    // Request full sync to resolve any conflicts
    if (this.currentPollId) {
      this.requestSync(this.currentPollId);
    }
  }

  /**
   * Sync a single offline vote with conflict detection
   */
  private async syncOfflineVote(vote: QueuedVote): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket?.connected) {
        reject(new Error("Not connected"));
        return;
      }

      // Set up one-time listeners for this vote
      const handleVoteSuccess = (data: {
        pollId: string;
        optionId: string;
        newCount: number;
      }) => {
        if (data.pollId === vote.pollId && data.optionId === vote.optionId) {
          console.log(`Offline vote ${vote.id} synced successfully`);
          this.socket?.off("vote-cast", handleVoteSuccess);
          this.socket?.off("error", handleVoteError);
          resolve();
        }
      };

      const handleVoteError = (error: { code: string; message: string }) => {
        if (
          error.code === "VOTE_CONFLICT" ||
          error.code === "VOTE_ALREADY_EXISTS"
        ) {
          console.log(`Offline vote ${vote.id} has conflict: ${error.message}`);
          this.socket?.off("vote-cast", handleVoteSuccess);
          this.socket?.off("error", handleVoteError);
          reject(new Error(`Vote conflict: ${error.message}`));
        }
      };

      // Set up listeners
      this.socket.on("vote-cast", handleVoteSuccess);
      this.socket.on("error", handleVoteError);

      // Send the vote with offline flag
      this.socket.emit("cast-vote", {
        pollId: vote.pollId,
        optionId: vote.optionId,
        isOfflineSync: true,
        originalTimestamp: vote.timestamp.toISOString(),
      });

      // Timeout after 10 seconds
      setTimeout(() => {
        this.socket?.off("vote-cast", handleVoteSuccess);
        this.socket?.off("error", handleVoteError);
        reject(new Error("Sync timeout"));
      }, 10000);
    });
  }

  /**
   * Notify user about offline vote
   */
  private notifyOfflineVote(optionId: string): void {
    // This could trigger a toast notification or update UI state
    console.log(
      `Vote for option ${optionId} saved offline and will be synced when connection is restored`
    );

    // You could dispatch a custom event here for UI components to listen to
    window.dispatchEvent(
      new CustomEvent("offline-vote-queued", {
        detail: { optionId, timestamp: new Date() },
      })
    );
  }

  /**
   * Resolve vote conflicts manually
   */
  public async resolveVoteConflict(
    conflictedVote: QueuedVote,
    resolution: "keep" | "discard"
  ): Promise<void> {
    const votingStore = useVotingStore.getState();

    if (resolution === "keep") {
      // Try to resubmit the vote
      try {
        await this.syncOfflineVote(conflictedVote);
        votingStore.removeConflictedVote(conflictedVote.id);
      } catch (error) {
        console.error(
          `Failed to resolve conflict for vote ${conflictedVote.id}:`,
          error
        );
        throw error;
      }
    } else {
      // Discard the conflicted vote
      votingStore.removeConflictedVote(conflictedVote.id);

      // Rollback optimistic update if it exists
      if (votingStore.hasOptimisticVote(conflictedVote.optionId)) {
        votingStore.rollbackOptimisticVote(conflictedVote.optionId);
        usePollStore
          .getState()
          .decrementVoteCount(conflictedVote.pollId, conflictedVote.optionId);
      }
    }
  }

  /**
   * Get offline sync status
   */
  public getOfflineSyncStatus(): {
    hasOfflineVotes: boolean;
    hasConflictedVotes: boolean;
    offlineVoteCount: number;
    conflictedVoteCount: number;
    queuedVoteCount: number;
  } {
    const votingStore = useVotingStore.getState();

    return {
      hasOfflineVotes: votingStore.hasOfflineVotes(),
      hasConflictedVotes: votingStore.hasConflictedVotes(),
      offlineVoteCount: votingStore.getOfflineVoteCount(),
      conflictedVoteCount: votingStore.getConflictedVoteCount(),
      queuedVoteCount: votingStore.getQueuedVoteCount(),
    };
  }

  /**
   * Enhanced error handling for vote submission
   */
  public async castVoteWithRetry(
    pollId: string,
    optionId: string,
    maxRetries: number = 3
  ): Promise<boolean> {
    let attempts = 0;

    while (attempts < maxRetries) {
      try {
        // Check connection before attempting
        if (!this.isConnected && !this.isOffline) {
          await this.connect();
        }

        this.castVote(pollId, optionId);
        return true;
      } catch (error) {
        attempts++;
        console.error(`Vote submission attempt ${attempts} failed:`, error);

        errorService.logError(error as Error, "VOTE_SUBMISSION_RETRY", {
          pollId,
          optionId,
          attempt: attempts,
          maxRetries,
        });

        if (attempts >= maxRetries) {
          // Final attempt failed
          errorService.logError(
            new Error(`Vote submission failed after ${maxRetries} attempts`),
            "VOTE_SUBMISSION_FAILED",
            {
              pollId,
              optionId,
              totalAttempts: attempts,
            }
          );

          return false;
        }

        // Wait before retry with exponential backoff
        const delay = Math.min(1000 * Math.pow(2, attempts - 1), 5000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    return false;
  }
}

// Export singleton instance
export const websocketService = new WebSocketService();
