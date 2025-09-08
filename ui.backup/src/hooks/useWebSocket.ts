import { useEffect, useRef, useCallback } from "react";
import { websocketService } from "../services/websocketService";
import { useConnectionStore } from "../stores/connectionStore";

/**
 * Hook for managing WebSocket connection lifecycle
 */
export const useWebSocket = (autoConnect: boolean = true) => {
  const isInitialized = useRef(false);
  const { isConnected, isReconnecting } = useConnectionStore();

  const connect = useCallback(async () => {
    try {
      if (!websocketService.isConnected) {
        await websocketService.connect();
      }
    } catch (error) {
      console.error("Failed to connect to WebSocket:", error);
    }
  }, []);

  const disconnect = useCallback(() => {
    websocketService.disconnect();
  }, []);

  useEffect(() => {
    if (autoConnect && !isInitialized.current) {
      isInitialized.current = true;
      connect();
    }

    // Cleanup on unmount
    return () => {
      if (isInitialized.current) {
        disconnect();
      }
    };
  }, [autoConnect, connect, disconnect]);

  return {
    isConnected,
    isReconnecting,
    connect,
    disconnect,
    service: websocketService,
  };
};
