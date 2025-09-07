import { useState, useCallback, useEffect } from "react";
import { errorService, UserFriendlyError } from "../services/errorService";

interface UseErrorHandlerOptions {
  autoHide?: boolean;
  autoHideDelay?: number;
  logErrors?: boolean;
}

interface ErrorHandlerState {
  currentError: UserFriendlyError | null;
  errorHistory: UserFriendlyError[];
  isVisible: boolean;
}

export const useErrorHandler = (options: UseErrorHandlerOptions = {}) => {
  const { autoHide = false, autoHideDelay = 5000, logErrors = true } = options;

  const [state, setState] = useState<ErrorHandlerState>({
    currentError: null,
    errorHistory: [],
    isVisible: false,
  });

  /**
   * Handle a new error
   */
  const handleError = useCallback(
    (error: Error | string, type?: string, context?: Record<string, any>) => {
      // Log the error if enabled
      if (logErrors) {
        errorService.logError(error, type, context);
      }

      // Convert to user-friendly error
      const userFriendlyError = errorService.getUserFriendlyError(error, type);

      setState((prevState) => ({
        currentError: userFriendlyError,
        errorHistory: [...prevState.errorHistory, userFriendlyError].slice(-10), // Keep last 10 errors
        isVisible: true,
      }));

      // Auto-hide for low severity errors
      if (autoHide && userFriendlyError.severity === "low") {
        setTimeout(() => {
          dismissError();
        }, autoHideDelay);
      }
    },
    [logErrors, autoHide, autoHideDelay]
  );

  /**
   * Handle WebSocket errors specifically
   */
  const handleWebSocketError = useCallback(
    (error: Error | string, context?: Record<string, any>) => {
      const userFriendlyError = errorService.handleWebSocketError(
        error,
        context
      );

      setState((prevState) => ({
        currentError: userFriendlyError,
        errorHistory: [...prevState.errorHistory, userFriendlyError].slice(-10),
        isVisible: true,
      }));
    },
    []
  );

  /**
   * Handle voting errors specifically
   */
  const handleVotingError = useCallback(
    (error: Error | string, context?: Record<string, any>) => {
      const userFriendlyError = errorService.handleVotingError(error, context);

      setState((prevState) => ({
        currentError: userFriendlyError,
        errorHistory: [...prevState.errorHistory, userFriendlyError].slice(-10),
        isVisible: true,
      }));
    },
    []
  );

  /**
   * Handle API errors specifically
   */
  const handleApiError = useCallback(
    (error: Error | string, context?: Record<string, any>) => {
      const userFriendlyError = errorService.handleApiError(error, context);

      setState((prevState) => ({
        currentError: userFriendlyError,
        errorHistory: [...prevState.errorHistory, userFriendlyError].slice(-10),
        isVisible: true,
      }));
    },
    []
  );

  /**
   * Dismiss the current error
   */
  const dismissError = useCallback(() => {
    setState((prevState) => ({
      ...prevState,
      currentError: null,
      isVisible: false,
    }));
  }, []);

  /**
   * Clear all errors
   */
  const clearErrors = useCallback(() => {
    setState({
      currentError: null,
      errorHistory: [],
      isVisible: false,
    });
  }, []);

  /**
   * Retry the last error's primary action
   */
  const retryLastAction = useCallback(() => {
    if (state.currentError?.recoveryActions.length > 0) {
      const primaryAction = state.currentError.recoveryActions.find(
        (action) => action.primary
      );
      if (primaryAction) {
        primaryAction.action();
        dismissError();
      }
    }
  }, [state.currentError, dismissError]);

  /**
   * Get error statistics
   */
  const getErrorStats = useCallback(() => {
    const severityCounts = state.errorHistory.reduce((acc, error) => {
      acc[error.severity] = (acc[error.severity] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      total: state.errorHistory.length,
      current: state.currentError,
      bySeverity: severityCounts,
      hasErrors: state.errorHistory.length > 0,
      hasCriticalErrors: state.errorHistory.some(
        (error) => error.severity === "critical" || error.severity === "high"
      ),
    };
  }, [state]);

  // Set up global error handlers
  useEffect(() => {
    const handleUnhandledError = (event: ErrorEvent) => {
      handleError(event.error || event.message, "UNHANDLED_ERROR", {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      });
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      handleError(event.reason, "UNHANDLED_PROMISE_REJECTION", {
        promise: event.promise,
      });
    };

    // Add global error listeners
    window.addEventListener("error", handleUnhandledError);
    window.addEventListener("unhandledrejection", handleUnhandledRejection);

    return () => {
      window.removeEventListener("error", handleUnhandledError);
      window.removeEventListener(
        "unhandledrejection",
        handleUnhandledRejection
      );
    };
  }, [handleError]);

  return {
    // State
    currentError: state.currentError,
    errorHistory: state.errorHistory,
    isVisible: state.isVisible,

    // Actions
    handleError,
    handleWebSocketError,
    handleVotingError,
    handleApiError,
    dismissError,
    clearErrors,
    retryLastAction,

    // Utilities
    getErrorStats,

    // Convenience methods
    hasErrors: state.errorHistory.length > 0,
    hasCriticalErrors: state.errorHistory.some(
      (error) => error.severity === "critical" || error.severity === "high"
    ),
  };
};
