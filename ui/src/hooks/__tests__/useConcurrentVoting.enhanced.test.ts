import { renderHook, act, waitFor } from "@testing-library/react";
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

describe("useConcurrentVoting - Enhanced Concurrent Scenarios", () => {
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

  describe("Advanced Concurrent Voting Scenarios", () => {
    it("should handle rapid successive vote attempts", async () => {
      const { result } = renderHook(() => useConcurrentVoting());

      // Simulate rapid clicking
      const promises = [];
      for (let i = 0; i < 5; i++) {
        promises.push(
          act(async () => {
            await result.current.submitVote("yes");
          })
        );
      }

      await Promise.all(promises);

      // Should only call API once due to concurrent protection
      expect(mockApiService.submitVote).toHaveBeenCalledTimes(1);
      expect(result.current.state.isSubmitting).toBe(false);
    });

    it("should handle vote option switching during submission", async () => {
      let resolveFirstVote: (value: any) => void;
      const firstVotePromise = new Promise((resolve) => {
        resolveFirstVote = resolve;
      });

      mockApiService.submitVote.mockImplementationOnce(() => firstVotePromise);

      const { result } = renderHook(() => useConcurrentVoting());

      // Start first vote
      act(() => {
        result.current.submitVote("yes");
      });

      expect(result.current.state.isSubmitting).toBe(true);
      expect(result.current.state.submittingOption).toBe("yes");

      // Try to vote for different option while first is in progress
      await act(async () => {
        await result.current.submitVote("no");
      });

      // Second vote should be rejected
      expect(mockApiService.submitVote).toHaveBeenCalledTimes(1);

      // Complete first vote
      act(() => {
        resolveFirstVote({
          success: true,
          data: {
            vote: { id: "vote-1", optionId: "yes" },
            poll: { id: "pizza-poll-2024", totalVotes: 1 },
          },
        });
      });

      await waitFor(() => {
        expect(result.current.state.isSubmitting).toBe(false);
      });
    });

    it("should handle database transaction conflicts", async () => {
      mockApiService.submitVote.mockRejectedValue({
        success: false,
        error: {
          message: "Transaction conflict detected",
          statusCode: 409,
          conflictType: "database_transaction",
        },
      });

      const { result } = renderHook(() =>
        useConcurrentVoting({ maxRetries: 2 })
      );

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(result.current.state.conflictInfo).toEqual({
        detected: true,
        message:
          "Database conflict detected. Your vote may have been processed.",
        type: "database_transaction",
      });
    });

    it("should handle session conflicts during concurrent voting", async () => {
      mockApiService.submitVote.mockResolvedValue({
        success: true,
        data: {
          vote: { id: "vote-1", optionId: "yes" },
          poll: { id: "pizza-poll-2024", totalVotes: 1 },
          conflictResolution: {
            previousVote: null,
            newVote: { optionId: "yes", votedAt: "2024-01-01T00:01:00Z" },
            conflictType: "session_conflict",
            resolved: true,
            sessionConflict: {
              previousSessionId: "old-session",
              newSessionId: "new-session",
              resolved: true,
            },
          },
        },
      });

      const onConflictResolved = vi.fn();
      const { result } = renderHook(() =>
        useConcurrentVoting({ onConflictResolved })
      );

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(result.current.state.conflictInfo).toEqual({
        detected: true,
        message: 'Session conflict resolved. Your vote for "yes" was recorded.',
        type: "session_conflict",
      });
      expect(onConflictResolved).toHaveBeenCalled();
    });

    it("should handle multiple conflict types simultaneously", async () => {
      mockApiService.submitVote.mockResolvedValue({
        success: true,
        data: {
          vote: { id: "vote-1", optionId: "yes" },
          poll: { id: "pizza-poll-2024", totalVotes: 1 },
          conflictResolution: {
            previousVote: { optionId: "no", votedAt: "2024-01-01T00:00:00Z" },
            newVote: { optionId: "yes", votedAt: "2024-01-01T00:01:00Z" },
            conflictType: "multiple_conflicts",
            resolved: true,
            sessionConflict: {
              previousSessionId: "old-session",
              newSessionId: "new-session",
              resolved: true,
            },
            voteConflict: {
              previousOption: "no",
              newOption: "yes",
              resolved: true,
            },
          },
        },
      });

      const { result } = renderHook(() => useConcurrentVoting());

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(result.current.state.conflictInfo).toEqual({
        detected: true,
        message: 'Multiple conflicts resolved. Your final vote is "yes".',
        type: "multiple_conflicts",
      });
    });

    it("should handle retry logic with exponential backoff", async () => {
      let attemptCount = 0;
      mockApiService.submitVote.mockImplementation(() => {
        attemptCount++;
        if (attemptCount < 3) {
          return Promise.reject({
            success: false,
            error: {
              message: "Temporary server error",
              statusCode: 500,
            },
          });
        }
        return Promise.resolve({
          success: true,
          data: {
            vote: { id: "vote-1", optionId: "yes" },
            poll: { id: "pizza-poll-2024", totalVotes: 1 },
          },
        });
      });

      const { result } = renderHook(() =>
        useConcurrentVoting({
          maxRetries: 3,
          retryDelay: 100,
          useExponentialBackoff: true,
        })
      );

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(attemptCount).toBe(3);
      expect(result.current.state.error).toBeNull();
      expect(result.current.state.isSubmitting).toBe(false);
    });

    it("should handle network timeout during concurrent operations", async () => {
      const timeoutError = new Error("Network timeout");
      timeoutError.name = "TimeoutError";

      mockApiService.submitVote.mockRejectedValue({
        success: false,
        error: {
          message: "Request timeout",
          statusCode: 408,
          type: "timeout",
        },
      });

      const { result } = renderHook(() =>
        useConcurrentVoting({ maxRetries: 1 })
      );

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(result.current.state.error).toBe(
        "Request timed out. Please check your connection and try again."
      );
    });

    it("should handle optimistic updates during conflicts", async () => {
      const onOptimisticUpdate = vi.fn();
      const onConflictResolved = vi.fn();

      mockApiService.submitVote.mockResolvedValue({
        success: true,
        data: {
          vote: { id: "vote-1", optionId: "yes" },
          poll: { id: "pizza-poll-2024", totalVotes: 1 },
          conflictResolution: {
            previousVote: { optionId: "no", votedAt: "2024-01-01T00:00:00Z" },
            newVote: { optionId: "yes", votedAt: "2024-01-01T00:01:00Z" },
            conflictType: "optimistic_conflict",
            resolved: true,
            optimisticUpdate: {
              wasOptimistic: true,
              actualResult: "yes",
              expectedResult: "no",
            },
          },
        },
      });

      const { result } = renderHook(() =>
        useConcurrentVoting({
          onOptimisticUpdate,
          onConflictResolved,
          enableOptimisticUpdates: true,
        })
      );

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(result.current.state.conflictInfo).toEqual({
        detected: true,
        message: 'Optimistic update corrected. Your vote is "yes".',
        type: "optimistic_conflict",
      });
      expect(onConflictResolved).toHaveBeenCalled();
    });

    it("should handle vote queue during high concurrency", async () => {
      const voteQueue: string[] = [];
      let processingVote = false;

      mockApiService.submitVote.mockImplementation(async (optionId: string) => {
        if (processingVote) {
          voteQueue.push(optionId);
          throw {
            success: false,
            error: {
              message: "Vote queued for processing",
              statusCode: 202,
              queued: true,
            },
          };
        }

        processingVote = true;
        await new Promise((resolve) => setTimeout(resolve, 50));
        processingVote = false;

        return {
          success: true,
          data: {
            vote: { id: "vote-1", optionId },
            poll: { id: "pizza-poll-2024", totalVotes: 1 },
          },
        };
      });

      const { result } = renderHook(() => useConcurrentVoting());

      // Submit multiple votes rapidly
      const votes = ["yes", "no", "yes"];
      const promises = votes.map((option) =>
        act(async () => {
          await result.current.submitVote(option);
        })
      );

      await Promise.allSettled(promises);

      // Should handle queuing gracefully
      expect(result.current.state.isSubmitting).toBe(false);
    });

    it("should handle partial failure scenarios", async () => {
      mockApiService.submitVote.mockResolvedValue({
        success: true,
        data: {
          vote: { id: "vote-1", optionId: "yes" },
          poll: { id: "pizza-poll-2024", totalVotes: 1 },
          warnings: [
            "Vote recorded but real-time update failed",
            "Participant count may be inaccurate",
          ],
          partialFailure: {
            voteRecorded: true,
            broadcastFailed: true,
            sessionUpdateFailed: false,
          },
        },
      });

      const onWarning = vi.fn();
      const { result } = renderHook(() => useConcurrentVoting({ onWarning }));

      await act(async () => {
        await result.current.submitVote("yes");
      });

      expect(onWarning).toHaveBeenCalledWith([
        "Vote recorded but real-time update failed",
        "Participant count may be inaccurate",
      ]);
      expect(result.current.state.error).toBeNull();
    });
  });

  describe("Stress Testing Scenarios", () => {
    it("should handle burst voting patterns", async () => {
      let voteCount = 0;
      mockApiService.submitVote.mockImplementation(async () => {
        voteCount++;
        await new Promise((resolve) =>
          setTimeout(resolve, Math.random() * 100)
        );
        return {
          success: true,
          data: {
            vote: { id: `vote-${voteCount}`, optionId: "yes" },
            poll: { id: "pizza-poll-2024", totalVotes: voteCount },
          },
        };
      });

      const { result } = renderHook(() => useConcurrentVoting());

      // Simulate burst of 10 rapid votes
      const burstPromises = Array.from({ length: 10 }, (_, i) =>
        act(async () => {
          await result.current.submitVote(i % 2 === 0 ? "yes" : "no");
        })
      );

      await Promise.allSettled(burstPromises);

      // Should handle burst gracefully with only one actual submission
      expect(mockApiService.submitVote).toHaveBeenCalledTimes(1);
      expect(result.current.state.isSubmitting).toBe(false);
    });

    it("should handle memory pressure during concurrent operations", async () => {
      const largeData = new Array(10000).fill("large-data-chunk");

      mockApiService.submitVote.mockResolvedValue({
        success: true,
        data: {
          vote: { id: "vote-1", optionId: "yes" },
          poll: { id: "pizza-poll-2024", totalVotes: 1 },
          metadata: largeData, // Simulate large response
        },
      });

      const { result } = renderHook(() => useConcurrentVoting());

      await act(async () => {
        await result.current.submitVote("yes");
      });

      // Should handle large responses without memory issues
      expect(result.current.state.error).toBeNull();
      expect(result.current.state.isSubmitting).toBe(false);
    });
  });
});
