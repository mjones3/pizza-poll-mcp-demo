import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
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

describe("PizzaVotingPage - Error Handling and Edge Cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default mock responses
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });

    mockWebSocketService.connect.mockImplementation(() => {});
    mockWebSocketService.disconnect.mockImplementation(() => {});
    mockWebSocketService.joinPoll.mockResolvedValue(undefined);
    mockWebSocketService.leavePoll.mockResolvedValue(undefined);
    mockWebSocketService.requestSync.mockImplementation(() => {});
    mockWebSocketService.setEventListeners.mockImplementation(() => {});
    mockWebSocketService.getConnectionState.mockReturnValue("disconnected");
    mockWebSocketService.getCurrentPollId.mockReturnValue(null);
    mockWebSocketService.isConnected.mockReturnValue(false);
  });

  describe("API Error Handling", () => {
    it("should handle poll data fetch failure", async () => {
      mockApiService.getPollData.mockRejectedValue({
        success: false,
        error: {
          message: "Failed to fetch poll data",
          statusCode: 500,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(
          screen.getByText(/Failed to fetch poll data/)
        ).toBeInTheDocument();
      });

      // Should show error state instead of poll content
      expect(screen.queryByText("Pizza Poll")).not.toBeInTheDocument();
    });

    it("should handle network connection errors", async () => {
      mockApiService.getPollData.mockRejectedValue({
        success: false,
        error: {
          message:
            "Unable to connect to pizza poll server. Please check your internet connection.",
          statusCode: 0,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(
          screen.getByText(/Unable to connect to pizza poll server/)
        ).toBeInTheDocument();
      });

      // Should show retry option for network errors
      expect(screen.getByText("Try again")).toBeInTheDocument();
    });

    it("should handle poll not found error", async () => {
      mockApiService.getPollData.mockRejectedValue({
        success: false,
        error: {
          message: "Pizza poll not found. Please refresh the page.",
          statusCode: 404,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText(/Pizza poll not found/)).toBeInTheDocument();
      });
    });

    it("should handle server unavailable error", async () => {
      mockApiService.getPollData.mockRejectedValue({
        success: false,
        error: {
          message:
            "Pizza poll service temporarily unavailable. Please try again.",
          statusCode: 503,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(
          screen.getByText(/service temporarily unavailable/)
        ).toBeInTheDocument();
      });
    });
  });

  describe("Vote Submission Error Handling", () => {
    beforeEach(() => {
      // Mock successful poll data fetch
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
    });

    it("should handle vote submission failure", async () => {
      mockApiService.submitVote.mockRejectedValue({
        success: false,
        error: {
          message: "Vote submission failed",
          statusCode: 500,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      const yesButton = screen.getAllByText("Vote")[0];
      fireEvent.click(yesButton);

      await waitFor(() => {
        expect(screen.getByText(/Vote submission failed/)).toBeInTheDocument();
      });
    });

    it("should handle rate limiting errors", async () => {
      mockApiService.submitVote.mockRejectedValue({
        success: false,
        error: {
          message:
            "Too many requests. Please wait 30 seconds before trying again.",
          statusCode: 429,
          retryAfter: 30,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      const yesButton = screen.getAllByText("Vote")[0];
      fireEvent.click(yesButton);

      await waitFor(() => {
        expect(screen.getByText(/Too many requests/)).toBeInTheDocument();
      });

      // Vote buttons should be disabled during rate limiting
      await waitFor(() => {
        const voteButtons = screen.getAllByText("Vote");
        voteButtons.forEach((button) => {
          expect(button.closest("button")).toBeDisabled();
        });
      });
    });

    it("should handle session validation errors", async () => {
      mockApiService.submitVote.mockRejectedValue({
        success: false,
        error: {
          message: "Invalid session. Please refresh the page.",
          statusCode: 401,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      const yesButton = screen.getAllByText("Vote")[0];
      fireEvent.click(yesButton);

      await waitFor(() => {
        expect(screen.getByText(/Invalid session/)).toBeInTheDocument();
      });
    });

    it("should handle poll inactive error", async () => {
      mockApiService.submitVote.mockRejectedValue({
        success: false,
        error: {
          message: "Poll is not active",
          statusCode: 400,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      const yesButton = screen.getAllByText("Vote")[0];
      fireEvent.click(yesButton);

      await waitFor(() => {
        expect(screen.getByText(/Poll is not active/)).toBeInTheDocument();
      });
    });
  });

  describe("WebSocket Connection Error Handling", () => {
    it("should handle WebSocket connection failure", async () => {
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
              votes: 0,
              percentage: 0,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          activeParticipants: 0,
        },
      });

      mockWebSocketService.getConnectionState.mockReturnValue("disconnected");

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      // Should show disconnected status
      expect(screen.getAllByText("Disconnected")).toHaveLength(2); // Main and compact
      expect(screen.getByText("No real-time updates")).toBeInTheDocument();
    });

    it("should handle WebSocket reconnection attempts", async () => {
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
              votes: 0,
              percentage: 0,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          activeParticipants: 0,
        },
      });

      mockWebSocketService.getConnectionState.mockReturnValue("reconnecting");

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      // Should show reconnecting status
      expect(screen.getAllByText("Reconnecting")).toHaveLength(2); // Main and compact
    });

    it("should handle WebSocket join poll failure", async () => {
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
              votes: 0,
              percentage: 0,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          activeParticipants: 0,
        },
      });

      mockWebSocketService.joinPoll.mockRejectedValue(
        new Error("Failed to join poll")
      );

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      // Should handle join poll failure gracefully
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });
  });

  describe("Edge Cases", () => {
    it("should handle zero votes scenario", async () => {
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
              votes: 0,
              percentage: 0,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          activeParticipants: 0,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Total votes: 0")).toBeInTheDocument();
      });

      // Both options should show 0%
      const percentageElements = screen.getAllByText("0%");
      expect(percentageElements).toHaveLength(2);
    });

    it("should handle malformed poll data", async () => {
      mockApiService.getPollData.mockResolvedValue({
        success: true,
        data: {
          id: "pizza-poll-2024",
          title: "Pizza Poll",
          options: [], // Empty options array
          totalVotes: 0,
          isActive: true,
          activeParticipants: 0,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      // Should handle empty options gracefully
      expect(screen.queryByText("Vote")).not.toBeInTheDocument();
    });

    it("should handle missing poll data properties", async () => {
      mockApiService.getPollData.mockResolvedValue({
        success: true,
        data: {
          id: "pizza-poll-2024",
          title: "Pizza Poll",
          // Missing options, totalVotes, etc.
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      // Should handle missing properties gracefully
      expect(screen.getByText("Total votes: 0")).toBeInTheDocument();
    });

    it("should handle extremely large vote counts", async () => {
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
              votes: 999999,
              percentage: 50,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 999999,
              percentage: 50,
            },
          ],
          totalVotes: 1999998,
          isActive: true,
          activeParticipants: 1000,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Total votes: 1999998")).toBeInTheDocument();
      });

      // Should handle large numbers correctly
      expect(screen.getByText("50%")).toBeInTheDocument();
    });
  });

  describe("Recovery and Retry Mechanisms", () => {
    it("should provide retry option for failed poll data fetch", async () => {
      let fetchAttempts = 0;
      mockApiService.getPollData.mockImplementation(() => {
        fetchAttempts++;
        if (fetchAttempts === 1) {
          return Promise.reject({
            success: false,
            error: {
              message: "Network error",
              statusCode: 0,
            },
          });
        }
        return Promise.resolve({
          success: true,
          data: {
            id: "pizza-poll-2024",
            title: "Pizza Poll",
            options: [
              {
                id: "yes",
                text: "Yes",
                icon: "thumbs-up",
                votes: 0,
                percentage: 0,
              },
              {
                id: "no",
                text: "No",
                icon: "thumbs-down",
                votes: 0,
                percentage: 0,
              },
            ],
            totalVotes: 0,
            isActive: true,
            activeParticipants: 0,
          },
        });
      });

      render(<PizzaVotingPage />);

      // Should show error first
      await waitFor(() => {
        expect(screen.getByText(/Network error/)).toBeInTheDocument();
      });

      // Click retry button
      const retryButton = screen.getByText("Try again");
      fireEvent.click(retryButton);

      // Should successfully load poll data
      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      expect(fetchAttempts).toBe(2);
    });

    it("should handle connection retry for WebSocket", async () => {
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
              votes: 0,
              percentage: 0,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 0,
              percentage: 0,
            },
          ],
          totalVotes: 0,
          isActive: true,
          activeParticipants: 0,
        },
      });

      render(<PizzaVotingPage />);

      await waitFor(() => {
        expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
      });

      // Should show retry option for WebSocket connection
      const retryButton = screen.getByText("Try to reconnect");
      expect(retryButton).toBeInTheDocument();

      fireEvent.click(retryButton);

      // Should attempt to reconnect
      expect(mockWebSocketService.connect).toHaveBeenCalled();
    });
  });
});
