import React, { useState, useEffect } from "react";
import { useErrorHandler } from "../../hooks/useErrorHandler";
import { useWebSocket } from "../../hooks/useWebSocket";
import { useConnectionStore } from "../../stores/connectionStore";
import { usePollStore } from "../../stores/pollStore";
import { useVotingStore } from "../../stores/votingStore";
import { ErrorNotification } from "../ErrorNotification/ErrorNotification";

interface ErrorRecoveryProps {
  children: React.ReactNode;
}

export const ErrorRecovery: React.FC<ErrorRecoveryProps> = ({ children }) => {
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoveryAttempts, setRecoveryAttempts] = useState(0);
  const maxRecoveryAttempts = 3;

  const {
    currentError,
    handleError,
    handleWebSocketError,
    handleVotingError,
    dismissError,
    getErrorStats,
  } = useErrorHandler({
    autoHide: true,
    autoHideDelay: 5000,
    logErrors: true,
  });

  const { isConnected, isReconnecting, connect } = useWebSocket(false);
  const { isConnected: connectionStoreConnected } = useConnectionStore();
  const { error: pollError } = usePollStore();
  const { hasPendingVotes, pendingVotes } = useVotingStore();

  // Monitor connection status and handle connection errors
  useEffect(() => {
    if (!isConnected && !isReconnecting && connectionStoreConnected === false) {
      handleWebSocketError(new Error("WebSocket connection lost"), {
        isConnected,
        isReconnecting,
        timestamp: new Date().toISOString(),
      });
    }
  }, [
    isConnected,
    isReconnecting,
    connectionStoreConnected,
    handleWebSocketError,
  ]);

  // Monitor poll errors
  useEffect(() => {
    if (pollError) {
      handleError(new Error(pollError), "POLL_ERROR", {
        pollError,
        timestamp: new Date().toISOString(),
      });
    }
  }, [pollError, handleError]);

  // Monitor pending votes and handle voting errors
  useEffect(() => {
    if (hasPendingVotes && pendingVotes.length > 0) {
      // If we have pending votes but no connection, it's likely a voting error
      if (!isConnected) {
        handleVotingError(
          new Error("Votes are pending due to connection issues"),
          {
            pendingVotesCount: pendingVotes.length,
            pendingVotes,
            timestamp: new Date().toISOString(),
          }
        );
      }
    }
  }, [hasPendingVotes, pendingVotes, isConnected, handleVotingError]);

  // Auto-recovery logic
  const attemptRecovery = async () => {
    if (isRecovering || recoveryAttempts >= maxRecoveryAttempts) {
      return;
    }

    setIsRecovering(true);
    setRecoveryAttempts((prev) => prev + 1);

    try {
      console.log(
        `Attempting error recovery (attempt ${recoveryAttempts + 1})`
      );

      // Try to reconnect WebSocket
      if (!isConnected) {
        await connect();

        // Wait a moment for connection to stabilize
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }

      // Clear poll errors if connection is restored
      if (isConnected && pollError) {
        usePollStore.getState().clearError();
      }

      // If we have pending votes and connection is restored, they should be processed automatically
      // by the WebSocket service

      console.log("Error recovery attempt completed");

      // Reset recovery attempts on successful recovery
      if (isConnected) {
        setRecoveryAttempts(0);
      }
    } catch (error) {
      console.error("Error recovery failed:", error);
      handleError(error as Error, "RECOVERY_ERROR", {
        recoveryAttempt: recoveryAttempts + 1,
        maxAttempts: maxRecoveryAttempts,
      });
    } finally {
      setIsRecovering(false);
    }
  };

  // Enhanced error actions with recovery
  const enhancedCurrentError = currentError
    ? {
        ...currentError,
        recoveryActions: [
          ...currentError.recoveryActions,
          ...(recoveryAttempts < maxRecoveryAttempts
            ? [
                {
                  label: isRecovering ? "Recovering..." : "Auto Recover",
                  action: attemptRecovery,
                  primary: false,
                },
              ]
            : []),
          {
            label: "Refresh Page",
            action: () => window.location.reload(),
            primary: currentError.severity === "critical",
          },
        ],
      }
    : null;

  // Auto-recovery for critical errors
  useEffect(() => {
    if (currentError?.severity === "critical" && recoveryAttempts === 0) {
      // Automatically attempt recovery for critical errors
      setTimeout(attemptRecovery, 1000);
    }
  }, [currentError?.severity, recoveryAttempts]);

  // Recovery status indicator
  const RecoveryStatus = () => {
    const stats = getErrorStats();

    if (!stats.hasErrors && isConnected) {
      return null;
    }

    return (
      <div className="fixed bottom-4 left-4 z-40">
        <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 max-w-sm">
          <div className="flex items-center space-x-2">
            <div
              className={`w-2 h-2 rounded-full ${
                isConnected
                  ? "bg-green-500"
                  : isReconnecting || isRecovering
                  ? "bg-yellow-500 animate-pulse"
                  : "bg-red-500"
              }`}
            />
            <span className="text-sm text-gray-700">
              {isConnected
                ? "Connected"
                : isReconnecting || isRecovering
                ? "Recovering..."
                : "Disconnected"}
            </span>
          </div>

          {stats.hasErrors && (
            <div className="mt-2 text-xs text-gray-500">
              {stats.total} error{stats.total !== 1 ? "s" : ""} logged
              {recoveryAttempts > 0 && (
                <span className="ml-1">
                  • {recoveryAttempts}/{maxRecoveryAttempts} recovery attempts
                </span>
              )}
            </div>
          )}

          {hasPendingVotes && pendingVotes.length > 0 && (
            <div className="mt-1 text-xs text-blue-600">
              {pendingVotes.length} vote{pendingVotes.length !== 1 ? "s" : ""}{" "}
              pending
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {children}

      <ErrorNotification
        error={enhancedCurrentError}
        onDismiss={dismissError}
        autoHide={currentError?.severity === "low"}
        autoHideDelay={5000}
      />

      <RecoveryStatus />

      {/* Global error recovery overlay for critical errors */}
      {currentError?.severity === "critical" && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-md mx-4">
            <div className="flex items-center justify-center w-12 h-12 mx-auto bg-red-100 rounded-full mb-4">
              <svg
                className="w-6 h-6 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            </div>

            <h3 className="text-lg font-medium text-gray-900 text-center mb-2">
              {currentError.title}
            </h3>

            <p className="text-gray-600 text-center mb-6">
              {currentError.message}
            </p>

            <div className="flex space-x-3">
              {isRecovering ? (
                <div className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md text-center">
                  <div className="flex items-center justify-center">
                    <svg
                      className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      ></circle>
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      ></path>
                    </svg>
                    Recovering...
                  </div>
                </div>
              ) : (
                <>
                  <button
                    onClick={attemptRecovery}
                    disabled={recoveryAttempts >= maxRecoveryAttempts}
                    className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                    {recoveryAttempts >= maxRecoveryAttempts
                      ? "Max Attempts"
                      : "Try Recovery"}
                  </button>
                  <button
                    onClick={() => window.location.reload()}
                    className="flex-1 bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
                  >
                    Reload Page
                  </button>
                </>
              )}
            </div>

            {recoveryAttempts > 0 && (
              <div className="mt-3 text-center text-sm text-gray-500">
                Recovery attempts: {recoveryAttempts}/{maxRecoveryAttempts}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
