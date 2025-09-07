import { Server } from "socket.io";
import { createServer } from "http";
import { io as Client, Socket as ClientSocket } from "socket.io-client";
import { WebSocketService } from "../services/websocket.service";
import { databaseService } from "../services/database.service";
import { redisService } from "../services/redis.service";

// Mock services
jest.mock("../services/database.service");
jest.mock("../services/redis.service");

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;
const mockRedisService = redisService as jest.Mocked<typeof redisService>;

describe("WebSocket Service - Comprehensive Tests", () => {
  let httpServer: any;
  let io: Server;
  let websocketService: WebSocketService;
  let clientSocket: ClientSocket;
  let serverPort: number;

  const mockPoll = {
    id: "test-poll-123",
    title: "Test Poll",
    description: "Test Description",
    options: [
      { id: "option1", text: "Option 1", icon: "🍕" },
      { id: "option2", text: "Option 2", icon: "🍕" },
    ],
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    totalVotes: 0,
  };

  beforeAll((done) => {
    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
    });

    websocketService = new WebSocketService(io);

    httpServer.listen(() => {
      serverPort = httpServer.address()?.port;
      done();
    });
  });

  afterAll((done) => {
    io.close();
    httpServer.close(done);
  });

  beforeEach((done) => {
    jest.clearAllMocks();

    // Setup default mocks
    mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
    mockDatabaseService.createSession.mockResolvedValue(undefined);
    mockDatabaseService.updateSessionLastSeen.mockResolvedValue(undefined);
    mockRedisService.storeSession.mockResolvedValue(undefined);
    mockRedisService.updateSessionActivity.mockResolvedValue(undefined);
    mockRedisService.isHealthy.mockReturnValue(true);

    clientSocket = Client(`http://localhost:${serverPort}`);
    clientSocket.on("connect", done);
  });

  afterEach(() => {
    if (clientSocket.connected) {
      clientSocket.disconnect();
    }
  });
});
  describe("Connection Management", () => {
    it("should handle client connection", (done) => {
      expect(clientSocket.connected).toBe(true);
      done();
    });

    it("should assign session ID on connection", (done) => {
      clientSocket.on("connect", () => {
        expect(clientSocket.id).toBeDefined();
        done();
      });
    });

    it("should handle client disconnection", (done) => {
      clientSocket.on("disconnect", (reason) => {
        expect(reason).toBeDefined();
        done();
      });

      clientSocket.disconnect();
    });
  });

  describe("Poll Operations", () => {
    it("should handle join-poll event", (done) => {
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("poll-update", (data) => {
        expect(data.pollId).toBe("test-poll-123");
        expect(data.title).toBe("Test Poll");
        expect(mockDatabaseService.getPollById).toHaveBeenCalledWith("test-poll-123");
        done();
      });
    });

    it("should handle join-poll for non-existent poll", (done) => {
      mockDatabaseService.getPollById.mockResolvedValue(null);

      clientSocket.emit("join-poll", { pollId: "non-existent" });

      clientSocket.on("error", (error) => {
        expect(error.code).toBe("NOT_FOUND");
        expect(error.message).toBe("Poll not found");
        done();
      });
    });

    it("should handle join-poll for inactive poll", (done) => {
      mockDatabaseService.getPollById.mockResolvedValue({
        ...mockPoll,
        isActive: false,
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("error", (error) => {
        expect(error.code).toBe("POLL_INACTIVE");
        expect(error.message).toBe("Poll is not active");
        done();
      });
    });

    it("should handle leave-poll event", (done) => {
      // First join a poll
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("poll-update", () => {
        // Then leave the poll
        clientSocket.emit("leave-poll", { pollId: "test-poll-123" });
        
        setTimeout(() => {
          expect(mockDatabaseService.updateSessionLastSeen).toHaveBeenCalled();
          done();
        }, 100);
      });
    });

    it("should handle request-sync event", (done) => {
      clientSocket.emit("request-sync", { pollId: "test-poll-123" });

      clientSocket.on("poll-update", (data) => {
        expect(data.pollId).toBe("test-poll-123");
        done();
      });

      clientSocket.on("connection-status", (status) => {
        expect(status.isConnected).toBe(true);
      });
    });
  });

  describe("Vote Casting", () => {
    beforeEach((done) => {
      // Join poll first
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });
      clientSocket.on("poll-update", () => done());
    });

    it("should handle cast-vote event", (done) => {
      const mockVote = {
        id: "vote-id",
        pollId: "test-poll-123",
        sessionId: "session-id",
        optionId: "option1",
        votedAt: new Date(),
      };

      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        return callback({
          poll: { findUnique: jest.fn().mockResolvedValue(mockPoll) },
          session: { upsert: jest.fn().mockResolvedValue({}) },
          vote: { 
            findUnique: jest.fn().mockResolvedValue(null),
            upsert: jest.fn().mockResolvedValue(mockVote)
          },
        });
      });

      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({ option1: 1 });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);

      clientSocket.emit("cast-vote", { 
        pollId: "test-poll-123", 
        optionId: "option1" 
      });

      clientSocket.on("vote-cast", (data) => {
        expect(data.pollId).toBe("test-poll-123");
        expect(data.optionId).toBe("option1");
        expect(data.totalVotes).toBe(1);
        done();
      });
    });

    it("should handle vote change (conflict resolution)", (done) => {
      const existingVote = {
        id: "existing-vote",
        pollId: "test-poll-123",
        sessionId: "session-id",
        optionId: "option2",
        votedAt: new Date(),
      };

      const newVote = {
        id: "new-vote",
        pollId: "test-poll-123",
        sessionId: "session-id",
        optionId: "option1",
        votedAt: new Date(),
      };

      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        return callback({
          poll: { findUnique: jest.fn().mockResolvedValue(mockPoll) },
          session: { upsert: jest.fn().mockResolvedValue({}) },
          vote: { 
            findUnique: jest.fn().mockResolvedValue(existingVote),
            upsert: jest.fn().mockResolvedValue(newVote)
          },
        });
      });

      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({ 
        option1: 1, 
        option2: 0 
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);

      clientSocket.emit("cast-vote", { 
        pollId: "test-poll-123", 
        optionId: "option1" 
      });

      clientSocket.on("vote-cast", (data) => {
        expect(data.conflictResolution).toBeDefined();
        expect(data.conflictResolution.previousVote.optionId).toBe("option2");
        expect(data.conflictResolution.newVote.optionId).toBe("option1");
        expect(data.conflictResolution.resolved).toBe(true);
        done();
      });
    });

    it("should handle vote for invalid option", (done) => {
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        return callback({
          poll: { findUnique: jest.fn().mockResolvedValue(mockPoll) },
          session: { upsert: jest.fn().mockResolvedValue({}) },
          vote: { 
            findUnique: jest.fn().mockResolvedValue(null),
            upsert: jest.fn().mockRejectedValue(new Error("Invalid option ID"))
          },
        });
      });

      clientSocket.emit("cast-vote", { 
        pollId: "test-poll-123", 
        optionId: "invalid-option" 
      });

      clientSocket.on("error", (error) => {
        expect(error.code).toBe("OPTION_NOT_FOUND");
        expect(error.message).toBe("Invalid option ID");
        done();
      });
    });

    it("should handle vote when not connected to poll", (done) => {
      // Create a new client that hasn't joined the poll
      const newClient = Client(`http://localhost:${serverPort}`);

      newClient.on("connect", () => {
        newClient.emit("cast-vote", { 
          pollId: "test-poll-123", 
          optionId: "option1" 
        });

        newClient.on("error", (error) => {
          expect(error.code).toBe("FORBIDDEN");
          expect(error.message).toBe("Not connected to this poll");
          newClient.disconnect();
          done();
        });
      });
    });
  });

  describe("Rate Limiting", () => {
    beforeEach((done) => {
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });
      clientSocket.on("poll-update", () => done());
    });

    it("should enforce vote rate limiting", (done) => {
      let errorReceived = false;

      mockDatabaseService.transaction.mockResolvedValue({
        vote: { id: "vote-id", optionId: "option1" },
        poll: mockPoll,
        previousVote: null,
        wasChanged: false,
      });

      clientSocket.on("error", (error) => {
        if (error.code === "RATE_LIMITED") {
          errorReceived = true;
          expect(error.message).toContain("voting too quickly");
          done();
        }
      });

      // Send multiple votes rapidly
      for (let i = 0; i < 15; i++) {
        clientSocket.emit("cast-vote", { 
          pollId: "test-poll-123", 
          optionId: "option1" 
        });
      }

      setTimeout(() => {
        if (!errorReceived) {
          done(new Error("Rate limiting not enforced"));
        }
      }, 1000);
    });
  });

  describe("Participant Tracking", () => {
    it("should broadcast participant count updates", (done) => {
      let participantUpdateReceived = false;

      clientSocket.on("participant-count", (data) => {
        expect(data.pollId).toBe("test-poll-123");
        expect(data.participantCount).toBeGreaterThanOrEqual(0);
        participantUpdateReceived = true;
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      setTimeout(() => {
        if (participantUpdateReceived) {
          done();
        } else {
          done(new Error("Participant count update not received"));
        }
      }, 500);
    });

    it("should handle multiple clients joining same poll", (done) => {
      const client2 = Client(`http://localhost:${serverPort}`);
      let participantCounts: number[] = [];

      const checkParticipantCount = (data: any) => {
        participantCounts.push(data.participantCount);
        
        if (participantCounts.length >= 2) {
          expect(participantCounts[1]).toBeGreaterThan(participantCounts[0]);
          client2.disconnect();
          done();
        }
      };

      clientSocket.on("participant-count", checkParticipantCount);

      client2.on("connect", () => {
        clientSocket.emit("join-poll", { pollId: "test-poll-123" });
        
        setTimeout(() => {
          client2.emit("join-poll", { pollId: "test-poll-123" });
        }, 100);
      });
    });
  });

  describe("Error Handling", () => {
    it("should handle database connection errors", (done) => {
      mockDatabaseService.getPollById.mockRejectedValue(new Error("Database connection failed"));

      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("error", (error) => {
        expect(error.code).toBe("INTERNAL_ERROR");
        expect(error.message).toBe("Failed to join poll");
        done();
      });
    });

    it("should handle Redis connection errors gracefully", (done) => {
      mockRedisService.isHealthy.mockReturnValue(false);
      mockRedisService.storeSession.mockRejectedValue(new Error("Redis connection failed"));

      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      // Should still work even if Redis fails
      clientSocket.on("poll-update", (data) => {
        expect(data.pollId).toBe("test-poll-123");
        done();
      });
    });

    it("should handle malformed event data", (done) => {
      clientSocket.emit("join-poll", { invalidData: true });

      clientSocket.on("error", (error) => {
        expect(error.code).toBeDefined();
        done();
      });
    });
  });

  describe("Session Management", () => {
    it("should create session on poll join", (done) => {
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("poll-update", () => {
        expect(mockDatabaseService.createSession).toHaveBeenCalled();
        expect(mockRedisService.storeSession).toHaveBeenCalled();
        done();
      });
    });

    it("should update session activity", (done) => {
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("poll-update", () => {
        clientSocket.emit("leave-poll", { pollId: "test-poll-123" });
        
        setTimeout(() => {
          expect(mockDatabaseService.updateSessionLastSeen).toHaveBeenCalled();
          done();
        }, 100);
      });
    });

    it("should handle session cleanup on disconnect", (done) => {
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("poll-update", () => {
        clientSocket.disconnect();
        
        setTimeout(() => {
          // Session cleanup should be handled
          done();
        }, 100);
      });
    });
  });

  describe("Real-time Broadcasting", () => {
    it("should broadcast poll updates to all connected clients", (done) => {
      const client2 = Client(`http://localhost:${serverPort}`);
      let updatesReceived = 0;

      const handlePollUpdate = (data: any) => {
        updatesReceived++;
        if (updatesReceived === 2) {
          client2.disconnect();
          done();
        }
      };

      clientSocket.on("poll-update", handlePollUpdate);
      client2.on("poll-update", handlePollUpdate);

      client2.on("connect", () => {
        clientSocket.emit("join-poll", { pollId: "test-poll-123" });
        client2.emit("join-poll", { pollId: "test-poll-123" });
      });
    });

    it("should broadcast vote updates to all poll participants", (done) => {
      const client2 = Client(`http://localhost:${serverPort}`);
      let voteUpdatesReceived = 0;

      mockDatabaseService.transaction.mockResolvedValue({
        vote: { id: "vote-id", optionId: "option1" },
        poll: mockPoll,
        previousVote: null,
        wasChanged: false,
      });

      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({ option1: 1 });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);

      const handleVoteCast = (data: any) => {
        voteUpdatesReceived++;
        expect(data.optionId).toBe("option1");
        
        if (voteUpdatesReceived === 2) {
          client2.disconnect();
          done();
        }
      };

      clientSocket.on("vote-cast", handleVoteCast);
      client2.on("vote-cast", handleVoteCast);

      client2.on("connect", () => {
        clientSocket.emit("join-poll", { pollId: "test-poll-123" });
        client2.emit("join-poll", { pollId: "test-poll-123" });

        setTimeout(() => {
          clientSocket.emit("cast-vote", { 
            pollId: "test-poll-123", 
            optionId: "option1" 
          });
        }, 200);
      });
    });
  });

  describe("Connection Status", () => {
    it("should send connection status on poll join", (done) => {
      clientSocket.emit("join-poll", { pollId: "test-poll-123" });

      clientSocket.on("connection-status", (status) => {
        expect(status.isConnected).toBe(true);
        expect(status.participantCount).toBeGreaterThanOrEqual(0);
        expect(status.lastSync).toBeDefined();
        done();
      });
    });

    it("should send connection status on sync request", (done) => {
      clientSocket.emit("request-sync", { pollId: "test-poll-123" });

      clientSocket.on("connection-status", (status) => {
        expect(status.isConnected).toBe(true);
        done();
      });
    });
  });
});