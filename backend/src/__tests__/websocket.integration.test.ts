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
    createSession: jest.fn(),
    updateSessionLastSeen: jest.fn(),
  },
}));

// Mock uuid
jest.mock("uuid", () => ({
  v4: jest.fn(() => "integration-test-session-id"),
}));

const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("WebSocket Integration Tests", () => {
  let httpServer: any;
  let io: Server;
  let webSocketService: WebSocketService;
  let serverPort: number;

  const mockPoll = {
    id: "integration-poll-id",
    title: "Integration Test Poll",
    description: "Testing WebSocket integration",
    options: [
      { id: "option1", text: "Pizza", icon: "🍕", votes: 0, percentage: 0 },
      { id: "option2", text: "Burger", icon: "🍔", votes: 0, percentage: 0 },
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
    mockDatabaseService.getPollById.mockResolvedValue(mockPoll);
    mockDatabaseService.createSession.mockResolvedValue({} as any);
    mockDatabaseService.updateSessionLastSeen.mockResolvedValue({} as any);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should handle multiple clients joining the same poll", (done) => {
    const client1 = clientIo(`http://localhost:${serverPort}`);
    const client2 = clientIo(`http://localhost:${serverPort}`);

    let client1Connected = false;
    let client2Connected = false;
    let participantUpdatesReceived = 0;

    const checkCompletion = () => {
      if (
        client1Connected &&
        client2Connected &&
        participantUpdatesReceived >= 2
      ) {
        client1.disconnect();
        client2.disconnect();
        done();
      }
    };

    client1.on("connect", () => {
      client1.emit("join-poll", { pollId: "integration-poll-id" });
    });

    client2.on("connect", () => {
      client2.emit("join-poll", { pollId: "integration-poll-id" });
    });

    client1.on("participant-count", (data: any) => {
      expect(data.pollId).toBe("integration-poll-id");
      client1Connected = true;
      participantUpdatesReceived++;
      checkCompletion();
    });

    client2.on("participant-count", (data: any) => {
      expect(data.pollId).toBe("integration-poll-id");
      client2Connected = true;
      participantUpdatesReceived++;
      checkCompletion();
    });
  });

  it("should handle client disconnection gracefully", (done) => {
    const client = clientIo(`http://localhost:${serverPort}`);

    client.on("connect", () => {
      client.emit("join-poll", { pollId: "integration-poll-id" });
    });

    client.on("participant-count", (data: any) => {
      expect(data.participantCount).toBe(1);
      // Disconnect and verify cleanup happens
      client.disconnect();

      // Give some time for cleanup to process
      setTimeout(() => {
        const count = webSocketService.getConnectedParticipants(
          "integration-poll-id"
        );
        expect(count).toBe(0);
        done();
      }, 100);
    });
  });

  it("should handle sync requests correctly", (done) => {
    const client = clientIo(`http://localhost:${serverPort}`);

    client.on("connect", () => {
      client.emit("request-sync", { pollId: "integration-poll-id" });
    });

    client.on("poll-update", (data: any) => {
      expect(data.pollId).toBe("integration-poll-id");
      expect(data.title).toBe("Integration Test Poll");
      expect(data.options).toHaveLength(2);
      client.disconnect();
      done();
    });
  });

  it("should handle errors gracefully", (done) => {
    mockDatabaseService.getPollById.mockResolvedValue(null);

    const client = clientIo(`http://localhost:${serverPort}`);

    client.on("connect", () => {
      client.emit("join-poll", { pollId: "non-existent-poll" });
    });

    client.on("error", (data: any) => {
      expect(data.code).toBe("NOT_FOUND");
      expect(data.message).toBe("Poll not found");
      client.disconnect();
      done();
    });
  });

  it("should provide correct participant count through public methods", (done) => {
    const client = clientIo(`http://localhost:${serverPort}`);

    client.on("connect", () => {
      client.emit("join-poll", { pollId: "integration-poll-id" });
    });

    client.on("participant-count", () => {
      // Check the public method returns correct count
      const count = webSocketService.getConnectedParticipants(
        "integration-poll-id"
      );
      expect(count).toBe(1);

      const sessions = webSocketService.getAllConnectedSessions();
      expect(sessions.size).toBeGreaterThan(0);

      client.disconnect();
      done();
    });
  });
});
