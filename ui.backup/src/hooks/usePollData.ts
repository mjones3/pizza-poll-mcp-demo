import { useEffect, useCallback } from "react";
import { usePollStore } from "../stores/pollStore";
import { useVotingStore } from "../stores/votingStore";
import { useConnectionStore } from "../stores/connectionStore";
import { websocketService } from "../services/websocketService";

export interface UsePollDataReturn {
  // Poll data
  poll: ReturnType<typeof usePollStore>["currentPoll"];
  isLoading: boolean;
  error: string | null;

  // Voting state
  currentVote: string | undefined;
  isVoting: boolean;

  // Connection state
  isConnected: boolean;
  participantCount: number;
  connectionStatus: string;

  // Actions
  vote: (optionId: string) => void;
  joinPoll: (pollId: string) => void;
  leavePoll: (pollId: string) => void;
  reconnect: () => void;

  // Computed values
  getVoteCountWithOptimistic: (optionId: string) => number;
  getPercentageWithOptimistic: (optionId: string) => number;
}

export const usePollData = (pollId?: string): UsePollDataReturn => {
  // Store selectors
  const {
    currentPoll: poll,
    isLoading,
    error,
    getTotalVotes,
    getOptionPercentage,
  } = usePollStore();

  const { currentVote, isVoting, getOptimisticVoteCount, hasOptimisticVote } =
    useVotingStore();

  const { isConnected, participantCount, getConnectionStatusText } =
    useConnectionStore();

  // Initialize WebSocket connection
  useEffect(() => {
    const initConnection = async () => {
      try {
        await websocketService.connect();
      } catch (error) {
        console.error("Failed to connect to WebSocket:", error);
      }
    };

    if (!websocketService.isConnected) {
      initConnection();
    }

    // Cleanup on unmount
    return () => {
      if (pollId) {
        websocketService.leavePoll(pollId);
      }
    };
  }, [pollId]);

  // Join poll when pollId changes
  useEffect(() => {
    if (pollId && isConnected) {
      websocketService.joinPoll(pollId);
    }

    return () => {
      if (pollId) {
        websocketService.leavePoll(pollId);
      }
    };
  }, [pollId, isConnected]);

  // Actions
  const vote = useCallback(
    (optionId: string) => {
      if (!pollId || isVoting) return;

      websocketService.castVote(pollId, optionId);
    },
    [pollId, isVoting]
  );

  const joinPoll = useCallback((id: string) => {
    websocketService.joinPoll(id);
  }, []);

  const leavePoll = useCallback((id: string) => {
    websocketService.leavePoll(id);
  }, []);

  const reconnect = useCallback(async () => {
    try {
      await websocketService.connect();
      if (pollId) {
        websocketService.joinPoll(pollId);
      }
    } catch (error) {
      console.error("Failed to reconnect:", error);
    }
  }, [pollId]);

  // Computed values that include optimistic updates
  const getVoteCountWithOptimistic = useCallback(
    (optionId: string) => {
      if (!poll) return 0;

      const option = poll.options.find((opt) => opt.id === optionId);
      const baseCount = option ? option.votes : 0;
      const optimisticCount = getOptimisticVoteCount(optionId);

      return baseCount + optimisticCount;
    },
    [poll, getOptimisticVoteCount]
  );

  const getPercentageWithOptimistic = useCallback(
    (optionId: string) => {
      if (!poll) return 0;

      // Calculate total with optimistic updates
      const totalWithOptimistic = poll.options.reduce((sum, option) => {
        return sum + getVoteCountWithOptimistic(option.id);
      }, 0);

      if (totalWithOptimistic === 0) return 0;

      const voteCount = getVoteCountWithOptimistic(optionId);
      return (voteCount / totalWithOptimistic) * 100;
    },
    [poll, getVoteCountWithOptimistic]
  );

  return {
    // Poll data
    poll,
    isLoading,
    error,

    // Voting state
    currentVote,
    isVoting,

    // Connection state
    isConnected,
    participantCount,
    connectionStatus: getConnectionStatusText(),

    // Actions
    vote,
    joinPoll,
    leavePoll,
    reconnect,

    // Computed values
    getVoteCountWithOptimistic,
    getPercentageWithOptimistic,
  };
};
