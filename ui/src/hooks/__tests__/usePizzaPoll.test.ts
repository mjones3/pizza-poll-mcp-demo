import { renderHook, act, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { usePizzaPoll } from "../usePizzaPoll";
import { apiService } from "../../services/apiService";

// Mock the API service
vi.mock("../../services/apiService", () => ({
  apiService: {
    getPollData: vi.fn(),
    getMyVote: vi.fn(),
  },
}));

const mockApiService = apiService as any;

describe("usePizzaPoll", () => {
  const mockPollData = {
    id: "pizza-poll-2024",
    title: "Pizza Poll",
    description: "Vote on whether we should have pizza",
    options: [
      {
        id: "yes",
        text: "Yes",
        icon: "thumbs-up",
        votes: 10,
        percentage: 67,
      },
      {
        id: "no",
        text: "No",
        icon: "thumbs-down",
        votes: 5,
        percentage: 33,
      },
    ],
    totalVotes: 15,
    isActive: true,
    activeParticipants: 8,
  };

  const mockUserVote = {
    id: "vote-123",
    pollId: "pizza-poll-2024",
    sessionId: "session-456",
    optionId: "yes",
    votedAt: "2024-01-01T12:00:00Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should initialize with default state", () => {
    const { result } = renderHook(() => usePizzaPoll({ autoLoad: false }));

    expect(result.current.pollData).toBeNull();
    expect(result.current.userVote).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isLoadingVote).toBe(false);
    expect(result.current.error).toBeNull();
    expect(result.current.hasVoted).toBe(false);
  });

  it("should auto-load poll data and user vote on mount", async () => {
    mockApiService.getPollData.mockResolvedValue({
      success: true,
      data: mockPollData,
    });
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: {
        hasVoted: true,
        vote: mockUserVote,
      },
    });

    const { result } = renderHook(() => usePizzaPoll({ autoLoad: true }));

    await waitFor(() => {
      expect(result.current.pollData).toEqual(mockPollData);
      expect(result.current.userVote).toEqual(mockUserVote);
      expect(result.current.hasVoted).toBe(true);
      expect(result.current.isLoading).toBe(false);
    });

    expect(mockApiService.getPollData).toHaveBeenCalledTimes(1);
    expect(mockApiService.getMyVote).toHaveBeenCalledTimes(1);
  });

  it("should handle API errors gracefully", async () => {
    const mockError = {
      success: false,
      error: {
        message: "Failed to load poll data",
        statusCode: 500,
      },
    };

    mockApiService.getPollData.mockRejectedValue(mockError);
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });

    const { result } = renderHook(() => usePizzaPoll({ autoLoad: true }));

    await waitFor(() => {
      expect(result.current.error).toEqual(mockError);
      expect(result.current.pollData).toBeNull();
      expect(result.current.isLoading).toBe(false);
    });
  });

  it("should provide utility methods for poll data", async () => {
    mockApiService.getPollData.mockResolvedValue({
      success: true,
      data: mockPollData,
    });
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });

    const { result } = renderHook(() => usePizzaPoll({ autoLoad: true }));

    await waitFor(() => {
      expect(result.current.pollData).toEqual(mockPollData);
    });

    // Test utility methods
    expect(result.current.getTotalVotes()).toBe(15);
    expect(result.current.getVotePercentage("yes")).toBe(67);
    expect(result.current.getVotePercentage("no")).toBe(33);
    expect(result.current.getOptionData("yes")).toEqual(
      mockPollData.options[0]
    );
    expect(result.current.getOptionData("invalid")).toBeUndefined();
  });

  it("should allow manual refresh of data", async () => {
    mockApiService.getPollData.mockResolvedValue({
      success: true,
      data: mockPollData,
    });
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });

    const { result } = renderHook(() => usePizzaPoll({ autoLoad: false }));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.pollData).toEqual(mockPollData);
    expect(mockApiService.getPollData).toHaveBeenCalledTimes(1);
    expect(mockApiService.getMyVote).toHaveBeenCalledTimes(1);
  });

  it("should clear errors", async () => {
    const mockError = {
      success: false,
      error: {
        message: "Test error",
        statusCode: 500,
      },
    };

    mockApiService.getPollData.mockRejectedValue(mockError);
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });

    const { result } = renderHook(() => usePizzaPoll({ autoLoad: true }));

    await waitFor(() => {
      expect(result.current.error).toEqual(mockError);
    });

    act(() => {
      result.current.clearError();
    });

    expect(result.current.error).toBeNull();
  });

  it("should call callbacks when data updates", async () => {
    const onPollUpdate = vi.fn();
    const onVoteUpdate = vi.fn();

    mockApiService.getPollData.mockResolvedValue({
      success: true,
      data: mockPollData,
    });
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: {
        hasVoted: true,
        vote: mockUserVote,
      },
    });

    renderHook(() =>
      usePizzaPoll({
        autoLoad: true,
        onPollUpdate,
        onVoteUpdate,
      })
    );

    await waitFor(() => {
      expect(onPollUpdate).toHaveBeenCalledWith(mockPollData);
      expect(onVoteUpdate).toHaveBeenCalledWith(mockUserVote);
    });
  });
});
