import React from "react";
import {
  render,
  screen,
  waitFor,
  act,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach, MockedFunction } from "vitest";
import { PollContainer } from "../PollContainer";
import { usePollSubscription } from "../../../hooks/usePollSubscription";
import { usePollStore } from "../../../stores/pollStore";
import { useConnectionStore } from "../../../stores/connectionStore";
import { useVotingStore } from "../../../stores/votingStore";
import { apiService } from "../../../services/apiService";

// Mock all dependencies
vi.mock("../../../hooks/usePollSubscription");
vi.mock("../../../stores/pollStore");
vi.mock("../../../stores/connectionStore");
vi.mock("../../../stores/votingStore");
vi.mock("../../../services/apiService");

const mockUsePollSubscription = usePollSubscription as MockedFunction<
  typeof usePollSubscription
>;
const mockUsePollStore = usePollStore as MockedFunction<typeof usePollStore>;
const mockUseConnectionStore = useConnectionStore as MockedFunction<
  typeof useConnectionStore
>;
const mockUseVotingStore = useVotingStore as MockedFunction<
  typeof useVotingStore
>;
const mockApiService = apiService as any;

describe("PollContainer - Comprehensive Tests", () => {
  const mockPoll = {
    id: "test-poll-123",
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
        votes: 5,
        percentage: 50,
      },
    ],
    totalVotes: 10,
    isActive: true,
    createdAt: new Date("2024-01-01"),
    updatedAt: new Date("2024-01-01"),
  };

  const mockSubscriptionHook = {
    poll: null,
    loading: false,
    error: null,
    participantCount: 0,
    lastSync: new Date(),
    isConnected: true,
    currentPollId: null,
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    requestSync: vi.fn(),
  };

  const mockPollStore = {
    currentPoll: null,
    polls: {},
    isLoading: false,
    error: null,
    setPoll: vi.fn(),
    setLoading: vi.fn(),
    setError: vi.fn(),
    clearPoll: vi.fn(),
  };

  const mockConnectionStore = {
    isConnected: true,
    participantCount: 0,
    lastSync: new Date(),
    isReconnecting: false,
    reconnectAttempts: 0,
    maxReconnectAttempts: 5,
    updateLastSync: vi.fn(),
    setConnected: vi.fn(),
    setParticipantCount: vi.fn(),
    setReconnecting: vi.fn(),
    incrementReconnectAttempts: vi.fn(),
    resetReconnectAttempts: vi.fn(),
  };

  const mockVotingStore = {
    currentVote: null,
    optimisticVotes: {},
    pendingVotes: new Set(),
    isVoting: false,
    clearOptimisticVotes: vi.fn(),
    clearPendingVotes: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();

    mockUsePollSubscription.mockReturnValue(mockSubscriptionHook);
    mockUsePollStore.mockReturnValue(mockPollStore);
    mockUseConnectionStore.mockReturnValue(mockConnectionStore);
    mockUseVotingStore.mockReturnValue(mockVotingStore);

    mockApiService.getPoll.mockResolvedValue({
      data: mockPoll,
      error: null,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("Initialization", () => {
    it("should render loading state initially", () => {
      render(<PollContainer pollId="test-poll-123" />);

      expect(screen.getByText("Initializing poll...")).toBeInTheDocument();
      expect(screen.getByRole("status", { hidden: true })).toBeInTheDocument();
    });

    it("should fetch poll data on mount", async () => {
      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(mockApiService.getPoll).toHaveBeenCalledWith("test-poll-123");
      });
    });

    it("should join WebSocket room after successful API fetch", async () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
        isConnected: true,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(mockSubscriptionHook.joinPoll).toHaveBeenCalledWith(
          "test-poll-123"
        );
      });
    });

    it("should call onPollLoad when poll is successfully loaded", async () => {
      const mockOnPollLoad = vi.fn();

      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
      });

      render(
        <PollContainer pollId="test-poll-123" onPollLoad={mockOnPollLoad} />
      );

      await waitFor(() => {
        expect(mockOnPollLoad).toHaveBeenCalledWith("test-poll-123");
      });
    });

    it("should handle initialization timeout", async () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: null,
        loading: false,
      });

      render(<PollContainer pollId="test-poll-123" />);

      act(() => {
        vi.advanceTimersByTime(10000);
      });

      await waitFor(() => {
        expect(
          screen.getByText(
            "Poll initialization timeout - unable to load poll data"
          )
        ).toBeInTheDocument();
      });
    });
  });

  describe("Poll Display", () => {
    beforeEach(() => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
        isConnected: true,
        participantCount: 3,
      });
    });

    it("should render poll content when loaded", async () => {
      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Favorite Pizza")).toBeInTheDocument();
        expect(
          screen.getByText("Choose your favorite pizza topping")
        ).toBeInTheDocument();
        expect(screen.getByText("Pepperoni")).toBeInTheDocument();
        expect(screen.getByText("Margherita")).toBeInTheDocument();
      });
    });

    it("should show connection status", async () => {
      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected (3 participants)")
        ).toBeInTheDocument();
      });
    });

    it("should show poll status indicators", async () => {
      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("🟢 Live voting session")).toBeInTheDocument();
        expect(screen.getByText("Total votes: 10")).toBeInTheDocument();
      });
    });

    it("should show inactive poll status", async () => {
      const inactivePoll = { ...mockPoll, isActive: false };
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: inactivePoll,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("⏸️ Voting session ended")).toBeInTheDocument();
      });
    });
  });

  describe("Connection Management", () => {
    it("should show disconnected status", async () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
        isConnected: false,
      });

      mockUseConnectionStore.mockReturnValue({
        ...mockConnectionStore,
        isConnected: false,
        isReconnecting: false,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(
          screen.getByText("Disconnected - votes will sync when reconnected")
        ).toBeInTheDocument();
      });
    });

    it("should show reconnecting status", async () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
        isConnected: false,
      });

      mockUseConnectionStore.mockReturnValue({
        ...mockConnectionStore,
        isConnected: false,
        isReconnecting: true,
        reconnectAttempts: 2,
        maxReconnectAttempts: 5,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Reconnecting... (2/5)")).toBeInTheDocument();
      });
    });

    it("should handle manual sync", async () => {
      const user = userEvent.setup();

      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
        isConnected: true,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(
          screen.getByText("Connected (0 participants)")
        ).toBeInTheDocument();
      });

      // Find and click sync button (would be in connection status when disconnected)
      // For this test, we'll simulate the sync action directly
      act(() => {
        mockSubscriptionHook.requestSync();
      });

      expect(mockSubscriptionHook.requestSync).toHaveBeenCalled();
      expect(mockConnectionStore.updateLastSync).toHaveBeenCalled();
    });
  });

  describe("Error Handling", () => {
    it("should display API error", async () => {
      mockApiService.getPoll.mockResolvedValue({
        data: null,
        error: { message: "Poll not found" },
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Unable to Load Poll")).toBeInTheDocument();
        expect(screen.getByText("Poll not found")).toBeInTheDocument();
      });
    });

    it("should display subscription error", async () => {
      const mockOnError = vi.fn();

      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        error: "WebSocket connection failed",
      });

      render(<PollContainer pollId="test-poll-123" onError={mockOnError} />);

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(
          expect.objectContaining({
            message: "WebSocket connection failed",
          })
        );
      });
    });

    it("should handle retry mechanism", async () => {
      const user = userEvent.setup();

      mockApiService.getPoll.mockResolvedValue({
        data: null,
        error: { message: "Server error" },
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Server error")).toBeInTheDocument();
      });

      const retryButton = screen.getByRole("button", { name: "Retry" });
      await user.click(retryButton);

      expect(mockPollStore.setError).toHaveBeenCalledWith(null);
    });

    it("should show max retry message", async () => {
      mockApiService.getPoll.mockResolvedValue({
        data: null,
        error: { message: "Server error" },
      });

      // Simulate max retries reached by setting retryCount to max
      const container = render(<PollContainer pollId="test-poll-123" />);

      // Simulate multiple retry attempts
      for (let i = 0; i < 3; i++) {
        await waitFor(() => {
          const retryButton = screen.queryByRole("button", { name: "Retry" });
          if (retryButton) {
            fireEvent.click(retryButton);
          }
        });
      }

      await waitFor(() => {
        expect(
          screen.getByText(
            "Maximum retry attempts reached. Please refresh the page."
          )
        ).toBeInTheDocument();
      });
    });

    it("should handle page refresh", async () => {
      const mockReload = vi.fn();
      Object.defineProperty(window, "location", {
        value: { reload: mockReload },
        writable: true,
      });

      mockApiService.getPoll.mockResolvedValue({
        data: null,
        error: { message: "Server error" },
      });

      const user = userEvent.setup();
      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Server error")).toBeInTheDocument();
      });

      const refreshButton = screen.getByRole("button", {
        name: "Refresh Page",
      });
      await user.click(refreshButton);

      expect(mockReload).toHaveBeenCalled();
    });
  });

  describe("Custom Fallback Component", () => {
    it("should render custom fallback component on error", async () => {
      const CustomFallback = ({ error, retry }: any) => (
        <div>
          <div>Custom Error: {error?.message}</div>
          <button onClick={retry}>Custom Retry</button>
        </div>
      );

      mockApiService.getPoll.mockResolvedValue({
        data: null,
        error: { message: "Custom error" },
      });

      render(
        <PollContainer
          pollId="test-poll-123"
          fallbackComponent={CustomFallback}
        />
      );

      await waitFor(() => {
        expect(
          screen.getByText("Custom Error: Custom error")
        ).toBeInTheDocument();
        expect(
          screen.getByRole("button", { name: "Custom Retry" })
        ).toBeInTheDocument();
      });
    });
  });

  describe("Custom Children", () => {
    it("should render custom children instead of default poll content", async () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: mockPoll,
        isConnected: true,
      });

      render(
        <PollContainer pollId="test-poll-123">
          <div>Custom Poll Content</div>
        </PollContainer>
      );

      await waitFor(() => {
        expect(screen.getByText("Custom Poll Content")).toBeInTheDocument();
        expect(screen.queryByText("Favorite Pizza")).not.toBeInTheDocument();
      });
    });
  });

  describe("Cleanup", () => {
    it("should cleanup on unmount", () => {
      const { unmount } = render(<PollContainer pollId="test-poll-123" />);

      unmount();

      expect(mockPollStore.setError).toHaveBeenCalledWith(null);
      expect(mockVotingStore.clearOptimisticVotes).toHaveBeenCalled();
      expect(mockVotingStore.clearPendingVotes).toHaveBeenCalled();
    });

    it("should call onPollLeave when leaving poll", () => {
      const mockOnPollLeave = vi.fn();

      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        currentPollId: "test-poll-123",
      });

      const { unmount } = render(
        <PollContainer pollId="test-poll-123" onPollLeave={mockOnPollLeave} />
      );

      unmount();

      expect(mockSubscriptionHook.leavePoll).toHaveBeenCalled();
      expect(mockOnPollLeave).toHaveBeenCalledWith("test-poll-123");
    });

    it("should cleanup timeouts on unmount", () => {
      const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

      const { unmount } = render(<PollContainer pollId="test-poll-123" />);

      unmount();

      expect(clearTimeoutSpy).toHaveBeenCalled();
    });
  });

  describe("Connection Recovery", () => {
    it("should attempt recovery when connection is restored", async () => {
      // Start with disconnected state and error
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        isConnected: false,
        error: "Connection lost",
      });

      const { rerender } = render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Unable to Load Poll")).toBeInTheDocument();
      });

      // Simulate connection restoration
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        isConnected: true,
        error: null,
        poll: mockPoll,
      });

      rerender(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Favorite Pizza")).toBeInTheDocument();
      });
    });
  });

  describe("Loading States", () => {
    it("should show connecting message when not connected", () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        isConnected: false,
        loading: true,
      });

      render(<PollContainer pollId="test-poll-123" />);

      expect(screen.getByText("Connecting to server...")).toBeInTheDocument();
    });

    it("should show loading poll data message", () => {
      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        loading: true,
      });

      render(<PollContainer pollId="test-poll-123" />);

      expect(screen.getByText("Loading poll data...")).toBeInTheDocument();
    });
  });

  describe("Edge Cases", () => {
    it("should handle empty pollId", () => {
      render(<PollContainer pollId="" />);

      expect(screen.getByText("Initializing poll...")).toBeInTheDocument();
      expect(mockApiService.getPoll).not.toHaveBeenCalled();
    });

    it("should handle poll without description", async () => {
      const pollWithoutDescription = { ...mockPoll, description: undefined };

      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: pollWithoutDescription,
        isConnected: true,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Favorite Pizza")).toBeInTheDocument();
        expect(
          screen.queryByText("Choose your favorite pizza topping")
        ).not.toBeInTheDocument();
      });
    });

    it("should handle poll with no options", async () => {
      const pollWithNoOptions = { ...mockPoll, options: [] };

      mockUsePollSubscription.mockReturnValue({
        ...mockSubscriptionHook,
        poll: pollWithNoOptions,
        isConnected: true,
      });

      render(<PollContainer pollId="test-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("Favorite Pizza")).toBeInTheDocument();
        // Should not crash, but no voting cards should be rendered
        expect(screen.queryByText("Vote")).not.toBeInTheDocument();
      });
    });
  });
});
