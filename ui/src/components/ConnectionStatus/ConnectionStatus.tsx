import { type ConnectionState } from "../../services/websocketService";

export interface ConnectionStatusProps {
  connectionState: ConnectionState;
  participantCount: number;
  lastSync: Date | null;
  reconnectAttempts: number;
  error: string | null;
  onRetry?: () => void;
  className?: string;
  showParticipantCount?: boolean;
  compact?: boolean;
}

export const ConnectionStatus = ({
  connectionState,
  participantCount,
  lastSync,
  reconnectAttempts,
  error,
  onRetry,
  className = "",
  showParticipantCount = true,
  compact = false,
}: ConnectionStatusProps) => {
  const getStatusColor = () => {
    switch (connectionState) {
      case "connected":
        return "bg-green-100 border-green-400 text-green-700";
      case "connecting":
      case "reconnecting":
        return "bg-yellow-100 border-yellow-400 text-yellow-700";
      case "disconnected":
      case "error":
        return "bg-red-100 border-red-400 text-red-700";
      default:
        return "bg-gray-100 border-gray-400 text-gray-700";
    }
  };

  const getStatusIcon = () => {
    switch (connectionState) {
      case "connected":
        return "🟢";
      case "connecting":
        return "🟡";
      case "reconnecting":
        return "🔄";
      case "disconnected":
      case "error":
        return "🔴";
      default:
        return "⚪";
    }
  };

  const getStatusText = () => {
    switch (connectionState) {
      case "connected":
        return "Connected";
      case "connecting":
        return "Connecting...";
      case "reconnecting":
        return `Reconnecting... (${reconnectAttempts}/5)`;
      case "disconnected":
        return "Disconnected";
      case "error":
        return "Connection Error";
      default:
        return "Unknown";
    }
  };

  const getStatusDescription = () => {
    switch (connectionState) {
      case "connected":
        return "Real-time updates active";
      case "connecting":
        return "Establishing connection...";
      case "reconnecting":
        return "Attempting to restore connection";
      case "disconnected":
        return "No real-time updates";
      case "error":
        return "Connection failed";
      default:
        return "";
    }
  };

  const formatLastSync = () => {
    if (!lastSync) return "Never";

    const now = new Date();
    const syncDate = lastSync instanceof Date ? lastSync : new Date(lastSync);
    const diffMs = now.getTime() - syncDate.getTime();
    const diffSeconds = Math.floor(diffMs / 1000);

    if (diffSeconds < 60) {
      return `${diffSeconds}s ago`;
    } else if (diffSeconds < 3600) {
      return `${Math.floor(diffSeconds / 60)}m ago`;
    } else {
      return lastSync.toLocaleTimeString();
    }
  };

  if (compact) {
    return (
      <div
        className={`inline-flex items-center space-x-2 px-2 py-1 rounded-md text-sm ${getStatusColor()} ${className}`}
      >
        <span className="text-sm">{getStatusIcon()}</span>
        <span className="font-medium">{getStatusText()}</span>
        {showParticipantCount && connectionState === "connected" && (
          <span className="text-xs">• {participantCount} online</span>
        )}
      </div>
    );
  }

  return (
    <div className={`border rounded-lg p-3 ${getStatusColor()} ${className}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-lg">{getStatusIcon()}</span>
          <div className="flex flex-col">
            <span className="font-medium">{getStatusText()}</span>
            <span className="text-xs opacity-75">{getStatusDescription()}</span>
          </div>
        </div>

        {showParticipantCount && connectionState === "connected" && (
          <div className="text-right">
            <div className="text-sm font-medium">👥 {participantCount}</div>
            <div className="text-xs opacity-75">
              participant{participantCount !== 1 ? "s" : ""}
            </div>
          </div>
        )}
      </div>

      {/* Participant count for non-connected states */}
      {showParticipantCount &&
        connectionState !== "connected" &&
        participantCount > 0 && (
          <div className="mt-2 text-sm opacity-75">
            Last known: {participantCount} participant
            {participantCount !== 1 ? "s" : ""}
          </div>
        )}

      {/* Error message */}
      {error && (
        <div className="mt-2 text-sm">
          <div className="font-medium">Error:</div>
          <div className="break-words">{error}</div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-2 px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-xs rounded transition-colors"
            >
              Retry Connection
            </button>
          )}
        </div>
      )}

      {/* Connection details */}
      {connectionState === "connected" && lastSync && (
        <div className="mt-2 text-xs opacity-75 border-t pt-2">
          <div>Last sync: {formatLastSync()}</div>
        </div>
      )}

      {/* Reconnection progress */}
      {connectionState === "reconnecting" && (
        <div className="mt-2 text-xs">
          <div className="flex items-center space-x-2">
            <div className="animate-spin">🔄</div>
            <span>Reconnecting... (attempt {reconnectAttempts}/5)</span>
          </div>
          <div className="mt-1 text-xs opacity-75">
            Please wait while we restore your connection
          </div>
        </div>
      )}

      {/* Disconnected state guidance */}
      {connectionState === "disconnected" && (
        <div className="mt-2 text-xs opacity-75">
          <div>You may not receive real-time updates</div>
          {onRetry && (
            <button
              onClick={onRetry}
              className="mt-1 text-blue-600 hover:text-blue-800 underline"
            >
              Try to reconnect
            </button>
          )}
        </div>
      )}
    </div>
  );
};
