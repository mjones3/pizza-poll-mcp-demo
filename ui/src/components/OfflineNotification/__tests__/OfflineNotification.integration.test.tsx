import React from "react";
import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import { OfflineNotification } from "../OfflineNotification";

// Simple integration test without complex mocking
describe("OfflineNotification Integration", () => {
  beforeEach(() => {
    // Mock the hooks to return simple values
    vi.doMock("../../../hooks/useOfflineSupport", () => ({
      useOfflineSupport: () => ({
        offlineMessage: null,
        hasAnyOfflineData: false,
        needsAttention: false,
      }),
    }));

    vi.doMock("../../../hooks/useConnectionStatus", () => ({
      useConnectionStatus: () => ({
        connectionQuality: "good",
        offlineDuration: 0,
      }),
    }));
  });

  it("should render nothing when no offline data", () => {
    const { container } = render(<OfflineNotification />);
    expect(container.firstChild).toBeNull();
  });

  it("should accept className prop", () => {
    // This test just ensures the component can be instantiated
    expect(() =>
      render(<OfflineNotification className="test" />)
    ).not.toThrow();
  });
});
