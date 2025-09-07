import { useEffect, useCallback, useState } from "react";
import { useConnectionStore } from "../stores/connectionStore";
import { websocketService } from "../services/websocketService";

/**
 * Hook for monitoring connection status and providing connection utilities
 */
export const useConnectionStatus = () => {
  const {
    isConnected,
    isReconnecting,
    isOffline,
    offlineSince,
    participantCount,
    lastSync,
    reconnectAttempts,
    maxReconnectAttempts,
    getConnectionStatusText,
    getNextReconnectDelay,
    shouldReconnect,
    isFullyOnline,
    getOfflineDuration,
  } = useConnectionStore();

  const [isOnline, setIsOnline] = useState(navigator.onLine);

  // Monitor browser online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const manualReconnect = useCallback(async () => {
    if (!isConnected && !isReconnecting) {
      try {
        await websocketService.connect();
      } catch (error) {
        console.error("Manual reconnection failed:", error);
      }
    }
  }, [isConnected, isReconnecting]);

  const disconnect = useCallback(() => {
    websocketService.disconnect();
  }, []);

  // Calculate connection quality based on various factors
  const getConnectionQuality = useCallback((): "good" | "poor" | "offline" => {
    if (isOffline || !isOnline) {
      return "offline";
    }

    if (!isConnected) {
      return "offline";
    }

    const timeSinceLastSync = Date.now() - lastSync.getTime();
    const hasRecentReconnects = reconnectAttempts > 0;

    if (timeSinceLastSync > 30000 || hasRecentReconnects) {
      return "poor";
    }

    return "good";
  }, [isConnected, isOffline, isOnline, lastSync, reconnectAttempts]);

  // Get user-friendly status message
  const getStatusMessage = useCallback((): string => {
    if (isOffline || !isOnline) {
      const offlineDuration = getOfflineDuration();
      const durationText =
        offlineDuration > 60000
          ? `${Math.round(offlineDuration / 60000)}m`
          : `${Math.round(offlineDuration / 1000)}s`;

      return `Offline for ${durationText}. Votes will be queued and synced when connection is restored.`;
    }

    if (!isConnected && isReconnecting) {
      return `Reconnecting... (attempt ${reconnectAttempts}/${maxReconnectAttempts})`;
    }

    if (!isConnected) {
      if (reconnectAttempts >= maxReconnectAttempts) {
        return "Connection failed. Please refresh the page or try again.";
      }
      return "Disconnected from server. Votes will be queued.";
    }

    const timeSinceLastSync = Date.now() - lastSync.getTime();
    if (timeSinceLastSync > 60000) {
      return "Connection may be unstable.";
    }

    return `Connected (${participantCount} participants)`;
  }, [
    isOffline,
    isOnline,
    isConnected,
    isReconnecting,
    reconnectAttempts,
    maxReconnectAttempts,
    lastSync,
    participantCount,
    getOfflineDuration,
  ]);

  // Check if we can perform real-time actions
  const canPerformRealtimeActions = useCallback((): boolean => {
    return isFullyOnline();
  }, [isFullyOnline]);

  // Get next reconnect delay in human-readable format
  const getNextReconnectDelayText = useCallback((): string => {
    const delay = getNextReconnectDelay();
    if (delay < 1000) {
      return "now";
    } else if (delay < 60000) {
      return `${Math.round(delay / 1000)}s`;
    } else {
      return `${Math.round(delay / 60000)}m`;
    }
  }, [getNextReconnectDelay]);

  return {
    // Connection state
    isConnected,
    isReconnecting,
    isOnline,
    isOffline,
    offlineSince,
    participantCount,
    lastSync,
    reconnectAttempts,
    maxReconnectAttempts,

    // Computed state
    connectionQuality: getConnectionQuality(),
    statusMessage: getStatusMessage(),
    connectionStatusText: getConnectionStatusText(),
    canPerformRealtimeActions: canPerformRealtimeActions(),
    shouldReconnect: shouldReconnect(),
    nextReconnectDelay: getNextReconnectDelayText(),
    offlineDuration: getOfflineDuration(),
    isFullyOnline: isFullyOnline(),

    // Actions
    manualReconnect,
    disconnect,
  };
};
