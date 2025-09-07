import React, { useState, useEffect } from "react";
import { UserFriendlyError } from "../../services/errorService";

interface ErrorNotificationProps {
  error: UserFriendlyError | null;
  onDismiss: () => void;
  autoHide?: boolean;
  autoHideDelay?: number;
}

export const ErrorNotification: React.FC<ErrorNotificationProps> = ({
  error,
  onDismiss,
  autoHide = false,
  autoHideDelay = 5000,
}) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (error) {
      setIsVisible(true);

      if (autoHide && error.severity === "low") {
        const timer = setTimeout(() => {
          handleDismiss();
        }, autoHideDelay);

        return () => clearTimeout(timer);
      }
    } else {
      setIsVisible(false);
    }
  }, [error, autoHide, autoHideDelay]);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(onDismiss, 300); // Wait for animation to complete
  };

  if (!error || !isVisible) {
    return null;
  }

  const getSeverityStyles = () => {
    switch (error.severity) {
      case "critical":
        return {
          container: "bg-red-50 border-red-200",
          icon: "text-red-400",
          title: "text-red-800",
          message: "text-red-700",
          button: "bg-red-100 text-red-800 hover:bg-red-200",
        };
      case "high":
        return {
          container: "bg-orange-50 border-orange-200",
          icon: "text-orange-400",
          title: "text-orange-800",
          message: "text-orange-700",
          button: "bg-orange-100 text-orange-800 hover:bg-orange-200",
        };
      case "medium":
        return {
          container: "bg-yellow-50 border-yellow-200",
          icon: "text-yellow-400",
          title: "text-yellow-800",
          message: "text-yellow-700",
          button: "bg-yellow-100 text-yellow-800 hover:bg-yellow-200",
        };
      case "low":
        return {
          container: "bg-blue-50 border-blue-200",
          icon: "text-blue-400",
          title: "text-blue-800",
          message: "text-blue-700",
          button: "bg-blue-100 text-blue-800 hover:bg-blue-200",
        };
      default:
        return {
          container: "bg-gray-50 border-gray-200",
          icon: "text-gray-400",
          title: "text-gray-800",
          message: "text-gray-700",
          button: "bg-gray-100 text-gray-800 hover:bg-gray-200",
        };
    }
  };

  const styles = getSeverityStyles();

  const getIcon = () => {
    switch (error.severity) {
      case "critical":
      case "high":
        return (
          <svg
            className={`h-5 w-5 ${styles.icon}`}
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
        );
      case "medium":
        return (
          <svg
            className={`h-5 w-5 ${styles.icon}`}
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
        );
      case "low":
        return (
          <svg
            className={`h-5 w-5 ${styles.icon}`}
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
        );
      default:
        return (
          <svg
            className={`h-5 w-5 ${styles.icon}`}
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
        );
    }
  };

  return (
    <div
      className={`fixed top-4 right-4 max-w-md w-full z-50 transform transition-all duration-300 ${
        isVisible ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
      }`}
    >
      <div className={`border rounded-lg shadow-lg p-4 ${styles.container}`}>
        <div className="flex">
          <div className="flex-shrink-0">{getIcon()}</div>
          <div className="ml-3 flex-1">
            <h3 className={`text-sm font-medium ${styles.title}`}>
              {error.title}
            </h3>
            <div className={`mt-2 text-sm ${styles.message}`}>
              <p>{error.message}</p>
            </div>
            {error.recoveryActions.length > 0 && (
              <div className="mt-3 flex space-x-2">
                {error.recoveryActions.map((action, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      action.action();
                      if (!action.primary) {
                        handleDismiss();
                      }
                    }}
                    className={`text-sm px-3 py-1 rounded transition-colors ${
                      action.primary
                        ? `${styles.button} font-medium`
                        : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-300"
                    }`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="ml-4 flex-shrink-0">
            <button
              onClick={handleDismiss}
              className={`inline-flex text-sm ${styles.message} hover:opacity-75`}
            >
              <span className="sr-only">Dismiss</span>
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
