import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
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

describe("useSessionManagement", () => {
  const mockApiService = apiService as any;

  beforeEach(() => {
    vi.clearAllMocks();
    // Setup default mock returns
    mockApiService.getSessionId.mockReturnValue("test-session-123");
    mockApiService.getSessionAge.mockReturnValue(1000);
    mockApiService.isSessionValid.mockReturnValue(true);
  });

  afterEach(() => {
    vi.clearAllTimers();
  });

  it("should initialize with session data from API service", () => {
    const { result } = renderHook(() => useSessionManagement());

    expect(result.current.sessionId).toBe("test-session-123");
    expect(result.current.sessionAge).toBe(1000);
    expect(result.current.isSessionValid).toBe(true);
  });

  it("should validate session successfully", async () => {
    mockApiService.validateSession.mockResolvedValue({
      success: true,
      data: {
        isValid: true,
        sessionId: "test-session-123",
        expiresAt: "2024-01-01T12:00:00Z",
      },
    });

    const { result } = renderHook(() => useSessionManagement());

    await act(async () => {
      const isValid = await result.current.validateSession();
      expect(isValid).toBe(true);
    });

    expect(result.current.isSessionValid).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("should handle session validation failure", async () => {
    mockApiService.validateSession.mockResolvedValue({
      success: true,
      data: {
        isValid: false,
        sessionId: "test-session-123",
      },
    });

    const onSessionExpired = vi.fn();
    const { result } = renderHook(() =>
      useSessionManagement({ onSessionExpired })
    );

    await act(async () => {
      const isValid = await result.current.validateSession();
      expect(isValid).toBe(false);
    });

    expect(result.current.isSessionValid).toBe(false);
    expect(onSessionExpired).toHaveBeenCalled();
  });

  it("should get session info successfully", async () => {
    const mockSessionInfo = {
      id: "test-session-123",
      pollId: "pizza-poll-2024",
      connectedAt: "2024-01-01T10:00:00Z",
      lastSeen: "2024-01-01T11:00:00Z",
      duration: 3600,
    };

    mockApiService.getSessionInfo.mockResolvedValue({
      success: true,
      data: {
        session: mockSessionInfo,
      },
    });

    const { result } = renderHook(() => useSessionManagement());

    await act(async () => {
      const sessionInfo = await result.current.getSessionInfo();
      expect(sessionInfo).toEqual(mockSessionInfo);
    });

    expect(result.current.sessionInfo).toEqual(mockSessionInfo);
  });

  it("should refresh session when called", () => {
    mockApiService.getSessionId.mockReturnValueOnce("old-session");
    mockApiService.getSessionId.mockReturnValueOnce("new-session");

    const { result } = renderHook(() => useSessionManagement());

    expect(result.current.sessionId).toBe("old-session");

    act(() => {
      result.current.refreshSession();
    });

    expect(mockApiService.refreshSession).toHaveBeenCalled();
    expect(result.current.sessionId).toBe("new-session");
  });

  it("should clear error when clearError is called", async () => {
    mockApiService.validateSession.mockRejectedValue(new Error("Test error"));

    const { result } = renderHook(() => useSessionManagement());

    // Trigger an error
    await act(async () => {
      await result.current.validateSession();
    });

    expect(result.current.error).toBe("Test error");

    // Clear the error
    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });

  it("should handle API service errors gracefully", async () => {
    mockApiService.validateSession.mockRejectedValue(
      new Error("Network error")
    );

    const { result } = renderHook(() => useSessionManagement());

    await act(async () => {
      const isValid = await result.current.validateSession();
      expect(isValid).toBe(false);
    });

    expect(result.current.error).toBe("Network error");
    expect(result.current.isSessionValid).toBe(false);
  });

  it("should not auto-validate when autoValidate is false", () => {
    renderHook(() => useSessionManagement({ autoValidate: false }));

    // Should not call validateSession automatically
    expect(mockApiService.validateSession).not.toHaveBeenCalled();
  });
});
