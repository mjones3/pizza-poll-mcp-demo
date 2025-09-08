import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { ConnectionStatus } from "../ConnectionStatus";
import type { ConnectionState } from "../../../services/websocketService";

describe("ConnectionStatus", () => {
  const defaultProps = {
    connectionState: "connected" as ConnectionState,
    participantCount: 5,
    lastSync: new Date("2024-01-01T12:00:00Z"),
    reconnectAttempts: 0,
    error: null,
  };

  it("should render connected state", () => {
    render(<ConnectionStatus {...defaultProps} />);

    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText("Real-time updates active")).toBeInTheDocument();
    expect(screen.getByText("🟢")).toBeInTheDocument();
    expect(
      screen.getByText((_content, element) => {
        return element?.textContent === "👥 5";
      })
    ).toBeInTheDocument();
    expect(screen.getByText("participants")).toBeInTheDocument();
  });

  it("should render connecting state", () => {
    render(<ConnectionStatus {...defaultProps} connectionState="connecting" />);

    expect(screen.getByText("Connecting...")).toBeInTheDocument();
    expect(screen.getByText("Establishing connection...")).toBeInTheDocument();
    expect(screen.getByText("🟡")).toBeInTheDocument();
  });

  it("should render reconnecting state with attempts", () => {
    render(
      <ConnectionStatus
        {...defaultProps}
        connectionState="reconnecting"
        reconnectAttempts={3}
      />
    );

    expect(screen.getByText("Reconnecting... (3/5)")).toBeInTheDocument();
    expect(
      screen.getByText("Attempting to restore connection")
    ).toBeInTheDocument();
    expect(screen.getAllByText("🔄")).toHaveLength(2); // One in status icon, one in progress
    // Just check that the reconnection progress text exists somewhere
    expect(screen.getByText(/attempt 3\/5/)).toBeInTheDocument();
  });

  it("should render disconnected state", () => {
    render(
      <ConnectionStatus {...defaultProps} connectionState="disconnected" />
    );

    expect(screen.getByText("Disconnected")).toBeInTheDocument();
    expect(screen.getByText("No real-time updates")).toBeInTheDocument();
    expect(screen.getByText("🔴")).toBeInTheDocument();
    expect(
      screen.getByText("You may not receive real-time updates")
    ).toBeInTheDocument();
  });

  it("should render error state with retry button", () => {
    const onRetry = vi.fn();
    render(
      <ConnectionStatus
        {...defaultProps}
        connectionState="error"
        error="Connection failed"
        onRetry={onRetry}
      />
    );

    expect(screen.getByText("Connection Error")).toBeInTheDocument();
    expect(screen.getAllByText("Connection failed")).toHaveLength(2); // One in description, one in error section

    const retryButton = screen.getByText("Retry Connection");
    fireEvent.click(retryButton);
    expect(onRetry).toHaveBeenCalled();
  });

  it("should show last sync time", () => {
    const lastSync = new Date(Date.now() - 30000); // 30 seconds ago
    render(<ConnectionStatus {...defaultProps} lastSync={lastSync} />);

    expect(screen.getByText(/Last sync: 30s ago/)).toBeInTheDocument();
  });

  it("should format last sync time correctly", () => {
    const lastSync = new Date(Date.now() - 90000); // 90 seconds ago
    render(<ConnectionStatus {...defaultProps} lastSync={lastSync} />);

    expect(screen.getByText(/Last sync: 1m ago/)).toBeInTheDocument();
  });

  it("should show participant count for non-connected states", () => {
    render(
      <ConnectionStatus
        {...defaultProps}
        connectionState="disconnected"
        participantCount={3}
      />
    );

    expect(screen.getByText("Last known: 3 participants")).toBeInTheDocument();
  });

  it("should handle singular participant count", () => {
    render(<ConnectionStatus {...defaultProps} participantCount={1} />);

    expect(screen.getByText("participant")).toBeInTheDocument();
    expect(screen.queryByText("participants")).not.toBeInTheDocument();
  });

  it("should hide participant count when showParticipantCount is false", () => {
    render(<ConnectionStatus {...defaultProps} showParticipantCount={false} />);

    expect(screen.queryByText("5")).not.toBeInTheDocument();
    expect(screen.queryByText("participants")).not.toBeInTheDocument();
  });

  it("should render compact version", () => {
    render(<ConnectionStatus {...defaultProps} compact={true} />);

    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText("• 5 online")).toBeInTheDocument();

    // Should not show detailed description in compact mode
    expect(
      screen.queryByText("Real-time updates active")
    ).not.toBeInTheDocument();
  });

  it("should render compact version without participant count", () => {
    render(
      <ConnectionStatus
        {...defaultProps}
        compact={true}
        showParticipantCount={false}
      />
    );

    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.queryByText("• 5 online")).not.toBeInTheDocument();
  });

  it("should show reconnect link for disconnected state", () => {
    const onRetry = vi.fn();
    render(
      <ConnectionStatus
        {...defaultProps}
        connectionState="disconnected"
        onRetry={onRetry}
      />
    );

    const reconnectLink = screen.getByText("Try to reconnect");
    fireEvent.click(reconnectLink);
    expect(onRetry).toHaveBeenCalled();
  });

  it("should apply custom className", () => {
    const { container } = render(
      <ConnectionStatus {...defaultProps} className="custom-class" />
    );

    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("should show appropriate colors for different states", () => {
    const { rerender, container } = render(
      <ConnectionStatus {...defaultProps} />
    );
    expect(container.firstChild).toHaveClass(
      "bg-green-100",
      "border-green-400",
      "text-green-700"
    );

    rerender(
      <ConnectionStatus {...defaultProps} connectionState="connecting" />
    );
    expect(container.firstChild).toHaveClass(
      "bg-yellow-100",
      "border-yellow-400",
      "text-yellow-700"
    );

    rerender(<ConnectionStatus {...defaultProps} connectionState="error" />);
    expect(container.firstChild).toHaveClass(
      "bg-red-100",
      "border-red-400",
      "text-red-700"
    );
  });
});
