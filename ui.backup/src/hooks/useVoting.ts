import { useCallback } from "react";
import { websocketService } from "../services/websocketService";
import { useVotingStore } from "../stores/votingStore";
import { useConnectionStore } from "../stores/connectionStore";

/**
 * Hook for managing voting functionality with real-time updates
 */
export const useVoting = (pollId: string) => {
  const {
    currentVote,
    isVoting,
    lastVoteTime,
    optimisticVotes,
    pendingVotes,
    setCurrentVote,
    setVoting,
    addOptimisticVote,
    removeOptimisticVote,
    clearOptimisticVotes,
    addPendingVote,
    removePendingVote,
    clearPendingVotes,
    rollbackOptimisticVote,
    hasOptimisticVote,
    hasPendingVotes,
  } = useVotingStore();

  const { isConnected } = useConnectionStore();

  const castVote = useCallback(
    (optionId: string) => {
      if (!pollId) {
        console.warn("Cannot cast vote: no poll ID provided");
        return;
      }

      if (isVoting) {
        console.warn("Vote already in progress");
        return;
      }

      // Prevent rapid successive votes
      if (lastVoteTime && Date.now() - lastVoteTime.getTime() < 1000) {
        console.warn("Please wait before voting again");
        return;
      }

      websocketService.castVote(pollId, optionId);
    },
    [pollId, isVoting, lastVoteTime]
  );

  const changeVote = useCallback(
    (newOptionId: string) => {
      if (!pollId) {
        console.warn("Cannot change vote: no poll ID provided");
        return;
      }

      // If we have a current vote, this is a vote change
      if (currentVote && currentVote !== newOptionId) {
        // Remove optimistic vote from previous option
        if (hasOptimisticVote(currentVote)) {
          removeOptimisticVote(currentVote);
        }
      }

      castVote(newOptionId);
    },
    [pollId, currentVote, castVote, hasOptimisticVote, removeOptimisticVote]
  );

  const retryPendingVotes = useCallback(() => {
    if (hasPendingVotes() && isConnected && pollId) {
      pendingVotes.forEach((optionId) => {
        websocketService.castVote(pollId, optionId);
      });
    }
  }, [hasPendingVotes, isConnected, pollId, pendingVotes]);

  const clearVotingState = useCallback(() => {
    clearOptimisticVotes();
    clearPendingVotes();
    setVoting(false);
  }, [clearOptimisticVotes, clearPendingVotes, setVoting]);

  const getOptimisticVoteCount = useCallback(
    (optionId: string): number => {
      return optimisticVotes[optionId] || 0;
    },
    [optimisticVotes]
  );

  const isPendingVote = useCallback(
    (optionId: string): boolean => {
      return pendingVotes.includes(optionId);
    },
    [pendingVotes]
  );

  const canVote = useCallback((): boolean => {
    if (!isConnected && !navigator.onLine) {
      return true; // Allow offline voting (will be queued)
    }

    if (isVoting) {
      return false; // Vote in progress
    }

    if (lastVoteTime && Date.now() - lastVoteTime.getTime() < 1000) {
      return false; // Rate limiting
    }

    return true;
  }, [isConnected, isVoting, lastVoteTime]);

  return {
    // State
    currentVote,
    isVoting,
    lastVoteTime,
    optimisticVotes,
    pendingVotes,
    isConnected,

    // Actions
    castVote,
    changeVote,
    retryPendingVotes,
    clearVotingState,

    // Utilities
    getOptimisticVoteCount,
    isPendingVote,
    canVote,
    hasOptimisticVote,
    hasPendingVotes,

    // Store actions (for advanced usage)
    setCurrentVote,
    setVoting,
    addOptimisticVote,
    removeOptimisticVote,
    rollbackOptimisticVote,
  };
};
