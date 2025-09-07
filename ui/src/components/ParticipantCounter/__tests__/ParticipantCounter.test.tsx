import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ParticipantCounter } from "../ParticipantCounter";

// Mock the store hooks
vi.mock("../../../stores/connectionStore", () => ({
  useConnectionStore: vi.fn(),
}));

vi.mock("../../../stores/pollStore", () => ({
  usePollStore: vi.fn(),
}));

vi.mock("../../../stores/votingStore", () => ({
  useVotingStore: vi.fn(),
}));

// Import the mocked hooks
import { useConnectionStore } from "../../../stores/connectionStore";
import { usePollStore } from "../../../stores/pollStore";
import { useVotingStore } from "../../../stores/votingStore";

const mockUseConnectionStore = useConnectionStore as any;
const mockUsePollStore = usePollStore as any;
const mockUseVotingStore = useVotingStore as any;

describe("ParticipantCounter", () => {
  beforeEach(() => {
    // Reset all mocks before each test
    vi.clearAllMocks();

    // Default mock implementations
    mockUseConnectionStore.mockReturnValue({
      participantCount: 5,
      isConnected: true,
    });

    mockUsePollStore.mockReturnValue({
      currentPoll: {
        id: "poll-1",
        title: "Pizza Poll",
        options: [
          { id: "option-1", text: "Pepperoni", votes: 3 },
          { id: "option-2", text: "Margherita", votes: 2 },
        ],
        totalVotes: 5,
      },
      getTotalVotes: vi.fn(() => 5),
    });

    mockUseVotingStore.mockReturnValue({
      isVoting: false,
      hasPendingVotes: vi.fn(() => false),
    });
  });

  describe("Basic Rendering", () => {
    it("renders participant count correctly", () => {
      render(<ParticipantCounter />);

      expect(screen.getByText("Active Users")).toBeInTheDocument();
      // Check for participant count in the participants section
      const participantSection = screen
        .getByLabelText("participants")
        .closest(".text-center");
      expect(participantSection).toHaveTextContent("5");
    });

    it("renders total votes when enabled", () => {
      render(<ParticipantCounter showTotalVotes={true} />);

      expect(screen.getByText("Total Votes")).toBeInTheDocument();
    });

    it("hides total votes when disabled", () => {
      render(<ParticipantCounter showTotalVotes={false} />);

      expect(screen.queryByText("Total Votes")).not.toBeInTheDocument();
    });

    it("renders engagement metrics when enabled", () => {
      render(<ParticipantCounter showEngagementMetrics={true} />);

      expect(screen.getByText("Participation Rate")).toBeInTheDocument();
      expect(screen.getByText("Avg. Votes/User")).toBeInTheDocument();
    });

    it("hides engagement metrics when disabled", () => {
      render(<ParticipantCounter showEngagementMetrics={false} />);

      expect(screen.queryByText("Participation Rate")).not.toBeInTheDocument();
      expect(screen.queryByText("Avg. Votes/User")).not.toBeInTheDocument();
    });
  });

  describe("Compact Mode", () => {
    it("renders in compact mode", () => {
      render(<ParticipantCounter compact={true} />);

      // Should still show participant count but in a more compact format
      const participantSection = screen
        .getByLabelText("participants")
        .closest(".text-sm");
      expect(participantSection).toHaveTextContent("5");
      // Should not show detailed labels in compact mode
      expect(screen.queryByText("Active Users")).not.toBeInTheDocument();
    });

    it("shows activity indicator in compact mode when enabled", () => {
      render(
        <ParticipantCounter compact={true} showActivityIndicator={true} />
      );

      // Should have an activity indicator dot with title
      const activityDot = screen.getByTitle("High Activity");
      expect(activityDot).toHaveClass("rounded-full");
    });
  });

  describe("Activity Levels", () => {
    it("shows high activity indicator for high participation", () => {
      // Mock high participation (100% - 5 votes from 5 participants)
      mockUseConnectionStore.mockReturnValue({
        participantCount: 5,
        isConnected: true,
      });

      render(<ParticipantCounter showActivityIndicator={true} />);

      expect(screen.getByText("High Activity")).toBeInTheDocument();
    });

    it("shows low activity indicator for low participation", () => {
      // Mock low participation (30% - 3 votes from 10 participants)
      mockUseConnectionStore.mockReturnValue({
        participantCount: 10,
        isConnected: true,
      });

      mockUsePollStore.mockReturnValue({
        currentPoll: {
          id: "poll-1",
          title: "Pizza Poll",
          options: [{ id: "option-1", text: "Pepperoni", votes: 3 }],
          totalVotes: 3,
        },
        getTotalVotes: vi.fn(() => 3),
      });

      render(<ParticipantCounter showActivityIndicator={true} />);

      expect(screen.getByText("Some Activity")).toBeInTheDocument();
    });

    it("shows quiet indicator for no participation", () => {
      // Mock no participation
      mockUseConnectionStore.mockReturnValue({
        participantCount: 5,
        isConnected: true,
      });

      mockUsePollStore.mockReturnValue({
        currentPoll: {
          id: "poll-1",
          title: "Pizza Poll",
          options: [{ id: "option-1", text: "Pepperoni", votes: 0 }],
          totalVotes: 0,
        },
        getTotalVotes: vi.fn(() => 0),
      });

      render(<ParticipantCounter showActivityIndicator={true} />);

      expect(screen.getByText("Quiet")).toBeInTheDocument();
    });
  });

  describe("Connection Status", () => {
    it("shows offline indicator when disconnected", () => {
      mockUseConnectionStore.mockReturnValue({
        participantCount: 5,
        isConnected: false,
      });

      render(<ParticipantCounter />);

      expect(
        screen.getByText("Offline - counts may be outdated")
      ).toBeInTheDocument();
    });

    it("shows voting indicator when voting is in progress", () => {
      mockUseVotingStore.mockReturnValue({
        isVoting: true,
        hasPendingVotes: vi.fn(() => false),
      });

      render(<ParticipantCounter />);

      expect(screen.getByText("Voting in progress...")).toBeInTheDocument();
    });

    it("shows pending votes indicator when votes are pending", () => {
      mockUseVotingStore.mockReturnValue({
        isVoting: false,
        hasPendingVotes: vi.fn(() => true),
      });

      render(<ParticipantCounter />);

      expect(screen.getByText("Votes pending...")).toBeInTheDocument();
    });
  });

  describe("Engagement Calculations", () => {
    it("calculates participation rate correctly", () => {
      // 5 votes from 5 participants = 100% participation
      render(<ParticipantCounter showEngagementMetrics={true} />);

      expect(screen.getByText("100%")).toBeInTheDocument();
    });

    it("calculates average votes per participant correctly", () => {
      // 5 votes from 5 participants = 1.0 average
      render(<ParticipantCounter showEngagementMetrics={true} />);

      expect(screen.getByText("1.0")).toBeInTheDocument();
    });

    it("handles zero participants gracefully", () => {
      mockUseConnectionStore.mockReturnValue({
        participantCount: 0,
        isConnected: true,
      });

      render(<ParticipantCounter />);

      expect(screen.getByText("0")).toBeInTheDocument();
      expect(screen.getByText("Active Users")).toBeInTheDocument();
    });
  });

  describe("Number Formatting", () => {
    it("formats large numbers correctly", () => {
      mockUseConnectionStore.mockReturnValue({
        participantCount: 1500,
        isConnected: true,
      });

      render(<ParticipantCounter />);

      expect(screen.getByText("1.5K")).toBeInTheDocument();
    });

    it("formats very large numbers correctly", () => {
      mockUseConnectionStore.mockReturnValue({
        participantCount: 1500000,
        isConnected: true,
      });

      render(<ParticipantCounter />);

      expect(screen.getByText("1.5M")).toBeInTheDocument();
    });
  });

  describe("Accessibility", () => {
    it("has proper ARIA labels", () => {
      render(<ParticipantCounter />);

      expect(screen.getByLabelText("participants")).toBeInTheDocument();
      expect(screen.getByLabelText("votes")).toBeInTheDocument();
    });

    it("has proper semantic structure", () => {
      render(<ParticipantCounter />);

      expect(screen.getByText("Participation")).toBeInTheDocument();
    });
  });

  describe("Custom Props", () => {
    it("applies custom className", () => {
      const { container } = render(
        <ParticipantCounter className="custom-class" />
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });

    it("handles pollId prop", () => {
      render(<ParticipantCounter pollId="custom-poll-id" />);

      // Component should render without errors
      expect(screen.getByText("Participation")).toBeInTheDocument();
      const participantSection = screen
        .getByLabelText("participants")
        .closest(".text-center");
      expect(participantSection).toHaveTextContent("5");
    });
  });
});
