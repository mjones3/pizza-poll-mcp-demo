import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { PizzaVotingPage } from "../PizzaVotingPage";
import { apiService } from "../../../services/apiService";

// Mock the API service
vi.mock("../../../services/apiService", () => ({
  apiService: {
    getPollData: vi.fn(),
    getMyVote: vi.fn(),
    submitVote: vi.fn(),
  },
}));

const mockApiService = apiService as any;

describe("PizzaVotingPage - Percentage Calculations", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Mock getMyVote to return no vote initially
    mockApiService.getMyVote.mockResolvedValue({
      success: true,
      data: { hasVoted: false, vote: null },
    });
  });

  it("should display 0% for both options when there are no votes", async () => {
    // Mock poll data with 0 votes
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

    // Check that both progress bars show 0%
    const percentageElements = screen.getAllByText("0%");
    expect(percentageElements).toHaveLength(2);
  });

  it("should calculate and display correct percentages with votes", async () => {
    // Mock poll data with votes: 7 yes, 3 no (70% yes, 30% no)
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
            votes: 7,
            percentage: 70,
          },
          {
            id: "no",
            text: "No",
            icon: "thumbs-down",
            votes: 3,
            percentage: 30,
          },
        ],
        totalVotes: 10,
        isActive: true,
        activeParticipants: 5,
      },
    });

    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Total votes: 10")).toBeInTheDocument();
    });

    // Check that percentages are displayed correctly
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("30%")).toBeInTheDocument();
  });

  it("should handle edge case with rounding (33.33% should round to 33%)", async () => {
    // Mock poll data with votes: 1 yes, 2 no (33.33% yes, 66.67% no)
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
            votes: 1,
            percentage: 33,
          },
          {
            id: "no",
            text: "No",
            icon: "thumbs-down",
            votes: 2,
            percentage: 67,
          },
        ],
        totalVotes: 3,
        isActive: true,
        activeParticipants: 2,
      },
    });

    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Total votes: 3")).toBeInTheDocument();
    });

    // Check that percentages are rounded correctly
    expect(screen.getByText("33%")).toBeInTheDocument();
    expect(screen.getByText("67%")).toBeInTheDocument();
  });

  it("should handle single vote scenario (100% for one option)", async () => {
    // Mock poll data with single vote: 1 yes, 0 no (100% yes, 0% no)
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
            votes: 1,
            percentage: 100,
          },
          {
            id: "no",
            text: "No",
            icon: "thumbs-down",
            votes: 0,
            percentage: 0,
          },
        ],
        totalVotes: 1,
        isActive: true,
        activeParticipants: 1,
      },
    });

    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText(/Total votes: 1/)).toBeInTheDocument();
    });

    // Check that percentages are correct for single vote
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("0%")).toBeInTheDocument();
  });

  it("should handle percentage calculation with various vote distributions", async () => {
    // Test with uneven distribution: 7 yes, 3 no (70% yes, 30% no)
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
            votes: 7,
            percentage: 70,
          },
          {
            id: "no",
            text: "No",
            icon: "thumbs-down",
            votes: 3,
            percentage: 30,
          },
        ],
        totalVotes: 10,
        isActive: true,
        activeParticipants: 5,
      },
    });

    render(<PizzaVotingPage />);

    await waitFor(() => {
      expect(screen.getByText("Total votes: 10")).toBeInTheDocument();
    });

    // Check that percentages are calculated and displayed correctly
    expect(screen.getByText("70%")).toBeInTheDocument();
    expect(screen.getByText("30%")).toBeInTheDocument();
  });
});
