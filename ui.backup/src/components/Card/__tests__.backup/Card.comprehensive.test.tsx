import React from "react";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, describe, it, expect, beforeEach, MockedFunction } from "vitest";
import { Card } from "../Card";
import { useVoting } from "../../../hooks/useVoting";
import { usePollStore } from "../../../stores/pollStore";
import { PollOption } from "../../../stores/types";

// Mock the hooks
vi.mock("../../../hooks/useVoting");
vi.mock("../../../stores/pollStore");

const mockUseVoting = useVoting as MockedFunction<typeof useVoting>;
const mockUsePollStore = usePollStore as MockedFunction<typeof usePollStore>;

describe("Card Component - Comprehensive Tests", () => {
  const mockPollOption: PollOption = {
    id: "pepperoni",
    text: "Pepperoni Pizza",
    icon: "🍕",
    votes: 5,
    percentage: 50,
  };

  const mockVotingHook = {
    currentVote: null,
    isVoting: false,
    canVote: vi.fn(() => true),
    castVote: vi.fn(),
    changeVote: vi.fn(),
    isPendingVote: vi.fn(() => false),
    hasOptimisticVote: vi.fn(() => false),
    getOptimisticVoteCount: vi.fn(() => 0),
    isConnected: true,
  };

  const mockPollStore = {
    poll: {
      id: "test-poll",
      title: "Test Poll",
      options: [mockPollOption],
      totalVotes: 10,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseVoting.mockReturnValue(mockVotingHook);
    mockUsePollStore.mockReturnValue(mockPollStore);
  });

  describe("Legacy Mode", () => {
    it("should render legacy card with default props", () => {
      render(<Card />);

      expect(screen.getByText("Title")).toBeInTheDocument();
      expect(
        screen.getByText(/Body text for whatever you'd like to say/)
      ).toBeInTheDocument();
      expect(screen.getByText("Button")).toBeInTheDocument();
    });

    it("should render legacy card with custom props", () => {
      render(
        <Card
          heading="Custom Title"
          body="Custom body text"
          text="Custom Button"
        />
      );

      expect(screen.getByText("Custom Title")).toBeInTheDocument();
      expect(screen.getByText("Custom body text")).toBeInTheDocument();
      expect(screen.getByText("Custom Button")).toBeInTheDocument();
    });

    it("should hide asset when asset=false", () => {
      render(<Card asset={false} />);

      const iconContainer = screen.queryByRole("img");
      expect(iconContainer).not.toBeInTheDocument();
    });

    it("should hide button when button=false", () => {
      render(<Card button={false} />);

      const button = screen.queryByRole("button");
      expect(button).not.toBeInTheDocument();
    });
  });

  describe("Voting Mode", () => {
    it("should render voting card with poll option", () => {
      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      expect(screen.getByText("Pepperoni Pizza")).toBeInTheDocument();
      expect(screen.getByText("5 votes (50.0%)")).toBeInTheDocument();
      expect(screen.getByText("🍕")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Vote" })).toBeInTheDocument();
    });

    it("should handle vote submission", async () => {
      const user = userEvent.setup();
      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const voteButton = screen.getByRole("button", { name: "Vote" });
      await user.click(voteButton);

      expect(mockVotingHook.castVote).toHaveBeenCalledWith("pepperoni");
    });

    it("should handle vote change when already voted", async () => {
      mockVotingHook.currentVote = "margherita";
      const user = userEvent.setup();

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const changeVoteButton = screen.getByRole("button", {
        name: "Change Vote",
      });
      await user.click(changeVoteButton);

      expect(mockVotingHook.changeVote).toHaveBeenCalledWith("pepperoni");
    });

    it("should show voted state when current vote matches option", () => {
      mockVotingHook.currentVote = "pepperoni";

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const votedButton = screen.getByRole("button", { name: /You voted for/ });
      expect(votedButton).toBeInTheDocument();
      expect(votedButton).toHaveTextContent("Voted");
      expect(votedButton).toBeDisabled();
    });

    it("should show voting in progress state", () => {
      mockVotingHook.currentVote = "pepperoni";
      mockVotingHook.isVoting = true;

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const votingButton = screen.getByRole("button", {
        name: /Voting for/,
      });
      expect(votingButton).toBeInTheDocument();
      expect(votingButton).toHaveTextContent("Voting...");
      expect(votingButton).toBeDisabled();
    });

    it("should show pending vote state", () => {
      mockVotingHook.isPendingVote.mockReturnValue(true);

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const pendingButton = screen.getByRole("button", {
        name: /Vote for .* pending/,
      });
      expect(pendingButton).toBeInTheDocument();
      expect(pendingButton).toHaveTextContent("Pending...");
      expect(pendingButton).toBeDisabled();
    });

    it("should show optimistic vote count", () => {
      mockVotingHook.getOptimisticVoteCount.mockReturnValue(2);

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      expect(screen.getByText("7 votes (50.0%)")).toBeInTheDocument();
    });

    it("should handle custom onVote callback", async () => {
      const mockOnVote = vi.fn();
      const user = userEvent.setup();

      render(
        <Card
          pollId="test-poll"
          option={mockPollOption}
          isVotingMode={true}
          onVote={mockOnVote}
        />
      );

      const voteButton = screen.getByRole("button", { name: "Vote" });
      await user.click(voteButton);

      expect(mockOnVote).toHaveBeenCalledWith("pepperoni");
      expect(mockVotingHook.castVote).not.toHaveBeenCalled();
    });
  });

  describe("Accessibility", () => {
    it("should have proper ARIA labels for voting cards", () => {
      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      expect(card).toHaveAttribute(
        "aria-label",
        "Vote for Pepperoni Pizza. Current votes: 5"
      );

      const voteButton = screen.getByRole("button", {
        name: "Vote for Pepperoni Pizza",
      });
      expect(voteButton).toBeInTheDocument();
    });

    it("should support keyboard navigation", async () => {
      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      card.focus();

      fireEvent.keyDown(card, { key: "Enter" });
      expect(mockVotingHook.castVote).toHaveBeenCalledWith("pepperoni");

      vi.clearAllMocks();

      fireEvent.keyDown(card, { key: " " });
      expect(mockVotingHook.castVote).toHaveBeenCalledWith("pepperoni");
    });

    it("should have proper tabIndex for interactive elements", () => {
      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      expect(card).toHaveAttribute("tabIndex", "0");
    });

    it("should not be focusable when disabled", () => {
      render(
        <Card
          pollId="test-poll"
          option={mockPollOption}
          isVotingMode={true}
          disabled={true}
        />
      );

      const card = screen.getByRole("button");
      expect(card).not.toHaveAttribute("tabIndex");
    });
  });

  describe("Connection Status", () => {
    it("should show offline indicator when disconnected", () => {
      mockVotingHook.isConnected = false;

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      expect(
        screen.getByText("Offline - votes will sync when reconnected")
      ).toBeInTheDocument();
    });

    it("should not show offline indicator when connected", () => {
      mockVotingHook.isConnected = true;

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      expect(
        screen.queryByText("Offline - votes will sync when reconnected")
      ).not.toBeInTheDocument();
    });
  });

  describe("Visual States", () => {
    it("should apply voted styling when current vote matches", () => {
      mockVotingHook.currentVote = "pepperoni";

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      expect(card).toHaveClass("ring-2", "ring-green-500", "bg-green-50");
    });

    it("should apply optimistic vote styling", () => {
      mockVotingHook.hasOptimisticVote.mockReturnValue(true);

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      expect(card).toHaveClass("ring-2", "ring-blue-500", "bg-blue-50");
    });

    it("should apply pending vote styling", () => {
      mockVotingHook.isPendingVote.mockReturnValue(true);

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      expect(card).toHaveClass("ring-2", "ring-yellow-500", "bg-yellow-50");
    });

    it("should show loading spinner during voting", () => {
      mockVotingHook.currentVote = "pepperoni";
      mockVotingHook.isVoting = true;

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const spinner = screen.getByRole("button").querySelector(".animate-spin");
      expect(spinner).toBeInTheDocument();
    });

    it("should show optimistic update overlay", () => {
      mockVotingHook.hasOptimisticVote.mockReturnValue(true);

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const overlay = screen
        .getByRole("button")
        .querySelector(".bg-blue-500.bg-opacity-5");
      expect(overlay).toBeInTheDocument();

      const pulsingDot = overlay?.querySelector(".animate-pulse");
      expect(pulsingDot).toBeInTheDocument();
    });
  });

  describe("Error Handling", () => {
    it("should handle voting when canVote returns false", async () => {
      mockVotingHook.canVote.mockReturnValue(false);
      const user = userEvent.setup();

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const voteButton = screen.getByRole("button");
      await user.click(voteButton);

      expect(mockVotingHook.castVote).not.toHaveBeenCalled();
    });

    it("should handle voting when disabled", async () => {
      const user = userEvent.setup();

      render(
        <Card
          pollId="test-poll"
          option={mockPollOption}
          isVotingMode={true}
          disabled={true}
        />
      );

      const voteButton = screen.getByRole("button");
      await user.click(voteButton);

      expect(mockVotingHook.castVote).not.toHaveBeenCalled();
    });

    it("should prevent re-voting for same option", async () => {
      mockVotingHook.currentVote = "pepperoni";
      const user = userEvent.setup();

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const votedButton = screen.getByRole("button");
      await user.click(votedButton);

      expect(mockVotingHook.castVote).not.toHaveBeenCalled();
      expect(mockVotingHook.changeVote).not.toHaveBeenCalled();
    });
  });

  describe("Event Handling", () => {
    it("should stop propagation when button is clicked", async () => {
      const mockCardClick = vi.fn();
      const user = userEvent.setup();

      render(
        <div onClick={mockCardClick}>
          <Card
            pollId="test-poll"
            option={mockPollOption}
            isVotingMode={true}
          />
        </div>
      );

      const voteButton = screen.getByRole("button", { name: /Vote for/ });
      await user.click(voteButton);

      expect(mockCardClick).not.toHaveBeenCalled();
    });

    it("should handle card click for voting", async () => {
      const user = userEvent.setup();

      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      const card = screen.getByRole("button");
      await user.click(card);

      expect(mockVotingHook.castVote).toHaveBeenCalledWith("pepperoni");
    });
  });

  describe("Vote Count Display", () => {
    it("should display singular vote correctly", () => {
      const singleVoteOption = { ...mockPollOption, votes: 1 };

      render(
        <Card
          pollId="test-poll"
          option={singleVoteOption}
          isVotingMode={true}
        />
      );

      expect(screen.getByText("1 vote (50.0%)")).toBeInTheDocument();
    });

    it("should display plural votes correctly", () => {
      render(
        <Card pollId="test-poll" option={mockPollOption} isVotingMode={true} />
      );

      expect(screen.getByText("5 votes (50.0%)")).toBeInTheDocument();
    });

    it("should display zero votes correctly", () => {
      const zeroVoteOption = { ...mockPollOption, votes: 0, percentage: 0 };

      render(
        <Card pollId="test-poll" option={zeroVoteOption} isVotingMode={true} />
      );

      expect(screen.getByText("0 votes (0.0%)")).toBeInTheDocument();
    });
  });
});
