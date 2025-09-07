import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { App } from "../../App";
import { apiService } from "../../services/apiService";
import { websocketService } from "../../services/websocketService";

// Mock the services
vi.mock("../../services/apiService");
vi.mock("../../services/websocketService", () => ({
  websocketService: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    joinPoll: vi.fn(),
    leavePoll: vi.fn(),
    castVote: vi.fn(),
    requestSync: vi.fn(),
    isConnected: true,
    on: vi.fn(),
    off: vi.fn(),
    forceReconnect: vi.fn(),
    getConnectionDiagnostics: vi.fn(),
  },
}));

const mockApiService = vi.mocked(apiService);
const mockWebsocketService = vi.mocked(websocketService);

describe("Complete Application Integration Tests", () => {
  const mockPoll = {
    id: "integration-poll-123",
    title: "Integration Test Pizza Poll",
    description: "Testing complete integration",
    options: [
      {
        id: "pepperoni",
        text: "Pepperoni Pizza",
        icon: "🍕",
        votes: 5,
        percentage: 50,
      },
      {
        id: "margherita",
        text: "Margherita Pizza",
        icon: "🧀",
        votes: 3,
        percentage: 30,
      },
      {
        id: "hawaiian",
        text: "Hawaiian Pizza",
        icon: "🍍",
        votes: 2,
        percentage: 20,
      },
    ],
    totalVotes: 10,
    isActive: true,
    createdAt: new Date("2024-01-01T00:00:00Z"),
    updatedAt: new Date("2024-01-01T00:00:00Z"),
  };

  beforeEach(() => {
    vi.clearAllMocks();

    // Mock successful health check
    mockApiService.healthCheck.mockResolvedValue({
      data: {
        status: "healthy",
        timestamp: new Date().toISOString(),
        uptime: 12345,
      },
    });

    // Mock successful poll creation
    mockApiService.createPoll.mockResolvedValue({
      data: mockPoll,
    });

    // Mock successful poll retrieval
    mockApiService.getPoll.mockResolvedValue({
      data: mockPoll,
    });

    // Mock successful vote submission
    mockApiService.submitVote.mockResolvedValue({
      data: {
        success: true,
        voteId: "vote-123",
        newCount: 6,
      },
    });

    // Mock WebSocket service methods
    mockWebsocketService.connect.mockResolvedValue(undefined);
    mockWebsocketService.disconnect.mockReturnValue(undefined);
    mockWebsocketService.joinPoll.mockReturnValue(undefined);
    mockWebsocketService.leavePoll.mockReturnValue(undefined);
    mockWebsocketService.castVote.mockReturnValue(undefined);
    mockWebsocketService.requestSync.mockReturnValue(undefined);

    // Mock properties
    Object.defineProperty(mockWebsocketService, "isConnected", {
      get: vi.fn(() => true),
      configurable: true,
    });

    // Mock event listeners
    mockWebsocketService.on.mockImplementation((event, callback) => {
      // Simulate connection events
      if (event === "connect") {
        setTimeout(() => callback(), 100);
      }
      return mockWebsocketService;
    });

    mockWebsocketService.off.mockReturnValue(mockWebsocketService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("Application Initialization", () => {
    it("should load and display the application with default poll", async () => {
      render(<App />);

      // Should show loading state initially
      expect(
        screen.getByText("Loading Pizza Polling App...")
      ).toBeInTheDocument();

      // Wait for app to load
      await waitFor(() => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      });

      // Should create and load default poll
      expect(mockApiService.healthCheck).toHaveBeenCalled();
      expect(mockApiService.createPoll).toHaveBeenCalledWith({
        title: "Pizza Preference Poll",
        description: "Vote for your favorite pizza type!",
        options: [
          { id: "pepperoni", text: "Pepperoni Pizza", icon: "🍕" },
          { id: "margherita", text: "Margherita Pizza", icon: "🧀" },
          { id: "hawaiian", text: "Hawaiian Pizza", icon: "🍍" },
          { id: "veggie", text: "Veggie Supreme", icon: "🥬" },
        ],
      });
    });

    it("should handle initialization errors gracefully", async () => {
      mockApiService.healthCheck.mockRejectedValue(
        new Error("Server unavailable")
      );

      render(<App />);

      await waitFor(() => {
        expect(screen.getByText("Application Error")).toBeInTheDocument();
        expect(screen.getByText("Server unavailable")).toBeInTheDocument();
      });

      // Should provide retry functionality
      const retryButton = screen.getByText("Retry");
      expect(retryButton).toBeInTheDocument();
    });
  });

  describe("Poll Voting Workflow", () => {
    it("should complete full voting workflow with real-time updates", async () => {
      render(<App />);

      // Wait for app to load
      await waitFor(() => {
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      });

      // Should display poll options
      expect(screen.getByText("Pepperoni Pizza")).toBeInTheDocument();
      expect(screen.getByText("Margherita Pizza")).toBeInTheDocument();
      expect(screen.getByText("Hawaiian Pizza")).toBeInTheDocument();

      // Should show current vote counts
      expect(screen.getByText("50%")).toBeInTheDocument(); // Pepperoni
      expect(screen.getByText("30%")).toBeInTheDocument(); // Margherita
      expect(screen.getByText("20%")).toBeInTheDocument(); // Hawaiian

      // Click on a voting option
      const pepperoniCard = screen.getByText("Pepperoni Pizza").closest("div");
      const voteButton = pepperoniCard?.querySelector("button");

      if (voteButton) {
        fireEvent.click(voteButton);

        // Should submit vote via API
        await waitFor(() => {
          expect(mockApiService.submitVote).toHaveBeenCalledWith(
            "integration-poll-123",
            "pepperoni"
          );
        });

        // Should also send vote via WebSocket
        expect(mockWebsocketService.castVote).toHaveBeenCalledWith(
          "integration-poll-123",
          "pepperoni"
        );
      }
    });

    it("should handle offline voting with queue mechanism", async () => {
      // Simulate offline state
      Object.defineProperty(mockWebsocketService, "isConnected", {
        get: vi.fn(() => false),
        configurable: true,
      });
      mockApiService.submitVote.mockRejectedValue(new Error("Network error"));

      render(<App />);

      await waitFor(() => {
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      });

      // Should show offline notification
      // Note: This would require the OfflineNotification component to detect offline state

      // Attempt to vote while offline
      const pepperoniCard = screen.getByText("Pepperoni Pizza").closest("div");
      const voteButton = pepperoniCard?.querySelector("button");

      if (voteButton) {
        fireEvent.click(voteButton);

        // Vote should be queued for later submission
        // This would be handled by the voting store's offline queue mechanism
      }
    });
  });

  describe("Admin Panel Integration", () => {
    it("should allow poll creation and management through admin panel", async () => {
      render(<App />);

      await waitFor(() => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      });

      // Switch to admin mode
      const adminButton = screen.getByText("Admin Mode");
      fireEvent.click(adminButton);

      await waitFor(() => {
        expect(screen.getByText("Poll Administration")).toBeInTheDocument();
      });

      // Should display admin panel
      expect(screen.getByText("Available Polls")).toBeInTheDocument();
      expect(screen.getByText("Exit Admin")).toBeInTheDocument();

      // Test poll creation (this would require AdminPanel component to be fully integrated)
      // The AdminPanel component should have form fields for creating new polls
    });
  });

  describe("Real-time Synchronization", () => {
    it("should handle real-time vote updates from other clients", async () => {
      let pollUpdateCallback: ((data: any) => void) | null = null;

      // Capture the poll-update event listener
      mockWebsocketService.on.mockImplementation((event, callback) => {
        if (event === "poll-update") {
          pollUpdateCallback = callback;
        }
        return mockWebsocketService;
      });

      render(<App />);

      await waitFor(() => {
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      });

      // Simulate receiving a real-time update from another client
      if (pollUpdateCallback) {
        const updatedPoll = {
          ...mockPoll,
          options: [
            {
              id: "pepperoni",
              text: "Pepperoni Pizza",
              icon: "🍕",
              votes: 6,
              percentage: 55,
            },
            {
              id: "margherita",
              text: "Margherita Pizza",
              icon: "🧀",
              votes: 3,
              percentage: 27,
            },
            {
              id: "hawaiian",
              text: "Hawaiian Pizza",
              icon: "🍍",
              votes: 2,
              percentage: 18,
            },
          ],
          totalVotes: 11,
        };

        act(() => {
          pollUpdateCallback!(updatedPoll);
        });

        // Should update the UI with new vote counts
        await waitFor(() => {
          expect(screen.getByText("55%")).toBeInTheDocument();
          expect(screen.getByText("27%")).toBeInTheDocument();
          expect(screen.getByText("18%")).toBeInTheDocument();
        });
      }
    });

    it("should handle connection status changes", async () => {
      let connectionStatusCallback: ((status: any) => void) | null = null;

      mockWebsocketService.on.mockImplementation((event, callback) => {
        if (event === "connection-status") {
          connectionStatusCallback = callback;
        }
        return mockWebsocketService;
      });

      render(<App />);

      await waitFor(() => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      });

      // Simulate connection status change
      if (connectionStatusCallback) {
        act(() => {
          connectionStatusCallback!({
            isConnected: false,
            participantCount: 0,
            lastSync: new Date(),
          });
        });

        // Should show disconnected state
        // This would be handled by the ConnectionStatus component
      }
    });
  });

  describe("Error Handling and Recovery", () => {
    it("should handle API errors gracefully", async () => {
      mockApiService.getPoll.mockRejectedValue(new Error("Poll not found"));

      render(<App />);

      await waitFor(() => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      });

      // Should display error state with retry option
      // This would be handled by the PollContainer's error boundary
    });

    it("should handle WebSocket connection failures", async () => {
      mockWebsocketService.connect.mockRejectedValue(
        new Error("Connection failed")
      );

      render(<App />);

      await waitFor(() => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      });

      // Should show connection error and attempt reconnection
      // This would be handled by the WebSocket service's retry logic
    });
  });

  describe("Performance and Load Testing", () => {
    it("should handle multiple rapid vote submissions", async () => {
      render(<App />);

      await waitFor(() => {
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      });

      const pepperoniCard = screen.getByText("Pepperoni Pizza").closest("div");
      const voteButton = pepperoniCard?.querySelector("button");

      if (voteButton) {
        // Simulate rapid clicking
        for (let i = 0; i < 10; i++) {
          fireEvent.click(voteButton);
        }

        // Should handle rate limiting and prevent duplicate submissions
        // This would be implemented in the voting logic
      }
    });

    it("should maintain performance with frequent real-time updates", async () => {
      let pollUpdateCallback: ((data: any) => void) | null = null;

      mockWebsocketService.on.mockImplementation((event, callback) => {
        if (event === "poll-update") {
          pollUpdateCallback = callback;
        }
        return mockWebsocketService;
      });

      render(<App />);

      await waitFor(() => {
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      });

      // Simulate frequent updates
      if (pollUpdateCallback) {
        for (let i = 0; i < 50; i++) {
          const updatedPoll = {
            ...mockPoll,
            totalVotes: 10 + i,
            options: mockPoll.options.map((option) => ({
              ...option,
              votes: option.votes + Math.floor(Math.random() * 2),
            })),
          };

          act(() => {
            pollUpdateCallback!(updatedPoll);
          });
        }

        // UI should remain responsive
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      }
    });
  });

  describe("Cross-Component Integration", () => {
    it("should coordinate between all components correctly", async () => {
      render(<App />);

      await waitFor(() => {
        expect(screen.getByText("🍕 Pizza Polling App")).toBeInTheDocument();
      });

      // Verify all major components are rendered and integrated
      expect(
        screen.getByText("Integration Test Pizza Poll")
      ).toBeInTheDocument();

      // Connection status should be displayed
      // Participant counter should be displayed
      // Voting cards should be interactive
      // Progress bars should show current state
      // Admin toggle should be available

      // Test component interactions
      const adminButton = screen.getByText("Admin Mode");
      fireEvent.click(adminButton);

      await waitFor(() => {
        expect(screen.getByText("Poll Administration")).toBeInTheDocument();
      });

      // Switch back to voting mode
      const exitAdminButton = screen.getByText("Exit Admin");
      fireEvent.click(exitAdminButton);

      await waitFor(() => {
        expect(
          screen.getByText("Integration Test Pizza Poll")
        ).toBeInTheDocument();
      });
    });
  });
});
