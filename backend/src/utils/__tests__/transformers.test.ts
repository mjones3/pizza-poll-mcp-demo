import {
  transformPollFromDatabase,
  transformPollToResponse,
  transformVoteFromDatabase,
  transformVoteToResponse,
  transformSessionFromDatabase,
  transformSessionToResponse,
  calculateVoteStatistics,
  aggregateVotesByOption,
  sanitizeStringInput,
  sanitizePollData,
  transformVoteDataForBroadcast,
  transformConnectionStatusForBroadcast,
  transformPollUpdateForBroadcast,
  transformVoteCountsToOptions,
  transformSessionsToParticipantCount,
  transformErrorForResponse,
  transformValidationErrorForResponse,
} from "../transformers";

describe("Transformer Functions", () => {
  describe("transformPollFromDatabase", () => {
    it("should transform a poll from database format with votes", () => {
      const prismaPoll = {
        id: "poll-123",
        title: "Favorite Pizza",
        description: "Choose your favorite",
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "margherita", text: "Margherita", icon: "pizza-slice" },
        ],
        isActive: true,
        createdAt: new Date("2023-01-01"),
        updatedAt: new Date("2023-01-02"),
      };

      const votes = [
        {
          id: "vote-1",
          pollId: "poll-123",
          sessionId: "session-1",
          optionId: "pepperoni",
          votedAt: new Date(),
        },
        {
          id: "vote-2",
          pollId: "poll-123",
          sessionId: "session-2",
          optionId: "pepperoni",
          votedAt: new Date(),
        },
        {
          id: "vote-3",
          pollId: "poll-123",
          sessionId: "session-3",
          optionId: "margherita",
          votedAt: new Date(),
        },
      ];

      const result = transformPollFromDatabase(prismaPoll, votes);

      expect(result.id).toBe("poll-123");
      expect(result.title).toBe("Favorite Pizza");
      expect(result.totalVotes).toBe(3);
      expect(result.options).toHaveLength(2);
      expect(result.options[0].votes).toBe(2);
      expect(result.options[0].percentage).toBe(67);
      expect(result.options[1].votes).toBe(1);
      expect(result.options[1].percentage).toBe(33);
    });

    it("should handle poll with no votes", () => {
      const prismaPoll = {
        id: "poll-123",
        title: "Favorite Pizza",
        description: null,
        options: [
          { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
          { id: "margherita", text: "Margherita", icon: "pizza-slice" },
        ],
        isActive: true,
        createdAt: new Date("2023-01-01"),
        updatedAt: new Date("2023-01-02"),
      };

      const result = transformPollFromDatabase(prismaPoll, []);

      expect(result.totalVotes).toBe(0);
      expect(result.options[0].votes).toBe(0);
      expect(result.options[0].percentage).toBe(0);
      expect(result.description).toBeUndefined();
    });
  });

  describe("transformPollToResponse", () => {
    it("should transform poll to API response format", () => {
      const poll = {
        id: "poll-123",
        title: "Favorite Pizza",
        description: "Choose your favorite",
        options: [
          {
            id: "pepperoni",
            text: "Pepperoni",
            icon: "pizza-slice",
            votes: 2,
            percentage: 67,
          },
        ],
        totalVotes: 2,
        isActive: true,
        createdAt: new Date("2023-01-01T00:00:00.000Z"),
        updatedAt: new Date("2023-01-02T00:00:00.000Z"),
      };

      const result = transformPollToResponse(poll);

      expect(result.createdAt).toBe("2023-01-01T00:00:00.000Z");
      expect(result.updatedAt).toBe("2023-01-02T00:00:00.000Z");
      expect(result.id).toBe("poll-123");
    });
  });

  describe("transformVoteFromDatabase", () => {
    it("should transform vote from database format", () => {
      const prismaVote = {
        id: "vote-123",
        pollId: "poll-123",
        sessionId: "session-123",
        optionId: "pepperoni",
        votedAt: new Date("2023-01-01"),
      };

      const result = transformVoteFromDatabase(prismaVote);

      expect(result.id).toBe("vote-123");
      expect(result.pollId).toBe("poll-123");
      expect(result.sessionId).toBe("session-123");
      expect(result.optionId).toBe("pepperoni");
      expect(result.votedAt).toEqual(new Date("2023-01-01"));
    });
  });

  describe("calculateVoteStatistics", () => {
    it("should calculate vote statistics correctly", () => {
      const votes = [
        {
          id: "vote-1",
          pollId: "poll-123",
          sessionId: "session-1",
          optionId: "pepperoni",
          votedAt: new Date(),
        },
        {
          id: "vote-2",
          pollId: "poll-123",
          sessionId: "session-2",
          optionId: "pepperoni",
          votedAt: new Date(),
        },
        {
          id: "vote-3",
          pollId: "poll-123",
          sessionId: "session-3",
          optionId: "margherita",
          votedAt: new Date(),
        },
      ];

      const options = [
        {
          id: "pepperoni",
          text: "Pepperoni",
          icon: "pizza-slice",
          votes: 0,
          percentage: 0,
        },
        {
          id: "margherita",
          text: "Margherita",
          icon: "pizza-slice",
          votes: 0,
          percentage: 0,
        },
      ];

      const result = calculateVoteStatistics(votes, options);

      expect(result[0].votes).toBe(2);
      expect(result[0].percentage).toBe(67);
      expect(result[1].votes).toBe(1);
      expect(result[1].percentage).toBe(33);
    });
  });

  describe("aggregateVotesByOption", () => {
    it("should aggregate votes by option correctly", () => {
      const votes = [
        {
          id: "vote-1",
          pollId: "poll-123",
          sessionId: "session-1",
          optionId: "pepperoni",
          votedAt: new Date(),
        },
        {
          id: "vote-2",
          pollId: "poll-123",
          sessionId: "session-2",
          optionId: "pepperoni",
          votedAt: new Date(),
        },
        {
          id: "vote-3",
          pollId: "poll-123",
          sessionId: "session-3",
          optionId: "margherita",
          votedAt: new Date(),
        },
      ];

      const result = aggregateVotesByOption(votes);

      expect(result.pepperoni).toBe(2);
      expect(result.margherita).toBe(1);
    });
  });

  describe("sanitizeStringInput", () => {
    it("should sanitize string input correctly", () => {
      expect(sanitizeStringInput("  hello   world  ")).toBe("hello world");
      expect(sanitizeStringInput("test\n\nstring")).toBe("test string");
      expect(sanitizeStringInput("  ")).toBe("");
    });
  });

  describe("sanitizePollData", () => {
    it("should sanitize poll data correctly", () => {
      const data = {
        title: "  My Poll  ",
        description: "  Choose wisely  ",
        options: [
          { id: "opt1", text: "  Option 1  ", icon: "icon1" },
          { id: "opt2", text: "  Option 2  ", icon: "icon2" },
        ],
      };

      const result = sanitizePollData(data);

      expect(result.title).toBe("My Poll");
      expect(result.description).toBe("Choose wisely");
      expect(result.options[0].text).toBe("Option 1");
      expect(result.options[1].text).toBe("Option 2");
    });
  });

  describe("transformVoteDataForBroadcast", () => {
    it("should transform vote data for WebSocket broadcast", () => {
      const vote = {
        id: "vote-123",
        pollId: "poll-123",
        sessionId: "session-123",
        optionId: "pepperoni",
        votedAt: new Date("2023-01-01T00:00:00.000Z"),
      };

      const poll = {
        id: "poll-123",
        title: "Favorite Pizza",
        description: "Choose your favorite",
        options: [],
        totalVotes: 5,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedOptions = [
        {
          id: "pepperoni",
          text: "Pepperoni",
          icon: "pizza-slice",
          votes: 3,
          percentage: 60,
        },
        {
          id: "margherita",
          text: "Margherita",
          icon: "pizza-slice",
          votes: 2,
          percentage: 40,
        },
      ];

      const result = transformVoteDataForBroadcast(vote, poll, updatedOptions);

      expect(result.pollId).toBe("poll-123");
      expect(result.optionId).toBe("pepperoni");
      expect(result.sessionId).toBe("session-123");
      expect(result.totalVotes).toBe(5);
      expect(result.options).toEqual(updatedOptions);
      expect(result.timestamp).toBe("2023-01-01T00:00:00.000Z");
    });
  });

  describe("transformConnectionStatusForBroadcast", () => {
    it("should transform connection status for broadcast", () => {
      const result = transformConnectionStatusForBroadcast(5, true);

      expect(result.isConnected).toBe(true);
      expect(result.participantCount).toBe(5);
      expect(result.lastSync).toBeDefined();
    });
  });

  describe("transformVoteCountsToOptions", () => {
    it("should transform vote counts to options with percentages", () => {
      const options = [
        { id: "pepperoni", text: "Pepperoni", icon: "pizza-slice" },
        { id: "margherita", text: "Margherita", icon: "pizza-slice" },
      ];

      const voteCounts = { pepperoni: 3, margherita: 2 };
      const totalVotes = 5;

      const result = transformVoteCountsToOptions(
        options,
        voteCounts,
        totalVotes
      );

      expect(result[0].votes).toBe(3);
      expect(result[0].percentage).toBe(60);
      expect(result[1].votes).toBe(2);
      expect(result[1].percentage).toBe(40);
    });
  });

  describe("transformSessionsToParticipantCount", () => {
    it("should count active participants", () => {
      const now = new Date();
      const sessions = [
        {
          id: "session-1",
          pollId: "poll-123",
          connectedAt: now,
          lastSeen: new Date(now.getTime() - 2 * 60 * 1000), // 2 minutes ago
        },
        {
          id: "session-2",
          pollId: "poll-123",
          connectedAt: now,
          lastSeen: new Date(now.getTime() - 10 * 60 * 1000), // 10 minutes ago (inactive)
        },
      ];

      const result = transformSessionsToParticipantCount(sessions);
      expect(result).toBe(1); // Only one active session
    });
  });

  describe("transformErrorForResponse", () => {
    it("should transform error for API response", () => {
      const error = new Error("Something went wrong");
      const result = transformErrorForResponse(error, "TEST_ERROR");

      expect(result.error.code).toBe("TEST_ERROR");
      expect(result.error.message).toBe("Something went wrong");
      expect(result.error.timestamp).toBeDefined();
    });
  });

  describe("transformValidationErrorForResponse", () => {
    it("should transform validation errors for API response", () => {
      const errors = ["Title is required", "Options must be provided"];
      const result = transformValidationErrorForResponse(errors);

      expect(result.error.code).toBe("VALIDATION_ERROR");
      expect(result.error.message).toBe("Validation failed");
      expect(result.error.details).toEqual(errors);
      expect(result.error.timestamp).toBeDefined();
    });
  });
});
