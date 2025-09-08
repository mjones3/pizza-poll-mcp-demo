import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ErrorRecovery } from "../ErrorRecovery";

// Mock the hooks and stores
const mockConnect = vi.fn();
const mockHandleError = vi.fn();
const mockHandleWebSocketError = vi.fn();
const mockHandleVotingError = vi.fn();
const mockDismissError = vi.fn();
const mockGetErrorStats = vi.fn();

vi.mock("../../../hooks/useErrorHandler", () => ({
  useErrorHandler: () => ({
    currentError: null,
    errorHistory: [],
    isVisible: false,
    handleError: mockHandleError,
    handleWebSocketError: mockHandleWebSocketError,
    handleVotingError: mockHandleVotingError,
    dismissError: mockDismissError,
    clearErrors: vi.fn(),
    retryLastAction: vi.fn(),
    getErrorStats: mockGetErrorStats,
    hasErrors: false,
    hasCriticalErrors: false,
  }),
}));

vi.mock("../../../hooks/useWebSocket", () => ({
  useWebSocket: () => ({
    isConnected: true,
    isReconnecting: false,
    connect: mockConnect,
    disconnect: vi.fn(),
    service: {},
  }),
}));

vi.mock("../../../stores/connectionStore", () => ({
  useConnectionStore: () => ({
    isConnected: true,
    isReconnecting: false,
    participantCount: 0,
    reconnectAttempts: 0,
    lastSync: new Date(),
    setConnected: vi.fn(),
    setReconnecting: vi.fn(),
    setParticipantCount: vi.fn(),
    incrementReconnectAttempts: vi.fn(),
    resetReconnectAttempts: vi.fn(),
    updateLastSync: vi.fn(),
    getConnectionStatusText: vi.fn(),
  }),
}));

vi.mock("../../../stores/pollStore", () => ({
  usePollStore: () => ({
    poll: null,
    error: null,
    isLoading: false,
    setPoll: vi.fn(),
    clearPoll: vi.fn(),
    setError: vi.fn(),
    clearError: vi.fn(),
    setLoading: vi.fn(),
    incrementVoteCount: vi.fn(),
    decrementVoteCount: vi.fn(),
    updateVoteCount: vi.fn(),
  }),
}));

vi.mock("../../../stores/votingStore", () => ({
  useVotingStore: () => ({
    currentVote: null,
    optimisticVotes: [],
    pendingVotes: [],
    isVoting: false,
    setCurrentVote: vi.fn(),
    setVoting: vi.fn(),
    addOptimisticVote: vi.fn(),
    removeOptimisticVote: vi.fn(),
    clearOptimisticVotes: vi.fn(),
    rollbackOptimisticVote: vi.fn(),
    addPendingVote: vi.fn(),
    removePendingVote: vi.fn(),
    clearPendingVotes: vi.fn(),
    hasOptimisticVote: vi.fn(),
    hasPendingVotes: false,
  }),
}));

describe("ErrorRecovery", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockGetErrorStats.mockReturnValue({
      total: 0,
      current: null,
      bySeverity: {},
      hasErrors: false,
      hasCriticalErrors: false,
    });
  });

  it("renders children without errors", () => {
    render(
      <ErrorRecovery>
        <div data-testid="child">Test Child</div>
      </ErrorRecovery>
    );

    expect(screen.getByTestId("child")).toBeInTheDocument();
  });

  it("shows connection status when connected", () => {
    render(
      <ErrorRecovery>
        <div>Test</div>
      </ErrorRecovery>
    );

    expect(screen.getByText("Connected")).toBeInTheDocument();
  });
});
