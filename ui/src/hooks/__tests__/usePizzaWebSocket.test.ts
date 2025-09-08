import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { usePizzaWebSocket } from "../usePizzaWebSocket";
import { websocketService } from "../../services/websocketService";

// Mock the WebSocket service
vi.mock("../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    requestSync: vi.fn(),
    setEventListeners: vi.fn(),
    isConnected: vi.fn(),
    getConnectionState: vi.fn(),
  },
}));

const mockWebSocketService = websocketService as any;

describe("usePizzaWebSocket", () => {
  const mockPollUpdateData = {
    pollId: "pizza-poll-2024",
    title: "Pizza Poll",
    options: [
      {
        id: "yes",
        text: "Yes",
        icon: "thumbs-up",
        votes: 10,
        percentage: 67,
      },
      {
        id: "no",
        text: "No",
        icon: "thumbs-down",
        votes: 5,
        percentage: 33,
      },
    ],
    totalVotes: 15,
    isActive: true,
    updatedAt: "2024-01-01T12:00:00Z",
  };

  const mockVoteUpdateData = {
    pollId: "pizza-poll-2024",
    optionId: "yes",
    sessionId: "session-456",
    totalVotes: 16,
    options: [
      {
        id: "yes",
        text: "Yes",
        icon: "thumbs-up",
        votes: 11,
        percentage: 69,
      },
      {
        id: "no",
        text: "No",
        icon: "thumbs-down",
        votes: 5,
        percentage: 31,
      },
    ],
    timestamp: "2024-01-01T12:01:00Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockWebSocketService.isConnected.mockReturnValue(false);
    mockWebSocketService.getConnectionState.mockReturnValue("disconnected");
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    expect(result.current.connectionState).toBe("disconnected");
    expect(result.current.isConnected).toBe(false);
    expect(result.current.isConnecting).toBe(false);
    expect(result.current.isReconnecting).toBe(false);
    expect(result.current.isInPoll).toBe(false);
    expect(result.current.participantCount).toBe(0);
    expect(result.current.lastSync).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.reconnectAttempts).toBe(0);
  });

  it("should auto-connect on mount when enabled", () => {
    renderHook(() => usePizzaWebSocket({ autoConnect: true }));

    expect(mockWebSocketService.connect).toHaveBeenCalled();
  });

  it("should set up event listeners", () => {
    renderHook(() => usePizzaWebSocket());

    expect(mockWebSocketService.setEventListeners).toHaveBeenCalledWith(
      expect.objectContaining({
        onPollUpdate: expect.any(Function),
        onVoteCast: expect.any(Function),
        onParticipantCount: expect.any(Function),
        onConnectionStatus: expect.any(Function),
        onError: expect.any(Function),
        onConnect: expect.any(Function),
        onDisconnect: expect.any(Function),
        onReconnect: expect.any(Function),
        onReconnectError: expect.any(Function),
      })
    );
  });

  it("should handle poll updates", () => {
    const onPollUpdate = vi.fn();
    const { result } = renderHook(() => usePizzaWebSocket({ onPollUpdate }));

    // Get the event listeners that were set
    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];

    act(() => {
      setEventListenersCall.onPollUpdate(mockPollUpdateData);
    });

    expect(onPollUpdate).toHaveBeenCalledWith(mockPollUpdateData);
    expect(result.current.lastUpdate).toBeInstanceOf(Date);
    expect(result.current.lastSync).toBeInstanceOf(Date);
  });

  it("should handle vote updates", () => {
    const onVoteUpdate = vi.fn();
    const { result } = renderHook(() => usePizzaWebSocket({ onVoteUpdate }));

    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];

    act(() => {
      setEventListenersCall.onVoteCast(mockVoteUpdateData);
    });

    expect(onVoteUpdate).toHaveBeenCalledWith(mockVoteUpdateData);
    expect(result.current.lastUpdate).toBeInstanceOf(Date);
  });

  it("should handle participant count updates", () => {
    const onParticipantCountChange = vi.fn();
    const { result } = renderHook(() =>
      usePizzaWebSocket({ onParticipantCountChange })
    );

    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];

    act(() => {
      setEventListenersCall.onParticipantCount({
        pollId: "pizza-poll-2024",
        participantCount: 5,
        timestamp: "2024-01-01T12:00:00Z",
      });
    });

    expect(result.current.participantCount).toBe(5);
    expect(onParticipantCountChange).toHaveBeenCalledWith(5);
  });

  it("should handle connection state changes", () => {
    const onConnectionChange = vi.fn();
    const { result } = renderHook(() =>
      usePizzaWebSocket({ onConnectionChange })
    );

    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];

    act(() => {
      setEventListenersCall.onConnect();
    });

    expect(result.current.connectionState).toBe("connected");
    expect(result.current.isConnected).toBe(true);
    expect(result.current.reconnectAttempts).toBe(0);
    expect(result.current.error).toBeNull();
    expect(onConnectionChange).toHaveBeenCalledWith("connected");
  });

  it("should handle disconnection", () => {
    const onConnectionChange = vi.fn();
    const onError = vi.fn();
    const { result } = renderHook(() =>
      usePizzaWebSocket({ onConnectionChange, onError })
    );

    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];

    act(() => {
      setEventListenersCall.onDisconnect("transport error");
    });

    expect(result.current.connectionState).toBe("disconnected");
    expect(result.current.isConnected).toBe(false);
    expect(result.current.error).toContain("Connection lost");
    expect(onConnectionChange).toHaveBeenCalledWith("disconnected");
    expect(onError).toHaveBeenCalled();
  });

  it("should handle WebSocket errors", () => {
    const onError = vi.fn();
    const { result } = renderHook(() => usePizzaWebSocket({ onError }));

    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];
    const mockError = {
      code: "CONNECTION_ERROR",
      message: "WebSocket connection failed",
      timestamp: "2024-01-01T12:00:00Z",
    };

    act(() => {
      setEventListenersCall.onError(mockError);
    });

    expect(result.current.error).toBe("WebSocket connection failed");
    expect(onError).toHaveBeenCalledWith(mockError);
  });

  it("should connect and disconnect manually", () => {
    const { result } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    act(() => {
      result.current.connect();
    });

    expect(mockWebSocketService.connect).toHaveBeenCalled();
    expect(result.current.connectionState).toBe("connecting");

    act(() => {
      result.current.disconnect();
    });

    expect(mockWebSocketService.disconnect).toHaveBeenCalled();
    expect(result.current.connectionState).toBe("disconnected");
  });

  it("should join and leave poll", async () => {
    mockWebSocketService.joinPoll.mockResolvedValue(undefined);
    mockWebSocketService.leavePoll.mockResolvedValue(undefined);

    const { result } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    // Simulate connected state
    act(() => {
      const setEventListenersCall =
        mockWebSocketService.setEventListeners.mock.calls[0][0];
      setEventListenersCall.onConnect();
    });

    let joinResult;
    await act(async () => {
      joinResult = await result.current.joinPoll();
    });

    expect(joinResult).toBe(true);
    expect(mockWebSocketService.joinPoll).toHaveBeenCalledWith(
      "pizza-poll-2024"
    );
    expect(result.current.isInPoll).toBe(true);

    let leaveResult;
    await act(async () => {
      leaveResult = await result.current.leavePoll();
    });

    expect(leaveResult).toBe(true);
    expect(mockWebSocketService.leavePoll).toHaveBeenCalled();
    expect(result.current.isInPoll).toBe(false);
  });

  it("should handle join poll failure", async () => {
    const joinError = new Error("Failed to join poll");
    mockWebSocketService.joinPoll.mockRejectedValue(joinError);

    const onError = vi.fn();
    const { result } = renderHook(() =>
      usePizzaWebSocket({ onError, autoConnect: false })
    );

    // Simulate connected state
    act(() => {
      const setEventListenersCall =
        mockWebSocketService.setEventListeners.mock.calls[0][0];
      setEventListenersCall.onConnect();
    });

    let joinResult;
    await act(async () => {
      joinResult = await result.current.joinPoll();
    });

    expect(joinResult).toBe(false);
    expect(result.current.error).toBe("Failed to join poll");
    expect(onError).toHaveBeenCalledWith("Failed to join poll");
  });

  it("should request sync when connected and in poll", () => {
    const { result } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    // Simulate connected state and joined poll
    act(() => {
      const setEventListenersCall =
        mockWebSocketService.setEventListeners.mock.calls[0][0];
      setEventListenersCall.onConnect();
    });

    // Manually set in poll state (normally done by joinPoll)
    act(() => {
      result.current.joinPoll();
    });

    act(() => {
      result.current.requestSync();
    });

    expect(mockWebSocketService.requestSync).toHaveBeenCalled();
  });

  it("should provide connection info", () => {
    const { result } = renderHook(() => usePizzaWebSocket());

    const connectionInfo = result.current.getConnectionInfo();

    expect(connectionInfo).toEqual({
      state: "disconnected",
      participantCount: 0,
      lastSync: null,
      error: null,
    });
  });

  it("should clear errors", () => {
    const { result } = renderHook(() => usePizzaWebSocket());

    // Simulate an error
    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0][0];
    act(() => {
      setEventListenersCall.onError({
        code: "TEST_ERROR",
        message: "Test error",
        timestamp: "2024-01-01T12:00:00Z",
      });
    });

    expect(result.current.error).toBe("Test error");

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });
});
