import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { PollContainer } from "../../components/PollContainer/PollContainer";
import { AdminPanel } from "../../components/AdminPanel/AdminPanel";
import { apiService } from "../../services/apiService";
import { websocketService } from "../../services/websocketService";

// Mock services
vi.mock("../../services/apiService");
vi.mock("../../services/websocketService");

const mockApiService = apiService as any;
const mockWebsocketService = websocketService as any;

describe("End-to-End Voting Workflow", () => {
  const mockPoll = {
    id: "e2e-poll-123",
    title: "E2E Test Poll",
    description: "End-to-end testing poll",
    options: [
      { id: "pizza", text: "Pizza", icon: "🍕", votes: 0, percentage: 0 },
      { id: "burger", text: "Burger", icon: "🍔", votes: 0, percentage: 0 },
      { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
    ],
    totalVotes: 0,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Setup API service mocks
    mockApiService.getPoll.mockResolvedValue({ data: mockPoll, error: null });
    mockApiService.createPoll.mockResolvedValue({
      data: mockPoll,
      error: null,
    });
    mockApiService.healthCheck.mockResolvedValue({
      data: { status: "ok", timestamp: new Date().toISOString(), uptime: 1000 },
    });

    // Setup WebSocket service mocks
    mockWebsocketService.connect.mockResolvedValue(undefined);
    mockWebsocketService.disconnect.mockImplementation(() => {});
    mockWebsocketService.joinPoll.mockImplementation(() => {});
    mockWebsocketService.leavePoll.mockImplementation(() => {});
    mockWebsocketService.castVote.mockImplementation(() => {});
    mockWebsocketService.isConnected = true;

    // Mock event listeners
    mockWebsocketService.on = vi.fn();
    mockWebsocketService.off = vi.fn();
    mockWebsocketService.emit = vi.fn();
  });

  describe("Complete Voting Flow", () => {
    it("should complete full voting workflow", async () => {
      const user = userEvent.setup();

      // Render poll container
      render(<PollContainer pollId="e2e-poll-123" />);

      // Wait for poll to load
      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Verify all options are displayed
      expect(screen.getByText("Pizza")).toBeInTheDocument();
      expect(screen.getByText("Burger")).toBeInTheDocument();
      expect(screen.getByText("Taco")).toBeInTheDocument();

      // Verify initial vote counts
      expect(screen.getByText("0 votes (0.0%)")).toBeInTheDocument();

      // Cast a vote for Pizza
      const pizzaVoteButton = screen.getByRole("button", {
        name: /Vote for Pizza/,
      });
      await user.click(pizzaVoteButton);

      // Verify vote was cast
      expect(mockWebsocketService.castVote).toHaveBeenCalledWith("pizza");

      // Simulate WebSocket vote update
      act(() => {
        const updatedPoll = {
          ...mockPoll,
          options: [
            {
              id: "pizza",
              text: "Pizza",
              icon: "🍕",
              votes: 1,
              percentage: 100,
            },
            {
              id: "burger",
              text: "Burger",
              icon: "🍔",
              votes: 0,
              percentage: 0,
            },
            { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
          ],
          totalVotes: 1,
        };

        // Simulate poll update event
        const pollUpdateCallback = mockWebsocketService.on.mock.calls.find(
          (call) => call[0] === "poll-update"
        )?.[1];

        if (pollUpdateCallback) {
          pollUpdateCallback(updatedPoll);
        }
      });

      // Verify vote count updated
      await waitFor(() => {
        expect(screen.getByText("1 vote (100.0%)")).toBeInTheDocument();
      });

      // Verify voted state
      expect(screen.getByText("Voted")).toBeInTheDocument();
    });

    it("should handle vote changes", async () => {
      const user = userEvent.setup();

      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // First vote for Pizza
      const pizzaVoteButton = screen.getByRole("button", {
        name: /Vote for Pizza/,
      });
      await user.click(pizzaVoteButton);

      // Simulate first vote update
      act(() => {
        const updatedPoll = {
          ...mockPoll,
          options: [
            {
              id: "pizza",
              text: "Pizza",
              icon: "🍕",
              votes: 1,
              percentage: 100,
            },
            {
              id: "burger",
              text: "Burger",
              icon: "🍔",
              votes: 0,
              percentage: 0,
            },
            { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
          ],
          totalVotes: 1,
        };

        const pollUpdateCallback = mockWebsocketService.on.mock.calls.find(
          (call) => call[0] === "poll-update"
        )?.[1];

        if (pollUpdateCallback) {
          pollUpdateCallback(updatedPoll);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("Voted")).toBeInTheDocument();
      });

      // Change vote to Burger
      const burgerVoteButton = screen.getByRole("button", {
        name: /Vote for Burger/,
      });
      await user.click(burgerVoteButton);

      expect(mockWebsocketService.castVote).toHaveBeenCalledWith("burger");

      // Simulate vote change update
      act(() => {
        const updatedPoll = {
          ...mockPoll,
          options: [
            { id: "pizza", text: "Pizza", icon: "🍕", votes: 0, percentage: 0 },
            {
              id: "burger",
              text: "Burger",
              icon: "🍔",
              votes: 1,
              percentage: 100,
            },
            { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
          ],
          totalVotes: 1,
        };

        const pollUpdateCallback = mockWebsocketService.on.mock.calls.find(
          (call) => call[0] === "poll-update"
        )?.[1];

        if (pollUpdateCallback) {
          pollUpdateCallback(updatedPoll);
        }
      });

      // Verify vote changed
      await waitFor(() => {
        expect(screen.getByText("1 vote (100.0%)")).toBeInTheDocument();
      });
    });
  });
});
  describe("Multi-User Voting Simulation", () => {
    it("should handle multiple users voting simultaneously", async () => {
      const user = userEvent.setup();

      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate multiple users joining
      act(() => {
        const participantCountCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "participant-count")?.[1];
        
        if (participantCountCallback) {
          participantCountCallback({
            pollId: "e2e-poll-123",
            participantCount: 3,
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Simulate votes from multiple users
      act(() => {
        const voteUpdateCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "vote-cast")?.[1];
        
        if (voteUpdateCallback) {
          // User 1 votes for Pizza
          voteUpdateCallback({
            pollId: "e2e-poll-123",
            optionId: "pizza",
            sessionId: "user1-session",
            totalVotes: 1,
            options: [
              { id: "pizza", text: "Pizza", icon: "🍕", votes: 1, percentage: 100 },
              { id: "burger", text: "Burger", icon: "🍔", votes: 0, percentage: 0 },
              { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
            ],
            timestamp: new Date().toISOString(),
          });

          // User 2 votes for Burger
          setTimeout(() => {
            voteUpdateCallback({
              pollId: "e2e-poll-123",
              optionId: "burger",
              sessionId: "user2-session",
              totalVotes: 2,
              options: [
                { id: "pizza", text: "Pizza", icon: "🍕", votes: 1, percentage: 50 },
                { id: "burger", text: "Burger", icon: "🍔", votes: 1, percentage: 50 },
                { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
              ],
              timestamp: new Date().toISOString(),
            });
          }, 100);

          // User 3 votes for Pizza
          setTimeout(() => {
            voteUpdateCallback({
              pollId: "e2e-poll-123",
              optionId: "pizza",
              sessionId: "user3-session",
              totalVotes: 3,
              options: [
                { id: "pizza", text: "Pizza", icon: "🍕", votes: 2, percentage: 67 },
                { id: "burger", text: "Burger", icon: "🍔", votes: 1, percentage: 33 },
                { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
              ],
              timestamp: new Date().toISOString(),
            });
          }, 200);
        }
      });

      // Verify final vote counts
      await waitFor(() => {
        expect(screen.getByText("2 votes (67.0%)")).toBeInTheDocument();
        expect(screen.getByText("1 vote (33.0%)")).toBeInTheDocument();
        expect(screen.getByText("0 votes (0.0%)")).toBeInTheDocument();
      });

      // Verify participant count
      expect(screen.getByText("Connected (3 participants)")).toBeInTheDocument();
    });
  });

  describe("Connection Handling", () => {
    it("should handle connection loss and recovery", async () => {
      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate connection loss
      act(() => {
        mockWebsocketService.isConnected = false;
        
        const connectionStatusCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "connection-status")?.[1];
        
        if (connectionStatusCallback) {
          connectionStatusCallback({
            isConnected: false,
            participantCount: 0,
            lastSync: new Date(),
          });
        }
      });

      // Verify offline indicator
      await waitFor(() => {
        expect(screen.getByText("Disconnected - votes will sync when reconnected")).toBeInTheDocument();
      });

      // Simulate connection recovery
      act(() => {
        mockWebsocketService.isConnected = true;
        
        const connectionStatusCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "connection-status")?.[1];
        
        if (connectionStatusCallback) {
          connectionStatusCallback({
            isConnected: true,
            participantCount: 1,
            lastSync: new Date(),
          });
        }
      });

      // Verify connection restored
      await waitFor(() => {
        expect(screen.getByText("Connected (1 participant)")).toBeInTheDocument();
      });
    });

    it("should queue votes when offline", async () => {
      const user = userEvent.setup();

      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate offline state
      act(() => {
        mockWebsocketService.isConnected = false;
      });

      // Try to vote while offline
      const pizzaVoteButton = screen.getByRole("button", { name: /Vote for Pizza/ });
      await user.click(pizzaVoteButton);

      // Verify offline indicator is shown
      expect(screen.getByText("Offline - votes will sync when reconnected")).toBeInTheDocument();

      // Simulate connection recovery
      act(() => {
        mockWebsocketService.isConnected = true;
      });

      // Verify vote was queued and sent when reconnected
      await waitFor(() => {
        expect(mockWebsocketService.castVote).toHaveBeenCalledWith("pizza");
      });
    });
  });

  describe("Error Scenarios", () => {
    it("should handle API errors gracefully", async () => {
      mockApiService.getPoll.mockResolvedValue({
        data: null,
        error: { message: "Poll not found" },
      });

      render(<PollContainer pollId="non-existent-poll" />);

      await waitFor(() => {
        expect(screen.getByText("Unable to Load Poll")).toBeInTheDocument();
        expect(screen.getByText("Poll not found")).toBeInTheDocument();
      });

      // Verify retry functionality
      const retryButton = screen.getByRole("button", { name: "Retry" });
      expect(retryButton).toBeInTheDocument();
    });

    it("should handle WebSocket errors", async () => {
      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate WebSocket error
      act(() => {
        const errorCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "error")?.[1];
        
        if (errorCallback) {
          errorCallback({
            code: "VOTE_ERROR",
            message: "Failed to cast vote",
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Verify error is handled gracefully
      await waitFor(() => {
        expect(screen.getByText("Failed to cast vote")).toBeInTheDocument();
      });
    });

    it("should handle poll deactivation", async () => {
      const user = userEvent.setup();

      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate poll deactivation
      act(() => {
        const updatedPoll = {
          ...mockPoll,
          isActive: false,
        };

        const pollUpdateCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "poll-update")?.[1];
        
        if (pollUpdateCallback) {
          pollUpdateCallback(updatedPoll);
        }
      });

      // Verify poll status updated
      await waitFor(() => {
        expect(screen.getByText("⏸️ Voting session ended")).toBeInTheDocument();
      });

      // Verify voting is disabled
      const voteButtons = screen.getAllByRole("button", { name: /Vote/ });
      voteButtons.forEach(button => {
        expect(button).toBeDisabled();
      });
    });
  });

  describe("Admin Panel Integration", () => {
    it("should create and manage polls through admin panel", async () => {
      const user = userEvent.setup();

      // Mock localStorage for admin authentication
      const mockLocalStorage = {
        getItem: vi.fn().mockReturnValue("admin-token"),
        setItem: vi.fn(),
        removeItem: vi.fn(),
      };
      Object.defineProperty(window, "localStorage", {
        value: mockLocalStorage,
      });

      render(<AdminPanel />);

      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      // Navigate to create poll
      await user.click(screen.getByText("Create Poll"));

      expect(screen.getByText("Create New Poll")).toBeInTheDocument();

      // Fill out poll creation form
      await user.type(screen.getByLabelText("Poll Title *"), "Admin Test Poll");
      await user.type(screen.getByLabelText("Description (Optional)"), "Created by admin");

      const optionInputs = screen.getAllByPlaceholderText(/Option \d+/);
      await user.type(optionInputs[0], "Admin Option 1");
      await user.type(optionInputs[1], "Admin Option 2");

      // Submit poll creation
      await user.click(screen.getByRole("button", { name: "Create Poll" }));

      await waitFor(() => {
        expect(mockApiService.createPoll).toHaveBeenCalledWith({
          title: "Admin Test Poll",
          description: "Created by admin",
          options: [
            { id: "option1", text: "Admin Option 1", icon: "🍕" },
            { id: "option2", text: "Admin Option 2", icon: "🍕" },
          ],
        });
      });
    });
  });

  describe("Performance and Load", () => {
    it("should handle rapid vote updates", async () => {
      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate rapid vote updates
      act(() => {
        const voteUpdateCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "vote-cast")?.[1];
        
        if (voteUpdateCallback) {
          // Send 10 rapid updates
          for (let i = 1; i <= 10; i++) {
            setTimeout(() => {
              voteUpdateCallback({
                pollId: "e2e-poll-123",
                optionId: "pizza",
                sessionId: `user${i}-session`,
                totalVotes: i,
                options: [
                  { id: "pizza", text: "Pizza", icon: "🍕", votes: i, percentage: 100 },
                  { id: "burger", text: "Burger", icon: "🍔", votes: 0, percentage: 0 },
                  { id: "taco", text: "Taco", icon: "🌮", votes: 0, percentage: 0 },
                ],
                timestamp: new Date().toISOString(),
              });
            }, i * 10);
          }
        }
      });

      // Verify final state after all updates
      await waitFor(() => {
        expect(screen.getByText("10 votes (100.0%)")).toBeInTheDocument();
      }, { timeout: 2000 });
    });

    it("should handle large participant counts", async () => {
      render(<PollContainer pollId="e2e-poll-123" />);

      await waitFor(() => {
        expect(screen.getByText("E2E Test Poll")).toBeInTheDocument();
      });

      // Simulate large participant count
      act(() => {
        const participantCountCallback = mockWebsocketService.on.mock.calls
          .find(call => call[0] === "participant-count")?.[1];
        
        if (participantCountCallback) {
          participantCountCallback({
            pollId: "e2e-poll-123",
            participantCount: 1000,
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Verify large participant count is displayed
      await waitFor(() => {
        expect(screen.getByText("Connected (1000 participants)")).toBeInTheDocument();
      });
    });
  });
});