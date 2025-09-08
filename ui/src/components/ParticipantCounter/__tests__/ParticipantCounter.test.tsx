import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ParticipantCounter } from "../ParticipantCounter";
import type { ConnectionState } from "../../../services/websocketService";

describe("ParticipantCounter", () => {
  const defaultProps = {
    participantCount: 5,
    connectionState: "connected" as ConnectionState,
  };

  it("should render participant count", () => {
    render(<ParticipantCounter {...defaultProps} />);

    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("participants online")).toBeInTheDocument();
  });

  it("should show singular form for one participant", () => {
    render(<ParticipantCounter {...defaultProps} participantCount={1} />);

    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("participant online")).toBeInTheDocument();
  });

  it("should show connecting state", () => {
    render(
      <ParticipantCounter {...defaultProps} connectionState="connecting" />
    );

    expect(screen.getByText("connecting...")).toBeInTheDocument();
    expect(screen.getByText("⏳")).toBeInTheDocument();
  });

  it("should show reconnecting state with animation", () => {
    render(
      <ParticipantCounter {...defaultProps} connectionState="reconnecting" />
    );

    expect(screen.getByText("reconnecting...")).toBeInTheDocument();
    expect(screen.getByText("🔄")).toBeInTheDocument();
  });

  it("should show disconnected state", () => {
    render(
      <ParticipantCounter {...defaultProps} connectionState="disconnected" />
    );

    expect(screen.getByText("participants (offline)")).toBeInTheDocument();
  });

  it("should show offline when disconnected with zero participants", () => {
    render(
      <ParticipantCounter
        {...defaultProps}
        participantCount={0}
        connectionState="disconnected"
      />
    );

    expect(screen.getByText("0")).toBeInTheDocument();
    expect(screen.getByText("offline")).toBeInTheDocument();
  });

  it("should hide icon when showIcon is false", () => {
    render(<ParticipantCounter {...defaultProps} showIcon={false} />);

    expect(screen.queryByText("👥")).not.toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("should hide label when showLabel is false", () => {
    render(<ParticipantCounter {...defaultProps} showLabel={false} />);

    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.queryByText("participants online")).not.toBeInTheDocument();
  });

  it("should apply small size classes", () => {
    const { container } = render(
      <ParticipantCounter {...defaultProps} size="sm" />
    );

    const element = container.firstChild as HTMLElement;
    expect(element).toHaveClass("text-sm", "px-2", "py-1");
  });

  it("should apply large size classes", () => {
    const { container } = render(
      <ParticipantCounter {...defaultProps} size="lg" />
    );

    const element = container.firstChild as HTMLElement;
    expect(element).toHaveClass("text-lg", "px-4", "py-2");
  });

  it("should apply connected state styling", () => {
    const { container } = render(<ParticipantCounter {...defaultProps} />);

    const element = container.firstChild as HTMLElement;
    expect(element).toHaveClass(
      "bg-green-50",
      "border-green-200",
      "text-green-800"
    );
  });

  it("should apply disconnected state styling", () => {
    const { container } = render(
      <ParticipantCounter {...defaultProps} connectionState="disconnected" />
    );

    const element = container.firstChild as HTMLElement;
    expect(element).toHaveClass(
      "bg-gray-50",
      "border-gray-200",
      "text-gray-600"
    );
  });

  it("should apply custom className", () => {
    const { container } = render(
      <ParticipantCounter {...defaultProps} className="custom-class" />
    );

    const element = container.firstChild as HTMLElement;
    expect(element).toHaveClass("custom-class");
  });
});
