import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { useVoting } from "../useVoting";
import { apiService } from "../../services/apiService";
import { useSessionManagement } from "../useSessionManagement";

// Mock the dependencies
vi.mock("../../services/apiService", () => ({
  apiService: {
    submitVote: vi.fn(),
  },
}));

vi.mock("../useSessionManagement", () => ({
  useSessionManagement: vi.fn(),
}));

const mockApiService = apiService as any;
const mockUseSessionManagement = useSessionManagement as any;

describe("useVoting", () => {
  const mockVoteResponse = {
    success: true,
    data: {
      vote: {
        id: "vote-123",
        pollId: "pizza-poll-2024",
        sessionId: "session-456",
        optionId: "yes",
        votedAt: "2024-01-01T12:00:00Z",
      },
      poll: {
        id: "pizza-poll-2024",
        title: "Pizza Poll",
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
        totalVotes: 16,
        isActive: true,
      },
      totalVotes: 16,
      activeParticipants: 8,
      session: {
        id: "session-456",
        pollId: "pizza-poll-2024",
        connectedAt: "2024-01-01T11:00:00Z",
        lastSeen: "2024-01-01T12:00:00Z",
      },
    },
    message: "Vote submitted successfully",
  };

  const mockSessionManagement = {
    validateSessionForVoting: vi.fn(),
    refreshSession: vi.fn(),
    error: null,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseSessionManagement.mockReturnValue(mockSessionManagement as any);
    mockSessionManagement.validateSessionForVoting.mockResolvedValue({
      isValid: true,
      sessionId: "session-456",
      shouldRetry: false,
    });
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() => useVoting());

    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.submittingOption).toBeNull();
    expect(result.current.error).toBeNull();
    expect(result.current.rateLimitInfo.isRateLimited).toBe(false);
    expect(result.current.lastSubmission).toBeNull();
    expect(result.current.canVote()).toBe(true);
    expect(result.current.isVotingDisabled()).toBe(false);
  });

  it("should submit vote successfully", async () => {
    mockApiService.submitVote.mockResolvedValue(mockVoteResponse);

    const onVoteSuccess = vi.fn();
    const { result } = renderHook(() => useVoting({ onVoteSuccess }));

    let submissionResult;
    await act(async () => {
      submissionResult = await result.current.submitVote("yes");
    });

    expect(submissionResult).toEqual({
      success: true,
      vote: mockVoteResponse.data.vote,
      poll: mockVoteResponse.data.poll,
      conflictResolution: undefined,
    });

    expect(result.current.isSubmitting).toBe(false);
    expect(result.current.submittingOption).toBeNull();
    expect(result.current.error).toBeNull();
    expect(onVoteSuccess).toHaveBeenCalledWith(submissionResult);
  });

  it("should handle vote submission errors", async () => {
    const mockError = {
      success: false,
      error: {
        message: "Vote submission failed",
        statusCode: 500,
      },
    };

    mockApiService.submitVote.mockRejectedValue(mockError);

    const onVoteError = vi.fn();
    const { result } = renderHook(() => useVoting({ onVoteError }));

    let submissionResult;
    await act(async () => {
      submissionResult = await result.current.submitVote("yes");
    });

    expect(submissionResult).toEqual({
      success: false,
      error: mockError,
    });

    expect(result.current.error).toEqual(mockError);
    expect(result.current.isSubmitting).toBe(false);
    expect(onVoteError).toHaveBeenCalledWith(mockError);
  });

  it("should handle rate limiting", async () => {
    const rateLimitError = {
      success: false,
      error: {
        message: "Too many requests",
        statusCode: 429,
        retryAfter: 5,
      },
    };

    mockApiService.submitVote.mockRejectedValue(rateLimitError);

    const onRateLimit = vi.fn();
    const { result } = renderHook(() => useVoting({ onRateLimit }));

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.rateLimitInfo.isRateLimited).toBe(true);
    expect(result.current.rateLimitInfo.retryAfter).toBe(5);
    expect(result.current.canVote()).toBe(false);
    expect(result.current.isVotingDisabled()).toBe(true);
    expect(onRateLimit).toHaveBeenCalled();
  });

  it("should handle session validation failure", async () => {
    mockSessionManagement.validateSessionForVoting.mockResolvedValue({
      isValid: false,
      sessionId: null,
      shouldRetry: true,
    });

    mockApiService.submitVote.mockResolvedValue(mockVoteResponse);

    const { result } = renderHook(() => useVoting());

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(mockSessionManagement.refreshSession).toHaveBeenCalled();
    expect(mockApiService.submitVote).toHaveBeenCalled();
  });

  it("should handle conflict resolution", async () => {
    const responseWithConflict = {
      ...mockVoteResponse,
      data: {
        ...mockVoteResponse.data,
        conflictResolution: {
          previousVote: {
            optionId: "no",
            votedAt: "2024-01-01T11:30:00Z",
          },
          newVote: {
            optionId: "yes",
            votedAt: "2024-01-01T12:00:00Z",
          },
          conflictType: "vote_change",
          resolved: true,
        },
      },
    };

    mockApiService.submitVote.mockResolvedValue(responseWithConflict);

    const onConflictResolution = vi.fn();
    const { result } = renderHook(() => useVoting({ onConflictResolution }));

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(onConflictResolution).toHaveBeenCalledWith(
      responseWithConflict.data.conflictResolution
    );
  });

  it("should prevent concurrent submissions", async () => {
    mockApiService.submitVote.mockImplementation(
      () =>
        new Promise((resolve) =>
          setTimeout(() => resolve(mockVoteResponse), 100)
        )
    );

    const { result } = renderHook(() => useVoting());

    // Start first submission
    const firstSubmission = act(async () => {
      return result.current.submitVote("yes");
    });

    // Try second submission while first is in progress
    let secondSubmissionResult;
    await act(async () => {
      secondSubmissionResult = await result.current.submitVote("no");
    });

    // Second submission should be rejected
    expect(secondSubmissionResult).toEqual({
      success: false,
      error: expect.objectContaining({
        error: expect.objectContaining({
          message: "Vote submission already in progress",
        }),
      }),
    });

    // Wait for first submission to complete
    await firstSubmission;
  });

  it("should retry on server errors", async () => {
    const serverError = {
      success: false,
      error: {
        message: "Internal server error",
        statusCode: 500,
      },
    };

    // Fail first attempt, succeed on second
    mockApiService.submitVote
      .mockRejectedValueOnce(serverError)
      .mockResolvedValueOnce(mockVoteResponse);

    const { result } = renderHook(() => useVoting({ retryAttempts: 1 }));

    let submissionResult;
    await act(async () => {
      submissionResult = await result.current.submitVote("yes");
    });

    expect(submissionResult?.success).toBe(true);
    expect(mockApiService.submitVote).toHaveBeenCalledTimes(2);
  });

  it("should clear error and rate limit states", async () => {
    const serverError = {
      success: false,
      error: {
        message: "Test error",
        statusCode: 500,
      },
    };

    const rateLimitError = {
      success: false,
      error: {
        message: "Too many requests",
        statusCode: 429,
        retryAfter: 5,
      },
    };

    mockApiService.submitVote.mockRejectedValueOnce(serverError);

    const { result } = renderHook(() => useVoting({ retryAttempts: 0 }));

    // Trigger an error state
    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.error).not.toBeNull();

    // Clear error
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();

    // Test rate limit clearing
    mockApiService.submitVote.mockRejectedValueOnce(rateLimitError);

    await act(async () => {
      await result.current.submitVote("yes");
    });

    expect(result.current.rateLimitInfo.isRateLimited).toBe(true);

    // Clear rate limit
    act(() => {
      result.current.clearRateLimit();
    });

    expect(result.current.rateLimitInfo.isRateLimited).toBe(false);
  });
});
