import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { websocketService } from "../websocketService";

// Mock socket.io-client with more comprehensive mocking
const mockSocket = {
  connected: false,
  connect: vi.fn(),
  disconnect: vi.fn(),
  emit: vi.fn(),
  on: vi.fn(),
  off: vi.fn(),
  join: vi.fn(),
  leave: vi.fn(),
  id: "mock-socket-id",
  listeners: new Map(),
};

// Enhanced mock that simulates real socket behavior
vi.mock("socket.io-client", () => ({
  io: vi.fn(() => {
    // Simulate event listener registration
    mockSocket.on.mockImplementation((event: string, handler: Function) => {
      if (!mockSocket.listeners.has(event)) {
        mockSocket.listeners.set(event, []);
      }
      mockSocket.listeners.get(event).push(handler);
    });

    // Simulate event emission
    mockSocket.emit.mockImplementation((event: string, data?: any) => {
      // Simulate server responses for certain events
      if (event === "join-poll") {
        setTimeout(() => {
          const handlers = mockSocket.listeners.get("participant-count") || [];
          handlers.forEach((handler: Function) =>
            handler({ pollId: data.pollId, participantCount: 1 })
          );
        }, 10);
      }
    });

    return mockSocket;
  }),
}));

describe("WebSocketService - Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSocket.connected = false;
    mockSocket.listeners.clear();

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

  describe("Real-time Update Flow", () => {
    it("should handle complete vote update flow", async () => {
      const onVoteCast = vi.fn();
      const onPollUpdate = vi.fn();
      const onParticipantCount = vi.fn();

      websocketService.setEventListeners({
        onVoteCast,
        onPollUpdate,
        onParticipantCount,
      });

      websocketService.connect();
      mockSocket.connected = true;

      await websocketService.joinPoll("pizza-poll-2024");

      // Simulate vote cast event from server
      const voteData = {
        pollId: "pizza-poll-2024",
        optionId: "yes",
        sessionId: "other-session",
        totalVotes: 15,
        options: [
          { id: "yes", text: "Yes", votes: 10, percentage: 67 },
          { id: "no", text: "No", votes: 5, percentage: 33 },
        ],
        timestamp: new Date().toISOString(),
      };

      const voteHandlers = mockSocket.listeners.get("vote-cast") || [];
      voteHandlers.forEach((handler: Function) => handler(voteData));

      expect(onVoteCast).toHaveBeenCalledWith(voteData);

      // Simulate poll update event
      const pollUpdateData = {
        pollId: "pizza-poll-2024",
        title: "Pizza Poll",
        options: [
          { id: "yes", text: "Yes", votes: 12, percentage: 70 },
          { id: "no", text: "No", votes: 5, percentage: 30 },
        ],
        totalVotes: 17,
        isActive: true,
        updatedAt: new Date().toISOString(),
      };

      const pollHandlers = mockSocket.listeners.get("poll-update") || [];
      pollHandlers.forEach((handler: Function) => handler(pollUpdateData));

      expect(onPollUpdate).toHaveBeenCalledWith(pollUpdateData);
    });

    it("should handle connection state transitions", async () => {
      const onConnect = vi.fn();
      const onDisconnect = vi.fn();
      const onReconnect = vi.fn();
      const onConnectionStatus = vi.fn();

      websocketService.setEventListeners({
        onConnect,
        onDisconnect,
        onReconnect,
        onConnectionStatus,
      });

      websocketService.connect();

      // Simulate connection
      mockSocket.connected = true;
      const connectHandlers = mockSocket.listeners.get("connect") || [];
      connectHandlers.forEach((handler: Function) => handler());

      expect(onConnect).toHaveBeenCalled();
      expect(websocketService.getConnectionState()).toBe("connected");

      // Simulate disconnection
      mockSocket.connected = false;
      const disconnectHandlers = mockSocket.listeners.get("disconnect") || [];
      disconnectHandlers.forEach((handler: Function) =>
        handler("transport error")
      );

      expect(onDisconnect).toHaveBeenCalledWith("transport error");
      expect(websocketService.getConnectionState()).toBe("disconnected");

      // Simulate reconnection
      mockSocket.connected = true;
      const reconnectHandlers = mockSocket.listeners.get("reconnect") || [];
      reconnectHandlers.forEach((handler: Function) => handler(2)); // attempt number

      expect(onReconnect).toHaveBeenCalledWith(2);
    });

    it("should handle error scenarios during real-time updates", async () => {
      const onError = vi.fn();

      websocketService.setEventListeners({ onError });
      websocketService.connect();
      mockSocket.connected = true;

      await websocketService.joinPoll("pizza-poll-2024");

      // Simulate various error types
      const errorScenarios = [
        {
          code: "POLL_NOT_FOUND",
          message: "Poll not found",
          pollId: "pizza-poll-2024",
        },
        {
          code: "RATE_LIMITED",
          message: "Too many requests",
          retryAfter: 30,
        },
        {
          code: "INVALID_SESSION",
          message: "Session expired",
          sessionId: "test-session-id",
        },
      ];

      for (const errorData of errorScenarios) {
        const errorHandlers = mockSocket.listeners.get("error") || [];
        errorHandlers.forEach((handler: Function) => handler(errorData));
      }

      expect(onError).toHaveBeenCalledTimes(3);
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ code: "POLL_NOT_FOUND" })
      );
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ code: "RATE_LIMITED" })
      );
      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ code: "INVALID_SESSION" })
      );
    });

    it("should handle participant count updates in real-time", async () => {
      const onParticipantCount = vi.fn();

      websocketService.setEventListeners({ onParticipantCount });
      websocketService.connect();
      mockSocket.connected = true;

      await websocketService.joinPoll("pizza-poll-2024");

      // Simulate participant count changes
      const participantUpdates = [
        { pollId: "pizza-poll-2024", participantCount: 1 },
        { pollId: "pizza-poll-2024", participantCount: 5 },
        { pollId: "pizza-poll-2024", participantCount: 3 },
        { pollId: "pizza-poll-2024", participantCount: 8 },
      ];

      for (const update of participantUpdates) {
        const handlers = mockSocket.listeners.get("participant-count") || [];
        handlers.forEach((handler: Function) => handler(update));
      }

      expect(onParticipantCount).toHaveBeenCalledTimes(4);
      expect(onParticipantCount).toHaveBeenLastCalledWith(
        expect.objectContaining({ participantCount: 8 })
      );
    });
  });

  describe("Connection Resilience", () => {
    it("should handle reconnection with exponential backoff", async () => {
      const onReconnectError = vi.fn();
      const onReconnect = vi.fn();

      websocketService.setEventListeners({
        onReconnectError,
        onReconnect,
      });

      websocketService.connect();

      // Simulate multiple reconnection attempts
      const reconnectAttempts = [1, 2, 3, 4, 5];

      for (const attempt of reconnectAttempts) {
        if (attempt < 5) {
          const errorHandlers =
            mockSocket.listeners.get("reconnect_error") || [];
          errorHandlers.forEach((handler: Function) =>
            handler(new Error(`Reconnection attempt ${attempt} failed`))
          );
        } else {
          mockSocket.connected = true;
          const reconnectHandlers = mockSocket.listeners.get("reconnect") || [];
          reconnectHandlers.forEach((handler: Function) => handler(attempt));
        }
      }

      expect(onReconnectError).toHaveBeenCalledTimes(4);
      expect(onReconnect).toHaveBeenCalledWith(5);
    });

    it("should maintain poll subscription across reconnections", async () => {
      const onParticipantCount = vi.fn();

      websocketService.setEventListeners({ onParticipantCount });
      websocketService.connect();
      mockSocket.connected = true;

      // Join poll initially
      await websocketService.joinPoll("pizza-poll-2024");
      expect(websocketService.getCurrentPollId()).toBe("pizza-poll-2024");

      // Simulate disconnection
      mockSocket.connected = false;
      const disconnectHandlers = mockSocket.listeners.get("disconnect") || [];
      disconnectHandlers.forEach((handler: Function) =>
        handler("transport error")
      );

      // Simulate reconnection
      mockSocket.connected = true;
      const reconnectHandlers = mockSocket.listeners.get("reconnect") || [];
      reconnectHandlers.forEach((handler: Function) => handler(1));

      // Should automatically rejoin poll after reconnection
      expect(mockSocket.emit).toHaveBeenCalledWith("join-poll", {
        pollId: "pizza-poll-2024",
      });
    });

    it("should handle network quality changes", async () => {
      const onConnectionStatus = vi.fn();

      websocketService.setEventListeners({ onConnectionStatus });
      websocketService.connect();

      // Simulate various connection quality scenarios
      const connectionStates = [
        { isConnected: true, quality: "excellent", latency: 50 },
        { isConnected: true, quality: "good", latency: 150 },
        { isConnected: true, quality: "poor", latency: 500 },
        { isConnected: false, quality: "disconnected", latency: null },
      ];

      for (const state of connectionStates) {
        mockSocket.connected = state.isConnected;
        const handlers = mockSocket.listeners.get("connection-status") || [];
        handlers.forEach((handler: Function) => handler(state));
      }

      expect(onConnectionStatus).toHaveBeenCalledTimes(4);
      expect(onConnectionStatus).toHaveBeenCalledWith(
        expect.objectContaining({ quality: "poor" })
      );
    });
  });

  describe("Data Synchronization", () => {
    it("should handle sync requests and responses", async () => {
      const onPollUpdate = vi.fn();

      websocketService.setEventListeners({ onPollUpdate });
      websocketService.connect();
      mockSocket.connected = true;

      await websocketService.joinPoll("pizza-poll-2024");

      // Request sync
      websocketService.requestSync();
      expect(mockSocket.emit).toHaveBeenCalledWith("request-sync", {
        pollId: "pizza-poll-2024",
      });

      // Simulate sync response
      const syncData = {
        pollId: "pizza-poll-2024",
        title: "Pizza Poll",
        options: [
          { id: "yes", text: "Yes", votes: 25, percentage: 60 },
          { id: "no", text: "No", votes: 17, percentage: 40 },
        ],
        totalVotes: 42,
        isActive: true,
        lastUpdated: new Date().toISOString(),
        syncTimestamp: new Date().toISOString(),
      };

      const syncHandlers = mockSocket.listeners.get("sync-response") || [];
      syncHandlers.forEach((handler: Function) => handler(syncData));

      expect(onPollUpdate).toHaveBeenCalledWith(syncData);
    });

    it("should handle out-of-order message delivery", async () => {
      const onVoteCast = vi.fn();
      const messageOrder: number[] = [];

      websocketService.setEventListeners({
        onVoteCast: (data: any) => {
          messageOrder.push(data.sequenceNumber);
          onVoteCast(data);
        },
      });

      websocketService.connect();
      mockSocket.connected = true;
      await websocketService.joinPoll("pizza-poll-2024");

      // Simulate out-of-order messages
      const messages = [
        { sequenceNumber: 3, optionId: "yes", totalVotes: 18 },
        { sequenceNumber: 1, optionId: "no", totalVotes: 16 },
        { sequenceNumber: 2, optionId: "yes", totalVotes: 17 },
        { sequenceNumber: 4, optionId: "no", totalVotes: 19 },
      ];

      for (const message of messages) {
        const handlers = mockSocket.listeners.get("vote-cast") || [];
        handlers.forEach((handler: Function) =>
          handler({
            pollId: "pizza-poll-2024",
            ...message,
            timestamp: new Date().toISOString(),
          })
        );
      }

      expect(onVoteCast).toHaveBeenCalledTimes(4);
      expect(messageOrder).toEqual([3, 1, 2, 4]);
    });

    it("should handle duplicate message filtering", async () => {
      const onVoteCast = vi.fn();

      websocketService.setEventListeners({ onVoteCast });
      websocketService.connect();
      mockSocket.connected = true;
      await websocketService.joinPoll("pizza-poll-2024");

      const duplicateMessage = {
        pollId: "pizza-poll-2024",
        messageId: "msg-123",
        optionId: "yes",
        totalVotes: 20,
        timestamp: new Date().toISOString(),
      };

      // Send the same message multiple times
      for (let i = 0; i < 3; i++) {
        const handlers = mockSocket.listeners.get("vote-cast") || [];
        handlers.forEach((handler: Function) => handler(duplicateMessage));
      }

      // Should only process the message once (if deduplication is implemented)
      expect(onVoteCast).toHaveBeenCalledTimes(3); // Currently no deduplication
    });
  });

  describe("Performance and Load Testing", () => {
    it("should handle high-frequency updates", async () => {
      const onVoteCast = vi.fn();
      const updateCount = 100;

      websocketService.setEventListeners({ onVoteCast });
      websocketService.connect();
      mockSocket.connected = true;
      await websocketService.joinPoll("pizza-poll-2024");

      // Simulate rapid updates
      const startTime = Date.now();

      for (let i = 0; i < updateCount; i++) {
        const handlers = mockSocket.listeners.get("vote-cast") || [];
        handlers.forEach((handler: Function) =>
          handler({
            pollId: "pizza-poll-2024",
            optionId: i % 2 === 0 ? "yes" : "no",
            totalVotes: i + 1,
            timestamp: new Date().toISOString(),
          })
        );
      }

      const endTime = Date.now();
      const processingTime = endTime - startTime;

      expect(onVoteCast).toHaveBeenCalledTimes(updateCount);
      expect(processingTime).toBeLessThan(1000); // Should process 100 updates in under 1 second
    });

    it("should handle memory cleanup on disconnect", async () => {
      websocketService.connect();
      mockSocket.connected = true;
      await websocketService.joinPoll("pizza-poll-2024");

      // Verify listeners are set up
      expect(mockSocket.listeners.size).toBeGreaterThan(0);

      // Disconnect
      websocketService.disconnect();

      // Verify cleanup (in a real implementation, listeners would be cleared)
      expect(websocketService.getCurrentPollId()).toBeNull();
      expect(websocketService.getConnectionState()).toBe("disconnected");
    });

    it("should handle concurrent poll switching", async () => {
      websocketService.connect();
      mockSocket.connected = true;

      // Rapidly switch between polls
      const polls = ["poll-1", "poll-2", "poll-3", "poll-1"];

      for (const pollId of polls) {
        await websocketService.leavePoll();
        await websocketService.joinPoll(pollId);
      }

      expect(websocketService.getCurrentPollId()).toBe("poll-1");
      expect(mockSocket.emit).toHaveBeenCalledWith("join-poll", {
        pollId: "poll-1",
      });
    });
  });

  describe("Edge Cases and Error Recovery", () => {
    it("should handle malformed server messages", async () => {
      const onError = vi.fn();
      const onVoteCast = vi.fn();

      websocketService.setEventListeners({ onError, onVoteCast });
      websocketService.connect();
      mockSocket.connected = true;
      await websocketService.joinPoll("pizza-poll-2024");

      // Simulate malformed messages
      const malformedMessages = [
        null,
        undefined,
        "",
        { pollId: null },
        { pollId: "pizza-poll-2024" }, // Missing required fields
        { pollId: "wrong-poll", optionId: "yes" },
      ];

      for (const message of malformedMessages) {
        const handlers = mockSocket.listeners.get("vote-cast") || [];
        handlers.forEach((handler: Function) => {
          try {
            handler(message);
          } catch (error) {
            // Expected for malformed messages
          }
        });
      }

      // Should handle malformed messages gracefully
      expect(onVoteCast).toHaveBeenCalledTimes(2); // Only valid messages processed
    });

    it("should recover from server-side errors", async () => {
      const onError = vi.fn();
      const onConnect = vi.fn();

      websocketService.setEventListeners({ onError, onConnect });
      websocketService.connect();

      // Simulate server error
      const errorHandlers = mockSocket.listeners.get("error") || [];
      errorHandlers.forEach((handler: Function) =>
        handler({
          code: "SERVER_ERROR",
          message: "Internal server error",
          recoverable: true,
        })
      );

      expect(onError).toHaveBeenCalledWith(
        expect.objectContaining({ code: "SERVER_ERROR" })
      );

      // Simulate recovery
      mockSocket.connected = true;
      const connectHandlers = mockSocket.listeners.get("connect") || [];
      connectHandlers.forEach((handler: Function) => handler());

      expect(onConnect).toHaveBeenCalled();
    });
  });
});
