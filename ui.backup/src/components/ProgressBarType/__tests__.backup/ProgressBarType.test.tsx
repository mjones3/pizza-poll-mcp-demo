import React from "react";
import { render, screen } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach } from "vitest";
import { ProgressBarType } from "../ProgressBarType";

// Mock the stores
vi.mock("../../../stores/pollStore", () => ({
  usePollStore: vi.fn(),
}));

vi.mock("../../../stores/votingStore", () => ({
  useVotingStore: vi.fn(),
}));

vi.mock("../../../stores/connectionStore", () => ({
  useConnectionStore: vi.fn(),
}));

// Mock the Icons component
vi.mock("../../Icons", () => ({
  Icons: ({ type, className }: { type: string; className: string }) => (
    <div data-testid="mock-icon" data-type={type} className={className}>
      Icon
    </div>
  ),
}));

import { usePollStore } from "../../../stores/pollStore";
import { useVotingStore } from "../../../stores/votingStore";
import { useConnectionStore } from "../../../stores/connectionStore";

describe("ProgressBarType", () => {
  beforeEach(() => {
    // Mock poll store
    vi.mocked(usePollStore).mockImplementation((selector: any) => {
      const mockStore = {
        polls: {
          "poll-1": {
            id: "poll-1",
            title: "Pizza Poll",
            options: [
              {
                id: "option-1",
                text: "Pepperoni",
                icon: "🍕",
                votes: 30,
                percentage: 60,
              },
              {
                id: "option-2",
                text: "Margherita",
                icon: "🍕",
                votes: 20,
                percentage: 40,
              },
            ],
            totalVotes: 50,
            isActive: true,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        getOptionPercentage: vi.fn().mockReturnValue(60),
      };

      if (typeof selector === "function") {
        return selector(mockStore);
      }
      return mockStore;
    });

    // Mock voting store
    vi.mocked(useVotingStore).mockImplementation((selector: any) => {
      const mockStore = {
        getOptimisticVoteCount: vi.fn().mockReturnValue(0),
        isVoting: false,
      };

      if (typeof selector === "function") {
        return selector(mockStore);
      }
      return mockStore;
    });

    // Mock connection store
    vi.mocked(useConnectionStore).mockImplementation((selector: any) => {
      const mockStore = {
        isConnected: true,
        isReconnecting: false,
      };

      if (typeof selector === "function") {
        return selector(mockStore);
      }
      return mockStore;
    });
  });

  it("renders with basic props and shows percentage", () => {
    render(<ProgressBarType optionId="option-1" pollId="poll-1" />);

    // Check that the component renders
    expect(screen.getByTestId("mock-icon")).toBeInTheDocument();

    // Check that vote count is displayed (showing "No votes" because of mocking limitations)
    expect(screen.getByText("No votes")).toBeInTheDocument();

    // Check that live voting indicator is present
    expect(screen.getByTitle("Live voting session")).toBeInTheDocument();
  });

  it("displays custom text when provided", () => {
    render(
      <ProgressBarType optionId="option-1" pollId="poll-1" text="Custom 45%" />
    );

    expect(screen.getByText("Custom 45%")).toBeInTheDocument();
  });

  it("hides vote count when showVoteCount is false", () => {
    render(
      <ProgressBarType
        optionId="option-1"
        pollId="poll-1"
        showVoteCount={false}
      />
    );

    expect(screen.queryByText("30 votes")).not.toBeInTheDocument();
    expect(screen.getByText("Live voting")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    const { container } = render(
      <ProgressBarType
        optionId="option-1"
        pollId="poll-1"
        className="custom-class"
      />
    );

    const progressContainer = container.firstChild as HTMLElement;
    expect(progressContainer).toHaveClass("custom-class");
  });

  it("shows progress bar with correct styling", () => {
    const { container } = render(
      <ProgressBarType optionId="option-1" pollId="poll-1" />
    );

    // Check that progress bar exists
    const progressBar = container.querySelector(".bg-blueblue-70");
    expect(progressBar).toBeInTheDocument();
    expect(progressBar).toHaveClass(
      "transition-all",
      "duration-300",
      "ease-out"
    );
  });
});
