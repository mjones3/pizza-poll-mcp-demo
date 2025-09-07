import React, { useEffect, useCallback, useState, useRef } from "react";
import { usePollSubscription } from "../../hooks/usePollSubscription";
import { usePollStore } from "../../stores/pollStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { useVotingStore } from "../../stores/votingStore";
import { apiService } from "../../services/apiService";
import { Card } from "../Card/Card";
import { ProgressBarType } from "../ProgressBarType/ProgressBarType";
import { TextContentTitle } from "../TextContentTitle/TextContentTitle";

interface PollContainerProps {
  pollId: string;
  onError?: (error: Error) => void;
  onPollLoad?: (pollId: string) => void;
  onPollLeave?: (pollId: string) => void;
  className?: string;
  children?: React.ReactNode;
  fallbackComponent?: React.ComponentType<{ error?: Error; retry: () => void }>;
}

interface PollContainerState {
  hasError: boolean;
  error?: Error;
  isInitializing: boolean;
  retryCount: number;
}

/**
 * PollContainer - Main container component managing poll state and WebSocket connections
 *
 * This component orchestrates:
 * - Poll data fetching and real-time synchronization
 * - WebSocket connection management
 * - Error handling and recovery
 * - Session initialization and cleanup
 *
 * Requirements: 1.1, 1.3, 3.4, 10.4
 */
export const PollContainer: React.FC<PollContainerProps> = ({
  pollId,
  onError,
  onPollLoad,
  onPollLeave,
  className = "",
  children,
  fallbackComponent: FallbackComponent,
}) => {
  const [state, setState] = useState<PollContainerState>({
    hasError: false,
    isInitializing: true,
    retryCount: 0,
  });

  const initializationTimeoutRef = useRef<NodeJS.Timeout>();
  const retryTimeoutRef = useRef<NodeJS.Timeout>();
  const maxRetries = 3;
  const retryDelay = 2000; // 2 seconds

  // Use poll subscription hook for real-time updates
  const {
    poll,
    loading,
    error: subscriptionError,
    participantCount,
    lastSync,
    isConnected,
    currentPollId,
    joinPoll,
    leavePoll,
    requestSync,
  } = usePollSubscription(pollId);

  // Store references for cleanup and error handling
  const pollStore = usePollStore();
  const connectionStore = useConnectionStore();
  const votingStore = useVotingStore();

  // Initial poll data fetching from REST API
  const fetchPollData = useCallback(async () => {
    if (!pollId) return;

    try {
      pollStore.setLoading(true);
      pollStore.setError(null);

      const response = await apiService.getPoll(pollId);

      if (response.error) {
        throw new Error(response.error.message);
      }

      if (response.data) {
        // Transform date strings to Date objects
        const pollData = {
          ...response.data,
          createdAt: new Date(response.data.createdAt),
          updatedAt: new Date(response.data.updatedAt),
        };

        pollStore.setPoll(pollData);

        // After successful API fetch, join the WebSocket room for real-time updates
        if (isConnected) {
          joinPoll(pollId);
        }
      }
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "Failed to fetch poll data";
      pollStore.setError(errorMessage);

      setState((prev) => ({
        ...prev,
        hasError: true,
        error: new Error(errorMessage),
        isInitializing: false,
      }));
    } finally {
      pollStore.setLoading(false);
    }
  }, [pollId, pollStore, isConnected, joinPoll]);

  // Initial data fetch on mount or pollId change
  useEffect(() => {
    if (pollId && state.isInitializing) {
      fetchPollData();
    }
  }, [pollId, state.isInitializing, fetchPollData]);

  // Handle initialization timeout
  useEffect(() => {
    if (state.isInitializing) {
      initializationTimeoutRef.current = setTimeout(() => {
        if (!poll && !loading) {
          setState((prev) => ({
            ...prev,
            hasError: true,
            error: new Error(
              "Poll initialization timeout - unable to load poll data"
            ),
            isInitializing: false,
          }));
        }
      }, 10000); // 10 second timeout

      return () => {
        if (initializationTimeoutRef.current) {
          clearTimeout(initializationTimeoutRef.current);
        }
      };
    }
  }, [state.isInitializing, poll, loading]);

  // Handle successful poll load
  useEffect(() => {
    if (poll && state.isInitializing) {
      setState((prev) => ({
        ...prev,
        hasError: false,
        error: undefined,
        isInitializing: false,
        retryCount: 0,
      }));
      onPollLoad?.(pollId);
    }
  }, [poll, state.isInitializing, pollId, onPollLoad]);

  // Handle subscription errors
  useEffect(() => {
    if (subscriptionError && !state.hasError) {
      const error = new Error(subscriptionError);
      setState((prev) => ({
        ...prev,
        hasError: true,
        error,
        isInitializing: false,
      }));
      onError?.(error);
    }
  }, [subscriptionError, state.hasError, onError]);

  // Handle connection recovery
  useEffect(() => {
    if (isConnected && state.hasError && state.retryCount < maxRetries) {
      // Connection restored, attempt to recover
      handleRetry();
    }
  }, [isConnected, state.hasError, state.retryCount]);

  // Cleanup on unmount or pollId change
  useEffect(() => {
    return () => {
      if (currentPollId) {
        leavePoll();
        onPollLeave?.(currentPollId);
      }

      // Clear any pending timeouts
      if (initializationTimeoutRef.current) {
        clearTimeout(initializationTimeoutRef.current);
      }
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }

      // Clear any error states
      pollStore.setError(null);
      votingStore.clearOptimisticVotes();
      votingStore.clearPendingVotes();
    };
  }, [pollId, currentPollId, leavePoll, onPollLeave, pollStore, votingStore]);

  // Retry mechanism for error recovery
  const handleRetry = useCallback(() => {
    if (state.retryCount >= maxRetries) {
      return;
    }

    setState((prev) => ({
      ...prev,
      hasError: false,
      error: undefined,
      isInitializing: true,
      retryCount: prev.retryCount + 1,
    }));

    // Clear any existing errors
    pollStore.setError(null);

    // Attempt to rejoin the poll
    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }

    retryTimeoutRef.current = setTimeout(() => {
      if (pollId) {
        // First try to fetch from API, then join WebSocket
        fetchPollData();
      }
    }, retryDelay);
  }, [state.retryCount, pollId, joinPoll, requestSync, pollStore]);

  // Manual sync trigger for user-initiated refresh
  const handleManualSync = useCallback(() => {
    if (pollId && isConnected) {
      requestSync();
      connectionStore.updateLastSync();
    }
  }, [pollId, isConnected, requestSync, connectionStore]);

  // Error boundary fallback
  const renderErrorFallback = () => {
    if (FallbackComponent) {
      return <FallbackComponent error={state.error} retry={handleRetry} />;
    }

    return (
      <div className="flex flex-col items-center justify-center p-8 bg-red-50 border border-red-200 rounded-lg">
        <div className="text-red-600 text-lg font-semibold mb-2">
          Unable to Load Poll
        </div>
        <div className="text-red-500 text-sm mb-4 text-center max-w-md">
          {state.error?.message ||
            "An unexpected error occurred while loading the poll."}
        </div>
        <div className="flex gap-3">
          {state.retryCount < maxRetries ? (
            <button
              onClick={handleRetry}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
              disabled={state.isInitializing}
            >
              {state.isInitializing ? "Retrying..." : "Retry"}
            </button>
          ) : (
            <div className="text-xs text-gray-500 mb-2">
              Maximum retry attempts reached. Please refresh the page.
            </div>
          )}
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  };

  // Loading state
  const renderLoadingState = () => (
    <div className="flex flex-col items-center justify-center p-8">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
      <div className="text-gray-600 text-sm">
        {state.isInitializing ? "Initializing poll..." : "Loading poll data..."}
      </div>
      {!isConnected && (
        <div className="text-orange-500 text-xs mt-2">
          Connecting to server...
        </div>
      )}
    </div>
  );

  // Connection status indicator
  const renderConnectionStatus = () => {
    if (!isConnected) {
      return (
        <div className="flex items-center gap-2 p-3 bg-orange-50 border border-orange-200 rounded-lg mb-4">
          <div className="w-2 h-2 bg-orange-500 rounded-full animate-pulse"></div>
          <span className="text-orange-700 text-sm">
            {connectionStore.isReconnecting
              ? `Reconnecting... (${connectionStore.reconnectAttempts}/${connectionStore.maxReconnectAttempts})`
              : "Disconnected - votes will sync when reconnected"}
          </span>
          {isConnected && (
            <button
              onClick={handleManualSync}
              className="ml-auto text-orange-600 hover:text-orange-800 text-xs underline"
            >
              Sync Now
            </button>
          )}
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 p-2 bg-green-50 border border-green-200 rounded-lg mb-4">
        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
        <span className="text-green-700 text-sm">
          Connected ({participantCount} participant
          {participantCount !== 1 ? "s" : ""})
        </span>
        <span className="text-green-600 text-xs ml-auto">
          Last sync: {lastSync.toLocaleTimeString()}
        </span>
      </div>
    );
  };

  // Default poll display
  const renderPollContent = () => {
    if (!poll) return null;

    return (
      <div className="space-y-6">
        {/* Poll Title */}
        <TextContentTitle
          title={poll.title}
          description={poll.description}
          className="mb-6"
        />

        {/* Voting Options */}
        <div className="grid gap-4 md:grid-cols-2">
          {poll.options.map((option) => (
            <Card
              key={option.id}
              pollId={poll.id}
              option={option}
              isVotingMode={true}
              disabled={!poll.isActive || !isConnected}
              className="w-full"
            />
          ))}
        </div>

        {/* Progress Bars */}
        <div className="space-y-3">
          {poll.options.map((option) => (
            <ProgressBarType
              key={`progress-${option.id}`}
              pollId={poll.id}
              optionId={option.id}
              className="w-full"
              showVoteCount={true}
              showAnimation={true}
            />
          ))}
        </div>

        {/* Poll Status */}
        <div className="text-center text-sm text-gray-500">
          {poll.isActive ? (
            <span className="text-green-600">🟢 Live voting session</span>
          ) : (
            <span className="text-gray-500">⏸️ Voting session ended</span>
          )}
          <span className="ml-4">Total votes: {poll.totalVotes}</span>
        </div>
      </div>
    );
  };

  // Main render logic
  if (state.hasError) {
    return (
      <div className={`poll-container ${className}`}>
        {renderErrorFallback()}
      </div>
    );
  }

  if (state.isInitializing || loading) {
    return (
      <div className={`poll-container ${className}`}>
        {renderConnectionStatus()}
        {renderLoadingState()}
      </div>
    );
  }

  return (
    <div className={`poll-container ${className}`}>
      {renderConnectionStatus()}

      {children
        ? // Custom content provided
          children
        : // Default poll content
          renderPollContent()}
    </div>
  );
};

export default PollContainer;
