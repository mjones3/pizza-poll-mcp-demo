import { renderHook, act } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, MockedFunction } from "vitest";
import { useWebSocket } from "../useWebSocket";
import { websocketService } from "../../services/websocketService";
import { useConnectionStore } from "../../stores/connectionStore";

// Mock dependencies
vi.mock("../../services/websocketService");
vi.mock("../../stores/connectionStore");

const mockWebsocketService = websocketService as any;
const mockUseConnectionStore = useConnectionStore as MockedFunction<
  typeof useConnectionStore
>;

describe("useWebSocket Hook - Comprehensive Tests", () => {
  const mockConnectionStore = {
    isConnected: false,
    isReconnecting: false,
    participantCount: 0,
    lastSync: new Date(),
    reconnectAttempts: 0,
    maxReconnectAttempts: 5,
    updateLastSync: vi.fn(),
    setConnected: vi.fn(),
    setParticipantCount: vi.fn(),
    setReconnecting: vi.fn(),
    incrementReconnectAttempts: vi.fn(),
    resetReconnectAttempts: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseConnectionStore.mockReturnValue(mockConnectionStore);

    mockWebsocketService.connect = vi.fn().mockResolvedValue(undefined);
    mockWebsocketService.disconnect = vi.fn();
    mockWebsocketService.isConnected = false;
  });

  describe("Auto Connection", () => {
    it("should auto-connect when autoConnect is true", async () => {
      renderHook(() => useWebSocket(true));

      expect(mockWebsocketService.connect).toHaveBeenCalled();
    });

    it("should not auto-connect when autoConnect is false", () => {
      renderHook(() => useWebSocket(false));

      expect(mockWebsocketService.connect).not.toHaveBeenCalled();
    });

    it("should auto-connect by default", async () => {
      renderHook(() => useWebSocket());

      expect(mockWebsocketService.connect).toHaveBeenCalled();
    });
  });
});
  describe("Manual Connection Control", () => {
    it("should provide connect function", () => {
      const { result } = renderHook(() => useWebSocket(false));

      expect(typeof result.current.connect).toBe("function");
    });

    it("should provide disconnect function", () => {
      const { result } = renderHook(() => useWebSocket(false));

      expect(typeof result.current.disconnect).toBe("function");
    });

    it("should connect when connect function is called", async () => {
      const { result } = renderHook(() => useWebSocket(false));

      await act(async () => {
        await result.current.connect();
      });

      expect(mockWebsocketService.connect).toHaveBeenCalled();
    });

    it("should disconnect when disconnect function is called", () => {
      const { result } = renderHook(() => useWebSocket(false));

      act(() => {
        result.current.disconnect();
      });

      expect(mockWebsocketService.disconnect).toHaveBeenCalled();
    });

    it("should not connect if already connected", async () => {
      mockWebsocketService.isConnected = true;
      const { result } = renderHook(() => useWebSocket(false));

      await act(async () => {
        await result.current.connect();
      });

      expect(mockWebsocketService.connect).not.toHaveBeenCalled();
    });
  });

  describe("Connection State", () => {
    it("should return connection status from store", () => {
      mockUseConnectionStore.mockReturnValue({
        ...mockConnectionStore,
        isConnected: true,
      });

      const { result } = renderHook(() => useWebSocket(false));

      expect(result.current.isConnected).toBe(true);
    });

    it("should return reconnecting status from store", () => {
      mockUseConnectionStore.mockReturnValue({
        ...mockConnectionStore,
        isReconnecting: true,
      });

      const { result } = renderHook(() => useWebSocket(false));

      expect(result.current.isReconnecting).toBe(true);
    });

    it("should provide websocket service instance", () => {
      const { result } = renderHook(() => useWebSocket(false));

      expect(result.current.service).toBe(websocketService);
    });
  });

  describe("Error Handling", () => {
    it("should handle connection errors gracefully", async () => {
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockWebsocketService.connect.mockRejectedValue(new Error("Connection failed"));

      const { result } = renderHook(() => useWebSocket(true));

      await act(async () => {
        // Wait for the connection attempt to complete
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Failed to connect to WebSocket:",
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });

    it("should handle manual connection errors", async () => {
      const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      mockWebsocketService.connect.mockRejectedValue(new Error("Manual connection failed"));

      const { result } = renderHook(() => useWebSocket(false));

      await act(async () => {
        await result.current.connect();
      });

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        "Failed to connect to WebSocket:",
        expect.any(Error)
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe("Cleanup", () => {
    it("should disconnect on unmount when auto-connected", () => {
      const { unmount } = renderHook(() => useWebSocket(true));

      unmount();

      expect(mockWebsocketService.disconnect).toHaveBeenCalled();
    });

    it("should not disconnect on unmount when not auto-connected", () => {
      const { unmount } = renderHook(() => useWebSocket(false));

      unmount();

      expect(mockWebsocketService.disconnect).not.toHaveBeenCalled();
    });

    it("should only initialize once", () => {
      const { rerender } = renderHook(() => useWebSocket(true));

      rerender();
      rerender();

      expect(mockWebsocketService.connect).toHaveBeenCalledTimes(1);
    });
  });

  describe("Service Integration", () => {
    it("should expose websocket service methods", () => {
      const { result } = renderHook(() => useWebSocket(false));

      expect(result.current.service).toHaveProperty("connect");
      expect(result.current.service).toHaveProperty("disconnect");
      expect(result.current.service).toHaveProperty("isConnected");
    });
  });
});