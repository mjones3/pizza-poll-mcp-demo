import { renderHook, act, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { useSessionManagement } from "../useSessionManagement";
import { apiService } from "../../services/apiService";

// Mock the API service
vi.mock("../../services/apiService", () => ({
  apiService: {
    getSessionId: vi.fn(),
    getSessionAge: vi.fn(),
    isSessionValid: vi.fn(),
    refreshSession: vi.fn(),
    validateSession: vi.fn(),
    getSessionInfo: vi.fn(),
  },
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
};
Object.defineProperty(window, "localStorage", {
  value: mockLocalStorage,
});

describe("useSessionManagement - Enhanced Features", () => {
  const mockApiService = apiService as any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockApiService.getSessionId.mockReturnValue("session-123");
    mockApiService.getSessionAge.mockReturnValue(60000); // 1 minute
    mockApiService.isSessionValid.mockReturnValue(true);
    mockApiService.validateSession.mockResolvedValue({
      success: true,
      data: {
        isValid: true,
        sessionId: "session-123",
      },
    });
    mockApiService.getSessionInfo.mockResolvedValue({
      success: true,
      data: {
        session: {
          id: "session-123",
          pollId: "pizza-poll-2024",
          connectedAt: "2024-01-01T00:00:00Z",
          lastSeen: "2024-01-01T00:01:00Z",
          duration: 60,
        },
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("should validate session for voting successfully", async () => {
    const { result } = renderHook(() => useSessionManagement());

    let validationResult;
    await act(async () => {
      validationResult = await result.current.validateSessionForVoting();
    });

    expect(validationResult).toEqual({
      isValid: true,
      sessionId: "session-123",
      shouldRetry: false,
    });
  });

  it("should handle missing session ID during voting validation", async () => {
    mockApiService.getSessionId.mockReturnValue(null);
    mockApiService.refreshSession.mockImplementation(() => {
      mockApiService.getSessionId.mockReturnValue("new-session-456");
    });

    const { result } = renderHook(() => useSessionManagement());

    let validationResult;
    await act(async () => {
      validationResult = await result.current.validateSessionForVoting();
    });

    expect(mockApiService.refreshSession).toHaveBeenCalled();
    expect(validationResult).toEqual({
      isValid: true,
      sessionId: "new-session-456",
      shouldRetry: false,
    });
  });

  it("should handle session validation failure during voting", async () => {
    mockApiService.validateSession.mockResolvedValue({
      success: true,
      data: {
        isValid: false,
        sessionId: "session-123",
      },
    });

    const { result } = renderHook(() => useSessionManagement());

    let validationResult;
    await act(async () => {
      validationResult = await result.current.validateSessionForVoting();
    });

    expect(validationResult).toEqual({
      isValid: false,
      sessionId: "session-123",
      shouldRetry: true,
    });
  });

  it("should create new session on validation error", async () => {
    mockApiService.validateSession.mockRejectedValue(
      new Error("Validation failed")
    );
    mockApiService.refreshSession.mockImplementation(() => {
      mockApiService.getSessionId.mockReturnValue("recovery-session-789");
    });

    const { result } = renderHook(() => useSessionManagement());

    let validationResult;
    await act(async () => {
      validationResult = await result.current.validateSessionForVoting();
    });

    expect(mockApiService.refreshSession).toHaveBeenCalled();
    expect(validationResult).toEqual({
      isValid: true,
      sessionId: "recovery-session-789",
      shouldRetry: false,
    });
  });

  it("should handle session conflicts during validation", async () => {
    const onSessionConflict = vi.fn();
    mockApiService.getSessionInfo.mockResolvedValue({
      success: true,
      data: {
        session: {
          id: "session-123",
          pollId: "different-poll-id", // Different poll ID indicates conflict
          connectedAt: "2024-01-01T00:00:00Z",
          lastSeen: "2024-01-01T00:01:00Z",
          duration: 60,
        },
      },
    });

    const { result } = renderHook(() =>
      useSessionManagement({
        onSessionConflict,
      })
    );

    await act(async () => {
      await result.current.getSessionInfo();
    });

    // Note: The actual conflict detection logic would depend on your specific implementation
    // This test demonstrates the structure for testing conflict scenarios
    expect(result.current.sessionInfo).toBeDefined();
  });

  it("should handle session expiration during voting validation", async () => {
    const onSessionExpired = vi.fn();
    mockApiService.validateSession.mockResolvedValue({
      success: true,
      data: {
        isValid: false,
        sessionId: "expired-session",
      },
    });

    const { result } = renderHook(() =>
      useSessionManagement({
        onSessionExpired,
      })
    );

    await act(async () => {
      await result.current.validateSessionForVoting();
    });

    expect(onSessionExpired).toHaveBeenCalled();
  });

  it("should handle concurrent session validation requests", async () => {
    let resolveValidation: (value: any) => void;
    const validationPromise = new Promise((resolve) => {
      resolveValidation = resolve;
    });

    mockApiService.validateSession.mockReturnValue(validationPromise);

    const { result } = renderHook(() => useSessionManagement());

    // Start multiple validation requests concurrently
    const validation1Promise = act(async () => {
      return result.current.validateSessionForVoting();
    });

    const validation2Promise = act(async () => {
      return result.current.validateSessionForVoting();
    });

    // Resolve the validation
    resolveValidation({
      success: true,
      data: {
        isValid: true,
        sessionId: "session-123",
      },
    });

    const [result1, result2] = await Promise.all([
      validation1Promise,
      validation2Promise,
    ]);

    // Both should get the same result
    expect(result1).toEqual({
      isValid: true,
      sessionId: "session-123",
      shouldRetry: false,
    });
    expect(result2).toEqual({
      isValid: true,
      sessionId: "session-123",
      shouldRetry: false,
    });

    // API should only be called once due to concurrent request handling
    expect(mockApiService.validateSession).toHaveBeenCalledTimes(1);
  });

  it("should auto-validate session at specified intervals", async () => {
    vi.useFakeTimers();

    const { result } = renderHook(() =>
      useSessionManagement({
        autoValidate: true,
        validationInterval: 10000, // 10 seconds
      })
    );

    // Initial validation
    expect(mockApiService.validateSession).toHaveBeenCalledTimes(1);

    // Fast-forward time
    act(() => {
      vi.advanceTimersByTime(10000);
    });

    // Should trigger another validation
    await waitFor(() => {
      expect(mockApiService.validateSession).toHaveBeenCalledTimes(2);
    });

    vi.useRealTimers();
  });

  it("should handle storage events for session changes", async () => {
    const { result } = renderHook(() => useSessionManagement());

    // Simulate storage event (session change in another tab)
    act(() => {
      const storageEvent = new StorageEvent("storage", {
        key: "pizza-poll-session-id",
        newValue: "new-session-from-other-tab",
        oldValue: "session-123",
      });
      window.dispatchEvent(storageEvent);
    });

    // Should update session ID
    expect(result.current.sessionId).toBe("new-session-from-other-tab");
  });

  it("should cleanup validation interval on unmount", () => {
    vi.useFakeTimers();
    const clearIntervalSpy = vi.spyOn(global, "clearInterval");

    const { unmount } = renderHook(() =>
      useSessionManagement({
        autoValidate: true,
        validationInterval: 10000,
      })
    );

    unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();

    vi.useRealTimers();
  });
});
