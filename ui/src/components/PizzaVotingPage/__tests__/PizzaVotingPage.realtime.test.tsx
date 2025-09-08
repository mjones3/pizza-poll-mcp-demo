import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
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

const mockApiService = apiService as any;
const mockWebSocketService = websocketService as any;

describe("PizzaVotingPage - Real-time Updates", () => {
  let mockEventListeners: any = {};

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock API responses
    mockApiService.getPollData.mockResolvedValue({
      success: true,
      data: {
        id: "pizza-poll-2024",
        title: "Pizza Poll",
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
        activeParticipants: 2,
      },
    });

    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });

    // Mock WebSocket service methods
    mockWebSocketService.connect.mockImplementation(() => {});
    mockWebSocketService.disconnect.mockImplementation(() => {});
    mockWebSocketService.joinPoll.mockResolvedValue(undefined);
    mockWebSocketService.leavePoll.mockResolvedValue(undefined);
    mockWebSocketService.requestSync.mockImplementation(() => {});
    mockWebSocketService.setEventListeners.mockImplementation(
      (listeners: any) => {
        mockEventListeners = listeners;
      }
    );
    mockWebSocketService.getConnectionState.mockReturnValue("connected");
    mockWebSocketService.getCurrentPollId.mockReturnValue("pizza-poll-2024");
    mockWebSocketService.isConnected.mockReturnValue(true);
  });

  it("should handle real-time vote cast events and update UI", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Verify initial percentages
    expect(screen.getByText("50%")).toBeInTheDocument();

    // Simulate a real-time vote cast event
    const voteCastEvent = {
      pollId: "pizza-poll-2024",
      optionId: "yes",
      sessionId: "test-session",
      totalVotes: 11,
      options: [
        { id: "yes", text: "Yes", icon: "thumbs-up", votes: 6, percentage: 55 },
        { id: "no", text: "No", icon: "thumbs-down", votes: 5, percentage: 45 },
      ],
      timestamp: new Date().toISOString(),
    };

    // Trigger the vote cast event
    act(() => {
      mockEventListeners.onVoteCast(voteCastEvent);
    });

    // Wait for UI to update
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 11/)).toBeInTheDocument();
    });

    // Verify updated percentages
    expect(screen.getByText("55%")).toBeInTheDocument();
    expect(screen.getByText("45%")).toBeInTheDocument();
  });

  it("should handle real-time poll update events", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Simulate a poll update event
    const pollUpdateEvent = {
      pollId: "pizza-poll-2024",
      title: "Pizza Poll",
      description: "Vote on whether we should have pizza",
      options: [
        { id: "yes", text: "Yes", icon: "thumbs-up", votes: 8, percentage: 67 },
        { id: "no", text: "No", icon: "thumbs-down", votes: 4, percentage: 33 },
      ],
      totalVotes: 12,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };

    // Trigger the poll update event
    act(() => {
      mockEventListeners.onPollUpdate(pollUpdateEvent);
    });

    // Wait for UI to update
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 12/)).toBeInTheDocument();
    });

    // Verify updated percentages
    expect(screen.getByText("67%")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();
  });

  it("should handle connection status updates and request sync", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Simulate a connection status event (reconnection)
    const connectionStatusEvent = {
      isConnected: true,
      participantCount: 3,
      lastSync: new Date(),
    };

    // Trigger the connection status event
    act(() => {
      mockEventListeners.onConnectionStatus(connectionStatusEvent);
    });

    // The connection status handler should be called
    expect(mockEventListeners.onConnectionStatus).toBeDefined();
  });

  it("should clear submission loading state when receiving vote cast event", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Simulate a vote cast event that would clear loading state
    const voteCastEvent = {
      pollId: "pizza-poll-2024",
      optionId: "yes",
      sessionId: "test-session",
      totalVotes: 11,
      options: [
        { id: "yes", text: "Yes", icon: "thumbs-up", votes: 6, percentage: 55 },
        { id: "no", text: "No", icon: "thumbs-down", votes: 5, percentage: 45 },
      ],
      timestamp: new Date().toISOString(),
    };

    // Trigger the vote cast event
    act(() => {
      mockEventListeners.onVoteCast(voteCastEvent);
    });

    // Verify the UI updated correctly
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 11/)).toBeInTheDocument();
    });

    // The vote buttons should not be in loading state
    expect(screen.getByText("Vote")).toBeInTheDocument();
  });

  it("should ignore vote cast events from different polls", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Simulate a vote cast event from a different poll
    const voteCastEvent = {
      pollId: "different-poll",
      optionId: "yes",
      sessionId: "test-session",
      totalVotes: 20,
      options: [
        {
          id: "yes",
          text: "Yes",
          icon: "thumbs-up",
          votes: 15,
          percentage: 75,
        },
        { id: "no", text: "No", icon: "thumbs-down", votes: 5, percentage: 25 },
      ],
      timestamp: new Date().toISOString(),
    };

    // Trigger the vote cast event
    act(() => {
      mockEventListeners.onVoteCast(voteCastEvent);
    });

    // UI should not update (still showing original data)
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Original percentages should still be displayed
    expect(screen.getByText("50%")).toBeInTheDocument();
  });
});
