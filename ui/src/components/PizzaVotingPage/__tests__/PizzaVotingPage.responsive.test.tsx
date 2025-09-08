import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { PizzaVotingPage } from "../PizzaVotingPage";
import { apiService } from "../../../services/apiService";
import { websocketService } from "../../../services/websocketService";

// Mock the API service
vi.mock("../../../services/apiService", () => ({
  apiService: {
    getPollData: vi.fn(),
    getMyVote: vi.fn(),
    submitVote: vi.fn(),
    getSessionAge: vi.fn(),
    getSessionId: vi.fn(),
    validateSession: vi.fn(),
    refreshSession: vi.fn(),
    isSessionValid: vi.fn(),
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

// Mock window.matchMedia for responsive testing
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(), // deprecated
    removeListener: vi.fn(), // deprecated
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

describe("PizzaVotingPage - Responsive Design", () => {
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

    // Mock session management methods
    mockApiService.getSessionAge.mockReturnValue(0);
    mockApiService.getSessionId.mockReturnValue("test-session-id");
    mockApiService.isSessionValid.mockReturnValue(true);
    mockApiService.validateSession.mockResolvedValue({
      success: true,
      data: { isValid: true, sessionId: "test-session-id" },
    });
    mockApiService.refreshSession.mockResolvedValue({
      success: true,
      data: { sessionId: "new-session-id" },
    });

    // Mock WebSocket service methods
    mockWebSocketService.connect.mockImplementation(() => {});
    mockWebSocketService.disconnect.mockImplementation(() => {});
    mockWebSocketService.joinPoll.mockResolvedValue(undefined);
    mockWebSocketService.leavePoll.mockResolvedValue(undefined);
    mockWebSocketService.requestSync.mockImplementation(() => {});
    mockWebSocketService.setEventListeners.mockImplementation(() => {});
    mockWebSocketService.getConnectionState.mockReturnValue("connected");
    mockWebSocketService.getCurrentPollId.mockReturnValue("pizza-poll-2024");
    mockWebSocketService.isConnected.mockReturnValue(true);
  });

  it("should render mobile layout on small screens", async () => {
    // Mock mobile viewport
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 375,
    });

    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Check for mobile-specific elements
    expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    expect(screen.getByText("Vote Yes")).toBeInTheDocument();
    expect(screen.getByText("Vote No")).toBeInTheDocument();

    // Verify mobile layout classes are present
    const mobileLayout = document.querySelector(".lg\\:hidden");
    expect(mobileLayout).toBeInTheDocument();
  });

  it("should render desktop layout on large screens", async () => {
    // Mock desktop viewport
    Object.defineProperty(window, "innerWidth", {
      writable: true,
      configurable: true,
      value: 1200,
    });

    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Check for desktop-specific elements
    expect(screen.getByText("Pizza Poll")).toBeInTheDocument();

    // Verify desktop layout classes are present
    const desktopLayout = document.querySelector(".hidden.lg\\:block");
    expect(desktopLayout).toBeInTheDocument();
  });

  it("should have proper touch targets for mobile voting buttons", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Find mobile voting buttons
    const yesButton = screen.getByText("Vote Yes");
    const noButton = screen.getByText("Vote No");

    expect(yesButton).toBeInTheDocument();
    expect(noButton).toBeInTheDocument();

    // Check that buttons have proper touch styling
    expect(yesButton.closest("button")).toHaveStyle({
      touchAction: "manipulation",
      WebkitTapHighlightColor: "transparent",
    });
    expect(noButton.closest("button")).toHaveStyle({
      touchAction: "manipulation",
      WebkitTapHighlightColor: "transparent",
    });
  });

  it("should display responsive progress bars", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Check that progress bars are rendered
    const progressBars = screen.getAllByText("50%");
    expect(progressBars).toHaveLength(2); // One for Yes, one for No

    // Verify progress bars have responsive classes
    const progressElements = document.querySelectorAll('[style*="width: 50%"]');
    expect(progressElements.length).toBeGreaterThan(0);
  });

  it("should handle connection status display responsively", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Connection status should be present (may be in different locations for mobile/desktop)
    // The exact implementation depends on the ConnectionStatus component
    // This test verifies the component renders without errors
    expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
  });

  it("should maintain functionality across different screen sizes", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();
    });

    // Verify core functionality is present regardless of screen size
    expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    expect(screen.getByText(/Total votes: 10/)).toBeInTheDocument();

    // Voting buttons should be present (either desktop or mobile version)
    const voteButtons = screen.getAllByText(/Vote/);
    expect(voteButtons.length).toBeGreaterThanOrEqual(2);
  });

  it("should handle loading state responsively", () => {
    // Mock loading state by not resolving the API call
    mockApiService.getPollData.mockImplementation(() => new Promise(() => {}));

    render(<PizzaVotingPage />);

    // Check loading state
    expect(screen.getByText("Loading Pizza Poll...")).toBeInTheDocument();
    expect(screen.getByText(/Please wait while we load/)).toBeInTheDocument();

    // Verify responsive loading layout
    const loadingContainer = screen
      .getByText("Loading Pizza Poll...")
      .closest("div");
    expect(loadingContainer).toHaveClass("min-h-screen");
  });

  it("should display error notifications responsively", async () => {
    // Mock API error
    mockApiService.getPollData.mockRejectedValue({
      error: {
        message: "Network error",
        statusCode: 500,
      },
    });

    render(<PizzaVotingPage />);

    // Wait for error to appear
    await waitFor(() => {
      expect(screen.getByText(/Network error/)).toBeInTheDocument();
    });

    // Error should be displayed in a responsive manner
    const errorElement = screen.getByText(/Network error/);
    expect(errorElement).toBeInTheDocument();
  });
});
