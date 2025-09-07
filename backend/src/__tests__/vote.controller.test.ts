import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";
import { randomUUID } from "crypto";

// Mock the database service
jest.mock("../services/database.service");
const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("Vote Controller", () => {
  let testPollId: string;
  let testSessionId: string;

  beforeEach(() => {
    jest.clearAllMocks();
    testPollId = randomUUID();
    testSessionId = randomUUID();
  });

  describe("POST /api/polls/:id/vote", () => {
    it("should submit a vote successfully", async () => {
      const mockPoll = {
        id: testPollId,
        title: "Test Pizza Poll",
        description: "Choose your favorite pizza",
        options: [
          { id: "margherita", text: "Margherita", icon: "🍕" },
          { id: "pepperoni", text: "Pepperoni", icon: "🍕" },
        ],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const mockVote = {
        id: randomUUID(),
        pollId: testPollId,
        sessionId: testSessionId,
        optionId: "margherita",
        votedAt: new Date(),
      };

      // Mock database transaction
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
          session: {
            upsert: jest.fn().mockResolvedValue({
              id: testSessionId,
              pollId: testPollId,
              connectedAt: new Date(),
              lastSeen: new Date(),
            }),
          },
          vote: {
            upsert: jest.fn().mockResolvedValue(mockVote),
          },
        };
        return callback(mockTx);
      });

      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({
        margherita: 1,
        pepperoni: 0,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(1);

      const response = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({
          optionId: "margherita",
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.vote.optionId).toBe("margherita");
      expect(response.body.data.vote.sessionId).toBe(testSessionId);
      expect(response.body.data.totalVotes).toBe(1);
      expect(response.body.message).toBe("Vote submitted successfully");
      expect(response.headers["x-session-id"]).toBe(testSessionId);
    });

    it("should return 404 for non-existent poll", async () => {
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(null),
          },
        };
        return callback(mockTx);
      });

      const response = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({
          optionId: "margherita",
        })
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe("Poll not found");
    });

    it("should validate request body", async () => {
      const response = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({})
        .expect(400);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe("Validation Error");
      expect(response.body.error.details).toBeDefined();
      expect(
        response.body.error.details.some(
          (detail: any) => detail.message === "Option ID is required"
        )
      ).toBe(true);
    });
  });

  describe("GET /api/polls/:id/vote-counts", () => {
    it("should get vote counts and percentages", async () => {
      const mockPoll = {
        id: testPollId,
        title: "Test Poll",
        description: "Test poll description",
        options: [
          { id: "margherita", text: "Margherita", icon: "🍕" },
          { id: "pepperoni", text: "Pepperoni", icon: "🍕" },
        ],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({
        margherita: 2,
        pepperoni: 1,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(3);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(2);

      const response = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalVotes).toBe(3);
      expect(response.body.data.options).toHaveLength(2);

      const margheritaOption = response.body.data.options.find(
        (opt: any) => opt.id === "margherita"
      );
      const pepperoniOption = response.body.data.options.find(
        (opt: any) => opt.id === "pepperoni"
      );

      expect(margheritaOption.votes).toBe(2);
      expect(margheritaOption.percentage).toBe(66.67);
      expect(pepperoniOption.votes).toBe(1);
      expect(pepperoniOption.percentage).toBe(33.33);
    });

    it("should return 404 for non-existent poll", async () => {
      mockDatabaseService.getPoll.mockResolvedValue(null);

      const response = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(404);

      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe("Poll not found");
    });
  });
});
