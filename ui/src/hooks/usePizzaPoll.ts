import { useState, useEffect, useCallback, useRef } from "react";
import { apiService, type ApiError } from "../services/apiService";

export interface PollOption {
  id: string;
  text: string;
  icon: string;
  votes: number;
  percentage: number;
}

export interface PollData {
  id: string;
  title: string;
  description?: string;
  options: PollOption[];
  totalVotes: number;
  isActive: boolean;
  activeParticipants?: number;
}

export interface UserVote {
  id: string;
  pollId: string;
  sessionId: string;
  optionId: string;
  votedAt: string;
}

export interface UsePizzaPollOptions {
  pollId?: string;
  autoLoad?: boolean;
  refreshInterval?: number; // in milliseconds
  onPollUpdate?: (poll: PollData) => void;
  onVoteUpdate?: (vote: UserVote | null) => void;
  onError?: (error: ApiError) => void;
}

export interface UsePizzaPollReturn {
  pollData: PollData | null;
  userVote: UserVote | null;
  isLoading: boolean;
  isLoadingVote: boolean;
  error: ApiError | null;
  hasVoted: boolean;
  loadPollData: () => Promise<void>;
  loadUserVote: () => Promise<void>;
  refresh: () => Promise<void>;
  clearError: () => void;
  getOptionData: (optionId: string) => PollOption | undefined;
  getTotalVotes: () => number;
  getVotePercentage: (optionId: string) => number;
}

export const usePizzaPoll = (
  options: UsePizzaPollOptions = {}
): UsePizzaPollReturn => {
  const {
    pollId = "pizza-poll-2024",
    autoLoad = true,
    refreshInterval,
    onPollUpdate,
    onVoteUpdate,
    onError,
  } = options;

  const [pollData, setPollData] = useState<PollData | null>(null);
  const [userVote, setUserVote] = useState<UserVote | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingVote, setIsLoadingVote] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );
  const isInitialized = useRef(false);

  // Derived state
  const hasVoted = userVote !== null;

  // Load poll data from API
  const loadPollData = useCallback(async () => {
    if (isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      console.log(`📊 Loading poll data for poll: ${pollId}`);
      const response = await apiService.getPollData();

      const newPollData: PollData = {
        ...response.data,
        activeParticipants: response.data.activeParticipants || 0,
      };

      setPollData(newPollData);
      onPollUpdate?.(newPollData);

      console.log("✅ Poll data loaded successfully:", {
        totalVotes: newPollData.totalVotes,
        options: newPollData.options.map((opt) => ({
          id: opt.id,
          votes: opt.votes,
          percentage: opt.percentage,
        })),
      });
    } catch (err) {
      const apiError = err as ApiError;
      console.error("❌ Failed to load poll data:", apiError);
      setError(apiError);
      onError?.(apiError);
    } finally {
      setIsLoading(false);
    }
  }, [pollId, isLoading, onPollUpdate, onError]);

  // Load user's current vote
  const loadUserVote = useCallback(async () => {
    if (isLoadingVote) return;

    setIsLoadingVote(true);

    try {
      console.log(`🗳️ Loading user vote for poll: ${pollId}`);
      const response = await apiService.getMyVote();

      const newUserVote =
        response.data.hasVoted && response.data.vote
          ? response.data.vote
          : null;

      setUserVote(newUserVote);
      onVoteUpdate?.(newUserVote);

      console.log("✅ User vote loaded:", {
        hasVoted: response.data.hasVoted,
        optionId: newUserVote?.optionId,
      });
    } catch (err) {
      console.error("❌ Failed to load user vote:", err);
      // Don't set error for vote loading failures as it's not critical
      // The user can still vote even if we can't load their previous vote
    } finally {
      setIsLoadingVote(false);
    }
  }, [pollId, isLoadingVote, onVoteUpdate]);

  // Refresh both poll data and user vote
  const refresh = useCallback(async () => {
    console.log("🔄 Refreshing poll data and user vote");
    await Promise.all([loadPollData(), loadUserVote()]);
  }, [loadPollData, loadUserVote]);

  // Clear error state
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Get specific option data
  const getOptionData = useCallback(
    (optionId: string): PollOption | undefined => {
      return pollData?.options.find((option) => option.id === optionId);
    },
    [pollData]
  );

  // Get total votes
  const getTotalVotes = useCallback((): number => {
    return pollData?.totalVotes || 0;
  }, [pollData]);

  // Get vote percentage for specific option
  const getVotePercentage = useCallback(
    (optionId: string): number => {
      const option = getOptionData(optionId);
      return option?.percentage || 0;
    },
    [getOptionData]
  );

  // Update poll data from external sources (e.g., WebSocket)
  const updatePollData = useCallback(
    (newPollData: Partial<PollData>) => {
      setPollData((prevData) => {
        if (!prevData) return null;

        const updatedData = { ...prevData, ...newPollData };
        onPollUpdate?.(updatedData);
        return updatedData;
      });
    },
    [onPollUpdate]
  );

  // Update user vote from external sources
  const updateUserVote = useCallback(
    (newUserVote: UserVote | null) => {
      setUserVote(newUserVote);
      onVoteUpdate?.(newUserVote);
    },
    [onVoteUpdate]
  );

  // Auto-load data on mount
  useEffect(() => {
    if (autoLoad && !isInitialized.current) {
      console.log("🚀 Auto-loading poll data on mount");
      refresh();
      isInitialized.current = true;
    }
  }, [autoLoad, refresh]);

  // Set up refresh interval
  useEffect(() => {
    if (refreshInterval && refreshInterval > 0) {
      console.log(`⏰ Setting up refresh interval: ${refreshInterval}ms`);

      refreshIntervalRef.current = setInterval(() => {
        console.log("⏰ Refreshing poll data (interval)");
        refresh();
      }, refreshInterval);

      return () => {
        if (refreshIntervalRef.current) {
          clearInterval(refreshIntervalRef.current);
          refreshIntervalRef.current = null;
        }
      };
    }
  }, [refreshInterval, refresh]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, []);

  // Expose update methods for external use (e.g., WebSocket integration)
  const hookMethods = {
    updatePollData,
    updateUserVote,
  };

  return {
    pollData,
    userVote,
    isLoading,
    isLoadingVote,
    error,
    hasVoted,
    loadPollData,
    loadUserVote,
    refresh,
    clearError,
    getOptionData,
    getTotalVotes,
    getVotePercentage,
    ...hookMethods,
  };
};
