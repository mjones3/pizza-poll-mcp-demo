import { Server, Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import { databaseService } from "./database.service";
import { redisService, SessionData } from "./redis.service";
import { errorLoggingService } from "./error-logging.service";
import {
  JoinPollEvent,
  LeavePollEvent,
  ConnectionStatus,
  ParticipantCountUpdate,
  PollUpdateEvent,
} from "../types";

interface SocketData {
  sessionId: string;
  pollId?: string;
  userId?: string;
}

interface ClientToServerEvents {
  "join-poll": (data: JoinPollEvent) => void;
  "leave-poll": (data: LeavePollEvent) => void;
  "cast-vote": (data: { pollId: string; optionId: string }) => void;
  "request-sync": (data: { pollId: string }) => void;
}

interface ServerToClientEvents {
  "poll-update": (data: PollUpdateEvent) => void;
  "vote-cast": (data: {
    pollId: string;
    optionId: string;
    sessionId: string;
    totalVotes: number;
    options: any[];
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
  }) => void;
  "participant-count": (data: ParticipantCountUpdate) => void;
  "connection-status": (data: ConnectionStatus) => void;
  error: (data: { code: string; message: string; timestamp: string }) => void;
}

export class WebSocketService {
  private io: Server<ClientToServerEvents, ServerToClientEvents>;
  private connectedSessions: Map<string, SocketData> = new Map();
  private pollParticipants: Map<string, Set<string>> = new Map();
  private sessionCleanupInterval: NodeJS.Timeout | null = null;
  private rateLimitMap: Map<string, { count: number; resetTime: number }> =
    new Map();
  private readonly RATE_LIMIT_WINDOW = 60000; // 1 minute
  private readonly RATE_LIMIT_MAX_VOTES = 10; // Max 10 votes per minute per session

  constructor(io: Server) {
    this.io = io;
    this.setupEventHandlers();
    this.startSessionCleanup();
  }

  private setupEventHandlers(): void {
    this.io.on(
      "connection",
      (socket: Socket<ClientToServerEvents, ServerToClientEvents>) => {
        console.log(`🔌 Client connected: ${socket.id}`);

        // Generate session ID for this connection
        const sessionId = uuidv4();
        socket.data = { sessionId } as SocketData;
        this.connectedSessions.set(socket.id, socket.data);

        // Handle join poll event
        socket.on("join-poll", async (data: JoinPollEvent) => {
          await this.handleJoinPoll(socket, data);
        });

        // Handle leave poll event
        socket.on("leave-poll", async (data: LeavePollEvent) => {
          await this.handleLeavePoll(socket, data);
        });

        // Handle vote casting
        socket.on("cast-vote", async (data) => {
          await this.handleCastVote(socket, data);
        });

        // Handle sync request
        socket.on("request-sync", async (data) => {
          await this.handleSyncRequest(socket, data);
        });

        // Handle disconnection
        socket.on("disconnect", async (reason) => {
          await this.handleDisconnection(socket, reason);
        });

        // Handle connection errors
        socket.on("error", (error) => {
          console.error(`❌ Socket error for ${socket.id}:`, error);

          errorLoggingService.logWebSocketError(
            `Socket error for ${socket.id}`,
            error,
            socket.id,
            socket.data?.sessionId
          );

          this.sendError(
            socket,
            "WEBSOCKET_ERROR",
            "Connection error occurred"
          );
        });
      }
    );
  }

  private async handleJoinPoll(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    data: JoinPollEvent
  ): Promise<void> {
    try {
      const { pollId } = data;

      // Validate poll exists and is active
      const poll = await databaseService.getPollById(pollId);
      if (!poll) {
        this.sendError(socket, "NOT_FOUND", "Poll not found");
        return;
      }

      if (!poll.isActive) {
        this.sendError(socket, "POLL_INACTIVE", "Poll is not active");
        return;
      }

      // Leave previous poll if connected to one
      if (socket.data.pollId) {
        await this.handleLeavePoll(socket, { pollId: socket.data.pollId });
      }

      // Join the poll room
      await socket.join(`poll:${pollId}`);
      socket.data.pollId = pollId;
      this.connectedSessions.set(socket.id, socket.data);

      // Add to poll participants
      if (!this.pollParticipants.has(pollId)) {
        this.pollParticipants.set(pollId, new Set());
      }
      this.pollParticipants.get(pollId)!.add(socket.data.sessionId);

      // Create session record in database and Redis
      await this.createSession(socket.data.sessionId, pollId, socket.id);

      // Send current poll data to the client
      const pollData = await this.getPollUpdateData(pollId);
      socket.emit("poll-update", pollData);

      // Broadcast participant count update
      await this.broadcastParticipantCount(pollId);

      // Send connection status
      socket.emit("connection-status", {
        isConnected: true,
        participantCount: this.pollParticipants.get(pollId)?.size || 0,
        lastSync: new Date(),
      });

      console.log(`✅ Client ${socket.id} joined poll ${pollId}`);
    } catch (error) {
      console.error(`❌ Error joining poll:`, error);

      errorLoggingService.logWebSocketError(
        `Failed to join poll ${data.pollId}`,
        error as Error,
        socket.id,
        socket.data?.sessionId,
        data.pollId
      );

      // Send specific error based on the error type
      if (error instanceof Error) {
        if (error.message.includes("not found")) {
          this.sendError(socket, "NOT_FOUND", "Poll not found");
        } else if (error.message.includes("inactive")) {
          this.sendError(socket, "POLL_INACTIVE", "Poll is not active");
        } else {
          this.sendError(socket, "INTERNAL_ERROR", "Failed to join poll");
        }
      } else {
        this.sendError(socket, "INTERNAL_ERROR", "Failed to join poll");
      }
    }
  }

  private async handleLeavePoll(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    data: LeavePollEvent
  ): Promise<void> {
    try {
      const { pollId } = data;

      // Leave the poll room
      await socket.leave(`poll:${pollId}`);

      // Remove from poll participants
      if (this.pollParticipants.has(pollId)) {
        this.pollParticipants.get(pollId)!.delete(socket.data.sessionId);

        // Clean up empty participant sets
        if (this.pollParticipants.get(pollId)!.size === 0) {
          this.pollParticipants.delete(pollId);
        }
      }

      // Update session last seen time
      await this.updateSessionLastSeen(socket.data.sessionId);

      // Clear poll ID from socket data
      socket.data.pollId = undefined;
      this.connectedSessions.set(socket.id, socket.data);

      // Broadcast updated participant count
      await this.broadcastParticipantCount(pollId);

      console.log(`✅ Client ${socket.id} left poll ${pollId}`);
    } catch (error) {
      console.error(`❌ Error leaving poll:`, error);

      errorLoggingService.logWebSocketError(
        `Failed to leave poll ${data.pollId}`,
        error as Error,
        socket.id,
        socket.data?.sessionId,
        data.pollId
      );

      this.sendError(socket, "INTERNAL_ERROR", "Failed to leave poll");
    }
  }

  private async handleCastVote(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    data: { pollId: string; optionId: string }
  ): Promise<void> {
    try {
      const { pollId, optionId } = data;
      const sessionId = socket.data.sessionId;

      // Validate that the client is connected to this poll
      if (socket.data.pollId !== pollId) {
        this.sendError(socket, "FORBIDDEN", "Not connected to this poll");
        return;
      }

      // Check rate limiting
      if (this.isRateLimited(sessionId)) {
        this.sendError(
          socket,
          "RATE_LIMITED",
          "You are voting too quickly. Please wait a moment.",
          { sessionId, pollId }
        );
        return;
      }

      // Update rate limit counter
      this.updateRateLimit(sessionId);

      // Use database transaction for concurrent vote processing with conflict resolution
      const result = await databaseService.transaction(async (tx) => {
        // Check if poll exists and is active
        const poll = await tx.poll.findUnique({
          where: { id: pollId },
        });

        if (!poll) {
          throw new Error("Poll not found");
        }

        if (!poll.isActive) {
          throw new Error("Poll is not active");
        }

        // Validate that the option exists in the poll
        const pollOptions = poll.options as any[];
        const validOption = pollOptions.find((opt: any) => opt.id === optionId);
        if (!validOption) {
          throw new Error("Invalid option ID");
        }

        // Update session activity
        await tx.session.upsert({
          where: { id: sessionId },
          update: { lastSeen: new Date() },
          create: {
            id: sessionId,
            pollId: pollId,
            connectedAt: new Date(),
            lastSeen: new Date(),
          },
        });

        // Handle vote conflict resolution
        const voteResult = await this.handleVoteConflictResolution(
          pollId,
          sessionId,
          optionId,
          tx
        );

        return {
          vote: voteResult.newVote,
          poll,
          previousVote: voteResult.previousVote,
          wasChanged: voteResult.wasChanged,
          conflictType: voteResult.conflictType,
          sessionConflict: voteResult.sessionConflict,
        };
      });

      // Get updated vote statistics after the transaction
      const [voteCounts, totalVotes] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
      ]);

      // Calculate updated options with vote counts and percentages
      const pollOptions = result.poll.options as any[];
      const updatedOptions = pollOptions.map((option: any) => ({
        ...option,
        votes: voteCounts[option.id] || 0,
        percentage:
          totalVotes > 0
            ? Math.round(((voteCounts[option.id] || 0) / totalVotes) * 100)
            : 0,
      }));

      // Prepare vote broadcast data with enhanced conflict resolution info
      const voteBroadcastData = {
        pollId,
        optionId,
        sessionId,
        totalVotes,
        options: updatedOptions,
        timestamp: new Date().toISOString(),
        conflictResolution:
          result.wasChanged || result.sessionConflict
            ? {
                previousVote: result.previousVote
                  ? {
                      optionId: result.previousVote.optionId,
                      votedAt: result.previousVote.votedAt.toISOString(),
                    }
                  : null,
                newVote: {
                  optionId: result.vote.optionId,
                  votedAt: result.vote.votedAt.toISOString(),
                },
                conflictType: result.conflictType,
                sessionConflict: result.sessionConflict,
                resolved: true,
              }
            : undefined,
      };

      // Broadcast vote update to all clients in the poll room
      this.io.to(`poll:${pollId}`).emit("vote-cast", voteBroadcastData);

      // Also broadcast updated poll data
      const pollUpdateData: PollUpdateEvent = {
        pollId: result.poll.id,
        title: result.poll.title,
        description: result.poll.description || undefined,
        options: updatedOptions,
        totalVotes,
        isActive: result.poll.isActive,
        updatedAt: new Date().toISOString(),
      };

      this.io.to(`poll:${pollId}`).emit("poll-update", pollUpdateData);

      // Update and broadcast participant count (in case this is a new voter)
      await this.broadcastParticipantCount(pollId);

      console.log(
        `✅ Vote cast by ${socket.id} for poll ${pollId}, option ${optionId}`
      );
    } catch (error) {
      console.error(`❌ Error casting vote:`, error);

      errorLoggingService.logVotingError(
        `Failed to cast vote for poll ${data.pollId}`,
        error as Error,
        data.pollId,
        socket.data.sessionId,
        data.optionId
      );

      // Send specific error messages based on the error
      if (error instanceof Error) {
        if (error.message === "Poll not found") {
          this.sendError(socket, "NOT_FOUND", "Poll not found");
        } else if (error.message === "Poll is not active") {
          this.sendError(socket, "POLL_INACTIVE", "Poll is not active");
        } else if (error.message === "Invalid option ID") {
          this.sendError(socket, "OPTION_NOT_FOUND", "Invalid option ID");
        } else if (
          error.message.includes("database") ||
          error.message.includes("transaction")
        ) {
          errorLoggingService.logDatabaseError(
            `Database error during vote casting`,
            error,
            "vote_upsert",
            [data.pollId, socket.data.sessionId, data.optionId]
          );
          this.sendError(socket, "DATABASE_ERROR", "Database error occurred");
        } else {
          this.sendError(socket, "VOTE_ERROR", "Failed to cast vote");
        }
      } else {
        this.sendError(socket, "VOTE_ERROR", "Failed to cast vote");
      }
    }
  }

  private async handleSyncRequest(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    data: { pollId: string }
  ): Promise<void> {
    try {
      const { pollId } = data;

      // Validate poll exists
      const poll = await databaseService.getPollById(pollId);
      if (!poll) {
        this.sendError(socket, "NOT_FOUND", "Poll not found");
        return;
      }

      // Send current poll data
      const pollData = await this.getPollUpdateData(pollId);
      socket.emit("poll-update", pollData);

      // Send connection status
      socket.emit("connection-status", {
        isConnected: true,
        participantCount: this.pollParticipants.get(pollId)?.size || 0,
        lastSync: new Date(),
      });

      console.log(
        `🔄 Sync request handled for client ${socket.id}, poll ${pollId}`
      );
    } catch (error) {
      console.error(`❌ Error handling sync request:`, error);
      this.sendError(socket, "INTERNAL_ERROR", "Failed to sync data");
    }
  }

  private async handleDisconnection(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    reason: string
  ): Promise<void> {
    try {
      console.log(`🔌 Client disconnected: ${socket.id}, reason: ${reason}`);

      const socketData = this.connectedSessions.get(socket.id);
      if (!socketData) return;

      // If connected to a poll, handle cleanup
      if (socketData.pollId) {
        // Remove from poll participants (in-memory)
        if (this.pollParticipants.has(socketData.pollId)) {
          this.pollParticipants
            .get(socketData.pollId)!
            .delete(socketData.sessionId);

          // Clean up empty participant sets
          if (this.pollParticipants.get(socketData.pollId)!.size === 0) {
            this.pollParticipants.delete(socketData.pollId);
          }
        }

        // Update session last seen time and remove from Redis if needed
        await this.updateSessionLastSeen(socketData.sessionId);

        // For graceful disconnections, we keep the session in Redis for a short time
        // For unexpected disconnections, we might want to remove immediately
        if (
          reason === "client namespace disconnect" ||
          reason === "server namespace disconnect"
        ) {
          // Graceful disconnect - keep session for potential reconnection
          console.log(
            `🔄 Keeping session ${socketData.sessionId} for potential reconnection`
          );
        } else {
          // Unexpected disconnect - remove session after a short delay
          setTimeout(async () => {
            try {
              await redisService.removeSession(socketData.sessionId);
            } catch (error) {
              console.error(
                `❌ Error removing session after disconnect:`,
                error
              );
            }
          }, 30000); // 30 second delay
        }

        // Broadcast updated participant count
        await this.broadcastParticipantCount(socketData.pollId);
      }

      // Remove from connected sessions
      this.connectedSessions.delete(socket.id);
    } catch (error) {
      console.error(`❌ Error handling disconnection:`, error);
    }
  }

  private async createSession(
    sessionId: string,
    pollId: string,
    socketId?: string
  ): Promise<void> {
    try {
      const now = new Date();
      const sessionData: SessionData = {
        id: sessionId,
        pollId,
        connectedAt: now,
        lastSeen: now,
        socketId,
      };

      // Use enhanced session creation with conflict detection
      const [redisResult, dbResult] = await Promise.allSettled([
        redisService.storeSession(sessionData, 3600), // 1 hour TTL
        databaseService.createSessionWithConflictDetection({
          id: sessionId,
          pollId,
          connectedAt: now,
          lastSeen: now,
        }),
      ]);

      // Log any conflicts detected
      if (dbResult.status === "fulfilled" && dbResult.value.wasConflict) {
        console.log(
          `⚠️ Session conflict resolved during creation: session ${sessionId} moved from poll ${dbResult.value.previousPollId} to ${pollId}`
        );
      }

      // Log Redis errors but don't fail
      if (redisResult.status === "rejected") {
        console.warn(
          `⚠️ Redis session storage failed for ${sessionId}:`,
          redisResult.reason
        );
      }

      console.log(`✅ Session ${sessionId} created and stored`);
    } catch (error) {
      console.error(`❌ Error creating session:`, error);
      // Don't throw - session creation failure shouldn't break the connection
    }
  }

  private async updateSessionLastSeen(sessionId: string): Promise<void> {
    try {
      const now = new Date();

      // Update in both Redis and database
      await Promise.all([
        redisService.updateSessionActivity(sessionId, 3600), // Extend TTL
        databaseService.updateSessionLastSeen(sessionId, now),
      ]);
    } catch (error) {
      console.error(`❌ Error updating session last seen:`, error);
      // Don't throw - session update failure shouldn't break the connection
    }
  }

  private async getPollUpdateData(pollId: string): Promise<PollUpdateEvent> {
    const poll = await databaseService.getPollById(pollId);
    if (!poll) {
      throw new Error("Poll not found");
    }

    return {
      pollId: poll.id,
      title: poll.title,
      description: poll.description || undefined,
      options: poll.options,
      totalVotes: poll.totalVotes,
      isActive: poll.isActive,
      updatedAt: poll.updatedAt.toISOString(),
    };
  }

  private async broadcastParticipantCount(pollId: string): Promise<void> {
    try {
      // Get participant count from Redis (more accurate) or fallback to in-memory
      let participantCount = 0;

      if (redisService.isHealthy()) {
        participantCount = await redisService.getActiveSessionCount(pollId);
        // Clean up any expired sessions
        await redisService.cleanupExpiredSessions(pollId);
      } else {
        participantCount = this.pollParticipants.get(pollId)?.size || 0;
      }

      const updateData: ParticipantCountUpdate = {
        pollId,
        participantCount,
        timestamp: new Date().toISOString(),
      };

      this.io.to(`poll:${pollId}`).emit("participant-count", updateData);
      console.log(
        `📊 Broadcasted participant count: ${participantCount} for poll ${pollId}`
      );
    } catch (error) {
      console.error(`❌ Error broadcasting participant count:`, error);
      // Fallback to in-memory count
      const participantCount = this.pollParticipants.get(pollId)?.size || 0;
      const updateData: ParticipantCountUpdate = {
        pollId,
        participantCount,
        timestamp: new Date().toISOString(),
      };
      this.io.to(`poll:${pollId}`).emit("participant-count", updateData);
    }
  }

  private sendError(
    socket: Socket<ClientToServerEvents, ServerToClientEvents>,
    code: string,
    message: string,
    context?: Record<string, any>
  ): void {
    const errorData = {
      code,
      message,
      timestamp: new Date().toISOString(),
      ...(context && { context }),
    };

    // Log the error being sent to client
    errorLoggingService.logWebSocketError(
      `Sending error to client: ${code} - ${message}`,
      undefined,
      socket.id,
      socket.data?.sessionId,
      socket.data?.pollId
    );

    socket.emit("error", errorData);
  }

  private async handleVoteConflictResolution(
    pollId: string,
    sessionId: string,
    newOptionId: string,
    tx: any
  ): Promise<{
    previousVote: any | null;
    newVote: any;
    wasChanged: boolean;
    conflictType?: string;
    sessionConflict?: boolean;
  }> {
    // Check for existing vote and session
    const [existingVote, existingSession] = await Promise.all([
      tx.vote.findUnique({
        where: {
          pollId_sessionId: {
            pollId: pollId,
            sessionId: sessionId,
          },
        },
      }),
      tx.session.findUnique({
        where: { id: sessionId },
      }),
    ]);

    const wasVoteChanged =
      existingVote && existingVote.optionId !== newOptionId;
    const sessionConflict =
      existingSession && existingSession.pollId !== pollId;

    // Determine conflict type
    let conflictType;
    if (sessionConflict && wasVoteChanged) {
      conflictType = "session_and_vote_conflict";
    } else if (sessionConflict) {
      conflictType = "session_conflict";
    } else if (wasVoteChanged) {
      conflictType = "vote_change";
    }

    // Update session to current poll if there's a conflict
    if (sessionConflict) {
      await tx.session.update({
        where: { id: sessionId },
        data: {
          pollId: pollId,
          lastSeen: new Date(),
        },
      });
      console.log(
        `🔄 Session conflict resolved: moved session ${sessionId} from poll ${existingSession.pollId} to ${pollId}`
      );
    }

    // Cast vote with upsert for atomic conflict resolution
    const newVote = await tx.vote.upsert({
      where: {
        pollId_sessionId: {
          pollId: pollId,
          sessionId: sessionId,
        },
      },
      update: {
        optionId: newOptionId,
        votedAt: new Date(),
      },
      create: {
        pollId: pollId,
        sessionId: sessionId,
        optionId: newOptionId,
      },
    });

    if (conflictType) {
      console.log(
        `⚠️ Vote conflict resolved: ${conflictType} for session ${sessionId}`
      );
    }

    return {
      previousVote: existingVote,
      newVote,
      wasChanged: wasVoteChanged || false,
      conflictType,
      sessionConflict: sessionConflict || false,
    };
  }

  // Public methods for external use
  public async broadcastPollUpdate(pollId: string): Promise<void> {
    try {
      const pollData = await this.getPollUpdateData(pollId);
      this.io.to(`poll:${pollId}`).emit("poll-update", pollData);
    } catch (error) {
      console.error(`❌ Error broadcasting poll update:`, error);
    }
  }

  public async broadcastVoteUpdate(
    pollId: string,
    optionId: string,
    sessionId: string
  ): Promise<void> {
    try {
      // Get updated vote statistics
      const [poll, voteCounts, totalVotes] = await Promise.all([
        databaseService.getPoll(pollId),
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
      ]);

      if (!poll) {
        console.error(`❌ Poll ${pollId} not found for vote broadcast`);
        return;
      }

      // Calculate updated options with vote counts and percentages
      const pollOptions =
        typeof poll.options === "string"
          ? JSON.parse(poll.options)
          : poll.options;
      const updatedOptions = pollOptions.map((option: any) => ({
        ...option,
        votes: voteCounts[option.id] || 0,
        percentage:
          totalVotes > 0
            ? Math.round(((voteCounts[option.id] || 0) / totalVotes) * 100)
            : 0,
      }));

      // Prepare vote broadcast data
      const voteBroadcastData = {
        pollId,
        optionId,
        sessionId,
        totalVotes,
        options: updatedOptions,
        timestamp: new Date().toISOString(),
      };

      // Broadcast vote update to all clients in the poll room
      this.io.to(`poll:${pollId}`).emit("vote-cast", voteBroadcastData);

      // Also broadcast updated poll data
      const pollUpdateData: PollUpdateEvent = {
        pollId: poll.id,
        title: poll.title,
        description: poll.description || undefined,
        options: updatedOptions,
        totalVotes,
        isActive: poll.isActive,
        updatedAt: new Date().toISOString(),
      };

      this.io.to(`poll:${pollId}`).emit("poll-update", pollUpdateData);

      console.log(
        `📡 Vote broadcast sent for poll ${pollId}, option ${optionId}`
      );
    } catch (error) {
      console.error(`❌ Error broadcasting vote update:`, error);
    }
  }

  public getConnectedParticipants(pollId: string): number {
    return this.pollParticipants.get(pollId)?.size || 0;
  }

  public async getConnectedParticipantsAsync(pollId: string): Promise<number> {
    try {
      if (redisService.isHealthy()) {
        return await redisService.getActiveSessionCount(pollId);
      }
      return this.pollParticipants.get(pollId)?.size || 0;
    } catch (error) {
      console.error("❌ Error getting connected participants:", error);
      return this.pollParticipants.get(pollId)?.size || 0;
    }
  }

  public getAllConnectedSessions(): Map<string, SocketData> {
    return new Map(this.connectedSessions);
  }

  public async getActiveSessionsForPoll(
    pollId: string
  ): Promise<SessionData[]> {
    try {
      if (redisService.isHealthy()) {
        return await redisService.getActiveSessions(pollId);
      }

      // Fallback to database
      const dbSessions = await databaseService.getActiveSessionsForPoll(
        pollId,
        5
      );
      return dbSessions.map((session) => ({
        id: session.id,
        pollId: session.pollId,
        connectedAt: session.connectedAt,
        lastSeen: session.lastSeen,
      }));
    } catch (error) {
      console.error("❌ Error getting active sessions for poll:", error);
      return [];
    }
  }

  public async getSessionInfo(sessionId: string): Promise<SessionData | null> {
    try {
      if (redisService.isHealthy()) {
        return await redisService.getSession(sessionId);
      }

      // Fallback to database
      const dbSession = await databaseService.client.session.findUnique({
        where: { id: sessionId },
      });

      if (!dbSession) return null;

      return {
        id: dbSession.id,
        pollId: dbSession.pollId,
        connectedAt: dbSession.connectedAt,
        lastSeen: dbSession.lastSeen,
      };
    } catch (error) {
      console.error("❌ Error getting session info:", error);
      return null;
    }
  }

  // Session cleanup methods
  private startSessionCleanup(): void {
    // Run cleanup every 5 minutes
    this.sessionCleanupInterval = setInterval(async () => {
      await this.performSessionCleanup();
    }, 5 * 60 * 1000);

    console.log("🧹 Session cleanup interval started");
  }

  private async performSessionCleanup(): Promise<void> {
    try {
      console.log("🧹 Performing session cleanup...");

      // Clean up expired sessions from database (older than 30 minutes)
      const dbCleanupCount = await databaseService.cleanupInactiveSessions(30);

      // Clean up expired sessions from Redis for all active polls
      let redisCleanupCount = 0;
      for (const pollId of this.pollParticipants.keys()) {
        const cleaned = await redisService.cleanupExpiredSessions(pollId);
        redisCleanupCount += cleaned;
      }

      // Clean up expired rate limits
      this.cleanupRateLimits();

      if (dbCleanupCount > 0 || redisCleanupCount > 0) {
        console.log(
          `🧹 Cleanup completed: ${dbCleanupCount} DB sessions, ${redisCleanupCount} Redis sessions`
        );
      }
    } catch (error) {
      console.error("❌ Error during session cleanup:", error);

      errorLoggingService.logError("Session cleanup failed", error as Error, {
        type: "SESSION_CLEANUP_ERROR",
      });
    }
  }

  // Rate limiting methods
  private isRateLimited(sessionId: string): boolean {
    const now = Date.now();
    const rateLimit = this.rateLimitMap.get(sessionId);

    if (!rateLimit) {
      return false;
    }

    // Reset counter if window has passed
    if (now > rateLimit.resetTime) {
      this.rateLimitMap.delete(sessionId);
      return false;
    }

    return rateLimit.count >= this.RATE_LIMIT_MAX_VOTES;
  }

  private updateRateLimit(sessionId: string): void {
    const now = Date.now();
    const rateLimit = this.rateLimitMap.get(sessionId);

    if (!rateLimit || now > rateLimit.resetTime) {
      // Create new rate limit entry
      this.rateLimitMap.set(sessionId, {
        count: 1,
        resetTime: now + this.RATE_LIMIT_WINDOW,
      });
    } else {
      // Increment existing counter
      rateLimit.count++;
    }
  }

  private cleanupRateLimits(): void {
    const now = Date.now();
    for (const [sessionId, rateLimit] of this.rateLimitMap.entries()) {
      if (now > rateLimit.resetTime) {
        this.rateLimitMap.delete(sessionId);
      }
    }
  }

  // Enhanced error handling with retry logic
  private async handleErrorWithRetry<T>(
    operation: () => Promise<T>,
    context: string,
    maxRetries: number = 3,
    delay: number = 1000
  ): Promise<T | null> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error as Error;

        errorLoggingService.logError(
          `${context} - Attempt ${attempt} failed`,
          lastError,
          {
            attempt,
            maxRetries,
            willRetry: attempt < maxRetries,
          }
        );

        if (attempt < maxRetries) {
          // Wait before retrying with exponential backoff
          const backoffDelay = delay * Math.pow(2, attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, backoffDelay));
        }
      }
    }

    // All retries failed
    errorLoggingService.logError(
      `${context} - All ${maxRetries} attempts failed`,
      lastError!,
      { finalAttempt: true }
    );

    return null;
  }

  // Cleanup method for graceful shutdown
  public async cleanup(): Promise<void> {
    console.log("🧹 Cleaning up WebSocket service...");

    // Stop cleanup interval
    if (this.sessionCleanupInterval) {
      clearInterval(this.sessionCleanupInterval);
      this.sessionCleanupInterval = null;
    }

    // Update all active sessions' last seen time
    const updatePromises = Array.from(this.connectedSessions.values()).map(
      (socketData) => this.updateSessionLastSeen(socketData.sessionId)
    );

    await Promise.allSettled(updatePromises);

    // Clear in-memory data
    this.connectedSessions.clear();
    this.pollParticipants.clear();
    this.rateLimitMap.clear();

    console.log("✅ WebSocket service cleanup completed");
  }
}
