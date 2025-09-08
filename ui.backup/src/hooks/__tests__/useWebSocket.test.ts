import { renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useWebSocket } from "../useWebSocket";
import { websocketService } from "../../services/websocketService";

// Mock the websocket service
vi.mock("../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    isConnected: false,
  },
}));

// Mock the connection store
vi.mock("../../stores/connectionStore", () => ({
  useConnectionStore: vi.fn(() => ({
    isConnected: false,
    isReconnecting: false,
  })),
}));

describe("useWebSocket", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should initialize with correct default values", () => {
    const { result } = renderHook(() => useWebSocket(false));

    expect(result.current.isConnected).toBe(false);
    expect(result.current.isReconnecting).toBe(false);
    expect(typeof result.current.connect).toBe("function");
    expect(typeof result.current.disconnect).toBe("function");
    expect(result.current.service).toBe(websocketService);
  });

  it("should auto-connect when autoConnect is true", () => {
    const mockConnect = vi.mocked(websocketService.connect);
    mockConnect.mockResolvedValue();

    renderHook(() => useWebSocket(true));

    expect(mockConnect).toHaveBeenCalledOnce();
  });

  it("should not auto-connect when autoConnect is false", () => {
    const mockConnect = vi.mocked(websocketService.connect);

    renderHook(() => useWebSocket(false));

    expect(mockConnect).not.toHaveBeenCalled();
  });

  it("should call connect when connect function is invoked", async () => {
    const mockConnect = vi.mocked(websocketService.connect);
    mockConnect.mockResolvedValue();

    const { result } = renderHook(() => useWebSocket(false));

    await act(async () => {
      await result.current.connect();
    });

    expect(mockConnect).toHaveBeenCalledOnce();
  });

  it("should call disconnect when disconnect function is invoked", () => {
    const mockDisconnect = vi.mocked(websocketService.disconnect);

    const { result } = renderHook(() => useWebSocket(false));

    act(() => {
      result.current.disconnect();
    });

    expect(mockDisconnect).toHaveBeenCalledOnce();
  });

  it("should handle connection errors gracefully", async () => {
    const mockConnect = vi.mocked(websocketService.connect);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    mockConnect.mockRejectedValue(new Error("Connection failed"));

    const { result } = renderHook(() => useWebSocket(false));

    await act(async () => {
      await result.current.connect();
    });

    expect(consoleError).toHaveBeenCalledWith(
      "Failed to connect to WebSocket:",
      expect.any(Error)
    );

    consoleError.mockRestore();
  });

  it("should disconnect on unmount when initialized", () => {
    const mockConnect = vi.mocked(websocketService.connect);
    const mockDisconnect = vi.mocked(websocketService.disconnect);
    mockConnect.mockResolvedValue();

    const { unmount } = renderHook(() => useWebSocket(true));

    unmount();

    expect(mockDisconnect).toHaveBeenCalledOnce();
  });
});
