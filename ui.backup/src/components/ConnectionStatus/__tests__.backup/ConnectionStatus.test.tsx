import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { vi, describe, it, expect, beforeEach, afterEach } from "vitest";
import { ConnectionStatus } from "../ConnectionStatus";
import { useConnectionStatus } from "../../../hooks/useConnectionStatus";

// Mock the useConnectionStatus hook
vi.mock("../../../hooks/useConnectionStatus");

const mockUseConnectionStatus = vi.mocked(useConnectionStatus);

describe("ConnectionStatus Component", () => {
  const defaultMockReturn = {
    isConnected: true,
    isReconnecting: false,
    isOnline: true,
    participantCount: 5,
    lastSync: new Date("2024-01-01T12:00:00Z"),
    reconnectAttempts: 0,
    maxReconnectAttempts: 5,
    connectionQuality: "good" as const,
    statusMessage: "Connected (5 participants)",
    canPerformRealtimeActions: true,
    nextReconnectDelay: "now",
    manualReconnect: vi.fn(),
    disconnect: vi.fn(),
  };

  beforeEach(() => {
    mockUseConnectionStatus.mockReturnValue(defaultMockReturn);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("Connected State", () => {
    it("should display connected status with green indicator", () => {
      render(<ConnectionStatus />);

      expect(
        screen.getByText("Connected (5 participants)")
      ).toBeInTheDocument();
      expect(
        screen.getByText("Connected and ready for real-time updates.")
      ).toBeInTheDocument();
      expect(screen.getByText("5 participants")).toBeInTheDocument();
    });

    it("should show disconnect button when connected", () => {
      render(<ConnectionStatus />);

      const disconnectButton = screen.getByRole("button", {
        name: /disconnect from server/i,
      });
      expect(disconnectButton).toBeInTheDocument();
      expect(disconnectButton).toHaveTextContent("Disconnect");
    });

    it("should call disconnect when disconnect button is clicked", () => {
      const mockDisconnect = vi.fn();
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        disconnect: mockDisconnect,
      });

      render(<ConnectionStatus />);

      const disconnectButton = screen.getByRole("button", {
        name: /disconnect from server/i,
      });
      fireEvent.click(disconnectButton);

      expect(mockDisconnect).toHaveBeenCalledOnce();
    });

    it("should show last sync time when showLastSync is true", () => {
      render(<ConnectionStatus showLastSync={true} />);

      expect(screen.getByText(/Last sync:/)).toBeInTheDocument();
    });
  });

  describe("Disconnected State", () => {
    beforeEach(() => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
        statusMessage: "Disconnected",
        connectionQuality: "offline" as const,
        canPerformRealtimeActions: false,
      });
    });

    it("should display disconnected status with red indicator", () => {
      render(<ConnectionStatus />);

      expect(screen.getByText("Disconnected")).toBeInTheDocument();
      expect(
        screen.getByText(
          "Disconnected from server. Votes will be queued until reconnected."
        )
      ).toBeInTheDocument();
    });

    it("should show reconnect button when disconnected", () => {
      render(<ConnectionStatus />);

      const reconnectButton = screen.getByRole("button", {
        name: /manually reconnect to server/i,
      });
      expect(reconnectButton).toBeInTheDocument();
      expect(reconnectButton).toHaveTextContent("Reconnect");
    });

    it("should call manualReconnect when reconnect button is clicked", async () => {
      const mockReconnect = vi.fn().mockResolvedValue(undefined);
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
        manualReconnect: mockReconnect,
      });

      render(<ConnectionStatus />);

      const reconnectButton = screen.getByRole("button", {
        name: /manually reconnect to server/i,
      });
      fireEvent.click(reconnectButton);

      await waitFor(() => {
        expect(mockReconnect).toHaveBeenCalledOnce();
      });
    });

    it("should not show participant count when disconnected", () => {
      render(<ConnectionStatus />);

      expect(screen.queryByText(/participants/)).not.toBeInTheDocument();
    });
  });

  describe("Reconnecting State", () => {
    beforeEach(() => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
        isReconnecting: true,
        reconnectAttempts: 2,
        statusMessage: "Reconnecting... (attempt 2/5)",
        connectionQuality: "poor" as const,
        nextReconnectDelay: "3s",
      });
    });

    it("should display reconnecting status with yellow indicator", () => {
      render(<ConnectionStatus />);

      expect(
        screen.getByText("Reconnecting... (attempt 2/5)")
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /Reconnecting\.\.\. \(attempt 2\/5\) - next attempt in 3s/
        )
      ).toBeInTheDocument();
    });

    it("should show reconnecting spinner", () => {
      render(<ConnectionStatus />);

      expect(screen.getByText("Reconnecting...")).toBeInTheDocument();
      // Check for spinner element
      const spinner =
        screen.getByText("Reconnecting...").previousElementSibling;
      expect(spinner).toHaveClass("animate-spin");
    });

    it("should not show reconnect button when reconnecting", () => {
      render(<ConnectionStatus />);

      expect(
        screen.queryByRole("button", { name: /manually reconnect to server/i })
      ).not.toBeInTheDocument();
    });
  });

  describe("Offline State", () => {
    beforeEach(() => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
        isOnline: false,
        statusMessage: "Offline",
        connectionQuality: "offline" as const,
        canPerformRealtimeActions: false,
      });
    });

    it("should display offline status", () => {
      render(<ConnectionStatus />);

      expect(screen.getByText("Offline")).toBeInTheDocument();
      expect(
        screen.getByText("You are offline. Check your internet connection.")
      ).toBeInTheDocument();
    });

    it("should disable reconnect button when offline", () => {
      render(<ConnectionStatus />);

      const reconnectButton = screen.getByRole("button", {
        name: /manually reconnect to server/i,
      });
      expect(reconnectButton).toBeDisabled();
    });
  });

  describe("Poor Connection Quality", () => {
    beforeEach(() => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        connectionQuality: "poor" as const,
        statusMessage: "Connected (poor quality)",
      });
    });

    it("should display poor connection warning", () => {
      render(<ConnectionStatus />);

      expect(
        screen.getByText(
          "Connection is unstable. Some features may be delayed."
        )
      ).toBeInTheDocument();
    });
  });

  describe("Custom Callbacks", () => {
    it("should call custom onReconnect callback", async () => {
      const mockOnReconnect = vi.fn();
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
      });

      render(<ConnectionStatus onReconnect={mockOnReconnect} />);

      const reconnectButton = screen.getByRole("button", {
        name: /manually reconnect to server/i,
      });
      fireEvent.click(reconnectButton);

      await waitFor(() => {
        expect(mockOnReconnect).toHaveBeenCalledOnce();
      });
    });

    it("should call custom onDisconnect callback", () => {
      const mockOnDisconnect = vi.fn();

      render(<ConnectionStatus onDisconnect={mockOnDisconnect} />);

      const disconnectButton = screen.getByRole("button", {
        name: /disconnect from server/i,
      });
      fireEvent.click(disconnectButton);

      expect(mockOnDisconnect).toHaveBeenCalledOnce();
    });
  });

  describe("Compact Mode", () => {
    it("should render compact version when compact=true", () => {
      render(<ConnectionStatus compact={true} />);

      expect(screen.getByText("Connected")).toBeInTheDocument();
      expect(screen.getByText("(5)")).toBeInTheDocument();

      // Should not show detailed status text in compact mode
      expect(
        screen.queryByText("Connected and ready for real-time updates.")
      ).not.toBeInTheDocument();
    });

    it("should not show participant count in compact mode when showParticipantCount=false", () => {
      render(<ConnectionStatus compact={true} showParticipantCount={false} />);

      expect(screen.getByText("Connected")).toBeInTheDocument();
      expect(screen.queryByText("(5)")).not.toBeInTheDocument();
    });
  });

  describe("Configuration Options", () => {
    it("should hide participant count when showParticipantCount=false", () => {
      render(<ConnectionStatus showParticipantCount={false} />);

      expect(screen.queryByText(/participants/)).not.toBeInTheDocument();
    });

    it("should hide reconnect button when showReconnectButton=false", () => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
      });

      render(<ConnectionStatus showReconnectButton={false} />);

      expect(
        screen.queryByRole("button", { name: /manually reconnect to server/i })
      ).not.toBeInTheDocument();
    });

    it("should apply custom className", () => {
      const { container } = render(
        <ConnectionStatus className="custom-class" />
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });
  });

  describe("Accessibility", () => {
    it("should have proper ARIA labels", () => {
      render(<ConnectionStatus />);

      expect(
        screen.getByLabelText("Connection status: connected")
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /disconnect from server/i })
      ).toBeInTheDocument();
    });

    it("should have proper ARIA labels for disconnected state", () => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
      });

      render(<ConnectionStatus />);

      expect(
        screen.getByLabelText("Connection status: disconnected")
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /manually reconnect to server/i })
      ).toBeInTheDocument();
    });

    it("should have proper ARIA labels for reconnecting state", () => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
        isReconnecting: true,
      });

      render(<ConnectionStatus />);

      expect(
        screen.getByLabelText("Connection status: reconnecting")
      ).toBeInTheDocument();
    });
  });

  describe("Max Reconnect Attempts", () => {
    it("should show appropriate message when max reconnect attempts reached", () => {
      mockUseConnectionStatus.mockReturnValue({
        ...defaultMockReturn,
        isConnected: false,
        reconnectAttempts: 5,
        maxReconnectAttempts: 5,
        statusMessage: "Connection failed",
      });

      render(<ConnectionStatus />);

      expect(
        screen.getByText(
          "Connection failed after multiple attempts. Please refresh the page."
        )
      ).toBeInTheDocument();
    });
  });
});
