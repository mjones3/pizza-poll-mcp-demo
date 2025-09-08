import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { websocketService } from "../websocketService";

// Mock socket.io-client
const mockSocket = {
  connected: false,
  connect: vi.fn(),
  disconnect: vi.fn(),
  emit: vi.fn(),
  on: vi.fn(),
  join: vi.fn(),
  leave: vi.fn(),
};

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => mockSocket),
}));

describe("WebSocketService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.connected = false;

    // Mock localStorage
    Object.defineProperty(window, "localStorage", {
      value: {
        getItem: vi.fn(() => "test-session-id"),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      },
      writable: true,
    });
  });

  afterEach(() => {
    websocketService.disconnect();
  });

  describe("Connection Management", () => {
    it("should initialize with disconnected state", () => {
      expect(websocketService.getConnectionState()).toBe("disconnected");
      expect(websocketService.isConnected()).toBe(false);
    });

    it("should connect to WebSocket server", () => {
      websocketService.connect("http://localhost:3001");

      expect(websocketService.getConnectionState()).toBe("connecting");
    });

    it("should disconnect from WebSocket server", () => {
      websocketService.connect();
      websocketService.disconnect();

      expect(websocketService.getConnectionState()).toBe("disconnected");
      expect(websocketService.getCurrentPollId()).toBeNull();
    });

    it("should not connect if already connected", () => {
      // First connect to set up the socket
      websocketService.connect();
      mockSocket.connected = true;

      const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

      // Try to connect again
      websocketService.connect();

      expect(consoleSpy).toHaveBeenCalledWith("🔌 WebSocket already connected");
      consoleSpy.mockRestore();
    });
  });

  describe("Poll Management", () => {
    beforeEach(() => {
      mockSocket.connected = true;
      websocketService.connect();
    });

    it("should join a poll room", async () => {
      const pollId = "test-poll-123";

      await websocketService.joinPoll(pollId);

      expect(mockSocket.emit).toHaveBeenCalledWith("join-poll", { pollId });
      expect(websocketService.getCurrentPollId()).toBe(pollId);
    });

    it("should leave a poll room", async () => {
      const pollId = "test-poll-123";
      await websocketService.joinPoll(pollId);

      await websocketService.leavePoll();

      expect(mockSocket.emit).toHaveBeenCalledWith("leave-poll", { pollId });
      expect(websocketService.getCurrentPollId()).toBeNull();
    });

    it("should throw error when joining poll without connection", async () => {
      mockSocket.connected = false;

      await expect(websocketService.joinPoll("test-poll")).rejects.toThrow(
        "WebSocket not connected"
      );
    });

    it("should request data sync", async () => {
      const pollId = "test-poll-123";
      await websocketService.joinPoll(pollId);

      websocketService.requestSync();

      expect(mockSocket.emit).toHaveBeenCalledWith("request-sync", { pollId });
    });

    it("should warn when requesting sync without connection", () => {
      mockSocket.connected = false;
      const consoleSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      websocketService.requestSync();

      expect(consoleSpy).toHaveBeenCalledWith(
        "⚠️ Cannot request sync: not connected or no active poll"
      );
      consoleSpy.mockRestore();
    });
  });

  describe("Event Listeners", () => {
    it("should set event listeners", () => {
      const listeners = {
        onConnect: vi.fn(),
        onDisconnect: vi.fn(),
        onPollUpdate: vi.fn(),
        onVoteCast: vi.fn(),
        onError: vi.fn(),
      };

      websocketService.setEventListeners(listeners);

      // Event listeners are set internally, we can't directly test them
      // but we can verify the method doesn't throw
      expect(() => websocketService.setEventListeners(listeners)).not.toThrow();
    });
  });

  describe("Connection State", () => {
    it("should return current connection state", () => {
      expect(websocketService.getConnectionState()).toBe("disconnected");
    });

    it("should return current poll ID", () => {
      expect(websocketService.getCurrentPollId()).toBeNull();
    });

    it("should check if connected", () => {
      expect(websocketService.isConnected()).toBe(false);

      // Connect first to initialize the socket
      websocketService.connect();
      mockSocket.connected = true;
      expect(websocketService.isConnected()).toBe(true);
    });
  });
});
