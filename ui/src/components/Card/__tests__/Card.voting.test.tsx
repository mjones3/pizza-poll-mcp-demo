import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { Card } from "../Card";
import { PollOption } from "../../../stores/types";

// Mock the hooks and stores
vi.mock("../../../hooks/useVoting", () => ({
  useVoting: vi.fn(),
}));

vi.mock("../../../stores/pollStore", () => ({
  usePollStore: vi.fn(),
}));

// Import the mocked functions
import { useVoting } from "../../../hooks/useVoting";
import { usePollStore } from "../../../stores/pollStore";

const mockUseVoting = vi.mocked(useVoting);
const mockUsePollStore = vi.mocked(usePollStore);

describe("Card Component - Voting Mode", () => {
  const mockOption: PollOption = {
    id: "pizza-1",
    text: "Pepperoni Pizza",
    icon: "🍕",
    votes: 5,
    percentage: 50.0,
  };

  const defaultProps = {
    pollId: "poll-123",
    option: mockOption,
    isVotingMode: true,
  };

  const defaultVotingState = {
    currentVote: undefined,
    isVoting: false,
    lastVoteTime: undefined,
    optimisticVotes: {},
    pendingVotes: [],
    isConnected: true,
    castVote: vi.fn(),
    changeVote: vi.fn(),
    getOptimisticVoteCount: vi.fn(() => 0),
    isPendingVote: vi.fn(() => false),
    canVote: vi.fn(() => true),
    hasOptimisticVote: vi.fn(() => false),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseVoting.mockReturnValue(defaultVotingState);
    mockUsePollStore.mockReturnValue({ poll: null });
  });

  it("renders voting card with option details", () => {
    render(<Card {...defaultProps} />);

    expect(screen.getByText("Pepperoni Pizza")).toBeInTheDocument();
    expect(screen.getByText("5 votes (50.0%)")).toBeInTheDocument();
    expect(screen.getByText("🍕")).toBeInTheDocument();
    expect(screen.getByText("Vote")).toBeInTheDocument();
  });

  it("handles vote submission when clicked", () => {
    const mockCastVote = vi.fn();
    mockUseVoting.mockReturnValue({
      ...defaultVotingState,
      castVote: mockCastVote,
    });

    render(<Card {...defaultProps} />);

    const voteButton = screen.getByText("Vote");
    fireEvent.click(voteButton);

    expect(mockCastVote).toHaveBeenCalledWith("pizza-1");
  });

  it("shows voting state when vote is in progress", () => {
    mockUseVoting.mockReturnValue({
      ...defaultVotingState,
      currentVote: "pizza-1",
      isVoting: true,
      canVote: () => false,
    });

    render(<Card {...defaultProps} />);

    expect(screen.getByText("Voting...")).toBeInTheDocument();
  });

  it("shows voted state when user has voted", () => {
    mockUseVoting.mockReturnValue({
      ...defaultVotingState,
      currentVote: "pizza-1",
      isVoting: false,
    });

    render(<Card {...defaultProps} />);

    expect(screen.getByText("Voted")).toBeInTheDocument();
  });

  it("shows pending state for offline votes", () => {
    mockUseVoting.mockReturnValue({
      ...defaultVotingState,
      isConnected: false,
      isPendingVote: () => true,
    });

    render(<Card {...defaultProps} />);

    expect(screen.getByText("Pending...")).toBeInTheDocument();
    expect(screen.getByText(/offline - votes will sync/i)).toBeInTheDocument();
  });

  it("shows optimistic vote count updates", () => {
    mockUseVoting.mockReturnValue({
      ...defaultVotingState,
      getOptimisticVoteCount: () => 2,
      hasOptimisticVote: () => true,
    });

    render(<Card {...defaultProps} />);

    // Should show base votes (5) + optimistic votes (2) = 7
    expect(screen.getByText("7 votes (50.0%)")).toBeInTheDocument();
  });

  it("maintains backward compatibility with legacy props", () => {
    render(
      <Card
        heading="Legacy Card"
        body="This is a legacy card"
        text="Click Me"
      />
    );

    expect(screen.getByText("Legacy Card")).toBeInTheDocument();
    expect(screen.getByText("This is a legacy card")).toBeInTheDocument();
    expect(screen.getByText("Click Me")).toBeInTheDocument();
  });

  it("calls custom onVote handler when provided", () => {
    const mockOnVote = vi.fn();

    render(<Card {...defaultProps} onVote={mockOnVote} />);

    const voteButton = screen.getByText("Vote");
    fireEvent.click(voteButton);

    expect(mockOnVote).toHaveBeenCalledWith("pizza-1");
  });

  it("respects disabled prop", () => {
    render(<Card {...defaultProps} disabled={true} />);

    expect(screen.getByText("Vote")).toBeInTheDocument();
  });
});
