import { useState, useEffect, useCallback, useRef } from "react";
import { apiService } from "../services/apiService";

export interface SessionInfo {
  id: string;
  pollId: string;
  connectedAt: string;
  lastSeen: string;
  duration: number;
}

export interface SessionValidation {
  isValid: boolean;
  sessionId: string;
  expiresAt?: string;
}

export interface UseSessionManagementOptions {
  autoValidate?: boolean;
  validationInterval?: number; // in milliseconds
  onSessionExpired?: () => void;
  onSessionConflict?: (sessionInfo: SessionInfo) => void;
}

export interface UseSessionManagementReturn {
  sessionId: string | null;
  sessionInfo: SessionInfo | null;
  isSessionValid: boolean;
  isValidating: boolean;
  sessionAge: number | null;
  error: string | null;
  validateSession: () => Promise<boolean>;
  validateSessionForVoting: () => Promise<{
    isValid: boolean;
    sessionId: string | null;
    shouldRetry: boolean;
  }>;
  refreshSession: () => void;
  getSessionInfo: () => Promise<SessionInfo | null>;
  clearError: () => void;
}

export const useSessionManagement = (
  options: UseSessionManagementOptions = {}
): UseSessionManagementReturn => {
  const {
    autoValidate = false, // Disable auto-validation by default to reduce noise
    validationInterval = 10 * 60 * 1000, // 10 minutes - less frequent
    onSessionExpired,
    onSessionConflict,
  } = options;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);
  const [isSessionValid, setIsSessionValid] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );
  const lastValidationRef = useRef<number>(0);

  // Get session age
  const sessionAge = apiService.getSessionAge();

  // Initialize session ID from API service
  useEffect(() => {
    const currentSessionId = apiService.getSessionId();
    setSessionId(currentSessionId);
    setIsSessionValid(apiService.isSessionValid());
  }, []);

  // Validate session with server
  const validateSession = useCallback(async (): Promise<boolean> => {
    if (isValidating) return isSessionValid;

    setIsValidating(true);
    setError(null);

    try {
      const validation = await apiService.validateSession();

      if (validation.success) {
        const valid = validation.data.isValid;
        setIsSessionValid(valid);
        setSessionId(validation.data.sessionId);

        if (!valid && onSessionExpired) {
          onSessionExpired();
        }

        lastValidationRef.current = Date.now();
        return valid;
      } else {
        setIsSessionValid(false);
        setError("Failed to validate session");
        return false;
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Session validation failed";
      setError(errorMessage);
      setIsSessionValid(false);
      return false;
    } finally {
      setIsValidating(false);
    }
  }, [isValidating, isSessionValid, onSessionExpired]);

  // Enhanced session validation for concurrent operations
  const validateSessionForVoting = useCallback(async (): Promise<{
    isValid: boolean;
    sessionId: string | null;
    shouldRetry: boolean;
  }> => {
    try {
      const currentSessionId = apiService.getSessionId();

      // If no session ID, create one
      if (!currentSessionId) {
        apiService.refreshSession();
        return {
          isValid: true,
          sessionId: apiService.getSessionId(),
          shouldRetry: false,
        };
      }

      // Validate existing session
      const isValid = await validateSession();

      return {
        isValid,
        sessionId: currentSessionId,
        shouldRetry: !isValid,
      };
    } catch (err) {
      console.error("Session validation for voting failed:", err);
      // Create new session on validation failure
      apiService.refreshSession();
      return {
        isValid: true,
        sessionId: apiService.getSessionId(),
        shouldRetry: false,
      };
    }
  }, [validateSession]);

  // Get detailed session information
  const getSessionInfo = useCallback(async (): Promise<SessionInfo | null> => {
    if (!sessionId) return null;

    try {
      setError(null);
      const response = await apiService.getSessionInfo();

      if (response.success) {
        const info = response.data.session;
        setSessionInfo(info);

        // Check for session conflicts
        if (onSessionConflict && info.pollId) {
          // This would be called if the session is associated with a different poll
          // The specific logic would depend on your application's needs
        }

        return info;
      } else {
        setError("Failed to get session information");
        return null;
      }
    } catch (err) {
      const errorMessage =
        err instanceof Error ? err.message : "Failed to get session info";
      setError(errorMessage);
      return null;
    }
  }, [sessionId, onSessionConflict]);

  // Refresh session
  const refreshSession = useCallback(() => {
    apiService.refreshSession();
    const newSessionId = apiService.getSessionId();
    setSessionId(newSessionId);
    setIsSessionValid(apiService.isSessionValid());
    setSessionInfo(null); // Clear old session info
    setError(null);
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Auto-validation effect - DISABLED to prevent rate limiting
  useEffect(() => {
    // Completely disable auto-validation to prevent API spam
    // Session validation will only happen when explicitly needed (e.g., during voting)
    return;
  }, []);

  // Handle session changes from API service
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "pizza-poll-session-id") {
        const newSessionId = e.newValue;
        setSessionId(newSessionId);
        setIsSessionValid(newSessionId ? apiService.isSessionValid() : false);
        setSessionInfo(null); // Clear old session info
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (validationIntervalRef.current) {
        clearInterval(validationIntervalRef.current);
      }
    };
  }, []);

  return {
    sessionId,
    sessionInfo,
    isSessionValid,
    isValidating,
    sessionAge,
    error,
    validateSession,
    validateSessionForVoting,
    refreshSession,
    getSessionInfo,
    clearError,
  };
};
