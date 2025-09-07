import {
  validateCreatePoll,
  validateUpdatePoll,
  validateVoteRequest,
  validateSessionId,
  validatePollId,
  validateWebSocketEvent,
  validateOptionExists,
  validatePollIsActive,
} from "../validation";

describe("Validation Functions", () => {
  describe("validateCreatePoll", () => {
    it("should validate a valid poll creation request", () => {
      const validPoll = {
        title: "Favorite Pizza",
        description: "Choose your favorite pizza",
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "margherita", text: "Margherita", icon: "pizza-slice" },
        ],
      };

      const result = validateCreatePoll(validPoll);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject poll without title", () => {
      const invalidPoll = {
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "margherita", text: "Margherita", icon: "pizza-slice" },
        ],
      };

      const result = validateCreatePoll(invalidPoll);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Title is required and must be a string");
    });

    it("should reject poll with empty title", () => {
      const invalidPoll = {
        title: "   ",
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "margherita", text: "Margherita", icon: "pizza-slice" },
        ],
      };

      const result = validateCreatePoll(invalidPoll);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Title cannot be empty");
    });

    it("should reject poll with less than 2 options", () => {
      const invalidPoll = {
        title: "Favorite Pizza",
        options: [{ id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" }],
      };

      const result = validateCreatePoll(invalidPoll);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("At least 2 options are required");
    });

    it("should reject poll with duplicate option IDs", () => {
      const invalidPoll = {
        title: "Favorite Pizza",
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "pepperoni", text: "Pepperoni Supreme", icon: "pizza-slice" },
        ],
      };

      const result = validateCreatePoll(invalidPoll);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Option IDs must be unique");
    });

    it("should reject poll with invalid option structure", () => {
      const invalidPoll = {
        title: "Favorite Pizza",
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "", text: "", icon: "" },
        ],
      };

      const result = validateCreatePoll(invalidPoll);
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe("validateVoteRequest", () => {
    it("should validate a valid vote request", () => {
      const validVote = {
        pollId: "poll-123",
        optionId: "pepperoni",
      };

      const result = validateVoteRequest(validVote);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject vote without pollId", () => {
      const invalidVote = {
        optionId: "pepperoni",
      };

      const result = validateVoteRequest(invalidVote);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Poll ID is required and must be a string"
      );
    });

    it("should reject vote without optionId", () => {
      const invalidVote = {
        pollId: "poll-123",
      };

      const result = validateVoteRequest(invalidVote);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Option ID is required and must be a string"
      );
    });

    it("should reject vote with empty strings", () => {
      const invalidVote = {
        pollId: "   ",
        optionId: "   ",
      };

      const result = validateVoteRequest(invalidVote);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Poll ID cannot be empty");
      expect(result.errors).toContain("Option ID cannot be empty");
    });
  });

  describe("validateSessionId", () => {
    it("should validate a valid session ID", () => {
      const result = validateSessionId("session-123");
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject empty session ID", () => {
      const result = validateSessionId("");
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Session ID cannot be empty");
    });

    it("should reject non-string session ID", () => {
      const result = validateSessionId(123);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Session ID is required and must be a string"
      );
    });
  });

  describe("validatePollId", () => {
    it("should validate a valid poll ID", () => {
      const result = validatePollId("poll-123");
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject empty poll ID", () => {
      const result = validatePollId("");
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Poll ID cannot be empty");
    });

    it("should reject non-string poll ID", () => {
      const result = validatePollId(null);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Poll ID is required and must be a string"
      );
    });
  });

  describe("validateWebSocketEvent", () => {
    it("should validate a valid WebSocket event", () => {
      const result = validateWebSocketEvent("cast-vote", {
        pollId: "poll-123",
        optionId: "option-1",
      });
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject event without name", () => {
      const result = validateWebSocketEvent("", { pollId: "poll-123" });
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Event name is required and must be a string"
      );
    });

    it("should reject event without data", () => {
      const result = validateWebSocketEvent("cast-vote", null);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Event data is required and must be an object"
      );
    });
  });

  describe("validateOptionExists", () => {
    const options = [
      { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
      { id: "margherita", text: "Margherita", icon: "pizza-slice" },
    ];

    it("should validate existing option", () => {
      const result = validateOptionExists("pepperoni", options);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject non-existing option", () => {
      const result = validateOptionExists("hawaiian", options);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain(
        "Option with ID 'hawaiian' does not exist"
      );
    });

    it("should reject invalid options array", () => {
      const result = validateOptionExists("pepperoni", null as any);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Options must be an array");
    });
  });

  describe("validatePollIsActive", () => {
    it("should validate active poll", () => {
      const poll = { id: "poll-123", isActive: true };
      const result = validatePollIsActive(poll);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject inactive poll", () => {
      const poll = { id: "poll-123", isActive: false };
      const result = validatePollIsActive(poll);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Poll is not active");
    });

    it("should reject null poll", () => {
      const result = validatePollIsActive(null);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain("Poll not found");
    });
  });
});
