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

  it("should render both desktop and mobile layouts", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Both desktop and mobile layouts should be present
    const desktopLayout = document.querySelector(".hidden.lg\\:block");
    const mobileLayout = document.querySelector(".lg\\:hidden");

    expect(desktopLayout).toBeInTheDocument();
    expect(mobileLayout).toBeInTheDocument();
  });

  it("should have mobile-optimized voting buttons", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Check for mobile voting buttons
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
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Check that progress bars are rendered with percentages
    const progressBars = screen.getAllByText("50%");
    expect(progressBars.length).toBeGreaterThanOrEqual(2); // At least one for each option

    // Verify progress bars have responsive styling
    const progressElements = document.querySelectorAll('[style*="width: 50%"]');
    expect(progressElements.length).toBeGreaterThan(0);
  });

  it("should handle loading state responsively", () => {
    // Mock loading state by not resolving the API call
    mockApiService.getPollData.mockImplementation(() => new Promise(() => {}));

    render(<PizzaVotingPage />);

    // Check loading state
    expect(screen.getByText("Loading Pizza Poll...")).toBeInTheDocument();
    expect(screen.getByText(/Please wait while we load/)).toBeInTheDocument();

    // Verify responsive loading layout
    const loadingContainer = document.querySelector(".min-h-screen");
    expect(loadingContainer).toBeInTheDocument();
  });

  it("should maintain core functionality across layouts", async () => {
    render(<PizzaVotingPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByText("Pizza Poll")).toBeInTheDocument();
    });

    // Verify core functionality is present regardless of screen size
    expect(screen.getByText("Pizza Poll")).toBeInTheDocument();

    // Voting buttons should be present (either desktop or mobile version)
    const voteButtons = screen.getAllByText(/Vote/);
    expect(voteButtons.length).toBeGreaterThanOrEqual(2);

    // Progress indicators should be present
    const percentageElements = screen.getAllByText("50%");
    expect(percentageElements.length).toBeGreaterThanOrEqual(2);
  });
});
