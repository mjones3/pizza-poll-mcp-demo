import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { usePizzaPoll } from "../usePizzaPoll";
import { useVoting } from "../useVoting";
import { usePizzaWebSocket } from "../usePizzaWebSocket";

// Mock the services
vi.mock("../../services/apiService", () => ({
  apiService: {
    getPollData: vi.fn(),
    getMyVote: vi.fn(),
    submitVote: vi.fn(),
  },
}));

vi.mock("../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    requestSync: vi.fn(),
    setEventListeners: vi.fn(),
    isConnected: vi.fn().mockReturnValue(false),
    getConnectionState: vi.fn().mockReturnValue("disconnected"),
  },
}));

vi.mock("../useSessionManagement", () => ({
  useSessionManagement: vi.fn().mockReturnValue({
    validateSessionForVoting: vi.fn().mockResolvedValue({
      isValid: true,
      sessionId: "test-session",
      shouldRetry: false,
    }),
    refreshSession: vi.fn(),
    error: null,
  }),
}));

describe("Hooks Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should initialize all hooks without errors", () => {
    const { result: pollResult } = renderHook(() =>
      usePizzaPoll({ autoLoad: false })
    );

    const { result: votingResult } = renderHook(() => useVoting());

    const { result: wsResult } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    // All hooks should initialize successfully
    expect(pollResult.current).toBeDefined();
    expect(votingResult.current).toBeDefined();
    expect(wsResult.current).toBeDefined();

    // Check initial states
    expect(pollResult.current.pollData).toBeNull();
    expect(pollResult.current.isLoading).toBe(false);
    expect(pollResult.current.error).toBeNull();

    expect(votingResult.current.isSubmitting).toBe(false);
    expect(votingResult.current.error).toBeNull();
    expect(votingResult.current.canVote()).toBe(true);

    expect(wsResult.current.connectionState).toBe("disconnected");
    expect(wsResult.current.isConnected).toBe(false);
    expect(wsResult.current.error).toBeNull();
  });

  it("should provide utility functions", () => {
    const { result: pollResult } = renderHook(() =>
      usePizzaPoll({ autoLoad: false })
    );

    const { result: votingResult } = renderHook(() => useVoting());

    const { result: wsResult } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    // Poll utilities
    expect(typeof pollResult.current.loadPollData).toBe("function");
    expect(typeof pollResult.current.loadUserVote).toBe("function");
    expect(typeof pollResult.current.refresh).toBe("function");
    expect(typeof pollResult.current.clearError).toBe("function");
    expect(typeof pollResult.current.getOptionData).toBe("function");
    expect(typeof pollResult.current.getTotalVotes).toBe("function");
    expect(typeof pollResult.current.getVotePercentage).toBe("function");

    // Voting utilities
    expect(typeof votingResult.current.submitVote).toBe("function");
    expect(typeof votingResult.current.clearError).toBe("function");
    expect(typeof votingResult.current.clearRateLimit).toBe("function");
    expect(typeof votingResult.current.canVote).toBe("function");
    expect(typeof votingResult.current.isVotingDisabled).toBe("function");

    // WebSocket utilities
    expect(typeof wsResult.current.connect).toBe("function");
    expect(typeof wsResult.current.disconnect).toBe("function");
    expect(typeof wsResult.current.joinPoll).toBe("function");
    expect(typeof wsResult.current.leavePoll).toBe("function");
    expect(typeof wsResult.current.requestSync).toBe("function");
    expect(typeof wsResult.current.clearError).toBe("function");
    expect(typeof wsResult.current.getConnectionInfo).toBe("function");
  });

  it("should handle error clearing across hooks", () => {
    const { result: pollResult } = renderHook(() =>
      usePizzaPoll({ autoLoad: false })
    );

    const { result: votingResult } = renderHook(() => useVoting());

    const { result: wsResult } = renderHook(() =>
      usePizzaWebSocket({ autoConnect: false })
    );

    // All hooks should have clearError functions
    act(() => {
      pollResult.current.clearError();
      votingResult.current.clearError();
      wsResult.current.clearError();
    });

    // Should not throw errors
    expect(pollResult.current.error).toBeNull();
    expect(votingResult.current.error).toBeNull();
    expect(wsResult.current.error).toBeNull();
  });

  it("should provide consistent poll ID handling", () => {
    const customPollId = "custom-poll-123";

    const { result: pollResult } = renderHook(() =>
      usePizzaPoll({ pollId: customPollId, autoLoad: false })
    );

    const { result: votingResult } = renderHook(() =>
      useVoting({ pollId: customPollId })
    );

    const { result: wsResult } = renderHook(() =>
      usePizzaWebSocket({ pollId: customPollId, autoConnect: false })
    );

    // All hooks should be initialized without errors
    expect(pollResult.current).toBeDefined();
    expect(votingResult.current).toBeDefined();
    expect(wsResult.current).toBeDefined();
  });
});
