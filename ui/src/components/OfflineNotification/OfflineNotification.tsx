import React from "react";
import { useOfflineSupport } from "../../hooks/useOfflineSupport";
import { useConnectionStatus } from "../../hooks/useConnectionStatus";

interface OfflineNotificationProps {
  className?: string;
  showDetails?: boolean;
}

export const OfflineNotification: React.FC<OfflineNotificationProps> = ({
  className = "",
  showDetails = false,
}) => {
  const { offlineMessage, offlineStatus, hasAnyOfflineData, needsAttention } =
    useOfflineSupport();
  const { connectionQuality, offlineDuration } = useConnectionStatus();

  if (!offlineMessage && !hasAnyOfflineData) {
    return null;
  }

  const getNotificationStyle = () => {
    if (needsAttention) {
      return "bg-yellow-50 border-yellow-200 text-yellow-800";
    }
    if (connectionQuality === "offline") {
      return "bg-gray-50 border-gray-200 text-gray-700";
    }
    return "bg-blue-50 border-blue-200 text-blue-700";
  };

  const getIconColor = () => {
    if (needsAttention) return "text-yellow-500";
    if (connectionQuality === "offline") return "text-gray-400";
    return "text-blue-500";
  };

  const formatDuration = (ms: number) => {
    if (ms < 60000) return `${Math.round(ms / 1000)}s`;
    return `${Math.round(ms / 60000)}m`;
  };

  return (
    <div
      className={`rounded-lg border p-3 ${getNotificationStyle()} ${className}`}
    >
      <div className="flex items-start">
        <div className={`flex-shrink-0 ${getIconColor()}`}>
          {needsAttention ? (
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z"
                clipRule="evenodd"
              />
            </svg>
          ) : connectionQuality === "offline" ? (
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M18.364 5.636l-12.728 12.728m0 0L12 12m-6.364 6.364L12 12m6.364-6.364L12 12"
              />
            </svg>
          ) : (
            <svg
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
          )}
        </div>

        <div className="ml-3 flex-1">
          <p className="text-sm font-medium">{offlineMessage}</p>

          {showDetails && (
            <div className="mt-2 text-xs opacity-75">
              {offlineStatus.isOffline && (
                <p>Offline for {formatDuration(offlineDuration)}</p>
              )}

              {offlineStatus.queuedVoteCount > 0 && (
                <p>{offlineStatus.queuedVoteCount} votes queued</p>
              )}

              {offlineStatus.offlineVoteCount > 0 && (
                <p>
                  {offlineStatus.offlineVoteCount} offline votes pending sync
                </p>
              )}

              {offlineStatus.conflictedVoteCount > 0 && (
                <p>
                  {offlineStatus.conflictedVoteCount} votes need conflict
                  resolution
                </p>
              )}

              {offlineStatus.isProcessingOfflineVotes && (
                <p>Syncing offline votes...</p>
              )}
            </div>
          )}
        </div>

        {needsAttention && (
          <div className="ml-3">
            <button
              type="button"
              className="text-xs bg-yellow-100 hover:bg-yellow-200 text-yellow-800 px-2 py-1 rounded"
              onClick={() => {
                // This could open a conflict resolution modal
                console.log("Open conflict resolution");
              }}
            >
              Resolve
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
