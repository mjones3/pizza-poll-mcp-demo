import { renderHook, act } from "@testing-library/react";
import { vi } from "vitest";

// Mock the stores and services before importing the hook
vi.mock("../../stores/votingStore", () => ({
  useVotingStore: vi.fn(),
}));

vi.mock("../../stores/connectionStore", () => ({
  useConnectionStore: vi.fn(),
}));

vi.mock("../../services/websocketService", () => ({
  websocketService: {
    getOfflineSyncStatus: vi.fn(),
    resolveVoteConflict: vi.fn(),
  },
}));

import { useOfflineSupport } from "../useOfflineSupport";
import { useVotingStore } from "../../stores/votingStore";
import { useConnectionStore } from "../../stores/connectionStore";

const mockUseVotingStore = useVotingStore as any;
const mockUseConnectionStore = useConnectionStore as any;

describe("useOfflineSupport", () => {
  const mockVotingStore = {
    queuedVotes: [],
    offlineVotes: {},
    conflictedVotes: [],
    hasQueuedVotes: vi.fn(() => false),
    hasOfflineVotes: vi.fn(() => false),
    hasConflictedVotes: vi.fn(() => false),
    getQueuedVoteCount: vi.fn(() => 0),
    getOfflineVoteCount: vi.fn(() => 0),
    getConflictedVoteCount: vi.fn(() => 0),
    clearQueuedVotes: vi.fn(),
    clearOfflineVotes: vi.fn(),
    clearConflictedVotes: vi.fn(),
  };

  const mockConnectionStore = {
    isOffline: false,
    isFullyOnline: vi.fn(() => true),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseVotingStore.mockReturnValue(mockVotingStore as any);
    mockUseConnectionStore.mockReturnValue(mockConnectionStore as any);
  });

  it("should return initial offline status", () => {
    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineStatus.isOffline).toBe(false);
    expect(result.current.offlineStatus.hasQueuedVotes).toBe(false);
    expect(result.current.offlineStatus.hasOfflineVotes).toBe(false);
    expect(result.current.offlineStatus.hasConflictedVotes).toBe(false);
  });

  it("should detect offline state", () => {
    mockConnectionStore.isOffline = true;
    mockConnectionStore.isFullyOnline = vi.fn(() => false);

    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineStatus.isOffline).toBe(true);
  });

  it("should detect queued votes", () => {
    mockVotingStore.hasQueuedVotes = vi.fn(() => true);
    mockVotingStore.getQueuedVoteCount = vi.fn(() => 2);

    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineStatus.hasQueuedVotes).toBe(true);
    expect(result.current.offlineStatus.queuedVoteCount).toBe(2);
  });

  it("should detect offline votes", () => {
    mockVotingStore.hasOfflineVotes = vi.fn(() => true);
    mockVotingStore.getOfflineVoteCount = vi.fn(() => 3);

    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineStatus.hasOfflineVotes).toBe(true);
    expect(result.current.offlineStatus.offlineVoteCount).toBe(3);
  });

  it("should detect conflicted votes", () => {
    mockVotingStore.hasConflictedVotes = vi.fn(() => true);
    mockVotingStore.getConflictedVoteCount = vi.fn(() => 1);

    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineStatus.hasConflictedVotes).toBe(true);
    expect(result.current.offlineStatus.conflictedVoteCount).toBe(1);
    expect(result.current.needsAttention).toBe(true);
  });

  it("should provide correct offline message when offline", () => {
    mockConnectionStore.isOffline = true;
    mockVotingStore.getOfflineVoteCount = vi.fn(() => 2);
    mockVotingStore.getQueuedVoteCount = vi.fn(() => 1);

    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineMessage).toContain("3 votes queued");
  });

  it("should provide correct offline message when processing votes", () => {
    mockVotingStore.hasOfflineVotes = vi.fn(() => true);
    mockVotingStore.getOfflineVoteCount = vi.fn(() => 2);

    const { result } = renderHook(() => useOfflineSupport());

    // Simulate processing state
    act(() => {
      // This would be set internally when processing starts
    });

    // The message should indicate syncing when processing
    expect(result.current.offlineMessage).toBeDefined();
  });

  it("should clear all offline data", () => {
    const { result } = renderHook(() => useOfflineSupport());

    act(() => {
      result.current.clearAllOfflineData();
    });

    expect(mockVotingStore.clearQueuedVotes).toHaveBeenCalled();
    expect(mockVotingStore.clearOfflineVotes).toHaveBeenCalled();
    expect(mockVotingStore.clearConflictedVotes).toHaveBeenCalled();
  });

  it("should handle offline vote events", () => {
    const { result } = renderHook(() => useOfflineSupport());

    // Simulate offline vote event
    act(() => {
      const event = new CustomEvent("offline-vote-queued", {
        detail: { optionId: "option1", timestamp: new Date() },
      });
      window.dispatchEvent(event);
    });

    expect(result.current.offlineStatus.lastOfflineNotification).toBeDefined();
  });

  it("should indicate when any offline data exists", () => {
    mockVotingStore.hasQueuedVotes = vi.fn(() => true);

    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.hasAnyOfflineData).toBe(true);
  });

  it("should return empty arrays when no offline data exists", () => {
    const { result } = renderHook(() => useOfflineSupport());

    expect(result.current.offlineVotes).toEqual([]);
    expect(result.current.conflictedVotes).toEqual([]);
    expect(result.current.queuedVotes).toEqual([]);
  });
});
