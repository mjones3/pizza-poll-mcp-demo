import { describe, it, expect, beforeEach } from "vitest";
import { errorService } from "../errorService";

describe("Enhanced Error Service", () => {
  beforeEach(() => {
    errorService.clearErrors();
  });

  describe("Error Classification", () => {
    it("should classify WebSocket connection errors correctly", () => {
      const error = new Error("WebSocket connection failed");
      const userFriendlyError = errorService.getUserFriendlyError(
        error,
        "WEBSOCKET_CONNECTION_ERROR"
      );

      expect(userFriendlyError.title).toBe("Connection Problem");
      expect(userFriendlyError.severity).toBe("medium");
      expect(userFriendlyError.recoveryActions).toHaveLength(2);
      expect(userFriendlyError.recoveryActions[0].label).toBe(
        "Retry Connection"
      );
      expect(userFriendlyError.recoveryActions[0].primary).toBe(true);
    });

    it("should classify vote submission errors correctly", () => {
      const error = new Error("Vote could not be submitted");
      const userFriendlyError = errorService.getUserFriendlyError(
        error,
        "VOTE_SUBMISSION_ERROR"
      );

      expect(userFriendlyError.title).toBe("Vote Not Recorded");
      expect(userFriendlyError.severity).toBe("medium");
      expect(userFriendlyError.recoveryActions).toHaveLength(2);
      expect(userFriendlyError.recoveryActions[0].label).toBe("Try Again");
    });

    it("should classify network errors correctly", () => {
      const error = new Error("Network request failed");
      const userFriendlyError = errorService.getUserFriendlyError(
        error,
        "NETWORK_ERROR"
      );

      expect(userFriendlyError.title).toBe("Network Error");
      expect(userFriendlyError.severity).toBe("high");
      expect(userFriendlyError.recoveryActions).toHaveLength(2);
    });

    it("should classify validation errors correctly", () => {
      const error = new Error("Invalid input provided");
      const userFriendlyError = errorService.getUserFriendlyError(
        error,
        "VALIDATION_ERROR"
      );

      expect(userFriendlyError.title).toBe("Invalid Input");
      expect(userFriendlyError.severity).toBe("low");
    });
  });

  describe("Error Inference", () => {
    it("should infer WebSocket errors from message content", () => {
      const error = new Error("Socket connection timeout");
      const userFriendlyError = errorService.getUserFriendlyError(error);

      expect(userFriendlyError.title).toBe("Connection Problem");
    });

    it("should infer voting errors from message content", () => {
      const error = new Error("Vote submission failed");
      const userFriendlyError = errorService.getUserFriendlyError(error);

      expect(userFriendlyError.title).toBe("Vote Not Recorded");
    });

    it("should infer network errors from message content", () => {
      const error = new Error("fetch failed");
      const userFriendlyError = errorService.getUserFriendlyError(error);

      expect(userFriendlyError.title).toBe("Network Error");
    });
  });

  describe("Error Logging", () => {
    it("should log errors with context", () => {
      const error = new Error("Test error");
      const context = { userId: "123", action: "vote" };

      errorService.logError(error, "TEST_ERROR", context);

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors).toHaveLength(1);
      expect(recentErrors[0].type).toBe("TEST_ERROR");
      expect(recentErrors[0].context).toEqual(context);
    });

    it("should maintain error queue size", () => {
      // Add more than max queue size errors
      for (let i = 0; i < 60; i++) {
        errorService.logError(new Error(`Error ${i}`), "TEST_ERROR");
      }

      const recentErrors = errorService.getRecentErrors();
      expect(recentErrors.length).toBeLessThanOrEqual(50);
    });

    it("should provide error statistics", () => {
      errorService.logError(new Error("Error 1"), "TYPE_A");
      errorService.logError(new Error("Error 2"), "TYPE_A");
      errorService.logError(new Error("Error 3"), "TYPE_B");

      const stats = errorService.getErrorStats();
      expect(stats.total).toBe(3);
      expect(stats.byType.TYPE_A).toBe(2);
      expect(stats.byType.TYPE_B).toBe(1);
    });
  });

  describe("Specialized Error Handlers", () => {
    it("should handle WebSocket errors with specific context", () => {
      const error = new Error("WebSocket disconnected");
      const context = { socketId: "abc123", pollId: "poll1" };

      const userFriendlyError = errorService.handleWebSocketError(
        error,
        context
      );

      expect(userFriendlyError.title).toBe("Connection Problem");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].type).toBe("WEBSOCKET_ERROR");
      expect(recentErrors[0].context).toEqual(context);
    });

    it("should handle voting errors with specific context", () => {
      const error = new Error("Vote failed");
      const context = { pollId: "poll1", optionId: "option1" };

      const userFriendlyError = errorService.handleVotingError(error, context);

      expect(userFriendlyError.title).toBe("Vote Not Recorded");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].type).toBe("VOTING_ERROR");
      expect(recentErrors[0].context).toEqual(context);
    });

    it("should handle API errors with specific context", () => {
      const error = new Error("API request failed");
      const context = { endpoint: "/api/polls", method: "GET" };

      const userFriendlyError = errorService.handleApiError(error, context);

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].type).toBe("API_ERROR");
      expect(recentErrors[0].context).toEqual(context);
    });
  });

  describe("Critical Error Detection", () => {
    it("should detect critical errors", () => {
      errorService.logError(
        new Error("Critical system failure"),
        "CRITICAL_ERROR"
      );
      errorService.logError(
        new Error("WebSocket reconnection failed"),
        "WEBSOCKET_RECONNECTION_FAILED"
      );

      expect(errorService.hasCriticalErrors()).toBe(true);
    });

    it("should not detect critical errors when none exist", () => {
      errorService.logError(
        new Error("Minor validation error"),
        "VALIDATION_ERROR"
      );

      expect(errorService.hasCriticalErrors()).toBe(false);
    });
  });

  describe("Recovery Actions", () => {
    it("should provide appropriate recovery actions for connection errors", () => {
      const error = new Error("Connection lost");
      const userFriendlyError = errorService.getUserFriendlyError(
        error,
        "WEBSOCKET_CONNECTION_ERROR"
      );

      expect(userFriendlyError.recoveryActions).toHaveLength(2);
      expect(userFriendlyError.recoveryActions[0].label).toBe(
        "Retry Connection"
      );
      expect(userFriendlyError.recoveryActions[0].primary).toBe(true);
      expect(userFriendlyError.recoveryActions[1].label).toBe(
        "Continue Offline"
      );
    });

    it("should provide appropriate recovery actions for vote errors", () => {
      const error = new Error("Vote failed");
      const userFriendlyError = errorService.getUserFriendlyError(
        error,
        "VOTE_SUBMISSION_ERROR"
      );

      expect(userFriendlyError.recoveryActions).toHaveLength(2);
      expect(userFriendlyError.recoveryActions[0].label).toBe("Try Again");
      expect(userFriendlyError.recoveryActions[0].primary).toBe(true);
      expect(userFriendlyError.recoveryActions[1].label).toBe("Refresh Page");
    });

    it("should provide report issue action for unknown errors", () => {
      const error = new Error("Unknown error");
      const userFriendlyError = errorService.getUserFriendlyError(error);

      const reportAction = userFriendlyError.recoveryActions.find(
        (action) => action.label === "Report Issue"
      );
      expect(reportAction).toBeDefined();
    });
  });

  describe("Error Context Enhancement", () => {
    it("should enhance error context with browser information", () => {
      const error = new Error("Test error");
      errorService.logError(error, "TEST_ERROR");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].userAgent).toBeDefined();
      expect(recentErrors[0].url).toBeDefined();
      expect(recentErrors[0].timestamp).toBeDefined();
    });

    it("should handle string errors", () => {
      errorService.logError("String error message", "STRING_ERROR");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].message).toBe("String error message");
      expect(recentErrors[0].type).toBe("STRING_ERROR");
    });
  });
});
