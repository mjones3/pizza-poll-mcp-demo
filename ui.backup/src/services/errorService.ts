interface ErrorReport {
  type: string;
  message: string;
  stack?: string;
  context?: Record<string, any>;
  timestamp: string;
  userAgent: string;
  url: string;
  userId?: string;
  sessionId?: string;
}

interface ErrorRecoveryAction {
  label: string;
  action: () => void;
  primary?: boolean;
}

export interface UserFriendlyError {
  title: string;
  message: string;
  recoveryActions: ErrorRecoveryAction[];
  severity: "low" | "medium" | "high" | "critical";
}

class ErrorService {
  private errorQueue: ErrorReport[] = [];
  private maxQueueSize = 50;

  /**
   * Log an error with context information
   */
  logError(
    error: Error | string,
    type: string = "UNKNOWN_ERROR",
    context?: Record<string, any>
  ): void {
    const errorReport: ErrorReport = {
      type,
      message: typeof error === "string" ? error : error.message,
      stack: typeof error === "object" ? error.stack : undefined,
      context,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      url: window.location.href,
    };

    // Add to queue
    this.errorQueue.push(errorReport);

    // Maintain queue size
    if (this.errorQueue.length > this.maxQueueSize) {
      this.errorQueue.shift();
    }

    // Log to console in development
    if (process.env.NODE_ENV === "development") {
      console.group(`🚨 Error Service - ${type}`);
      console.error("Error:", error);
      console.error("Context:", context);
      console.error("Full Report:", errorReport);
      console.groupEnd();
    }

    // In production, you might want to send to an error reporting service
    // this.sendToErrorReportingService(errorReport);
  }

  /**
   * Convert technical errors to user-friendly messages
   */
  getUserFriendlyError(
    error: Error | string,
    type?: string
  ): UserFriendlyError {
    const errorMessage = typeof error === "string" ? error : error.message;
    const errorType = type || this.inferErrorType(errorMessage);

    switch (errorType) {
      case "WEBSOCKET_CONNECTION_ERROR":
        return {
          title: "Connection Problem",
          message:
            "Unable to connect to the live voting system. You can still view results, but they may not update automatically.",
          recoveryActions: [
            {
              label: "Retry Connection",
              action: () => window.location.reload(),
              primary: true,
            },
            {
              label: "Continue Offline",
              action: () => {}, // No-op, just dismiss
            },
          ],
          severity: "medium",
        };

      case "WEBSOCKET_RECONNECTION_FAILED":
        return {
          title: "Connection Lost",
          message:
            "Lost connection to the voting system and unable to reconnect automatically. Your votes may not be saved.",
          recoveryActions: [
            {
              label: "Refresh Page",
              action: () => window.location.reload(),
              primary: true,
            },
          ],
          severity: "high",
        };

      case "VOTE_SUBMISSION_ERROR":
        return {
          title: "Vote Not Recorded",
          message:
            "Your vote could not be submitted. Please check your connection and try again.",
          recoveryActions: [
            {
              label: "Try Again",
              action: () => {}, // Will be handled by the voting component
              primary: true,
            },
            {
              label: "Refresh Page",
              action: () => window.location.reload(),
            },
          ],
          severity: "medium",
        };

      case "POLL_LOAD_ERROR":
        return {
          title: "Unable to Load Poll",
          message:
            "Could not load the poll data. Please check your internet connection and try again.",
          recoveryActions: [
            {
              label: "Retry",
              action: () => window.location.reload(),
              primary: true,
            },
          ],
          severity: "high",
        };

      case "NETWORK_ERROR":
        return {
          title: "Network Error",
          message:
            "Unable to connect to the server. Please check your internet connection.",
          recoveryActions: [
            {
              label: "Retry",
              action: () => window.location.reload(),
              primary: true,
            },
            {
              label: "Check Connection",
              action: () => {
                if (navigator.onLine) {
                  alert(
                    "Your internet connection appears to be working. The server may be temporarily unavailable."
                  );
                } else {
                  alert(
                    "You appear to be offline. Please check your internet connection."
                  );
                }
              },
            },
          ],
          severity: "high",
        };

      case "VALIDATION_ERROR":
        return {
          title: "Invalid Input",
          message:
            "The information provided is not valid. Please check your input and try again.",
          recoveryActions: [
            {
              label: "Try Again",
              action: () => {}, // Will be handled by the form component
              primary: true,
            },
          ],
          severity: "low",
        };

      case "PERMISSION_ERROR":
        return {
          title: "Access Denied",
          message: "You do not have permission to perform this action.",
          recoveryActions: [
            {
              label: "Go Back",
              action: () => window.history.back(),
              primary: true,
            },
          ],
          severity: "medium",
        };

      default:
        return {
          title: "Something Went Wrong",
          message:
            "An unexpected error occurred. Please try refreshing the page or contact support if the problem persists.",
          recoveryActions: [
            {
              label: "Refresh Page",
              action: () => window.location.reload(),
              primary: true,
            },
            {
              label: "Report Issue",
              action: () => {
                const errorInfo = `Error: ${errorMessage}\nTime: ${new Date().toISOString()}\nURL: ${
                  window.location.href
                }`;
                const mailtoLink = `mailto:support@example.com?subject=Pizza Polling App Error&body=${encodeURIComponent(
                  errorInfo
                )}`;
                window.open(mailtoLink);
              },
            },
          ],
          severity: "medium",
        };
    }
  }

  /**
   * Infer error type from error message
   */
  private inferErrorType(message: string): string {
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes("websocket") || lowerMessage.includes("socket")) {
      if (lowerMessage.includes("reconnect")) {
        return "WEBSOCKET_RECONNECTION_FAILED";
      }
      return "WEBSOCKET_CONNECTION_ERROR";
    }

    if (lowerMessage.includes("vote") || lowerMessage.includes("voting")) {
      return "VOTE_SUBMISSION_ERROR";
    }

    if (lowerMessage.includes("poll")) {
      return "POLL_LOAD_ERROR";
    }

    if (
      lowerMessage.includes("network") ||
      lowerMessage.includes("fetch") ||
      lowerMessage.includes("connection")
    ) {
      return "NETWORK_ERROR";
    }

    if (
      lowerMessage.includes("validation") ||
      lowerMessage.includes("invalid")
    ) {
      return "VALIDATION_ERROR";
    }

    if (
      lowerMessage.includes("permission") ||
      lowerMessage.includes("unauthorized") ||
      lowerMessage.includes("forbidden")
    ) {
      return "PERMISSION_ERROR";
    }

    return "UNKNOWN_ERROR";
  }

  /**
   * Get recent errors for debugging
   */
  getRecentErrors(limit: number = 10): ErrorReport[] {
    return this.errorQueue.slice(-limit);
  }

  /**
   * Clear error queue
   */
  clearErrors(): void {
    this.errorQueue = [];
  }

  /**
   * Check if there are critical errors
   */
  hasCriticalErrors(): boolean {
    return this.errorQueue.some(
      (error) =>
        error.type.includes("CRITICAL") ||
        error.type.includes("WEBSOCKET_RECONNECTION_FAILED")
    );
  }

  /**
   * Get error statistics
   */
  getErrorStats(): { total: number; byType: Record<string, number> } {
    const byType: Record<string, number> = {};

    this.errorQueue.forEach((error) => {
      byType[error.type] = (byType[error.type] || 0) + 1;
    });

    return {
      total: this.errorQueue.length,
      byType,
    };
  }

  /**
   * Handle WebSocket specific errors
   */
  handleWebSocketError(
    error: Error | string,
    context?: Record<string, any>
  ): UserFriendlyError {
    this.logError(error, "WEBSOCKET_ERROR", context);
    return this.getUserFriendlyError(error, "WEBSOCKET_CONNECTION_ERROR");
  }

  /**
   * Handle voting specific errors
   */
  handleVotingError(
    error: Error | string,
    context?: Record<string, any>
  ): UserFriendlyError {
    this.logError(error, "VOTING_ERROR", context);
    return this.getUserFriendlyError(error, "VOTE_SUBMISSION_ERROR");
  }

  /**
   * Handle API errors
   */
  handleApiError(
    error: Error | string,
    context?: Record<string, any>
  ): UserFriendlyError {
    this.logError(error, "API_ERROR", context);

    // Check if it's a network error
    if (typeof error === "object" && error.message.includes("fetch")) {
      return this.getUserFriendlyError(error, "NETWORK_ERROR");
    }

    return this.getUserFriendlyError(error);
  }

  /**
   * Send error to external reporting service (placeholder)
   */
  private sendToErrorReportingService(errorReport: ErrorReport): void {
    // In a real application, you would send this to a service like:
    // - Sentry
    // - LogRocket
    // - Bugsnag
    // - Custom logging endpoint
    // Example implementation:
    // fetch('/api/errors', {
    //   method: 'POST',
    //   headers: { 'Content-Type': 'application/json' },
    //   body: JSON.stringify(errorReport),
    // }).catch(err => {
    //   console.error('Failed to report error:', err);
    // });
  }
}

// Export singleton instance
export const errorService = new ErrorService();
