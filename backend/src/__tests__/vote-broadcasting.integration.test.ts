import { createServer } from "http";
import { AddressInfo } from "net";
import { Server } from "socket.io";
const { io: clientIo } = require("socket.io-client");
import { WebSocketService } from "../services/websocket.service";
import { databaseService } from "../services/database.service";

// Mock the database service for integration tests
jest.mock("../services/database.service", () => ({
  databaseService: {
    getPollById: jest.fn(),
    getPoll: jest.fn(),
    createSession: jest.fn(),
    updateSessionLastSeen: jest.fn(),
    getVoteCountsByOption: jest.fn(),
    getTotalVotesForPoll: jest.fn(),
    transaction: jest.fn(),
  },
}));

// Mock uuid
jest.mock("uuid", () => ({
  v4: jest.fn(() => "test-session-id"),
}));

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("Real-time Vote Broadcasting Integration Tests", () => {
  let httpServer: any;
  let io: Server;
  let webSocketService: WebSocketService;
  let serverPort: number;

  const mockPoll = {
    id: "vote-test-poll-id",
    title: "Vote Broadcasting Test Poll",
    description: "Testing real-time vote broadcasting",
    options: [
      { id: "option1", text: "Pizza", icon: "🍕" },
      { id: "option2", text: "Burger", icon: "🍔" },
      { id: "option3", text: "Tacos", icon: "🌮" },
    ],
    totalVotes: 0,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockVote = {
    id: "test-vote-id",
    pollId: "vote-test-poll-id",
    sessionId: "test-session-id",
    optionId: "option1",
    votedAt: new Date(),
  };

  beforeAll((done) => {
    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: "*",
        methods: ["GET", "POST"],
      },
    });

    webSocketService = new WebSocketService(io);

    httpServer.listen(() => {
      serverPort = (httpServer.address() as AddressInfo).port;
      done();
    });
  });

  afterAll(() => {
    io.close();
    httpServer.close();
  });

  beforeEach(() => {
    // Setup default mocks
    mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
    mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
    mockDatabaseService.createSession.mockResolvedValue({} as any);
    mockDatabaseService.updateSessionLastSeen.mockResolvedValue({} as any);
    mockDatabaseService.getVoteCountsByOption.mockResolvedValue({
      option1: 1,
      option2: 0,
      option3: 0,
    });
    mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("Vote Casting via WebSocket", () => {
    it("should broadcast vote updates to all connected clients", (done) => {
      const voter = clientIo(`http://localhost:${serverPort}`);
      const observer = clientIo(`http://localhost:${serverPort}`);

      let voterJoined = false;
      let observerJoined = false;
      let voteBroadcastReceived = false;

      // Mock transaction for vote casting
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
          session: {
            upsert: jest.fn().mockResolvedValue({}),
          },
          vote: {
            findUnique: jest.fn().mockResolvedValue(null), // No existing vote
            upsert: jest.fn().mockResolvedValue(mockVote),
          },
        };
        return callback(mockTx);
      });

      const checkCompletion = () => {
        if (voterJoined && observerJoined && voteBroadcastReceived) {
          voter.disconnect();
          observer.disconnect();
          done();
        }
      };

      // Setup voter client
      voter.on("connect", () => {
        voter.emit("join-poll", { pollId: "vote-test-poll-id" });
      });

      voter.on("participant-count", () => {
        voterJoined = true;
        if (observerJoined) {
          // Cast vote after both clients are connected
          voter.emit("cast-vote", {
            pollId: "vote-test-poll-id",
            optionId: "option1",
          });
        }
      });

      // Setup observer client
      observer.on("connect", () => {
        observer.emit("join-poll", { pollId: "vote-test-poll-id" });
      });

      observer.on("participant-count", () => {
        observerJoined = true;
        if (voterJoined) {
          // Cast vote after both clients are connected
          voter.emit("cast-vote", {
            pollId: "vote-test-poll-id",
            optionId: "option1",
          });
        }
      });

      // Both clients should receive the vote broadcast
      const handleVoteCast = (data: any) => {
        expect(data.pollId).toBe("vote-test-poll-id");
        expect(data.optionId).toBe("option1");
        expect(data.totalVotes).toBe(1);
        expect(data.options).toHaveLength(3);
        expect(data.options[0].votes).toBe(1);
        expect(data.options[0].percentage).toBe(100);
        expect(data.timestamp).toBeDefined();
        voteBroadcastReceived = true;
        checkCompletion();
      };

      voter.on("vote-cast", handleVoteCast);
      observer.on("vote-cast", handleVoteCast);
    });

    it("should handle vote conflicts and broadcast resolution", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      const existingVote = {
        id: "existing-vote-id",
        pollId: "vote-test-poll-id",
        sessionId: "test-session-id",
        optionId: "option2",
        votedAt: new Date(Date.now() - 1000), // 1 second ago
      };

      const newVote = {
        ...mockVote,
        optionId: "option1",
        votedAt: new Date(),
      };

      // Mock transaction for vote conflict
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
          session: {
            upsert: jest.fn().mockResolvedValue({}),
          },
          vote: {
            findUnique: jest.fn().mockResolvedValue(existingVote),
            upsert: jest.fn().mockResolvedValue(newVote),
          },
        };
        return callback(mockTx);
      });

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "vote-test-poll-id" });
      });

      client.on("participant-count", () => {
        // Cast vote that conflicts with existing vote
        client.emit("cast-vote", {
          pollId: "vote-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("vote-cast", (data: any) => {
        expect(data.pollId).toBe("vote-test-poll-id");
        expect(data.optionId).toBe("option1");
        expect(data.conflictResolution).toBeDefined();
        expect(data.conflictResolution.resolved).toBe(true);
        expect(data.conflictResolution.previousVote.optionId).toBe("option2");
        expect(data.conflictResolution.newVote.optionId).toBe("option1");

        client.disconnect();
        done();
      });
    });

    it("should reject votes from clients not connected to the poll", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        // Try to vote without joining the poll first
        client.emit("cast-vote", {
          pollId: "vote-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("FORBIDDEN");
        expect(data.message).toBe("Not connected to this poll");
        client.disconnect();
        done();
      });
    });

    it("should reject votes for inactive polls", (done) => {
      const inactivePoll = { ...mockPoll, isActive: false };
      mockDatabaseService.getPollById.mockResolvedValue(inactivePoll);

      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(inactivePoll),
          },
        };
        return callback(mockTx);
      });

      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "vote-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "vote-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("POLL_INACTIVE");
        expect(data.message).toBe("Poll is not active");
        client.disconnect();
        done();
      });
    });

    it("should reject votes for invalid option IDs", (done) => {
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
        };
        return callback(mockTx);
      });

      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "vote-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "vote-test-poll-id",
          optionId: "invalid-option",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("OPTION_NOT_FOUND");
        expect(data.message).toBe("Invalid option ID");
        client.disconnect();
        done();
      });
    });
  });

  describe("Participant Count Broadcasting", () => {
    it("should update participant count when users vote", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
          session: {
            upsert: jest.fn().mockResolvedValue({}),
          },
          vote: {
            findUnique: jest.fn().mockResolvedValue(null),
            upsert: jest.fn().mockResolvedValue(mockVote),
          },
        };
        return callback(mockTx);
      });

      let participantCountUpdates = 0;

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "vote-test-poll-id" });
      });

      client.on("participant-count", (data: any) => {
        participantCountUpdates++;

        if (participantCountUpdates === 1) {
          // First update from joining
          expect(data.participantCount).toBe(1);
          // Cast a vote
          client.emit("cast-vote", {
            pollId: "vote-test-poll-id",
            optionId: "option1",
          });
        } else if (participantCountUpdates === 2) {
          // Second update from voting
          expect(data.participantCount).toBe(1);
          client.disconnect();
          done();
        }
      });
    });
  });

  describe("External Vote Broadcasting", () => {
    it("should broadcast vote updates when called externally", async () => {
      const client = clientIo(`http://localhost:${serverPort}`);

      return new Promise<void>((resolve) => {
        client.on("connect", () => {
          client.emit("join-poll", { pollId: "vote-test-poll-id" });
        });

        client.on("participant-count", async () => {
          // Call the external broadcast method
          await webSocketService.broadcastVoteUpdate(
            "vote-test-poll-id",
            "option1",
            "external-session-id"
          );
        });

        client.on("vote-cast", (data: any) => {
          expect(data.pollId).toBe("vote-test-poll-id");
          expect(data.optionId).toBe("option1");
          expect(data.sessionId).toBe("external-session-id");
          expect(data.totalVotes).toBe(1);
          client.disconnect();
          resolve();
        });
      });
    });
  });
});
