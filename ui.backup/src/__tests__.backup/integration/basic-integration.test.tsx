import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { App } from "../../App";

// Mock the services with minimal implementation
vi.mock("../../services/apiService", () => ({
  apiService: {
    healthCheck: vi.fn(() =>
      Promise.resolve({
        data: {
          status: "healthy",
          timestamp: new Date().toISOString(),
          uptime: 12345,
        },
      })
    ),
    createPoll: vi.fn(() =>
      Promise.resolve({
        data: {
          id: "test-poll-123",
          title: "Pizza Preference Poll",
          description: "Vote for your favorite pizza type!",
          options: [
            {
              id: "pepperoni",
              text: "Pepperoni Pizza",
              icon: "🍕",
              votes: 0,
              percentage: 0,
            },
            {
              id: "margherita",
              text: "Margherita Pizza",
              icon: "🧀",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      })
    ),
    getPoll: vi.fn(() =>
      Promise.resolve({
        data: {
          id: "test-poll-123",
          title: "Pizza Preference Poll",
          description: "Vote for your favorite pizza type!",
          options: [
            {
              id: "pepperoni",
              text: "Pepperoni Pizza",
              icon: "🍕",
              votes: 0,
              percentage: 0,
            },
            {
              id: "margherita",
              text: "Margherita Pizza",
              icon: "🧀",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      })
    ),
  },
}));

vi.mock("../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(() => Promise.resolve()),
    disconnect: vi.fn(),
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    castVote: vi.fn(),
    requestSync: vi.fn(),
    get isConnected() {
      return true;
    },
    on: vi.fn(() => ({})),
    off: vi.fn(() => ({})),
  },
}));

// Mock all the store hooks
vi.mock("../../stores/pollStore", () => ({
  usePollStore: vi.fn(() => ({
    poll: null,
    loading: false,
    error: null,
    setPoll: vi.fn(),
    setLoading: vi.fn(),
    setError: vi.fn(),
    clearPoll: vi.fn(),
    incrementVoteCount: vi.fn(),
    updateVoteCount: vi.fn(),
    decrementVoteCount: vi.fn(),
  })),
}));

vi.mock("../../stores/connectionStore", () => ({
  useConnectionStore: vi.fn(() => ({
    isConnected: true,
    isOffline: false,
    isReconnecting: false,
    participantCount: 1,
    reconnectAttempts: 0,
    maxReconnectAttempts: 10,
    lastSync: new Date(),
    setConnected: vi.fn(),
    setOffline: vi.fn(),
    setReconnecting: vi.fn(),
    setParticipantCount: vi.fn(),
    incrementReconnectAttempts: vi.fn(),
    resetReconnectAttempts: vi.fn(),
    updateLastSync: vi.fn(),
  })),
}));

vi.mock("../../stores/votingStore", () => ({
  useVotingStore: vi.fn(() => ({
    currentVote: null,
    isVoting: false,
    optimisticVotes: {},
    pendingVotes: [],
    offlineVotes: {},
    conflictedVotes: {},
    setCurrentVote: vi.fn(),
    setVoting: vi.fn(),
    addOptimisticVote: vi.fn(),
    removeOptimisticVote: vi.fn(),
    clearOptimisticVotes: vi.fn(),
    addPendingVote: vi.fn(),
    removePendingVote: vi.fn(),
    clearPendingVotes: vi.fn(),
    addOfflineVote: vi.fn(),
    removeOfflineVote: vi.fn(),
    addConflictedVote: vi.fn(),
    removeConflictedVote: vi.fn(),
    hasOptimisticVote: vi.fn(() => false),
    hasPendingVotes: vi.fn(() => false),
    hasOfflineVotes: vi.fn(() => false),
    hasConflictedVotes: vi.fn(() => false),
    rollbackOptimisticVote: vi.fn(),
    getOfflineVoteCount: vi.fn(() => 0),
    getConflictedVoteCount: vi.fn(() => 0),
    getQueuedVoteCount: vi.fn(() => 0),
  })),
}));

describe("Basic Application Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should render the main application", async () => {
    render(<App />);

    // Should show loading initially
    expect(
      screen.getByText("Loading Pizza Polling App...")
    ).toBeInTheDocument();

    // Wait for app to load
    await waitFor(
      () => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  });

  it("should handle basic navigation between modes", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
    });

    // Should have admin mode toggle
    const adminButton = screen.getByText("Admin Mode");
    expect(adminButton).toBeInTheDocument();
  });
});
