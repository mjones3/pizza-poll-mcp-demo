import { errorService } from "../errorService";

describe("ErrorService", () => {
  beforeEach(() => {
    errorService.clearErrors();
  });

  describe("logError", () => {
    it("logs errors with context", () => {
      const error = new Error("Test error");
      const context = { userId: "123", action: "vote" };

      errorService.logError(error, "TEST_ERROR", context);

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors).toHaveLength(1);
      expect(recentErrors[0].message).toBe("Test error");
      expect(recentErrors[0].type).toBe("TEST_ERROR");
      expect(recentErrors[0].context).toEqual(context);
    });

    it("logs string errors", () => {
      errorService.logError("String error message", "STRING_ERROR");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors).toHaveLength(1);
      expect(recentErrors[0].message).toBe("String error message");
    });
  });

  describe("getUserFriendlyError", () => {
    it("converts WebSocket connection errors", () => {
      const error = new Error("WebSocket connection failed");
      const userError = errorService.getUserFriendlyError(
        error,
        "WEBSOCKET_CONNECTION_ERROR"
      );

      expect(userError.title).toBe("Connection Problem");
      expect(userError.severity).toBe("medium");
      expect(userError.recoveryActions).toHaveLength(2);
    });

    it("converts voting errors", () => {
      const error = new Error("Vote submission failed");
      const userError = errorService.getUserFriendlyError(
        error,
        "VOTE_SUBMISSION_ERROR"
      );

      expect(userError.title).toBe("Vote Not Recorded");
      expect(userError.severity).toBe("medium");
      expect(userError.recoveryActions.length).toBeGreaterThan(0);
    });

    it("converts network errors", () => {
      const error = new Error("Network request failed");
      const userError = errorService.getUserFriendlyError(
        error,
        "NETWORK_ERROR"
      );

      expect(userError.title).toBe("Network Error");
      expect(userError.severity).toBe("high");
    });

    it("handles unknown errors", () => {
      const error = new Error("Unknown error");
      const userError = errorService.getUserFriendlyError(error);

      expect(userError.title).toBe("Something Went Wrong");
      expect(userError.severity).toBe("medium");
    });
  });

  describe("error type inference", () => {
    it("infers WebSocket errors from message", () => {
      const error = new Error("websocket connection timeout");
      const userError = errorService.getUserFriendlyError(error);

      expect(userError.title).toBe("Connection Problem");
    });

    it("infers voting errors from message", () => {
      const error = new Error("vote casting failed");
      const userError = errorService.getUserFriendlyError(error);

      expect(userError.title).toBe("Vote Not Recorded");
    });

    it("infers network errors from message", () => {
      const error = new Error("fetch request failed");
      const userError = errorService.getUserFriendlyError(error);

      expect(userError.title).toBe("Network Error");
    });
  });

  describe("error statistics", () => {
    it("tracks error statistics", () => {
      errorService.logError("Error 1", "TYPE_A");
      errorService.logError("Error 2", "TYPE_A");
      errorService.logError("Error 3", "TYPE_B");

      const stats = errorService.getErrorStats();
      expect(stats.total).toBe(3);
      expect(stats.byType.TYPE_A).toBe(2);
      expect(stats.byType.TYPE_B).toBe(1);
    });

    it("detects critical errors", () => {
      errorService.logError("Critical error", "WEBSOCKET_RECONNECTION_FAILED");

      expect(errorService.hasCriticalErrors()).toBe(true);
    });
  });

  describe("specialized error handlers", () => {
    it("handles WebSocket errors", () => {
      const error = new Error("WebSocket error");
      const userError = errorService.handleWebSocketError(error, {
        socketId: "123",
      });

      expect(userError.title).toBe("Connection Problem");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].type).toBe("WEBSOCKET_ERROR");
    });

    it("handles voting errors", () => {
      const error = new Error("Voting error");
      const userError = errorService.handleVotingError(error, {
        pollId: "456",
      });

      expect(userError.title).toBe("Vote Not Recorded");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].type).toBe("VOTING_ERROR");
    });

    it("handles API errors", () => {
      const error = new Error("API error");
      const userError = errorService.handleApiError(error, {
        endpoint: "/api/polls",
      });

      expect(userError.title).toBe("Something Went Wrong");

      const recentErrors = errorService.getRecentErrors(1);
      expect(recentErrors[0].type).toBe("API_ERROR");
    });
  });
});
