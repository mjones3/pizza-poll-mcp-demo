import { useEffect, useCallback, useState } from "react";
import { useVotingStore } from "../stores/votingStore";
import { useConnectionStore } from "../stores/connectionStore";
import { websocketService } from "../services/websocketService";
import { QueuedVote } from "../stores/types";

/**
 * Hook for managing offline voting support and conflict resolution
 */
export const useOfflineSupport = () => {
  const {
    queuedVotes,
    offlineVotes,
    conflictedVotes,
    hasQueuedVotes,
    hasOfflineVotes,
    hasConflictedVotes,
    getQueuedVoteCount,
    getOfflineVoteCount,
    getConflictedVoteCount,
    clearQueuedVotes,
    clearOfflineVotes,
    clearConflictedVotes,
  } = useVotingStore();

  const { isOffline, isFullyOnline } = useConnectionStore();
  const [isProcessingOfflineVotes, setIsProcessingOfflineVotes] =
    useState(false);
  const [lastOfflineNotification, setLastOfflineNotification] =
    useState<Date | null>(null);

  // Listen for offline vote events
  useEffect(() => {
    const handleOfflineVote = (event: CustomEvent) => {
      setLastOfflineNotification(new Date());
      console.log("Offline vote detected:", event.detail);
    };

    window.addEventListener(
      "offline-vote-queued",
      handleOfflineVote as EventListener
    );

    return () => {
      window.removeEventListener(
        "offline-vote-queued",
        handleOfflineVote as EventListener
      );
    };
  }, []);

  // Auto-process offline votes when coming back online
  useEffect(() => {
    if (isFullyOnline() && hasOfflineVotes() && !isProcessingOfflineVotes) {
      setIsProcessingOfflineVotes(true);

      // Small delay to let connection stabilize
      setTimeout(() => {
        processOfflineVotes().finally(() => {
          setIsProcessingOfflineVotes(false);
        });
      }, 2000);
    }
  }, [isFullyOnline, hasOfflineVotes, isProcessingOfflineVotes]);

  const processOfflineVotes = useCallback(async () => {
    if (!hasOfflineVotes()) {
      return;
    }

    console.log("Processing offline votes...");

    try {
      // The WebSocket service handles the actual processing
      // We just need to trigger it and monitor the results
      const syncStatus = websocketService.getOfflineSyncStatus();
      console.log("Offline sync status:", syncStatus);

      // Wait for processing to complete (the service handles this internally)
      // This is mainly for UI feedback
      await new Promise((resolve) => setTimeout(resolve, 3000));
    } catch (error) {
      console.error("Error processing offline votes:", error);
    }
  }, [hasOfflineVotes]);

  const resolveConflict = useCallback(
    async (vote: QueuedVote, resolution: "keep" | "discard") => {
      try {
        await websocketService.resolveVoteConflict(vote, resolution);
        console.log(`Conflict resolved for vote ${vote.id}: ${resolution}`);
      } catch (error) {
        console.error(`Failed to resolve conflict for vote ${vote.id}:`, error);
        throw error;
      }
    },
    []
  );

  const clearAllOfflineData = useCallback(() => {
    clearQueuedVotes();
    clearOfflineVotes();
    clearConflictedVotes();
    setLastOfflineNotification(null);
  }, [clearQueuedVotes, clearOfflineVotes, clearConflictedVotes]);

  const getOfflineStatus = useCallback(() => {
    return {
      isOffline,
      hasQueuedVotes: hasQueuedVotes(),
      hasOfflineVotes: hasOfflineVotes(),
      hasConflictedVotes: hasConflictedVotes(),
      queuedVoteCount: getQueuedVoteCount(),
      offlineVoteCount: getOfflineVoteCount(),
      conflictedVoteCount: getConflictedVoteCount(),
      isProcessingOfflineVotes,
      lastOfflineNotification,
    };
  }, [
    isOffline,
    hasQueuedVotes,
    hasOfflineVotes,
    hasConflictedVotes,
    getQueuedVoteCount,
    getOfflineVoteCount,
    getConflictedVoteCount,
    isProcessingOfflineVotes,
    lastOfflineNotification,
  ]);

  const getOfflineVotesList = useCallback(() => {
    return Object.values(offlineVotes);
  }, [offlineVotes]);

  const getConflictedVotesList = useCallback(() => {
    return conflictedVotes;
  }, [conflictedVotes]);

  const getQueuedVotesList = useCallback(() => {
    return queuedVotes;
  }, [queuedVotes]);

  // Get user-friendly offline message
  const getOfflineMessage = useCallback(() => {
    const status = getOfflineStatus();

    if (
      !status.isOffline &&
      !status.hasOfflineVotes &&
      !status.hasConflictedVotes
    ) {
      return null;
    }

    if (status.isOffline) {
      const voteCount = status.offlineVoteCount + status.queuedVoteCount;
      if (voteCount > 0) {
        return `You're offline. ${voteCount} vote${
          voteCount === 1 ? "" : "s"
        } queued for sync.`;
      }
      return "You're offline. Votes will be queued until connection is restored.";
    }

    if (status.isProcessingOfflineVotes) {
      return `Syncing ${status.offlineVoteCount} offline vote${
        status.offlineVoteCount === 1 ? "" : "s"
      }...`;
    }

    if (status.hasConflictedVotes) {
      return `${status.conflictedVoteCount} vote${
        status.conflictedVoteCount === 1 ? "" : "s"
      } need${
        status.conflictedVoteCount === 1 ? "s" : ""
      } conflict resolution.`;
    }

    return null;
  }, [getOfflineStatus]);

  return {
    // Status
    offlineStatus: getOfflineStatus(),
    offlineMessage: getOfflineMessage(),

    // Data
    offlineVotes: getOfflineVotesList(),
    conflictedVotes: getConflictedVotesList(),
    queuedVotes: getQueuedVotesList(),

    // Actions
    processOfflineVotes,
    resolveConflict,
    clearAllOfflineData,

    // Computed
    hasAnyOfflineData:
      hasQueuedVotes() || hasOfflineVotes() || hasConflictedVotes(),
    needsAttention: hasConflictedVotes(),
  };
};
