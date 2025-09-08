import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { useConcurrentVoting } from "../useConcurrentVoting";
import { apiService } from "../../services/apiService";

// Mock the API service
vi.mock("../../services/apiService", () => ({
  apiService: {
    submitVote: vi.fn(),
    getSessionId: vi.fn(),
    refreshSession: vi.fn(),
    validateSession: vi.fn(),
    isSessionValid: vi.fn(),
  },
}));

// Mock the session management hook
const mockValidateSessionForVoting = vi.fn();
const mockRefreshSession = vi.fn();

vi.mock("../useSessionManagement", () => ({
  useSessionManagement: vi.fn(() => ({
    validateSessionForVoting: mockValidateSessionForVoting,
    refreshSession: mockRefreshSession,
    error: null,
  })),
}));

describe("useConcurrentVoting", () => {
  const mockApiService = apiService as any;

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock session validation
    mockValidateSessionForVoting.mockResolvedValue({
      isValid: true,
      sessionId: "session-123",
      shouldRetry: false,
    });

    mockApiService.submitVote.mockResolvedValue({
      success: true,
      data: {
        vote: {
          id: "vote-1",
          pollId: "pizza-poll-2024",
          sessionId: "session-1",
          optionId: "yes",
          votedAt: "2024-01-01T00:00:00Z",
        },
        poll: {
          id: "pizza-poll-2024",
          title: "Pizza Poll",
          options: [
            {
              id: "yes",
              text: "Yes",
              icon: "thumbs-up",
              votes: 1,
              percentage: 100,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 1,
          isActive: true,
        },
        totalVotes: 1,
        activeParticipants: 1,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() => useConcurrentVoting());

    expect(result.current.state).toEqual({
      isSubmitting: false,
      submittingOption: null,
      conflictInfo: null,
      error: null,
    });
    expect(result.current.isVotingDisabled).toBe(false);
  });

  it("should handle successful vote submission", async () => {
    const onVoteSuccess = vi.fn();
    const { result } = renderHook(() => useConcurrentVoting({ onVoteSuccess }));

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(mockApiService.submitVote).toHaveBeenCalledWith("yes");
    expect(onVoteSuccess).toHaveBeenCalledWith("yes", expect.any(Object));
    expect(result.current.state.isSubmitting).toBe(false);
    expect(result.current.state.error).toBeNull();
  });

  it("should handle vote conflict resolution", async () => {
    const onConflictResolved = vi.fn();
    mockApiService.submitVote.mockResolvedValue({
      success: true,
      data: {
        vote: { id: "vote-1", optionId: "yes" },
        poll: { id: "pizza-poll-2024", totalVotes: 1 },
        conflictResolution: {
          previousVote: { optionId: "no", votedAt: "2024-01-01T00:00:00Z" },
          newVote: { optionId: "yes", votedAt: "2024-01-01T00:01:00Z" },
          conflictType: "vote_change",
          resolved: true,
        },
      },
    });

    const { result } = renderHook(() =>
      useConcurrentVoting({ onConflictResolved })
    );

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.state.conflictInfo).toEqual({
      detected: true,
      message: 'Your vote was changed from "no" to "yes".',
      type: "vote_change",
    });
    expect(onConflictResolved).toHaveBeenCalled();
  });

  it("should handle concurrent voting conflicts", async () => {
    mockApiService.submitVote.mockRejectedValue({
      success: false,
      error: {
        message: "Concurrent voting conflict",
        statusCode: 409,
      },
    });

    const { result } = renderHook(() => useConcurrentVoting({ maxRetries: 0 }));

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.state.conflictInfo).toEqual({
      detected: true,
      message: "Concurrent voting detected. Please try again.",
      type: "concurrent_conflict",
    });
    expect(result.current.state.isSubmitting).toBe(false);
  });

  it("should handle rate limiting errors", async () => {
    mockApiService.submitVote.mockRejectedValue({
      success: false,
      error: {
        message: "Too many requests",
        statusCode: 429,
        retryAfter: 60,
      },
    });

    const { result } = renderHook(() => useConcurrentVoting());

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.state.error).toBe("Too many requests");
    expect(result.current.state.isSubmitting).toBe(false);
  });

  it("should prevent rapid successive votes", async () => {
    const { result } = renderHook(() => useConcurrentVoting());

    await act(async () => {
      // Submit two votes rapidly
      result.current.submitVote("yes");
      result.current.submitVote("yes");
    });

    // Should only call API once
    expect(mockApiService.submitVote).toHaveBeenCalledTimes(1);
  });

  it("should prevent submission when already submitting", async () => {
    const { result } = renderHook(() => useConcurrentVoting());

    // Start first submission
    act(() => {
      result.current.submitVote("yes");
    });

    expect(result.current.state.isSubmitting).toBe(true);

    // Try to submit again while first is in progress
    await act(async () => {
      await result.current.submitVote("no");
    });

    // Should only call API once
    expect(mockApiService.submitVote).toHaveBeenCalledTimes(1);
  });

  it("should handle server errors", async () => {
    mockApiService.submitVote.mockRejectedValue({
      success: false,
      error: {
        message: "Internal server error",
        statusCode: 500,
      },
    });

    const { result } = renderHook(() => useConcurrentVoting({ maxRetries: 0 }));

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.state.error).toBe(
      "Server error. Please try again later."
    );
    expect(result.current.state.isSubmitting).toBe(false);
  });

  it("should clear conflict info", () => {
    const { result } = renderHook(() => useConcurrentVoting());

    // Set conflict info
    act(() => {
      result.current.state.conflictInfo = {
        detected: true,
        message: "Test conflict",
        type: "test",
      };
    });

    // Clear conflict info
    act(() => {
      result.current.clearConflictInfo();
    });

    expect(result.current.state.conflictInfo).toBeNull();
  });

  it("should clear error", () => {
    const { result } = renderHook(() => useConcurrentVoting());

    // Set error
    act(() => {
      result.current.state.error = "Test error";
    });

    // Clear error
    act(() => {
      result.current.clearError();
    });

    expect(result.current.state.error).toBeNull();
  });

  it("should handle session and vote conflicts", async () => {
    mockApiService.submitVote.mockResolvedValue({
      success: true,
      data: {
        vote: { id: "vote-1", optionId: "yes" },
        poll: { id: "pizza-poll-2024", totalVotes: 1 },
        conflictResolution: {
          previousVote: { optionId: "no", votedAt: "2024-01-01T00:00:00Z" },
          newVote: { optionId: "yes", votedAt: "2024-01-01T00:01:00Z" },
          conflictType: "session_and_vote_conflict",
          resolved: true,
        },
      },
    });

    const { result } = renderHook(() => useConcurrentVoting());

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.state.conflictInfo).toEqual({
      detected: true,
      message:
        'Session and vote conflicts resolved. Your vote was changed to "yes".',
      type: "session_and_vote_conflict",
    });
  });
});
