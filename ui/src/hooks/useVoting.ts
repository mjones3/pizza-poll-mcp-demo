import { useState, useCallback, useRef, useEffect } from "react";
import {
  apiService,
  type ApiError,
  type VoteSubmissionResponse,
} from "../services/apiService";
import { useSessionManagement } from "./useSessionManagement";

export interface VoteConflictResolution {
  previousVote?: {
    optionId: string;
    votedAt: string;
  };
  newVote: {
    optionId: string;
    votedAt: string;
  };
  conflictType: string;
  resolved: boolean;
}

export interface VoteSubmissionResult {
  success: boolean;
  vote?: {
    id: string;
    pollId: string;
    sessionId: string;
    optionId: string;
    votedAt: string;
  };
  poll?: VoteSubmissionResponse["data"]["poll"];
  conflictResolution?: VoteConflictResolution;
  error?: ApiError;
}

export interface RateLimitInfo {
  isRateLimited: boolean;
  retryAfter?: number;
  message?: string;
}

export interface UseVotingOptions {
  pollId?: string;
  onVoteSuccess?: (result: VoteSubmissionResult) => void;
  onVoteError?: (error: ApiError) => void;
  onConflictResolution?: (conflict: VoteConflictResolution) => void;
  onRateLimit?: (rateLimitInfo: RateLimitInfo) => void;
  enableSessionValidation?: boolean;
  retryAttempts?: number;
}

export interface UseVotingReturn {
  isSubmitting: boolean;
  submittingOption: string | null;
  error: ApiError | null;
  rateLimitInfo: RateLimitInfo;
  lastSubmission: VoteSubmissionResult | null;
  submitVote: (optionId: "yes" | "no") => Promise<VoteSubmissionResult>;
  clearError: () => void;
  clearRateLimit: () => void;
  canVote: (optionId?: string) => boolean;
  isVotingDisabled: () => boolean;
}

export const useVoting = (options: UseVotingOptions = {}): UseVotingReturn => {
  const {
    onVoteSuccess,
    onVoteError,
    onConflictResolution,
    onRateLimit,
    enableSessionValidation = true,
    retryAttempts = 1,
  } = options;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingOption, setSubmittingOption] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [rateLimitInfo, setRateLimitInfo] = useState<RateLimitInfo>({
    isRateLimited: false,
  });
  const [lastSubmission, setLastSubmission] =
    useState<VoteSubmissionResult | null>(null);

  const submissionInProgress = useRef(false);
  const rateLimitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  // Session management for vote validation
  const { validateSessionForVoting, refreshSession } = useSessionManagement({
    autoValidate: enableSessionValidation,
  });

  // Clear error state
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Clear rate limit state
  const clearRateLimit = useCallback(() => {
    setRateLimitInfo({ isRateLimited: false });
    if (rateLimitTimeoutRef.current) {
      clearTimeout(rateLimitTimeoutRef.current);
      rateLimitTimeoutRef.current = null;
    }
  }, []);

  // Check if voting is allowed
  const canVote = useCallback(
    (optionId?: string) => {
      if (isSubmitting) return false;
      if (rateLimitInfo.isRateLimited) return false;
      if (submittingOption && optionId && submittingOption !== optionId)
        return false;
      return true;
    },
    [isSubmitting, rateLimitInfo.isRateLimited, submittingOption]
  );

  // Check if voting is completely disabled
  const isVotingDisabled = useCallback(() => {
    return isSubmitting || rateLimitInfo.isRateLimited;
  }, [isSubmitting, rateLimitInfo.isRateLimited]);

  // Handle rate limiting
  const handleRateLimit = useCallback(
    (apiError: ApiError) => {
      const retryAfter = apiError.error.retryAfter;
      const rateLimitData: RateLimitInfo = {
        isRateLimited: true,
        retryAfter,
        message: apiError.error.message,
      };

      setRateLimitInfo(rateLimitData);
      onRateLimit?.(rateLimitData);

      // Auto-clear rate limit after the specified time
      if (retryAfter) {
        rateLimitTimeoutRef.current = setTimeout(() => {
          setRateLimitInfo({ isRateLimited: false });
        }, retryAfter * 1000);
      }
    },
    [onRateLimit]
  );

  // Handle session validation for concurrent voting
  const validateSession = useCallback(async () => {
    if (!enableSessionValidation) return { isValid: true, sessionId: null };

    try {
      const validation = await validateSessionForVoting();

      if (!validation.isValid && validation.shouldRetry) {
        console.log("🔑 Session validation failed, refreshing session...");
        refreshSession();
        return { isValid: true, sessionId: validation.sessionId };
      }

      return validation;
    } catch (err) {
      console.error("❌ Session validation error:", err);
      // Create new session on validation failure
      refreshSession();
      return { isValid: true, sessionId: null };
    }
  }, [enableSessionValidation, validateSessionForVoting, refreshSession]);

  // Submit vote with enhanced error handling and session management
  const submitVote = useCallback(
    async (optionId: "yes" | "no"): Promise<VoteSubmissionResult> => {
      // Prevent concurrent submissions
      if (submissionInProgress.current || !canVote(optionId)) {
        const errorResult: VoteSubmissionResult = {
          success: false,
          error: {
            success: false,
            error: {
              message: submissionInProgress.current
                ? "Vote submission already in progress"
                : "Voting is currently disabled",
              statusCode: 400,
            },
          } as ApiError,
        };
        return errorResult;
      }

      submissionInProgress.current = true;
      setIsSubmitting(true);
      setSubmittingOption(optionId);
      setError(null);
      clearRateLimit();

      let attempt = 0;
      let lastError: ApiError | null = null;

      while (attempt <= retryAttempts) {
        try {
          console.log(
            `🗳️ Submitting vote: ${optionId} (attempt ${attempt + 1}/${
              retryAttempts + 1
            })`
          );

          // Validate session before voting
          const sessionValidation = await validateSession();
          console.log("🔑 Session validation result:", sessionValidation);

          // Submit the vote
          const response = await apiService.submitVote(optionId);

          // Create successful result
          const result: VoteSubmissionResult = {
            success: true,
            vote: response.data.vote,
            poll: response.data.poll,
            conflictResolution: response.data.conflictResolution,
          };

          setLastSubmission(result);

          // Handle conflict resolution
          if (response.data.conflictResolution) {
            console.log(
              "⚠️ Vote conflict resolved:",
              response.data.conflictResolution
            );
            onConflictResolution?.(response.data.conflictResolution);
          }

          // Call success callback
          onVoteSuccess?.(result);

          console.log("✅ Vote submitted successfully:", {
            optionId,
            voteId: response.data.vote.id,
            totalVotes: response.data.poll.totalVotes,
            conflictResolved: !!response.data.conflictResolution,
            sessionId: sessionValidation.sessionId,
          });

          return result;
        } catch (err) {
          const apiError = err as ApiError;
          lastError = apiError;
          attempt++;

          console.error(
            `❌ Vote submission failed (attempt ${attempt}/${
              retryAttempts + 1
            }):`,
            apiError
          );

          // Handle specific error types
          if (apiError.error.statusCode === 429) {
            // Rate limiting - don't retry
            handleRateLimit(apiError);
            break;
          } else if (apiError.error.statusCode === 409) {
            // Conflict - might be worth retrying once
            console.log(
              "⚠️ Vote conflict detected, will retry if attempts remaining"
            );
            if (attempt <= retryAttempts) {
              // Brief delay before retry
              await new Promise((resolve) => setTimeout(resolve, 500));
              continue;
            }
          } else if (
            apiError.error.statusCode >= 400 &&
            apiError.error.statusCode < 500
          ) {
            // Client error - don't retry
            break;
          } else if (attempt <= retryAttempts) {
            // Server error or network error - retry with exponential backoff
            const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
            console.log(`🔄 Retrying vote submission in ${delay}ms...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
        }
      }

      // All attempts failed
      const errorResult: VoteSubmissionResult = {
        success: false,
        error: lastError!,
      };

      setError(lastError!);
      setLastSubmission(errorResult);
      onVoteError?.(lastError!);

      return errorResult;
    },
    [
      canVote,
      isSubmitting,
      retryAttempts,
      validateSession,
      clearRateLimit,
      handleRateLimit,
      onVoteSuccess,
      onVoteError,
      onConflictResolution,
    ]
  );

  // Enhanced submit vote with proper cleanup
  const submitVoteWithCleanup = useCallback(
    async (optionId: "yes" | "no"): Promise<VoteSubmissionResult> => {
      try {
        return await submitVote(optionId);
      } finally {
        // Always clean up submission state
        submissionInProgress.current = false;
        setIsSubmitting(false);
        setSubmittingOption(null);
      }
    },
    [submitVote]
  );

  // Cleanup on unmount
  const cleanup = useCallback(() => {
    if (rateLimitTimeoutRef.current) {
      clearTimeout(rateLimitTimeoutRef.current);
      rateLimitTimeoutRef.current = null;
    }
    submissionInProgress.current = false;
  }, []);

  // Auto-cleanup on unmount
  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  return {
    isSubmitting,
    submittingOption,
    error,
    rateLimitInfo,
    lastSubmission,
    submitVote: submitVoteWithCleanup,
    clearError,
    clearRateLimit,
    canVote,
    isVotingDisabled,
  };
};
