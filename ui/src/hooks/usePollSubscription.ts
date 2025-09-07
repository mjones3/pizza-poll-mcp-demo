import { useEffect, useCallback, useRef } from "react";
import { websocketService } from "../services/websocketService";
import { usePollStore } from "../stores/pollStore";
import { useConnectionStore } from "../stores/connectionStore";
import { useWebSocket } from "./useWebSocket";

/**
 * Hook for subscribing to a specific poll and managing real-time updates
 */
export const usePollSubscription = (pollId: string | null) => {
  const currentPollId = useRef<string | null>(null);
  const { isConnected } = useWebSocket(true);
  const { poll, loading, error } = usePollStore();
  const { participantCount, lastSync } = useConnectionStore();

  const joinPoll = useCallback((id: string) => {
    if (id && id !== currentPollId.current) {
      // Leave current poll if we're in one
      if (currentPollId.current) {
        websocketService.leavePoll(currentPollId.current);
      }

      // Join new poll
      websocketService.joinPoll(id);
      currentPollId.current = id;
    }
  }, []);

  const leavePoll = useCallback(() => {
    if (currentPollId.current) {
      websocketService.leavePoll(currentPollId.current);
      currentPollId.current = null;
    }
  }, []);

  const requestSync = useCallback(() => {
    if (currentPollId.current && isConnected) {
      websocketService.requestSync(currentPollId.current);
    }
  }, [isConnected]);

  // Auto-join poll when pollId changes
  useEffect(() => {
    if (pollId && isConnected) {
      joinPoll(pollId);
    }

    return () => {
      // Don't auto-leave on unmount to allow navigation
      // Components should explicitly call leavePoll when needed
    };
  }, [pollId, isConnected, joinPoll]);

  // Request sync when connection is restored
  useEffect(() => {
    if (isConnected && currentPollId.current) {
      // Small delay to ensure connection is fully established
      const timer = setTimeout(() => {
        requestSync();
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [isConnected, requestSync]);

  return {
    poll,
    loading,
    error,
    participantCount,
    lastSync,
    isConnected,
    currentPollId: currentPollId.current,
    joinPoll,
    leavePoll,
    requestSync,
  };
};
