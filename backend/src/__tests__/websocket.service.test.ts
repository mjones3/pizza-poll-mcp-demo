import { Server } from "socket.io";
import { createServer } from "http";
import { AddressInfo } from "net";
const { io: clientIo } = require("socket.io-client");
import { WebSocketService } from "../services/websocket.service";
import { databaseService } from "../services/database.service";

// Mock the database service
jest.mock("../services/database.service", () => ({
  databaseService: {
    getPollById: jest.fn(),
    createSession: jest.fn(),
    updateSessionLastSeen: jest.fn(),
  },
}));

// Mock uuid
jest.mock("uuid", () => ({
  v4: jest.fn(() => "mock-uuid-123"),
}));

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("WebSocketService", () => {
  let httpServer: any;
  let io: Server;
  let webSocketService: WebSocketService;
  let clientSocket: any;
  let serverPort: number;

  const mockPoll = {
    id: "test-poll-id",
    title: "Test Poll",
    description: "Test Description",
    options: [
      { id: "option1", text: "Option 1", icon: "🍕", votes: 5, percentage: 50 },
      { id: "option2", text: "Option 2", icon: "🍔", votes: 5, percentage: 50 },
    ],
    totalVotes: 10,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach((done) => {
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
      clientSocket = clientIo(`http://localhost:${serverPort}`);

      clientSocket.on("connect", done);
    });
  });

  afterEach(() => {
    io.close();
    clientSocket.disconnect();
    httpServer.close();
    jest.clearAllMocks();
  });

  describe("Connection Handling", () => {
    it("should handle client connection", (done) => {
      // Connection is already established in beforeEach
      expect(clientSocket.connected).toBe(true);
      done();
    });

    it("should handle client disconnection", (done) => {
      clientSocket.on("disconnect", () => {
        done();
      });

      clientSocket.disconnect();
    });
  });

  describe("Join Poll Event", () => {
    beforeEach(() => {
      mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
      mockDatabaseService.createSession.mockResolvedValue({} as any);
    });

    it("should successfully join an active poll", (done) => {
      clientSocket.on("poll-update", (data: any) => {
        expect(data.pollId).toBe("test-poll-id");
        expect(data.title).toBe("Test Poll");
        expect(data.isActive).toBe(true);
        done();
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-id" });
    });

    it("should receive connection status after joining poll", (done) => {
      clientSocket.on("connection-status", (data: any) => {
        expect(data.isConnected).toBe(true);
        expect(data.participantCount).toBe(1);
        expect(data.lastSync).toBeDefined();
        done();
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-id" });
    });

    it("should receive participant count update", (done) => {
      clientSocket.on("participant-count", (data: any) => {
        expect(data.pollId).toBe("test-poll-id");
        expect(data.participantCount).toBe(1);
        expect(data.timestamp).toBeDefined();
        done();
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-id" });
    });

    it("should handle joining non-existent poll", (done) => {
      mockDatabaseService.getPollById.mockResolvedValue(null);

      clientSocket.on("error", (data: any) => {
        expect(data.code).toBe("NOT_FOUND");
        expect(data.message).toBe("Poll not found");
        done();
      });

      clientSocket.emit("join-poll", { pollId: "non-existent-poll" });
    });

    it("should handle joining inactive poll", (done) => {
      const inactivePoll = { ...mockPoll, isActive: false };
      mockDatabaseService.getPollById.mockResolvedValue(inactivePoll);

      clientSocket.on("error", (data: any) => {
        expect(data.code).toBe("POLL_INACTIVE");
        expect(data.message).toBe("Poll is not active");
        done();
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-id" });
    });
  });

  describe("Leave Poll Event", () => {
    beforeEach(() => {
      mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
      mockDatabaseService.createSession.mockResolvedValue({} as any);
      mockDatabaseService.updateSessionLastSeen.mockResolvedValue({} as any);
    });

    it("should successfully leave a poll", (done) => {
      // First join a poll
      clientSocket.emit("join-poll", { pollId: "test-poll-id" });

      // Wait a bit then leave
      setTimeout(() => {
        clientSocket.emit("leave-poll", { pollId: "test-poll-id" });

        // Verify session last seen was updated
        setTimeout(() => {
          expect(mockDatabaseService.updateSessionLastSeen).toHaveBeenCalled();
          done();
        }, 100);
      }, 100);
    });
  });

  describe("Sync Request Event", () => {
    beforeEach(() => {
      mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
    });

    it("should handle sync request for existing poll", (done) => {
      clientSocket.on("poll-update", (data: any) => {
        expect(data.pollId).toBe("test-poll-id");
        expect(data.title).toBe("Test Poll");
        done();
      });

      clientSocket.emit("request-sync", { pollId: "test-poll-id" });
    });

    it("should handle sync request for non-existent poll", (done) => {
      mockDatabaseService.getPollById.mockResolvedValue(null);

      clientSocket.on("error", (data: any) => {
        expect(data.code).toBe("NOT_FOUND");
        expect(data.message).toBe("Poll not found");
        done();
      });

      clientSocket.emit("request-sync", { pollId: "non-existent-poll" });
    });
  });

  describe("Error Handling", () => {
    it("should handle database errors gracefully", (done) => {
      mockDatabaseService.getPollById.mockRejectedValue(
        new Error("Database error")
      );

      clientSocket.on("error", (data: any) => {
        expect(data.code).toBe("INTERNAL_ERROR");
        expect(data.message).toBe("Failed to join poll");
        done();
      });

      clientSocket.emit("join-poll", { pollId: "test-poll-id" });
    });
  });

  describe("Public Methods", () => {
    beforeEach(() => {
      mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
    });

    it("should get connected participants count", () => {
      const count = webSocketService.getConnectedParticipants("test-poll-id");
      expect(count).toBe(0); // No participants initially
    });

    it("should get all connected sessions", () => {
      const sessions = webSocketService.getAllConnectedSessions();
      expect(sessions).toBeInstanceOf(Map);
    });

    it("should broadcast poll update", async () => {
      // This is harder to test without multiple clients, but we can verify it doesn't throw
      await expect(
        webSocketService.broadcastPollUpdate("test-poll-id")
      ).resolves.not.toThrow();
    });
  });

  describe("Cleanup", () => {
    it("should cleanup resources", async () => {
      mockDatabaseService.updateSessionLastSeen.mockResolvedValue({} as any);

      await expect(webSocketService.cleanup()).resolves.not.toThrow();
      expect(webSocketService.getAllConnectedSessions().size).toBe(0);
    });
  });
});
