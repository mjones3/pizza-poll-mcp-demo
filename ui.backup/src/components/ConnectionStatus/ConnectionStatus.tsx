import React, { useCallback, useMemo } from "react";
import { useConnectionStatus } from "../../hooks/useConnectionStatus";
import { useOfflineSupport } from "../../hooks/useOfflineSupport";

interface ConnectionStatusProps {
  className?: string;
  showParticipantCount?: boolean;
  showReconnectButton?: boolean;
  showLastSync?: boolean;
  compact?: boolean;
  onReconnect?: () => void;
  onDisconnect?: () => void;
}

/**
 * ConnectionStatus Component
 *
 * Displays real-time connection status with visual indicators for:
 * - Connected, disconnected, and reconnecting states
 * - Participant count with live updates
 * - Manual reconnection functionality
 *
 * Requirements: 4.2, 9.2, 9.3, 12.1
 */
export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({
  className = "",
  showParticipantCount = true,
  showReconnectButton = true,
  showLastSync = false,
  compact = false,
  onReconnect,
  onDisconnect,
}) => {
  const {
    isConnected,
    isReconnecting,
    isOnline,
    isOffline,
    participantCount,
    lastSync,
    reconnectAttempts,
    maxReconnectAttempts,
    connectionQuality,
    statusMessage,
    canPerformRealtimeActions,
    nextReconnectDelay,
    manualReconnect,
    disconnect,
    offlineDuration,
  } = useConnectionStatus();

  const { offlineStatus, hasAnyOfflineData } = useOfflineSupport();

  // Handle reconnection with custom callback support
  const handleReconnect = useCallback(async () => {
    if (onReconnect) {
      onReconnect();
    } else {
      await manualReconnect();
    }
  }, [onReconnect, manualReconnect]);

  // Handle disconnection with custom callback support
  const handleDisconnect = useCallback(() => {
    if (onDisconnect) {
      onDisconnect();
    } else {
      disconnect();
    }
  }, [onDisconnect, disconnect]);

  // Get connection status icon and color
  const getConnectionIndicator = useMemo(() => {
    if (isOffline || !isOnline) {
      return {
        icon: "🔴",
        color: "text-red-600",
        bgColor: "bg-red-50",
        borderColor: "border-red-200",
        dotColor: "bg-red-500",
      };
    }

    if (isReconnecting) {
      return {
        icon: "🟡",
        color: "text-yellow-600",
        bgColor: "bg-yellow-50",
        borderColor: "border-yellow-200",
        dotColor: "bg-yellow-500",
      };
    }

    if (!isConnected) {
      return {
        icon: "🔴",
        color: "text-red-600",
        bgColor: "bg-red-50",
        borderColor: "border-red-200",
        dotColor: "bg-red-500",
      };
    }

    // Connected states based on quality
    switch (connectionQuality) {
      case "poor":
        return {
          icon: "🟡",
          color: "text-yellow-600",
          bgColor: "bg-yellow-50",
          borderColor: "border-yellow-200",
          dotColor: "bg-yellow-500",
        };
      case "good":
      default:
        return {
          icon: "🟢",
          color: "text-green-600",
          bgColor: "bg-green-50",
          borderColor: "border-green-200",
          dotColor: "bg-green-500",
        };
    }
  }, [isOffline, isOnline, isConnected, isReconnecting, connectionQuality]);

  // Get status message that respects showParticipantCount setting
  const getDisplayStatusMessage = useCallback(() => {
    if (!showParticipantCount) {
      // Return status message without participant count
      if (isOffline || !isOnline) {
        const queuedCount =
          offlineStatus.offlineVoteCount + offlineStatus.queuedVoteCount;
        return queuedCount > 0 ? `Offline (${queuedCount} queued)` : "Offline";
      }
      if (isReconnecting) {
        return `Reconnecting... (attempt ${reconnectAttempts}/${maxReconnectAttempts})`;
      }
      if (!isConnected) {
        if (reconnectAttempts >= maxReconnectAttempts) {
          return "Connection failed";
        }
        return "Disconnected";
      }
      return "Connected";
    }
    return statusMessage;
  }, [
    showParticipantCount,
    statusMessage,
    isOffline,
    isOnline,
    isConnected,
    isReconnecting,
    reconnectAttempts,
    maxReconnectAttempts,
    offlineStatus,
  ]);

  // Get detailed status text
  const getDetailedStatus = useCallback(() => {
    if (isOffline || !isOnline) {
      const queuedCount =
        offlineStatus.offlineVoteCount + offlineStatus.queuedVoteCount;
      const durationText =
        offlineDuration > 60000
          ? `${Math.round(offlineDuration / 60000)}m`
          : `${Math.round(offlineDuration / 1000)}s`;

      if (queuedCount > 0) {
        return `Offline for ${durationText}. ${queuedCount} vote${
          queuedCount === 1 ? "" : "s"
        } queued for sync.`;
      }
      return `Offline for ${durationText}. Votes will be queued until connection is restored.`;
    }

    if (isReconnecting) {
      return `Reconnecting... (attempt ${reconnectAttempts}/${maxReconnectAttempts})${
        nextReconnectDelay !== "now"
          ? ` - next attempt in ${nextReconnectDelay}`
          : ""
      }`;
    }

    if (!isConnected) {
      if (reconnectAttempts >= maxReconnectAttempts) {
        return "Connection failed after multiple attempts. Please refresh the page.";
      }
      return "Disconnected from server. Votes will be queued until reconnected.";
    }

    if (connectionQuality === "poor") {
      return "Connection is unstable. Some features may be delayed.";
    }

    const syncingText = offlineStatus.isProcessingOfflineVotes
      ? " Syncing offline votes..."
      : "";
    return `Connected and ready for real-time updates.${syncingText}`;
  }, [
    isOffline,
    isOnline,
    isConnected,
    isReconnecting,
    reconnectAttempts,
    maxReconnectAttempts,
    nextReconnectDelay,
    connectionQuality,
    offlineStatus,
    offlineDuration,
  ]);

  // Render compact version
  if (compact) {
    return (
      <div className={`inline-flex items-center gap-2 ${className}`}>
        <div
          className={`w-2 h-2 rounded-full ${getConnectionIndicator.dotColor} ${
            isReconnecting ? "animate-pulse" : ""
          }`}
          title={statusMessage}
        />
        <span className={`text-sm ${getConnectionIndicator.color}`}>
          {isConnected
            ? "Connected"
            : isReconnecting
            ? "Reconnecting"
            : "Offline"}
        </span>
        {showParticipantCount && isConnected && participantCount > 0 && (
          <span className="text-xs text-gray-500">({participantCount})</span>
        )}
      </div>
    );
  }

  // Render full version
  return (
    <div
      className={`flex items-center justify-between p-3 rounded-lg border ${getConnectionIndicator.bgColor} ${getConnectionIndicator.borderColor} ${className}`}
    >
      <div className="flex items-center gap-3 flex-1">
        {/* Connection Status Indicator */}
        <div className="flex items-center gap-2">
          <div
            className={`w-3 h-3 rounded-full ${
              getConnectionIndicator.dotColor
            } ${isReconnecting ? "animate-pulse" : ""}`}
            aria-label={`Connection status: ${
              isConnected
                ? "connected"
                : isReconnecting
                ? "reconnecting"
                : "disconnected"
            }`}
          />
          <div className="flex flex-col">
            <span
              className={`font-medium text-sm ${getConnectionIndicator.color}`}
            >
              {getDisplayStatusMessage()}
            </span>
            <span className="text-xs text-gray-600">{getDetailedStatus()}</span>
          </div>
        </div>

        {/* Participant Count */}
        {showParticipantCount && isConnected && (
          <div className="flex items-center gap-1 text-sm text-gray-600">
            <span className="text-lg" role="img" aria-label="participants">
              👥
            </span>
            <span>
              {participantCount} participant{participantCount !== 1 ? "s" : ""}
            </span>
          </div>
        )}

        {/* Last Sync Time */}
        {showLastSync && isConnected && (
          <div className="text-xs text-gray-500">
            Last sync: {lastSync.toLocaleTimeString()}
          </div>
        )}
      </div>

      {/* Action Buttons */}
      {showReconnectButton && (
        <div className="flex items-center gap-2">
          {!isConnected && !isReconnecting && (
            <button
              onClick={handleReconnect}
              disabled={!isOnline}
              className="px-3 py-1 text-xs font-medium text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              aria-label="Manually reconnect to server"
            >
              Reconnect
            </button>
          )}

          {isConnected && (
            <button
              onClick={handleDisconnect}
              className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-200 rounded hover:bg-gray-300 transition-colors"
              aria-label="Disconnect from server"
            >
              Disconnect
            </button>
          )}

          {isReconnecting && (
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin"></div>
              <span>Reconnecting...</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default ConnectionStatus;
