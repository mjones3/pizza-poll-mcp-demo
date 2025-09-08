import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useWebSocketConnection } from "../useWebSocketConnection";
import { websocketService } from "../../services/websocketService";

// Mock the websocket service
vi.mock("../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    requestSync: vi.fn(),
    setEventListeners: vi.fn(),
    getConnectionState: vi.fn(() => "disconnected"),
    getCurrentPollId: vi.fn(() => null),
    isConnected: vi.fn(() => false),
  },
}));

describe("useWebSocketConnection", () => {
  const mockWebSocketService = websocketService as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockWebSocketService.getConnectionState.mockReturnValue("disconnected");
    mockWebSocketService.isConnected.mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it("should initialize with default values", () => {
    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    expect(result.current.connectionState).toBe("disconnected");
    expect(result.current.isConnected).toBe(false);
    expect(result.current.participantCount).toBe(0);
    expect(result.current.lastSync).toBeNull();
    expect(result.current.reconnectAttempts).toBe(0);
    expect(result.current.error).toBeNull();
  });

  it("should auto-connect when autoConnect is true", () => {
    renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: true,
      })
    );

    expect(mockWebSocketService.connect).toHaveBeenCalled();
  });

  it("should not auto-connect when autoConnect is false", () => {
    renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    expect(mockWebSocketService.connect).not.toHaveBeenCalled();
  });

  it("should connect when connect function is called", () => {
    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    act(() => {
      result.current.connect();
    });

    expect(mockWebSocketService.connect).toHaveBeenCalled();
  });

  it("should disconnect when disconnect function is called", () => {
    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    act(() => {
      result.current.disconnect();
    });

    expect(mockWebSocketService.disconnect).toHaveBeenCalled();
  });

  it("should join poll when joinPoll function is called", async () => {
    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    await act(async () => {
      await result.current.joinPoll();
    });

    expect(mockWebSocketService.joinPoll).toHaveBeenCalledWith("test-poll");
  });

  it("should leave poll when leavePoll function is called", async () => {
    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    await act(async () => {
      await result.current.leavePoll();
    });

    expect(mockWebSocketService.leavePoll).toHaveBeenCalled();
  });

  it("should request sync when requestSync function is called", () => {
    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    act(() => {
      result.current.requestSync();
    });

    expect(mockWebSocketService.requestSync).toHaveBeenCalled();
  });

  it("should set event listeners on mount", () => {
    renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    expect(mockWebSocketService.setEventListeners).toHaveBeenCalled();
  });

  it("should handle poll update events", () => {
    const onPollUpdate = vi.fn();

    renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
        onPollUpdate,
      })
    );

    // Get the event listeners that were set
    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0];
    const listeners = setEventListenersCall[0];

    // Simulate a poll update event
    const pollUpdateData = {
      pollId: "test-poll",
      title: "Test Poll",
      options: [],
      totalVotes: 0,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };

    act(() => {
      listeners.onPollUpdate(pollUpdateData);
    });

    expect(onPollUpdate).toHaveBeenCalledWith(pollUpdateData);
  });

  it("should handle vote cast events", () => {
    const onVoteCast = vi.fn();

    renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
        onVoteCast,
      })
    );

    // Get the event listeners that were set
    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0];
    const listeners = setEventListenersCall[0];

    // Simulate a vote cast event
    const voteCastData = {
      pollId: "test-poll",
      optionId: "yes",
      sessionId: "session-123",
      totalVotes: 1,
      options: [],
      timestamp: new Date().toISOString(),
    };

    act(() => {
      listeners.onVoteCast(voteCastData);
    });

    expect(onVoteCast).toHaveBeenCalledWith(voteCastData);
  });

  it("should handle participant count updates", () => {
    const onParticipantCount = vi.fn();

    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
        onParticipantCount,
      })
    );

    // Get the event listeners that were set
    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0];
    const listeners = setEventListenersCall[0];

    // Simulate a participant count update
    const participantData = {
      pollId: "test-poll",
      participantCount: 5,
      timestamp: new Date().toISOString(),
    };

    act(() => {
      listeners.onParticipantCount(participantData);
    });

    expect(onParticipantCount).toHaveBeenCalledWith(participantData);
    expect(result.current.participantCount).toBe(5);
  });

  it("should handle connection errors", () => {
    const onError = vi.fn();

    const { result } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
        onError,
      })
    );

    // Get the event listeners that were set
    const setEventListenersCall =
      mockWebSocketService.setEventListeners.mock.calls[0];
    const listeners = setEventListenersCall[0];

    // Simulate an error
    const errorData = {
      code: "CONNECTION_ERROR",
      message: "Failed to connect",
      timestamp: new Date().toISOString(),
    };

    act(() => {
      listeners.onError(errorData);
    });

    expect(onError).toHaveBeenCalledWith(errorData);
    expect(result.current.error).toBe("Failed to connect");
  });

  it("should cleanup on unmount", () => {
    const { unmount } = renderHook(() =>
      useWebSocketConnection({
        pollId: "test-poll",
        autoConnect: false,
      })
    );

    unmount();

    expect(mockWebSocketService.leavePoll).toHaveBeenCalled();
  });
});
