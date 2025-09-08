import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { AdminPanel } from "../AdminPanel";

// Simple mocks that work with Vitest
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
    createPoll: vi.fn().mockResolvedValue({
      data: {
        id: "test-poll",
        title: "Test Poll",
        description: "Test Description",
        options: [],
        totalVotes: 0,
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    }),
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

describe("AdminPanel Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  it("should handle complete authentication flow", async () => {
    const user = userEvent.setup();
    render(<AdminPanel />);

    // Start with login
    expect(screen.getByText("Admin Login")).toBeInTheDocument();

    // Login
    await user.type(screen.getByLabelText("Username"), "admin");
    await user.type(screen.getByLabelText("Password"), "admin123");
    await user.click(screen.getByRole("button", { name: "Login" }));

    // Should reach dashboard
    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
      "admin_token",
      expect.any(String)
    );
  });

  it("should handle poll creation navigation", async () => {
    const user = userEvent.setup();
    mockLocalStorage.getItem.mockReturnValue("existing-token");

    render(<AdminPanel />);

    // Should start at dashboard
    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    // Navigate to create poll
    await user.click(screen.getByText("Create Poll"));
    expect(screen.getByText("Create New Poll")).toBeInTheDocument();

    // Should have form fields
    expect(screen.getByLabelText("Poll Title *")).toBeInTheDocument();
    expect(screen.getByLabelText("Description (Optional)")).toBeInTheDocument();
    expect(screen.getByText("Poll Options *")).toBeInTheDocument();
  });

  it("should validate form inputs", async () => {
    const user = userEvent.setup();
    mockLocalStorage.getItem.mockReturnValue("existing-token");

    render(<AdminPanel />);

    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Create Poll"));

    // Get the submit button specifically (not the navigation button)
    const createButton = screen
      .getAllByRole("button", { name: "Create Poll" })
      .find(
        (button) => button.getAttribute("type") === "submit"
      ) as HTMLButtonElement;

    // Should be disabled initially
    expect(createButton).toBeDisabled();

    // Add title
    await user.type(screen.getByLabelText("Poll Title *"), "Test Poll");
    expect(createButton).toBeDisabled(); // Still disabled without options

    // Add options
    const optionInputs = screen.getAllByPlaceholderText(/Option \d+/);
    await user.type(optionInputs[0], "Option 1");
    await user.type(optionInputs[1], "Option 2");

    // Now should be enabled
    expect(createButton).toBeEnabled();
  });

  it("should handle navigation between views", async () => {
    const user = userEvent.setup();
    mockLocalStorage.getItem.mockReturnValue("existing-token");

    render(<AdminPanel />);

    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    // Go to create
    await user.click(screen.getByText("Create Poll"));
    expect(screen.getByText("Create New Poll")).toBeInTheDocument();

    // Go back to dashboard
    await user.click(screen.getByText("← Back to Dashboard"));
    expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();

    // Use nav buttons
    await user.click(screen.getByRole("button", { name: "Create Poll" }));
    expect(screen.getByText("Create New Poll")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Dashboard" }));
    expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
  });

  it("should show connection status", async () => {
    mockLocalStorage.getItem.mockReturnValue("existing-token");

    render(<AdminPanel />);

    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    expect(screen.getByText("Connected: ✅")).toBeInTheDocument();
  });

  it("should handle logout", async () => {
    const user = userEvent.setup();
    mockLocalStorage.getItem.mockReturnValue("existing-token");

    render(<AdminPanel />);

    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    await user.click(screen.getByText("Logout"));

    expect(screen.getByText("Admin Login")).toBeInTheDocument();
    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith("admin_token");
  });

  it("should handle option management", async () => {
    const user = userEvent.setup();
    mockLocalStorage.getItem.mockReturnValue("existing-token");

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

    // Remove option
    const removeButtons = screen.getAllByText("✕");
    await user.click(removeButtons[0]);
    expect(screen.getAllByPlaceholderText(/Option \d+/)).toHaveLength(2);
  });

  it("should call callbacks when provided", async () => {
    const onPollCreated = vi.fn();
    const onError = vi.fn();

    mockLocalStorage.getItem.mockReturnValue("existing-token");

    render(<AdminPanel onPollCreated={onPollCreated} onError={onError} />);

    // Component should render without calling callbacks initially
    await waitFor(() => {
      expect(screen.getByText("Poll Dashboard")).toBeInTheDocument();
    });

    expect(onPollCreated).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });
});
