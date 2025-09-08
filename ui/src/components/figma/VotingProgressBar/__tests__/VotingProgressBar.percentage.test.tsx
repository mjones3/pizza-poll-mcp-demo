import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { VotingProgressBar } from "../VotingProgressBar";

describe("VotingProgressBar - Percentage Display", () => {
  it("should display 0% correctly", () => {
    render(<VotingProgressBar percentage={0} text="0%" label="Votes" />);

    expect(screen.getByText("0%")).toBeInTheDocument();
    expect(screen.getByText("Votes")).toBeInTheDocument();
  });

  it("should display 50% correctly", () => {
    render(<VotingProgressBar percentage={50} text="50%" label="Votes" />);

    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("Votes")).toBeInTheDocument();
  });

  it("should display 100% correctly", () => {
    render(<VotingProgressBar percentage={100} text="100%" label="Votes" />);

    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("Votes")).toBeInTheDocument();
  });

  it("should handle fractional percentages in visual fill", () => {
    const { container } = render(
      <VotingProgressBar percentage={33.7} text="34%" label="Votes" />
    );

    // Check that the visual fill bar has the correct width
    const fillBar = container.querySelector(
      ".bg-color-background-brand-default"
    );
    expect(fillBar).toHaveStyle({ width: "33.7%" });

    // Check that the text shows the rounded percentage
    expect(screen.getByText("34%")).toBeInTheDocument();
  });

  it("should clamp percentage values for visual fill", () => {
    const { container } = render(
      <VotingProgressBar percentage={150} text="100%" label="Votes" />
    );

    // Check that the visual fill is clamped to 100%
    const fillBar = container.querySelector(
      ".bg-color-background-brand-default"
    );
    expect(fillBar).toHaveStyle({ width: "100%" });
  });

  it("should handle negative percentage values for visual fill", () => {
    const { container } = render(
      <VotingProgressBar percentage={-10} text="0%" label="Votes" />
    );

    // Check that the visual fill is clamped to 0%
    const fillBar = container.querySelector(
      ".bg-color-background-brand-default"
    );
    expect(fillBar).toHaveStyle({ width: "0%" });
  });

  it("should display custom text and label", () => {
    render(
      <VotingProgressBar percentage={75} text="75%" label="Total Votes" />
    );

    expect(screen.getByText("75%")).toBeInTheDocument();
    expect(screen.getByText("Total Votes")).toBeInTheDocument();
  });
});
