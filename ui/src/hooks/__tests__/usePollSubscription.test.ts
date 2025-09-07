import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { usePollSubscription } from "../usePollSubscription";
import { websocketService } from "../../services/websocketService";

// Mock the websocket service
vi.mock("../../services/websocketService", () => ({
  websocketService: {
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    requestSync: vi.fn(),
    isConnected: true,
  },
}));

// Mock the stores
vi.mock("../../stores/pollStore", () => ({
  usePollStore: vi.fn(() => ({
    poll: null,
    loading: false,
    error: null,
  })),
}));

vi.mock("../../stores/connectionStore", () => ({
  useConnectionStore: vi.fn(() => ({
    participantCount: 0,
    lastSync: new Date(),
  })),
}));

// Mock the useWebSocket hook
vi.mock("../useWebSocket", () => ({
  useWebSocket: vi.fn(() => ({
    isConnected: true,
  })),
}));

describe("usePollSubscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should join poll when pollId is provided and connected", () => {
    const mockJoinPoll = vi.mocked(websocketService.joinPoll);
    const pollId = "test-poll-123";

    renderHook(() => usePollSubscription(pollId));

    expect(mockJoinPoll).toHaveBeenCalledWith(pollId);
  });

  it("should not join poll when pollId is null", () => {
    const mockJoinPoll = vi.mocked(websocketService.joinPoll);

    renderHook(() => usePollSubscription(null));

    expect(mockJoinPoll).not.toHaveBeenCalled();
  });

  it("should provide joinPoll function", () => {
    const { result } = renderHook(() => usePollSubscription(null));

    expect(typeof result.current.joinPoll).toBe("function");
  });

  it("should provide leavePoll function", () => {
    const { result } = renderHook(() => usePollSubscription(null));

    expect(typeof result.current.leavePoll).toBe("function");
  });

  it("should provide requestSync function", () => {
    const { result } = renderHook(() => usePollSubscription(null));

    expect(typeof result.current.requestSync).toBe("function");
  });

  it("should call leavePoll when leaving current poll", () => {
    const mockLeavePoll = vi.mocked(websocketService.leavePoll);
    const pollId = "test-poll-123";

    const { result } = renderHook(() => usePollSubscription(pollId));

    act(() => {
      result.current.leavePoll();
    });

    expect(mockLeavePoll).toHaveBeenCalledWith(pollId);
  });

  it("should call requestSync when requesting sync", () => {
    const mockRequestSync = vi.mocked(websocketService.requestSync);
    const pollId = "test-poll-123";

    const { result } = renderHook(() => usePollSubscription(pollId));

    act(() => {
      result.current.requestSync();
    });

    expect(mockRequestSync).toHaveBeenCalledWith(pollId);
  });
});
