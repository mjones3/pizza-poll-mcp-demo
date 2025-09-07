import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { PollContainer } from "../PollContainer";
import { usePollSubscription } from "../../../hooks/usePollSubscription";
import { usePollStore } from "../../../stores/pollStore";
import { useConnectionStore } from "../../../stores/connectionStore";
import { useVotingStore } from "../../../stores/votingStore";
import { apiService } from "../../../services/apiService";
import { Poll } from "../../../stores/types";

// Mock the hooks and services
vi.mock("../../../hooks/usePollSubscription");
vi.mock("../../../stores/pollStore");
vi.mock("../../../stores/connectionStore");
vi.mock("../../../stores/votingStore");
vi.mock("../../../services/apiService");

const mockUsePollSubscription = vi.mocked(usePollSubscription);
const mockUsePollStore = vi.mocked(usePollStore);
const mockUseConnectionStore = vi.mocked(useConnectionStore);
const mockUseVotingStore = vi.mocked(useVotingStore);
const mockApiService = vi.mocked(apiService);

// Mock poll data
const mockPoll: Poll = {
  id: "test-poll-1",
  title: "Favorite Pizza",
  description: "Choose your favorite pizza topping",
  options: [
    {
      id: "pepperoni",
      text: "Pepperoni",
      icon: "🍕",
      votes: 5,
      percentage: 50,
    },
    {
      id: "margherita",
      text: "Margherita",
      icon: "🧀",
      votes: 3,
      percentage: 30,
    },
  ],
  totalVotes: 8,
  isActive: true,
  createdAt: new Date("2024-01-01T00:00:00Z"),
  updatedAt: new Date("2024-01-01T12:00:00Z"),
};

describe("PollContainer - Core Functionality", () => {
  const mockJoinPoll = vi.fn();
  const mockLeavePoll = vi.fn();
  const mockRequestSync = vi.fn();
  const mockSetLoading = vi.fn();
  const mockSetError = vi.fn();
  const mockSetPoll = vi.fn();
  const mockClearOptimisticVotes = vi.fn();
  const mockClearPendingVotes = vi.fn();
  const mockUpdateLastSync = vi.fn();

  beforeEach(() => {
    // Reset all mocks
    vi.clearAllMocks();

    // Setup default mock implementations
    mockUsePollSubscription.mockReturnValue({
      poll: null,
      loading: false,
      error: null,
      participantCount: 0,
      lastSync: new Date(),
      isConnected: true,
      currentPollId: null,
      joinPoll: mockJoinPoll,
      leavePoll: mockLeavePoll,
      requestSync: mockRequestSync,
    });

    mockUsePollStore.mockReturnValue({
      setLoading: mockSetLoading,
      setError: mockSetError,
      setPoll: mockSetPoll,
    } as any);

    mockUseConnectionStore.mockReturnValue({
      isReconnecting: false,
      reconnectAttempts: 0,
      maxReconnectAttempts: 5,
      updateLastSync: mockUpdateLastSync,
    } as any);

    mockUseVotingStore.mockReturnValue({
      clearOptimisticVotes: mockClearOptimisticVotes,
      clearPendingVotes: mockClearPendingVotes,
    } as any);

    // Mock API service
    mockApiService.getPoll.mockResolvedValue({
      data: mockPoll,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("Initialization", () => {
    it("should render loading state initially", () => {
      mockUsePollSubscription.mockReturnValue({
        poll: null,
        loading: true,
        error: null,
        participantCount: 0,
        lastSync: new Date(),
        isConnected: false,
        currentPollId: null,
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      render(<PollContainer pollId="test-poll-1" />);

      expect(screen.getByText("Initializing poll...")).toBeInTheDocument();
      expect(screen.getByText("Connecting to server...")).toBeInTheDocument();
    });

    it("should fetch poll data from API on mount", async () => {
      render(<PollContainer pollId="test-poll-1" />);

      await waitFor(() => {
        expect(mockApiService.getPoll).toHaveBeenCalledWith("test-poll-1");
      });

      expect(mockSetLoading).toHaveBeenCalledWith(true);
      expect(mockSetError).toHaveBeenCalledWith(null);
    });

    it("should handle API fetch success", async () => {
      render(<PollContainer pollId="test-poll-1" />);

      await waitFor(() => {
        expect(mockSetPoll).toHaveBeenCalledWith({
          ...mockPoll,
          createdAt: expect.any(Date),
          updatedAt: expect.any(Date),
        });
      });

      expect(mockSetLoading).toHaveBeenCalledWith(false);
    });

    it("should handle API fetch error", async () => {
      const errorMessage = "Poll not found";
      mockApiService.getPoll.mockResolvedValue({
        error: {
          code: "NOT_FOUND",
          message: errorMessage,
        },
      });

      render(<PollContainer pollId="test-poll-1" />);

      await waitFor(() => {
        expect(screen.getByText("Unable to Load Poll")).toBeInTheDocument();
        expect(screen.getByText(errorMessage)).toBeInTheDocument();
      });

      expect(mockSetError).toHaveBeenCalledWith(errorMessage);
    });
  });

  describe("Connection Status", () => {
    it("should show connected status when connected", () => {
      mockUsePollSubscription.mockReturnValue({
        poll: mockPoll,
        loading: false,
        error: null,
        participantCount: 3,
        lastSync: new Date(),
        isConnected: true,
        currentPollId: "test-poll-1",
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      render(
        <PollContainer pollId="test-poll-1">
          <div>Custom content</div>
        </PollContainer>
      );

      expect(
        screen.getByText("Connected (3 participants)")
      ).toBeInTheDocument();
    });

    it("should show disconnected status when not connected", () => {
      mockUsePollSubscription.mockReturnValue({
        poll: mockPoll,
        loading: false,
        error: null,
        participantCount: 0,
        lastSync: new Date(),
        isConnected: false,
        currentPollId: "test-poll-1",
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      render(
        <PollContainer pollId="test-poll-1">
          <div>Custom content</div>
        </PollContainer>
      );

      expect(
        screen.getByText("Disconnected - votes will sync when reconnected")
      ).toBeInTheDocument();
    });
  });

  describe("Error Handling", () => {
    it("should render error fallback on error", async () => {
      mockApiService.getPoll.mockResolvedValue({
        error: {
          code: "SERVER_ERROR",
          message: "Internal server error",
        },
      });

      render(<PollContainer pollId="test-poll-1" />);

      await waitFor(() => {
        expect(screen.getByText("Unable to Load Poll")).toBeInTheDocument();
        expect(screen.getByText("Internal server error")).toBeInTheDocument();
      });
    });

    it("should show error state with refresh button", async () => {
      mockApiService.getPoll.mockResolvedValue({
        error: {
          code: "SERVER_ERROR",
          message: "Internal server error",
        },
      });

      render(<PollContainer pollId="test-poll-1" />);

      await waitFor(() => {
        expect(screen.getByText("Unable to Load Poll")).toBeInTheDocument();
        expect(screen.getByText("Internal server error")).toBeInTheDocument();
      });

      // Should have a refresh button at minimum
      expect(screen.getByText("Refresh Page")).toBeInTheDocument();
    });

    it("should use custom fallback component", async () => {
      const CustomFallback = ({
        error,
        retry,
      }: {
        error?: Error;
        retry: () => void;
      }) => (
        <div>
          <div>Custom Error: {error?.message}</div>
          <button onClick={retry}>Custom Retry</button>
        </div>
      );

      mockApiService.getPoll.mockResolvedValue({
        error: {
          code: "SERVER_ERROR",
          message: "Custom error message",
        },
      });

      render(
        <PollContainer
          pollId="test-poll-1"
          fallbackComponent={CustomFallback}
        />
      );

      await waitFor(() => {
        expect(
          screen.getByText("Custom Error: Custom error message")
        ).toBeInTheDocument();
        expect(screen.getByText("Custom Retry")).toBeInTheDocument();
      });
    });
  });

  describe("Custom Content", () => {
    it("should render custom children when provided", () => {
      mockUsePollSubscription.mockReturnValue({
        poll: mockPoll,
        loading: false,
        error: null,
        participantCount: 3,
        lastSync: new Date(),
        isConnected: true,
        currentPollId: "test-poll-1",
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      render(
        <PollContainer pollId="test-poll-1">
          <div>Custom Poll Content</div>
        </PollContainer>
      );

      expect(screen.getByText("Custom Poll Content")).toBeInTheDocument();
    });
  });

  describe("Callbacks", () => {
    it("should call onPollLoad when poll loads successfully", async () => {
      const onPollLoad = vi.fn();

      mockUsePollSubscription.mockReturnValue({
        poll: mockPoll,
        loading: false,
        error: null,
        participantCount: 3,
        lastSync: new Date(),
        isConnected: true,
        currentPollId: "test-poll-1",
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      render(
        <PollContainer pollId="test-poll-1" onPollLoad={onPollLoad}>
          <div>Custom content</div>
        </PollContainer>
      );

      await waitFor(() => {
        expect(onPollLoad).toHaveBeenCalledWith("test-poll-1");
      });
    });

    it("should call onError when error occurs", async () => {
      const onError = vi.fn();
      const errorMessage = "Test error";

      mockUsePollSubscription.mockReturnValue({
        poll: null,
        loading: false,
        error: errorMessage,
        participantCount: 0,
        lastSync: new Date(),
        isConnected: true,
        currentPollId: null,
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      render(<PollContainer pollId="test-poll-1" onError={onError} />);

      await waitFor(() => {
        expect(onError).toHaveBeenCalledWith(expect.any(Error));
      });
    });
  });

  describe("Cleanup", () => {
    it("should cleanup on unmount", () => {
      mockUsePollSubscription.mockReturnValue({
        poll: mockPoll,
        loading: false,
        error: null,
        participantCount: 3,
        lastSync: new Date(),
        isConnected: true,
        currentPollId: "test-poll-1",
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      const { unmount } = render(
        <PollContainer pollId="test-poll-1">
          <div>Custom content</div>
        </PollContainer>
      );

      unmount();

      expect(mockLeavePoll).toHaveBeenCalled();
      expect(mockClearOptimisticVotes).toHaveBeenCalled();
      expect(mockClearPendingVotes).toHaveBeenCalled();
    });

    it("should call onPollLeave when leaving poll", () => {
      const onPollLeave = vi.fn();
      mockUsePollSubscription.mockReturnValue({
        poll: mockPoll,
        loading: false,
        error: null,
        participantCount: 3,
        lastSync: new Date(),
        isConnected: true,
        currentPollId: "test-poll-1",
        joinPoll: mockJoinPoll,
        leavePoll: mockLeavePoll,
        requestSync: mockRequestSync,
      });

      const { unmount } = render(
        <PollContainer pollId="test-poll-1" onPollLeave={onPollLeave}>
          <div>Custom content</div>
        </PollContainer>
      );

      unmount();

      expect(onPollLeave).toHaveBeenCalledWith("test-poll-1");
    });
  });
});
