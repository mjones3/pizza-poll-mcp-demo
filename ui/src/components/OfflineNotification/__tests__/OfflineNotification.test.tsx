import React from "react";
import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { OfflineNotification } from "../OfflineNotification";
import { useOfflineSupport } from "../../../hooks/useOfflineSupport";
import { useConnectionStatus } from "../../../hooks/useConnectionStatus";

// Mock the hooks
vi.mock("../../../hooks/useOfflineSupport");
vi.mock("../../../hooks/useConnectionStatus");

const mockUseOfflineSupport = useOfflineSupport as any;
const mockUseConnectionStatus = useConnectionStatus as any;
>;

describe("OfflineNotification", () => {
  const defaultOfflineSupport = {
    offlineMessage: null,
    offlineStatus: {
      isOffline: false,
      hasQueuedVotes: false,
      hasOfflineVotes: false,
      hasConflictedVotes: false,
      queuedVoteCount: 0,
      offlineVoteCount: 0,
      conflictedVoteCount: 0,
      isProcessingOfflineVotes: false,
      lastOfflineNotification: null,
    },
    hasAnyOfflineData: false,
    needsAttention: false,
    offlineVotes: [],
    conflictedVotes: [],
    queuedVotes: [],
    processOfflineVotes: vi.fn(),
    resolveConflict: vi.fn(),
    clearAllOfflineData: vi.fn(),
  };

  const defaultConnectionStatus = {
    connectionQuality: "good" as const,
    offlineDuration: 0,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseOfflineSupport.mockReturnValue(defaultOfflineSupport as any);
    mockUseConnectionStatus.mockReturnValue(defaultConnectionStatus as any);
  });

  it("should not render when no offline message or data", () => {
    const { container } = render(<OfflineNotification />);
    expect(container.firstChild).toBeNull();
  });

  it("should render offline message when provided", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "You are offline. Votes will be queued.",
    } as any);

    render(<OfflineNotification />);

    expect(
      screen.getByText("You are offline. Votes will be queued.")
    ).toBeInTheDocument();
  });

  it("should render when has offline data even without message", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      hasAnyOfflineData: true,
      offlineStatus: {
        ...defaultOfflineSupport.offlineStatus,
        hasOfflineVotes: true,
        offlineVoteCount: 2,
      },
    } as any);

    render(<OfflineNotification />);

    // Should render even without explicit message
    expect(screen.getByRole("img")).toBeInTheDocument();
  });

  it("should show offline icon when offline", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Offline",
    } as any);

    mockUseConnectionStatus.mockReturnValue({
      ...defaultConnectionStatus,
      connectionQuality: "offline",
    } as any);

    render(<OfflineNotification />);

    const notification = screen.getByText("Offline").closest("div");
    expect(notification).toHaveClass(
      "bg-gray-50",
      "border-gray-200",
      "text-gray-700"
    );
  });

  it("should show warning icon when needs attention", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Conflicts need resolution",
      needsAttention: true,
    } as any);

    render(<OfflineNotification />);

    const notification = screen
      .getByText("Conflicts need resolution")
      .closest("div");
    expect(notification).toHaveClass(
      "bg-yellow-50",
      "border-yellow-200",
      "text-yellow-800"
    );
  });

  it("should show info icon for normal offline state", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Processing offline votes",
    } as any);

    render(<OfflineNotification />);

    const notification = screen
      .getByText("Processing offline votes")
      .closest("div");
    expect(notification).toHaveClass(
      "bg-blue-50",
      "border-blue-200",
      "text-blue-700"
    );
  });

  it("should show resolve button when needs attention", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Conflicts detected",
      needsAttention: true,
    } as any);

    render(<OfflineNotification />);

    expect(screen.getByText("Resolve")).toBeInTheDocument();
  });

  it("should show details when showDetails is true", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Offline",
      offlineStatus: {
        ...defaultOfflineSupport.offlineStatus,
        isOffline: true,
        queuedVoteCount: 2,
        offlineVoteCount: 1,
        conflictedVoteCount: 1,
        isProcessingOfflineVotes: true,
      },
    } as any);

    mockUseConnectionStatus.mockReturnValue({
      ...defaultConnectionStatus,
      offlineDuration: 65000, // 1 minute 5 seconds
    } as any);

    render(<OfflineNotification showDetails={true} />);

    expect(screen.getByText("Offline for 1m")).toBeInTheDocument();
    expect(screen.getByText("2 votes queued")).toBeInTheDocument();
    expect(
      screen.getByText("1 offline votes pending sync")
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 votes need conflict resolution")
    ).toBeInTheDocument();
    expect(screen.getByText("Syncing offline votes...")).toBeInTheDocument();
  });

  it("should format duration correctly for seconds", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Offline",
      offlineStatus: {
        ...defaultOfflineSupport.offlineStatus,
        isOffline: true,
      },
    } as any);

    mockUseConnectionStatus.mockReturnValue({
      ...defaultConnectionStatus,
      offlineDuration: 30000, // 30 seconds
    } as any);

    render(<OfflineNotification showDetails={true} />);

    expect(screen.getByText("Offline for 30s")).toBeInTheDocument();
  });

  it("should apply custom className", () => {
    mockUseOfflineSupport.mockReturnValue({
      ...defaultOfflineSupport,
      offlineMessage: "Test message",
    } as any);

    render(<OfflineNotification className="custom-class" />);

    const notification = screen.getByText("Test message").closest("div");
    expect(notification).toHaveClass("custom-class");
  });
});
