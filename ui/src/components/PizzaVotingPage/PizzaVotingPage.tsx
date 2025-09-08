import { useState, useEffect, useCallback } from "react";
import { Card } from "../figma/Card/Card";
import { VotingProgressBar } from "../figma/VotingProgressBar/VotingProgressBar";
import { TextContentTitle } from "../figma/TextContentTitle/TextContentTitle";
import { ThumbsDown } from "../../icons/ThumbsDown/ThumbsDown";
import { ThumbsUp } from "../../icons/ThumbsUp/ThumbsUp";
import { apiService, type ApiError } from "../../services/apiService";
import {
  calculateVotePercentages,
  formatPercentage,
} from "../../utils/percentageCalculations";
import { useWebSocketConnection } from "../../hooks/useWebSocketConnection";
import { useSessionManagement } from "../../hooks/useSessionManagement";
import { ConnectionStatus } from "../ConnectionStatus/ConnectionStatus";
import { ParticipantCounter } from "../ParticipantCounter/ParticipantCounter";
import { ErrorNotification } from "../ErrorNotification/ErrorNotification";
import { LoadingSpinner } from "../LoadingSpinner/LoadingSpinner";
import type {
  PollUpdateEvent,
  VoteCastEvent,
} from "../../services/websocketService";

interface PollOption {
  id: string;
  text: string;
  icon: string;
  votes: number;
  percentage: number;
}

interface PollData {
  id: string;
  title: string;
  description?: string;
  options: PollOption[];
  totalVotes: number;
  isActive: boolean;
  activeParticipants?: number;
}

export const PizzaVotingPage = () => {
  const [pollData, setPollData] = useState<PollData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmittingVote, setIsSubmittingVote] = useState<string | null>(null);
  const [userVote, setUserVote] = useState<string | null>(null);

  // Enhanced error handling states
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [rateLimitInfo, setRateLimitInfo] = useState<{
    isRateLimited: boolean;
    retryAfter?: number;
    message?: string;
  }>({ isRateLimited: false });

  // WebSocket error handling
  const [wsError, setWsError] = useState<string | null>(null);
  const [wsReconnectAttempts, setWsReconnectAttempts] = useState(0);

  // Session management
  const [sessionConflictInfo, setSessionConflictInfo] = useState<{
    detected: boolean;
    message: string;
  } | null>(null);

  const POLL_ID = "pizza-poll-2024";

  // Session management hook
  const {
    error: sessionError,
    validateSession,
    validateSessionForVoting,
    refreshSession,
    clearError: clearSessionError,
  } = useSessionManagement({
    autoValidate: true,
    validationInterval: 5 * 60 * 1000, // 5 minutes
    onSessionExpired: () => {
      console.log("🔑 Session expired, refreshing...");
      setError("Your session has expired. Please refresh the page.");
    },
    onSessionConflict: (sessionInfo) => {
      console.log("⚠️ Session conflict detected:", sessionInfo);
      setSessionConflictInfo({
        detected: true,
        message: `Session conflict detected. Your session was moved from another poll.`,
      });
    },
  });

  // Handle real-time poll updates
  const handlePollUpdate = useCallback((data: PollUpdateEvent) => {
    console.log("📊 Received poll update:", data);

    setPollData((prevData) => {
      const updatedPoll = {
        id: data.pollId,
        title: data.title,
        description: data.description,
        options: data.options.map((option) => ({
          id: option.id,
          text: option.text,
          icon: option.icon,
          votes: option.votes,
          percentage: option.percentage,
        })),
        totalVotes: data.totalVotes,
        isActive: data.isActive,
        activeParticipants: prevData?.activeParticipants || 0,
      };

      return updatedPoll;
    });

    setError(null);
  }, []);

  // Handle real-time vote cast events
  const handleVoteCast = useCallback((data: VoteCastEvent) => {
    console.log("🗳️ Received vote cast:", data);

    setPollData((prevData) => {
      if (!prevData || prevData.id !== data.pollId) return prevData;

      const updatedPoll = {
        ...prevData,
        options: data.options.map((option) => ({
          id: option.id,
          text: option.text,
          icon: option.icon,
          votes: option.votes,
          percentage: option.percentage,
        })),
        totalVotes: data.totalVotes,
      };

      return updatedPoll;
    });

    setIsSubmittingVote(null);
  }, []);

  // Handle connection status changes for sync on reconnect
  const handleConnectionStatus = useCallback((data: any) => {
    console.log("🔗 Connection status update:", data);
  }, []);

  // Enhanced WebSocket error handling
  const handleWebSocketError = useCallback((error: any) => {
    const errorMessage =
      typeof error === "string" ? error : error.message || "WebSocket error";
    setWsError(errorMessage);
    console.error("WebSocket error:", error);
  }, []);

  // WebSocket connection for real-time updates
  const {
    connectionState,
    participantCount,
    lastSync,
    connect,
    reconnectAttempts,
    requestSync,
    error: wsConnectionError,
  } = useWebSocketConnection({
    pollId: POLL_ID,
    autoConnect: true,
    onPollUpdate: handlePollUpdate,
    onVoteCast: handleVoteCast,
    onConnectionStatus: handleConnectionStatus,
    onError: handleWebSocketError,
  });

  // Update WebSocket reconnect attempts for display
  useEffect(() => {
    setWsReconnectAttempts(reconnectAttempts);
  }, [reconnectAttempts]);

  // Load initial poll data
  useEffect(() => {
    loadPollData();
    loadUserVote();
  }, []);

  // Handle connection state changes for sync on reconnect
  useEffect(() => {
    if (connectionState === "connected" && lastSync && requestSync) {
      try {
        const lastSyncTime =
          lastSync instanceof Date ? lastSync : new Date(lastSync);
        const timeSinceLastSync = Date.now() - lastSyncTime.getTime();
        if (timeSinceLastSync > 5000) {
          console.log("🔄 Connection restored - requesting data sync");
          requestSync();
        }
      } catch (error) {
        console.warn("⚠️ Invalid lastSync value:", lastSync, error);
      }
    }
  }, [connectionState, lastSync, requestSync]);

  const loadPollData = async (showRetryIndicator = false) => {
    try {
      if (showRetryIndicator) {
        setIsRetrying(true);
      }
      setError(null);
      setApiError(null);

      const response = await apiService.getPollData();
      setPollData(response.data);

      setWsError(null);
    } catch (err) {
      const error = err as ApiError;
      setApiError(error);
      setError(error.error.message);
      console.error("Failed to load poll data:", err);

      if (error.error.statusCode === 429) {
        setRateLimitInfo({
          isRateLimited: true,
          retryAfter: error.error.retryAfter,
          message: error.error.message,
        });
      }
    } finally {
      setIsLoading(false);
      setIsRetrying(false);
    }
  };

  const loadUserVote = async () => {
    try {
      const response = await apiService.getMyVote();
      if (response.data.hasVoted && response.data.vote) {
        setUserVote(response.data.vote.optionId);
      }
    } catch (err) {
      console.error("Failed to load user vote:", err);
    }
  };

  const handleVoteSubmission = async (optionId: "yes" | "no") => {
    if (isSubmittingVote || rateLimitInfo.isRateLimited) return;

    setIsSubmittingVote(optionId);
    setError(null);
    setApiError(null);
    setRateLimitInfo({ isRateLimited: false });
    setSessionConflictInfo(null);

    try {
      const sessionValidation = await validateSessionForVoting();

      if (!sessionValidation.isValid && sessionValidation.shouldRetry) {
        console.log(
          "🔑 Session validation failed, retrying with new session..."
        );
        refreshSession();
      }

      const response = await apiService.submitVote(optionId);

      setPollData(response.data.poll);
      setUserVote(optionId);

      if (response.data.conflictResolution) {
        const conflict = response.data.conflictResolution;
        console.log("⚠️ Vote conflict resolved:", conflict);

        let conflictMessage = "";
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
        }

        setSessionConflictInfo({
          detected: true,
          message: conflictMessage,
        });

        setTimeout(() => {
          setSessionConflictInfo(null);
        }, 10000);
      }

      console.log("✅ Vote submitted successfully:", {
        optionId,
        totalVotes: response.data.poll.totalVotes,
        conflictResolved: !!response.data.conflictResolution,
        sessionId: sessionValidation.sessionId,
      });
    } catch (err) {
      const error = err as ApiError;
      setApiError(error);
      setError(error.error.message);
      console.error("Failed to submit vote:", err);

      if (error.error.statusCode === 429) {
        setRateLimitInfo({
          isRateLimited: true,
          retryAfter: error.error.retryAfter,
          message: error.error.message,
        });

        if (error.error.retryAfter) {
          setTimeout(() => {
            setRateLimitInfo({ isRateLimited: false });
          }, error.error.retryAfter * 1000);
        }
      } else if (error.error.statusCode === 409) {
        setSessionConflictInfo({
          detected: true,
          message:
            "Concurrent voting detected. Your vote may have been updated by another session.",
        });

        loadPollData();
        loadUserVote();
      }

      setIsSubmittingVote(null);
    }
  };

  // Calculate real-time vote percentages using utility functions
  const calculatePercentages = () => {
    if (!pollData) {
      return calculateVotePercentages(0, 0);
    }

    const yesOption = pollData.options.find((opt) => opt.id === "yes");
    const noOption = pollData.options.find((opt) => opt.id === "no");

    const yesVotes = yesOption?.votes || 0;
    const noVotes = noOption?.votes || 0;

    return calculateVotePercentages(yesVotes, noVotes);
  };

  const getOptionData = (optionId: "yes" | "no") => {
    const percentages = calculatePercentages();
    return percentages[optionId];
  };

  // Handle connection retry
  const handleConnectionRetry = useCallback(() => {
    setError(null);
    setWsError(null);
    setApiError(null);
    connect();
    loadPollData(true);
  }, [connect]);

  // Handle API error retry
  const handleApiRetry = useCallback(() => {
    loadPollData(true);
  }, []);

  // Handle error dismissal
  const handleErrorDismiss = useCallback(() => {
    setError(null);
    setApiError(null);
    setWsError(null);
  }, []);

  const yesData = getOptionData("yes");
  const noData = getOptionData("no");

  // Enhanced loading state
  if (isLoading) {
    return (
      <div className="bg-white min-h-screen w-full flex items-center justify-center">
        <div className="text-center space-y-4 px-4 sm:px-6">
          <LoadingSpinner size="lg" text="Loading Pizza Poll..." />
          <div className="text-gray-600 max-w-md text-sm sm:text-base">
            Please wait while we load the voting data and establish real-time
            connection.
          </div>
          {isRetrying && (
            <div className="text-sm text-blue-600">Retrying connection...</div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className="bg-white grid justify-items-center [align-items:start] w-screen"
      data-model-id="1:1356"
    >
      <div className="bg-color-background-default-default overflow-hidden w-[1146px] h-[1200px] relative">
        <img
          className="absolute w-[1144px] h-[502px] top-0 left-0 aspect-[2.28] object-cover"
          alt="Pizza stock image"
          src="/img/pizza-stock-image-1.png"
        />

        {/* Connection Status - Top Right */}
        <div className="absolute top-4 right-4 z-10">
          <ConnectionStatus
            connectionState={connectionState}
            participantCount={participantCount}
            lastSync={lastSync}
            reconnectAttempts={wsReconnectAttempts}
            error={wsConnectionError || wsError}
            onRetry={handleConnectionRetry}
            className="max-w-sm"
            showParticipantCount={true}
          />
        </div>

        <div className="flex flex-col w-[1146px] h-[200px] items-center justify-center gap-[var(--size-space-800)] pt-[var(--size-space-4000)] pr-[var(--size-space-600)] pb-[var(--size-space-4000)] pl-[var(--size-space-600)] absolute top-[526px] -left-px bg-[url(/img/platform-desktop.png)] bg-cover bg-[50%_50%] bg-color-background-default-default">
          <div className="flex flex-col items-center space-y-3">
            <TextContentTitle
              align="center"
              className="!mt-[-126.00px] !mb-[-126.00px] !flex-[0_0_auto]"
              divClassName="!text-color-text-utilities-text-on-overlay"
              divClassNameOverride="!text-color-text-utilities-text-on-overlay"
              subtitle={`Total votes: ${pollData?.totalVotes || 0}`}
              title="Pizza Poll"
              hasSubtitle={true}
            />

            {/* Participant counter */}
            <ParticipantCounter
              participantCount={participantCount}
              connectionState={connectionState}
              size="md"
              className="bg-white/90 backdrop-blur-sm shadow-sm"
            />
          </div>
        </div>

        {/* Error Notifications */}
        <div className="absolute top-[420px] left-1/2 transform -translate-x-1/2 z-20 w-full max-w-md px-4">
          {sessionConflictInfo?.detected && (
            <ErrorNotification
              error={sessionConflictInfo.message}
              type="info"
              onDismiss={() => setSessionConflictInfo(null)}
              showRetry={false}
              className="mb-3"
            />
          )}

          {sessionError && (
            <ErrorNotification
              error={`Session error: ${sessionError}`}
              type="warning"
              onDismiss={clearSessionError}
              onRetry={() => {
                clearSessionError();
                refreshSession();
                validateSession();
              }}
              showRetry={true}
              retryText="Refresh Session"
              className="mb-3"
            />
          )}

          {apiError && (
            <ErrorNotification
              error={apiError.error.message}
              type="error"
              onDismiss={handleErrorDismiss}
              onRetry={handleApiRetry}
              showRetry={!isRetrying}
              retryText={isRetrying ? "Retrying..." : "Retry"}
              className="mb-3"
            />
          )}

          {rateLimitInfo.isRateLimited && (
            <ErrorNotification
              error={
                rateLimitInfo.message ||
                "Too many requests. Please wait before trying again."
              }
              type="warning"
              onDismiss={() => setRateLimitInfo({ isRateLimited: false })}
              showRetry={false}
              className="mb-3"
            />
          )}

          {wsError && connectionState === "error" && (
            <ErrorNotification
              error={`Connection error: ${wsError}`}
              type="warning"
              onDismiss={() => setWsError(null)}
              onRetry={handleConnectionRetry}
              showRetry={true}
              retryText="Reconnect"
              className="mb-3"
            />
          )}

          {error && !apiError && !wsError && !sessionError && (
            <ErrorNotification
              error={error}
              type="error"
              onDismiss={handleErrorDismiss}
              onRetry={handleApiRetry}
              showRetry={true}
              className="mb-3"
            />
          )}
        </div>

        <div className="absolute w-[1146px] h-[390px] top-[726px] left-0 bg-[url(/img/rectangle-1.png)] bg-[100%_100%]">
          {/* Yes Vote Card */}
          <div className="absolute w-[526px] h-[211px] top-[90px] left-[29px] rounded-[10px]">
            <Card
              assetType="icon"
              body=""
              className="!h-[211px] !rounded-[10px] !shadow-[0px_4px_4px_#00000040] !absolute !left-0 !w-[526px] !top-0"
              direction="horizontal"
              heading="Yes"
              icon={
                isSubmittingVote === "yes" ? (
                  <LoadingSpinner size="sm" color="primary" />
                ) : (
                  <ThumbsUp className="!relative !w-8 !h-8" />
                )
              }
              text={
                isSubmittingVote === "yes"
                  ? "Voting..."
                  : rateLimitInfo.isRateLimited
                  ? `Wait ${rateLimitInfo.retryAfter || ""}s`
                  : userVote === "yes"
                  ? "Voted"
                  : "Vote"
              }
              variant="stroke"
              asset={true}
              button={true}
              onClick={() => handleVoteSubmission("yes")}
              disabled={
                isSubmittingVote !== null || rateLimitInfo.isRateLimited
              }
            />
            <VotingProgressBar
              className="!absolute !left-[188px] !w-[304px] !top-[72px]"
              text={formatPercentage(yesData.percentage)}
              label="Votes"
              percentage={yesData.percentage}
            />
          </div>

          {/* No Vote Card */}
          <div className="absolute w-[531px] h-[211px] top-[90px] left-[572px] rounded-[10px]">
            <Card
              assetType="icon"
              body=""
              className="!border-[#d9d9d9] !h-[211px] !rounded-[10px] !shadow-[0px_4px_4px_#00000040] !absolute !left-0 !w-[531px] !top-0"
              direction="horizontal"
              heading="No"
              icon={
                isSubmittingVote === "no" ? (
                  <LoadingSpinner size="sm" color="primary" />
                ) : (
                  <ThumbsDown className="!relative !w-8 !h-8" />
                )
              }
              text={
                isSubmittingVote === "no"
                  ? "Voting..."
                  : rateLimitInfo.isRateLimited
                  ? `Wait ${rateLimitInfo.retryAfter || ""}s`
                  : userVote === "no"
                  ? "Voted"
                  : "Vote"
              }
              variant="stroke"
              asset={true}
              button={true}
              onClick={() => handleVoteSubmission("no")}
              disabled={
                isSubmittingVote !== null || rateLimitInfo.isRateLimited
              }
            />
            <VotingProgressBar
              className="!absolute !left-[184px] !w-[308px] !top-[78px]"
              text={formatPercentage(noData.percentage)}
              label="Votes"
              percentage={noData.percentage}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
