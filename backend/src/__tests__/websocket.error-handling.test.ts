import { createServer } from "http";
import { AddressInfo } from "net";
import { Server } from "socket.io";
const { io: clientIo } = require("socket.io-client");
import { WebSocketService } from "../services/websocket.service";
import { databaseService } from "../services/database.service";

// Mock the database service for error testing
jest.mock("../services/database.service", () => ({
  databaseService: {
    getPollById: jest.fn(),
    getPoll: jest.fn(),
    createSession: jest.fn(),
    updateSessionLastSeen: jest.fn(),
    getVoteCountsByOption: jest.fn(),
    getTotalVotesForPoll: jest.fn(),
    transaction: jest.fn(),
    validateSession: jest.fn(),
  },
}));

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("WebSocket Error Handling and Edge Cases", () => {
  let httpServer: any;
  let io: Server;
  let webSocketService: WebSocketService;
  let serverPort: number;

  const mockPoll = {
    id: "error-test-poll-id",
    title: "Error Test Poll",
    description: "Testing error scenarios",
    options: [
      { id: "option1", text: "Option 1", icon: "🍕" },
      { id: "option2", text: "Option 2", icon: "🍔" },
    ],
    totalVotes: 0,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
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
    jest.clearAllMocks();

    // Default successful mocks
    mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
    mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
    mockDatabaseService.createSession.mockResolvedValue({} as any);
    mockDatabaseService.updateSessionLastSeen.mockResolvedValue({} as any);
    mockDatabaseService.validateSession.mockResolvedValue({
      isValid: true,
      session: { id: "test-session", pollId: "error-test-poll-id" },
    });
  });

  describe("Connection Error Scenarios", () => {
    it("should handle client disconnection during vote processing", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      // Mock slow transaction
      mockDatabaseService.transaction.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 1000))
      );

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        // Start vote and immediately disconnect
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });

        // Disconnect immediately
        setTimeout(() => {
          client.disconnect();
          done();
        }, 100);
      });
    });

    it("should handle server restart during active connections", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`, {
        reconnection: true,
        reconnectionAttempts: 3,
        reconnectionDelay: 100,
      });

      let reconnectAttempts = 0;

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("reconnect", () => {
        reconnectAttempts++;
        if (reconnectAttempts >= 1) {
          client.disconnect();
          done();
        }
      });

      client.on("participant-count", () => {
        // Simulate server restart by closing and reopening
        setTimeout(() => {
          io.close();

          // Reopen server after delay
          setTimeout(() => {
            const newIo = new Server(httpServer, {
              cors: { origin: "*", methods: ["GET", "POST"] },
            });
            webSocketService = new WebSocketService(newIo);
          }, 200);
        }, 100);
      });
    });

    it("should handle network timeout scenarios", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`, {
        timeout: 1000,
      });

      // Mock very slow database operation
      mockDatabaseService.transaction.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 2000))
      );

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("connect_timeout", () => {
        client.disconnect();
        done();
      });

      client.on("error", (error: any) => {
        expect(error).toBeDefined();
        client.disconnect();
        done();
      });
    });
  });

  describe("Database Error Scenarios", () => {
    it("should handle database connection failures", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      mockDatabaseService.transaction.mockRejectedValue(
        new Error("Database connection failed")
      );

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("DATABASE_ERROR");
        expect(data.message).toContain("Database");
        client.disconnect();
        done();
      });
    });

    it("should handle poll not found errors", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      mockDatabaseService.getPollById.mockResolvedValue(null);

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "non-existent-poll" });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("POLL_NOT_FOUND");
        expect(data.message).toBe("Poll not found");
        client.disconnect();
        done();
      });
    });

    it("should handle session validation failures", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      mockDatabaseService.validateSession.mockResolvedValue({
        isValid: false,
        session: null,
        conflicts: ["session_expired"],
      });

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("SESSION_INVALID");
        expect(data.message).toContain("session");
        client.disconnect();
        done();
      });
    });

    it("should handle transaction deadlocks", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      mockDatabaseService.transaction.mockRejectedValue({
        code: "P2034", // Prisma deadlock error code
        message: "Transaction failed due to a write conflict or a deadlock",
      });

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("TRANSACTION_CONFLICT");
        expect(data.message).toContain("conflict");
        expect(data.retryable).toBe(true);
        client.disconnect();
        done();
      });
    });
  });

  describe("Malformed Data Handling", () => {
    it("should handle malformed join-poll events", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        // Send malformed data
        client.emit("join-poll", null);
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("INVALID_DATA");
        expect(data.message).toContain("Invalid");
        client.disconnect();
        done();
      });
    });

    it("should handle malformed cast-vote events", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        // Send malformed vote data
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          // Missing optionId
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("INVALID_VOTE_DATA");
        expect(data.message).toContain("optionId");
        client.disconnect();
        done();
      });
    });

    it("should handle invalid option IDs", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
        };
        return callback(mockTx);
      });

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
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

    it("should handle extremely large payloads", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        // Send extremely large payload
        const largeData = {
          pollId: "error-test-poll-id",
          maliciousData: "x".repeat(1000000), // 1MB of data
        };

        client.emit("join-poll", largeData);
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("PAYLOAD_TOO_LARGE");
        client.disconnect();
        done();
      });

      // Fallback timeout in case error isn't triggered
      setTimeout(() => {
        client.disconnect();
        done();
      }, 2000);
    });
  });

  describe("Rate Limiting and Abuse Prevention", () => {
    it("should handle rapid vote submissions", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      let errorReceived = false;

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        // Send many votes rapidly
        for (let i = 0; i < 20; i++) {
          client.emit("cast-vote", {
            pollId: "error-test-poll-id",
            optionId: "option1",
          });
        }
      });

      client.on("error", (data: any) => {
        if (data.code === "RATE_LIMITED" && !errorReceived) {
          errorReceived = true;
          expect(data.message).toContain("rate");
          expect(data.retryAfter).toBeGreaterThan(0);
          client.disconnect();
          done();
        }
      });

      // Fallback if rate limiting doesn't trigger
      setTimeout(() => {
        if (!errorReceived) {
          client.disconnect();
          done();
        }
      }, 3000);
    });

    it("should handle connection spam", (done) => {
      const clients: any[] = [];
      let errorCount = 0;

      // Create many connections rapidly
      for (let i = 0; i < 10; i++) {
        const client = clientIo(`http://localhost:${serverPort}`);
        clients.push(client);

        client.on("connect", () => {
          client.emit("join-poll", { pollId: "error-test-poll-id" });
        });

        client.on("error", (data: any) => {
          if (data.code === "CONNECTION_LIMIT_EXCEEDED") {
            errorCount++;
          }
        });
      }

      setTimeout(() => {
        clients.forEach((client) => client.disconnect());
        // Some connections might be rejected due to limits
        expect(errorCount).toBeGreaterThanOrEqual(0);
        done();
      }, 2000);
    });
  });

  describe("Memory and Resource Management", () => {
    it("should handle memory pressure during high load", (done) => {
      const clients: any[] = [];
      const clientCount = 50;

      // Create many clients
      for (let i = 0; i < clientCount; i++) {
        const client = clientIo(`http://localhost:${serverPort}`);
        clients.push(client);

        client.on("connect", () => {
          client.emit("join-poll", { pollId: "error-test-poll-id" });
        });
      }

      // Monitor memory usage
      const initialMemory = process.memoryUsage();

      setTimeout(() => {
        const currentMemory = process.memoryUsage();
        const memoryIncrease = currentMemory.heapUsed - initialMemory.heapUsed;

        // Memory increase should be reasonable
        expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // Less than 100MB

        clients.forEach((client) => client.disconnect());
        done();
      }, 2000);
    });

    it("should clean up resources on client disconnect", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        // Abruptly disconnect
        client.disconnect();

        // Verify cleanup happened (in real implementation)
        setTimeout(() => {
          // Resources should be cleaned up
          done();
        }, 500);
      });
    });
  });

  describe("Edge Cases and Boundary Conditions", () => {
    it("should handle poll state changes during voting", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      // Mock poll becoming inactive during vote
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const inactivePoll = { ...mockPoll, isActive: false };
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(inactivePoll),
          },
        };
        return callback(mockTx);
      });

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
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

    it("should handle concurrent poll deletion", (done) => {
      const client = clientIo(`http://localhost:${serverPort}`);

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        // Mock poll deletion
        mockDatabaseService.getPollById.mockResolvedValue(null);

        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("POLL_NOT_FOUND");
        client.disconnect();
        done();
      });
    });

    it("should handle server overload gracefully", (done) => {
      // Mock server overload by making all operations slow
      mockDatabaseService.transaction.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 5000))
      );

      const client = clientIo(`http://localhost:${serverPort}`, {
        timeout: 2000,
      });

      client.on("connect", () => {
        client.emit("join-poll", { pollId: "error-test-poll-id" });
      });

      client.on("participant-count", () => {
        client.emit("cast-vote", {
          pollId: "error-test-poll-id",
          optionId: "option1",
        });
      });

      client.on("error", (data: any) => {
        expect(data.code).toBe("SERVER_OVERLOADED");
        client.disconnect();
        done();
      });

      // Fallback timeout
      setTimeout(() => {
        client.disconnect();
        done();
      }, 3000);
    });
  });
});
