import { useState, useCallback, useRef } from "react";
import { apiService, type ApiError } from "../services/apiService";
import { useSessionManagement } from "./useSessionManagement";

export interface ConcurrentVotingState {
  isSubmitting: boolean;
  submittingOption: string | null;
  conflictInfo: {
    detected: boolean;
    message: string;
    type?: string;
  } | null;
  error: string | null;
}

export interface ConcurrentVotingOptions {
  onVoteSuccess?: (optionId: string, response: any) => void;
  onVoteError?: (error: ApiError) => void;
  onConflictResolved?: (conflictInfo: any) => void;
  maxRetries?: number;
}

export interface UseConcurrentVotingReturn {
  state: ConcurrentVotingState;
  submitVote: (optionId: "yes" | "no") => Promise<void>;
  clearConflictInfo: () => void;
  clearError: () => void;
  isVotingDisabled: boolean;
}

export const useConcurrentVoting = (
  options: ConcurrentVotingOptions = {}
): UseConcurrentVotingReturn => {
  const {
    onVoteSuccess,
    onVoteError,
    onConflictResolved,
    maxRetries = 2,
  } = options;

  const [state, setState] = useState<ConcurrentVotingState>({
    isSubmitting: false,
    submittingOption: null,
    conflictInfo: null,
    error: null,
  });

  const retryCountRef = useRef(0);
  const lastVoteAttemptRef = useRef<{
    optionId: string;
    timestamp: number;
  } | null>(null);

  // Session management for voting
  const {
    validateSessionForVoting,
    refreshSession,
    error: sessionError,
  } = useSessionManagement({
    autoValidate: true,
    validationInterval: 5 * 60 * 1000, // 5 minutes
  });

  // Clear conflict information
  const clearConflictInfo = useCallback(() => {
    setState((prev) => ({
      ...prev,
      conflictInfo: null,
    }));
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setState((prev) => ({
      ...prev,
      error: null,
    }));
  }, []);

  // Check if voting should be disabled
  const isVotingDisabled = state.isSubmitting || !!sessionError;

  // Enhanced vote submission with concurrent handling
  const submitVote = useCallback(
    async (optionId: "yes" | "no") => {
      // Prevent duplicate submissions
      if (state.isSubmitting) {
        console.log("🚫 Vote submission already in progress");
        return;
      }

      // Check for rapid successive votes (potential double-click)
      const now = Date.now();
      if (
        lastVoteAttemptRef.current &&
        lastVoteAttemptRef.current.optionId === optionId &&
        now - lastVoteAttemptRef.current.timestamp < 1000 // 1 second
      ) {
        console.log("🚫 Rapid successive vote detected, ignoring");
        return;
      }

      lastVoteAttemptRef.current = {
        optionId,
        timestamp: now,
      };

      setState((prev) => ({
        ...prev,
        isSubmitting: true,
        submittingOption: optionId,
        error: null,
        conflictInfo: null,
      }));

      try {
        // Validate session before voting
        const sessionValidation = await validateSessionForVoting();

        if (!sessionValidation.isValid && sessionValidation.shouldRetry) {
          console.log("🔑 Session invalid, refreshing before vote...");
          refreshSession();
        }

        console.log("🗳️ Submitting vote with session validation:", {
          optionId,
          sessionId: sessionValidation.sessionId,
          isValid: sessionValidation.isValid,
        });

        const response = await apiService.submitVote(optionId);

        // Handle successful vote submission
        console.log("✅ Vote submitted successfully:", {
          optionId,
          totalVotes: response.data.poll.totalVotes,
          conflictResolved: !!response.data.conflictResolution,
        });

        // Handle conflict resolution
        if (response.data.conflictResolution) {
          const conflict = response.data.conflictResolution;
          console.log("⚠️ Vote conflict resolved:", conflict);

          let conflictMessage = "";
          let conflictType = conflict.conflictType;

          switch (conflict.conflictType) {
            case "vote_change":
              conflictMessage = `Your vote was changed from "${conflict.previousVote?.optionId}" to "${optionId}".`;
              break;
            case "session_conflict":
              conflictMessage =
                "Session conflict resolved. Your vote has been recorded.";
              break;
            case "session_and_vote_conflict":
              conflictMessage = `Session and vote conflicts resolved. Your vote was changed to "${optionId}".`;
              break;
            default:
              conflictMessage = "Vote conflict resolved successfully.";
              conflictType = "unknown";
          }

          setState((prev) => ({
            ...prev,
            conflictInfo: {
              detected: true,
              message: conflictMessage,
              type: conflictType,
            },
          }));

          // Auto-clear conflict info after 8 seconds
          setTimeout(() => {
            clearConflictInfo();
          }, 8000);

          onConflictResolved?.(conflict);
        }

        // Reset retry count on success
        retryCountRef.current = 0;

        // Call success callback
        onVoteSuccess?.(optionId, response);

        setState((prev) => ({
          ...prev,
          isSubmitting: false,
          submittingOption: null,
        }));
      } catch (err) {
        const error = err as ApiError;
        console.error("❌ Vote submission failed:", error);

        // Handle specific error cases
        const statusCode = error.error?.statusCode || 0;
        if (statusCode === 409) {
          // Concurrent voting conflict
          setState((prev) => ({
            ...prev,
            conflictInfo: {
              detected: true,
              message: "Concurrent voting detected. Please try again.",
              type: "concurrent_conflict",
            },
          }));

          // Retry if we haven't exceeded max retries
          if (retryCountRef.current < maxRetries) {
            retryCountRef.current++;
            console.log(
              `🔄 Retrying vote submission (attempt ${retryCountRef.current}/${maxRetries})`
            );

            // Wait a bit before retrying to avoid immediate conflicts
            setTimeout(() => {
              submitVote(optionId);
            }, 500 + Math.random() * 1000); // 500-1500ms delay with jitter

            return;
          }
        } else if (statusCode === 429) {
          // Rate limiting
          setState((prev) => ({
            ...prev,
            error:
              error.error?.message ||
              error.error?.message ||
              "You are voting too quickly. Please wait a moment.",
          }));
        } else if (statusCode >= 500) {
          // Server errors - might be worth retrying
          if (retryCountRef.current < maxRetries) {
            retryCountRef.current++;
            console.log(
              `🔄 Retrying due to server error (attempt ${retryCountRef.current}/${maxRetries})`
            );

            setTimeout(() => {
              submitVote(optionId);
            }, 1000 * retryCountRef.current); // Exponential backoff

            return;
          } else {
            setState((prev) => ({
              ...prev,
              error: "Server error. Please try again later.",
            }));
          }
        } else {
          // Other errors
          setState((prev) => ({
            ...prev,
            error: error.error?.message || "Failed to submit vote",
          }));
        }

        // Reset retry count on final failure
        retryCountRef.current = 0;

        // Call error callback
        onVoteError?.(error);

        setState((prev) => ({
          ...prev,
          isSubmitting: false,
          submittingOption: null,
        }));
      }
    },
    [
      state.isSubmitting,
      validateSessionForVoting,
      refreshSession,
      maxRetries,
      onVoteSuccess,
      onVoteError,
      onConflictResolved,
      clearConflictInfo,
    ]
  );

  return {
    state,
    submitVote,
    clearConflictInfo,
    clearError,
    isVotingDisabled,
  };
};
