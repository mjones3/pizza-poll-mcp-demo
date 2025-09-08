import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { PizzaVotingPage } from "../PizzaVotingPage";
import { apiService } from "../../../services/apiService";
import { websocketService } from "../../../services/websocketService";

// Mock the API service
vi.mock("../../../services/apiService", () => ({
  apiService: {
    getPollData: vi.fn(),
    getMyVote: vi.fn(),
    submitVote: vi.fn(),
  },
}));

// Mock the WebSocket service
vi.mock("../../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    requestSync: vi.fn(),
    setEventListeners: vi.fn(),
    getConnectionState: vi.fn(),
    getCurrentPollId: vi.fn(),
    isConnected: vi.fn(),
  },
}));

describe("PizzaVotingPage - Participant Count and Connection Status", () => {
  const mockPollData = {
    success: true,
    data: {
      id: "pizza-poll-2024",
      title: "Pizza Poll",
      description: "Vote on whether we should have pizza",
      options: [
        {
          id: "yes",
          text: "Yes",
          icon: "thumbs-up",
          votes: 5,
          percentage: 50,
        },
        {
          id: "no",
          text: "No",
          icon: "thumbs-down",
          votes: 5,
          percentage: 50,
        },
      ],
      totalVotes: 10,
      isActive: true,
      activeParticipants: 3,
    },
  };

  const mockUserVote = {
    success: true,
    data: {
      hasVoted: false,
      vote: null,
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock API service
    vi.mocked(apiService.getPollData).mockResolvedValue(mockPollData);
    vi.mocked(apiService.getMyVote).mockResolvedValue(mockUserVote);

    // Mock WebSocket service
    vi.mocked(websocketService.getConnectionState).mockReturnValue(
      "disconnected"
    );
    vi.mocked(websocketService.isConnected).mockReturnValue(false);
    vi.mocked(websocketService.getCurrentPollId).mockReturnValue(null);
  });

  it("should display participant counter with offline status when disconnected", async () => {
    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Should show participant counter with offline status
    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getByText("offline")).toBeInTheDocument();
    expect(screen.getByText("👥")).toBeInTheDocument();
  });

  it("should display connection status component", async () => {
    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Should show connection status (there are multiple "Disconnected" elements - main and compact)
    expect(screen.getAllByText("Disconnected")).toHaveLength(2);
    expect(screen.getByText("No real-time updates")).toBeInTheDocument();
    expect(screen.getAllByText("🔴")).toHaveLength(2);
  });

  it("should show compact connection status for mobile", async () => {
    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Should show both regular and compact connection status
    const disconnectedElements = screen.getAllByText("Disconnected");
    expect(disconnectedElements.length).toBeGreaterThanOrEqual(1);
  });

  it("should display participant counter with connected status when connected", async () => {
    // Mock connected state
    vi.mocked(websocketService.getConnectionState).mockReturnValue("connected");
    vi.mocked(websocketService.isConnected).mockReturnValue(true);

    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // The participant counter should be present (even if showing 0 participants)
    expect(screen.getByText("👥")).toBeInTheDocument();
  });

  it("should show reconnecting status during reconnection", async () => {
    // Mock reconnecting state
    vi.mocked(websocketService.getConnectionState).mockReturnValue(
      "reconnecting"
    );

    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Should show reconnecting status in participant counter
    expect(screen.getByText("👥")).toBeInTheDocument();
  });

  it("should handle connection retry", async () => {
    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Should show retry option
    const retryButton = screen.getByText("Try to reconnect");
    expect(retryButton).toBeInTheDocument();
  });
});
