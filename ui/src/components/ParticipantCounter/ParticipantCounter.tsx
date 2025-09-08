import { type ConnectionState } from "../../services/websocketService";

export interface ParticipantCounterProps {
  participantCount: number;
  connectionState: ConnectionState;
  className?: string;
  showIcon?: boolean;
  showLabel?: boolean;
  size?: "sm" | "md" | "lg";
}

export const ParticipantCounter = ({
  participantCount,
  connectionState,
  className = "",
  showIcon = true,
  showLabel = true,
  size = "md",
}: ParticipantCounterProps) => {
  const getSizeClasses = () => {
    switch (size) {
      case "sm":
        return "text-sm px-2 py-1";
      case "lg":
        return "text-lg px-4 py-2";
      default:
        return "text-base px-3 py-1.5";
    }
  };

  const getStatusColor = () => {
    switch (connectionState) {
      case "connected":
        return "bg-green-50 border-green-200 text-green-800";
      case "connecting":
      case "reconnecting":
        return "bg-yellow-50 border-yellow-200 text-yellow-800";
      case "disconnected":
      case "error":
        return "bg-gray-50 border-gray-200 text-gray-600";
      default:
        return "bg-gray-50 border-gray-200 text-gray-600";
    }
  };

  const getIcon = () => {
    if (!showIcon) return null;

    switch (connectionState) {
      case "connected":
        return "👥";
      case "connecting":
      case "reconnecting":
        return "⏳";
      case "disconnected":
      case "error":
        return "👥";
      default:
        return "👥";
    }
  };

  const getLabel = () => {
    if (!showLabel) return null;

    const baseLabel = participantCount === 1 ? "participant" : "participants";

    switch (connectionState) {
      case "connected":
        return `${baseLabel} online`;
      case "connecting":
        return "connecting...";
      case "reconnecting":
        return "reconnecting...";
      case "disconnected":
      case "error":
        return participantCount > 0 ? `${baseLabel} (offline)` : "offline";
      default:
        return baseLabel;
    }
  };

  return (
    <div
      className={`inline-flex items-center space-x-2 border rounded-full ${getSizeClasses()} ${getStatusColor()} ${className}`}
    >
      {showIcon && (
        <span
          className={connectionState === "reconnecting" ? "animate-pulse" : ""}
        >
          {getIcon()}
        </span>
      )}

      <div className="flex items-center space-x-1">
        <span className="font-semibold">{participantCount}</span>
        {showLabel && <span className="text-sm opacity-90">{getLabel()}</span>}
      </div>

      {connectionState === "reconnecting" && (
        <div className="animate-spin text-xs">🔄</div>
      )}
    </div>
  );
};
