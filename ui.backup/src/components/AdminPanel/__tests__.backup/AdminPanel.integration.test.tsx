import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminPanel } from "../AdminPanel";

// Mock the stores and services with more realistic implementations
vi.mock("../../../stores/pollStore", () => ({
  usePollStore: () => ({
    currentPoll: null,
    polls: {},
    isLoading: false,
    error: null,
    setPoll: vi.fn(),
    updatePollOptions: vi.fn(),
    updateVoteCount: vi.fn(),
    incrementVoteCount: vi.fn(),
    decrementVoteCount: vi.fn(),
    setLoading: vi.fn(),
    setError: vi.fn(),
    clearPoll: vi.fn(),
    getTotalVotes: vi.fn(),
    getOptionPercentage: vi.fn(),
    poll: null,
    loading: false,
  }),
}));

vi.mock("../../../stores/connectionStore", () => ({
  useConnectionStore: () => ({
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
  }),
}));

vi.mock("../../../services/apiService", () => ({
  apiService: {
    healthCheck: vi.fn(),
    setAuthToken: vi.fn(),
    clearAuthToken: vi.fn(),
    createPoll: vi.fn(),
    updatePoll: vi.fn(),
    deletePoll: vi.fn(),
  },
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
};
Object.defineProperty(window, "localStorage", {
  value: mockLocalStorage,
});

describe("AdminPanel Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
    mockApiService.healthCheck.mockResolvedValue({
      data: { status: "ok", timestamp: "2024-01-01", uptime: 1000 },
    });
  });

  describe("Full Authentication Flow", () => {
    it("should complete full login flow", async () => {
      const user = userEvent.setup();
      render(<AdminPanel />);

      // Should start with login form
      expect(screen.getByText("Admin Login")).toBeInTheDocument();

      // Enter credentials
      await user.type(screen.getByLabelText("Username"), "admin");
      await user.type(screen.getByLabelText("Password"), "admin123");

      // Submit login
      await user.click(screen.getByRole("button", { name: "Login" }));

      // Should transition to dashboard
      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      // Should set auth token
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        "admin_token",
        expect.any(String)
      );
      expect(mockApiService.setAuthToken).toHaveBeenCalledWith(
        expect.any(String)
      );
    });

    it("should handle logout correctly", async () => {
      const user = userEvent.setup();

      // Start authenticated
      mockLocalStorage.getItem.mockReturnValue("existing-token");
      render(<AdminPanel />);

      // Should be on dashboard
      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      // Click logout
      await user.click(screen.getByText("Logout"));

      // Should return to login
      expect(screen.getByText("Admin Login")).toBeInTheDocument();
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith("admin_token");
      expect(mockApiService.clearAuthToken).toHaveBeenCalled();
    });
  });

  describe("Poll Creation Flow", () => {
    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue("existing-token");
    });

    it("should complete poll creation flow", async () => {
      const user = userEvent.setup();
      const onPollCreated = vi.fn();

      const mockPoll = {
        id: "new-poll-id",
        title: "Test Poll",
        description: "Test Description",
        options: [
          { id: "opt1", text: "Option 1", icon: "🍕", votes: 0, percentage: 0 },
          { id: "opt2", text: "Option 2", icon: "🧀", votes: 0, percentage: 0 },
        ],
        totalVotes: 0,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockApiService.createPoll.mockResolvedValue({ data: mockPoll });

      render(<AdminPanel onPollCreated={onPollCreated} />);

      // Wait for dashboard to load
      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      // Navigate to create poll
      await user.click(screen.getByText("Create Poll"));
      expect(screen.getByText("Create New Poll")).toBeInTheDocument();

      // Fill out form
      await user.type(screen.getByLabelText("Poll Title *"), "Test Poll");
      await user.type(
        screen.getByLabelText("Description (Optional)"),
        "Test Description"
      );

      // Fill out options
      const optionInputs = screen.getAllByPlaceholderText(/Option \d+/);
      await user.type(optionInputs[0], "Option 1");
      await user.type(optionInputs[1], "Option 2");

      // Submit form
      await user.click(screen.getByRole("button", { name: "Create Poll" }));

      // Should call API
      await waitFor(() => {
        expect(mockApiService.createPoll).toHaveBeenCalledWith({
          title: "Test Poll",
          description: "Test Description",
          options: [
            { id: "option1", text: "Option 1", icon: "🍕" },
            { id: "option2", text: "Option 2", icon: "🍕" },
          ],
          isActive: true,
        });
      });

      // Should call callback
      expect(onPollCreated).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Test Poll",
        })
      );

      // Should return to dashboard
      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });
    });

    it("should handle poll creation errors", async () => {
      const user = userEvent.setup();
      const onError = vi.fn();

      mockApiService.createPoll.mockResolvedValue({
        error: { code: "VALIDATION_ERROR", message: "Invalid poll data" },
      });

      render(<AdminPanel onError={onError} />);

      // Navigate to create poll
      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Create Poll"));

      // Fill and submit form
      await user.type(screen.getByLabelText("Poll Title *"), "Test Poll");
      const optionInputs = screen.getAllByPlaceholderText(/Option \d+/);
      await user.type(optionInputs[0], "Option 1");
      await user.type(optionInputs[1], "Option 2");

      await user.click(screen.getByRole("button", { name: "Create Poll" }));

      // Should show error
      await waitFor(() => {
        expect(screen.getByText("Invalid poll data")).toBeInTheDocument();
      });

      expect(onError).toHaveBeenCalledWith(expect.any(Error));
    });
  });

  describe("Form Validation", () => {
    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue("existing-token");
    });

    it("should validate required fields", async () => {
      const user = userEvent.setup();
      render(<AdminPanel />);

      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Create Poll"));

      const createButton = screen.getByRole("button", { name: "Create Poll" });

      // Should be disabled initially
      expect(createButton).toBeDisabled();

      // Add title only
      await user.type(screen.getByLabelText("Poll Title *"), "Test Poll");
      expect(createButton).toBeDisabled(); // Still disabled, need options

      // Add options
      const optionInputs = screen.getAllByPlaceholderText(/Option \d+/);
      await user.type(optionInputs[0], "Option 1");
      expect(createButton).toBeDisabled(); // Still need second option

      await user.type(optionInputs[1], "Option 2");
      expect(createButton).toBeEnabled(); // Now should be enabled
    });

    it("should allow adding and removing options", async () => {
      const user = userEvent.setup();
      render(<AdminPanel />);

      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Create Poll"));

      // Should start with 2 options
      expect(screen.getAllByPlaceholderText(/Option \d+/)).toHaveLength(2);

      // Add option
      await user.click(screen.getByText("+ Add Option"));
      expect(screen.getAllByPlaceholderText(/Option \d+/)).toHaveLength(3);

      // Remove option (should have remove buttons now)
      const removeButtons = screen.getAllByText("✕");
      await user.click(removeButtons[0]);
      expect(screen.getAllByPlaceholderText(/Option \d+/)).toHaveLength(2);
    });
  });

  describe("Navigation", () => {
    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue("existing-token");
    });

    it("should navigate between views correctly", async () => {
      const user = userEvent.setup();
      render(<AdminPanel />);

      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      // Navigate to create
      await user.click(screen.getByText("Create Poll"));
      expect(screen.getByText("Create New Poll")).toBeInTheDocument();

      // Navigate back
      await user.click(screen.getByText("← Back to Dashboard"));
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();

      // Use navigation buttons
      await user.click(screen.getByRole("button", { name: "Create Poll" }));
      expect(screen.getByText("Create New Poll")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Dashboard" }));
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });
  });

  describe("Error Handling", () => {
    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue("existing-token");
    });

    it("should handle API connection errors", async () => {
      mockApiService.healthCheck.mockRejectedValue(new Error("Network error"));

      const onError = vi.fn();
      render(<AdminPanel onError={onError} />);

      // Should still render but may show connection issues
      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });
    });

    it("should dismiss error messages", async () => {
      const user = userEvent.setup();

      mockApiService.createPoll.mockResolvedValue({
        error: { code: "SERVER_ERROR", message: "Server error" },
      });

      render(<AdminPanel />);

      await waitFor(() => {
        expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Create Poll"));
      await user.type(screen.getByLabelText("Poll Title *"), "Test");

      const optionInputs = screen.getAllByPlaceholderText(/Option \d+/);
      await user.type(optionInputs[0], "Option 1");
      await user.type(optionInputs[1], "Option 2");

      await user.click(screen.getByRole("button", { name: "Create Poll" }));

      // Error should appear
      await waitFor(() => {
        expect(screen.getByText("Server error")).toBeInTheDocument();
      });

      // Dismiss error
      await user.click(screen.getByText("✕"));
      expect(screen.queryByText("Server error")).not.toBeInTheDocument();
    });
  });
});
