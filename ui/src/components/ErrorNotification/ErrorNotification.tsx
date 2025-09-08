import { useState, useEffect } from "react";

export interface ErrorNotificationProps {
  error: string | null;
  type?: "error" | "warning" | "info";
  onDismiss?: () => void;
  onRetry?: () => void;
  autoHide?: boolean;
  autoHideDelay?: number;
  className?: string;
  showRetry?: boolean;
  retryText?: string;
}

export const ErrorNotification = ({
  error,
  type = "error",
  onDismiss,
  onRetry,
  autoHide = false,
  autoHideDelay = 5000,
  className = "",
  showRetry = true,
  retryText = "Retry",
}: ErrorNotificationProps) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (error) {
      setIsVisible(true);

      if (autoHide) {
        const timer = setTimeout(() => {
          setIsVisible(false);
          onDismiss?.();
        }, autoHideDelay);

        return () => clearTimeout(timer);
      }
    } else {
      setIsVisible(false);
    }
  }, [error, autoHide, autoHideDelay, onDismiss]);

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss?.();
  };

  const getTypeStyles = () => {
    switch (type) {
      case "error":
        return "bg-red-100 border-red-400 text-red-700";
      case "warning":
        return "bg-yellow-100 border-yellow-400 text-yellow-700";
      case "info":
        return "bg-blue-100 border-blue-400 text-blue-700";
      default:
        return "bg-red-100 border-red-400 text-red-700";
    }
  };

  const getIcon = () => {
    switch (type) {
      case "error":
        return "❌";
      case "warning":
        return "⚠️";
      case "info":
        return "ℹ️";
      default:
        return "❌";
    }
  };

  if (!error || !isVisible) {
    return null;
  }

  return (
    <div
      className={`border rounded-lg p-4 shadow-md transition-all duration-300 ${getTypeStyles()} ${className}`}
      role="alert"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-3">
          <span className="text-lg flex-shrink-0">{getIcon()}</span>
          <div className="flex-1">
            <div className="font-medium text-sm">
              {type === "error" && "Error"}
              {type === "warning" && "Warning"}
              {type === "info" && "Information"}
            </div>
            <div className="text-sm mt-1 break-words">{error}</div>

            {/* Action buttons */}
            <div className="flex items-center space-x-2 mt-3">
              {onRetry && showRetry && (
                <button
                  onClick={onRetry}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors ${
                    type === "error"
                      ? "bg-red-500 hover:bg-red-600 text-white"
                      : type === "warning"
                      ? "bg-yellow-500 hover:bg-yellow-600 text-white"
                      : "bg-blue-500 hover:bg-blue-600 text-white"
                  }`}
                >
                  {retryText}
                </button>
              )}

              <button
                onClick={handleDismiss}
                className="px-3 py-1 text-xs font-medium rounded border border-current hover:bg-current hover:text-white transition-colors"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>

        {/* Close button */}
        <button
          onClick={handleDismiss}
          className="flex-shrink-0 ml-2 text-lg hover:opacity-70 transition-opacity"
          aria-label="Close notification"
        >
          ×
        </button>
      </div>
    </div>
  );
};
