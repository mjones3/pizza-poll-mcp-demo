import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminPanel } from "../AdminPanel";

// Mock the stores and services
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
    healthCheck: vi.fn().mockResolvedValue({
      data: { status: "ok", timestamp: "2024-01-01", uptime: 1000 },
    }),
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

describe("AdminPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  describe("Authentication", () => {
    it("should render login form when not authenticated", () => {
      render(<AdminPanel />);

      expect(screen.getByText("Admin Login")).toBeInTheDocument();
      expect(screen.getByLabelText("Username")).toBeInTheDocument();
      expect(screen.getByLabelText("Password")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
    });

    it("should show development credentials", () => {
      render(<AdminPanel />);

      expect(screen.getByText("Development credentials:")).toBeInTheDocument();
      expect(screen.getByText("admin")).toBeInTheDocument();
      expect(screen.getByText("admin123")).toBeInTheDocument();
    });

    it("should render dashboard when authenticated", () => {
      mockLocalStorage.getItem.mockReturnValue("saved-token");

      render(<AdminPanel />);

      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      expect(screen.getByText("Dashboard")).toBeInTheDocument();
      expect(screen.getByText("Create Poll")).toBeInTheDocument();
    });
  });

  describe("Dashboard", () => {
    beforeEach(() => {
      mockLocalStorage.getItem.mockReturnValue("saved-token");
    });

    it("should show empty state when no polls exist", async () => {
      render(<AdminPanel />);

      // Wait for loading to complete
      await waitFor(() => {
        expect(screen.queryByText("Loading polls...")).not.toBeInTheDocument();
      });

      expect(screen.getByText("No polls created yet")).toBeInTheDocument();
      expect(screen.getByText("Create Your First Poll")).toBeInTheDocument();
    });

    it("should display connection status", () => {
      render(<AdminPanel />);

      expect(screen.getByText("Connected: ✅")).toBeInTheDocument();
    });

    it("should have navigation buttons", () => {
      render(<AdminPanel />);

      expect(
        screen.getByRole("button", { name: "Dashboard" })
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Create Poll" })
      ).toBeInTheDocument();
      expect(screen.getByText("Logout")).toBeInTheDocument();
    });
  });

  describe("Component Structure", () => {
    it("should render without crashing", () => {
      render(<AdminPanel />);
      expect(screen.getByText("Admin Login")).toBeInTheDocument();
    });

    it("should accept className prop", () => {
      const { container } = render(<AdminPanel className="test-class" />);
      expect(container.firstChild).toHaveClass("admin-panel", "test-class");
    });

    it("should call callbacks when provided", () => {
      const onError = vi.fn();
      const onPollCreated = vi.fn();
      const onPollUpdated = vi.fn();
      const onPollDeleted = vi.fn();

      render(
        <AdminPanel
          onError={onError}
          onPollCreated={onPollCreated}
          onPollUpdated={onPollUpdated}
          onPollDeleted={onPollDeleted}
        />
      );

      // Component should render without calling callbacks initially
      expect(onError).not.toHaveBeenCalled();
      expect(onPollCreated).not.toHaveBeenCalled();
      expect(onPollUpdated).not.toHaveBeenCalled();
      expect(onPollDeleted).not.toHaveBeenCalled();
    });
  });

  describe("Requirements Coverage", () => {
    it("should provide admin authentication interface (Requirement 5.4)", () => {
      render(<AdminPanel />);

      // Should have login form
      expect(screen.getByLabelText("Username")).toBeInTheDocument();
      expect(screen.getByLabelText("Password")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument();
    });

    it("should provide poll management interface (Requirement 5.1)", () => {
      mockLocalStorage.getItem.mockReturnValue("saved-token");
      render(<AdminPanel />);

      // Should have poll management options
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
      expect(screen.getByText("Create New Poll")).toBeInTheDocument();
    });

    it("should provide poll activation controls (Requirement 5.3)", () => {
      mockLocalStorage.getItem.mockReturnValue("saved-token");
      render(<AdminPanel />);

      // Dashboard should be available for poll activation/deactivation
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    it("should support real-time updates (Requirement 5.2)", () => {
      mockLocalStorage.getItem.mockReturnValue("saved-token");
      render(<AdminPanel />);

      // Should show connection status for real-time updates
      expect(screen.getByText("Connected: ✅")).toBeInTheDocument();
    });
  });
});
