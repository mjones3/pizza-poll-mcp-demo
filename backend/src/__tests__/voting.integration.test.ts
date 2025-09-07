import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";
import { randomUUID } from "crypto";

// Mock the database service
jest.mock("../services/database.service");
const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("Voting API Integration", () => {
  let testPollId: string;
  let testSessionId: string;

  beforeEach(() => {
    jest.clearAllMocks();
    testPollId = randomUUID();
    testSessionId = randomUUID();
  });

  describe("Complete Voting Workflow", () => {
    it("should handle complete voting workflow with database persistence", async () => {
      const mockPoll = {
        id: testPollId,
        title: "Pizza Preference Poll",
        description: "Choose your favorite pizza",
        options: [
          { id: "margherita", text: "Margherita", icon: "🍕" },
          { id: "pepperoni", text: "Pepperoni", icon: "🍕" },
          { id: "hawaiian", text: "Hawaiian", icon: "🍕" },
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

      // Mock database transaction for vote submission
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

      // Mock vote counting and statistics
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({
        margherita: 1,
        pepperoni: 0,
        hawaiian: 0,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(1);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(1);

      // Step 1: Submit a vote
      const voteResponse = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({
          optionId: "margherita",
        })
        .expect(200);

      expect(voteResponse.body.success).toBe(true);
      expect(voteResponse.body.data.vote.optionId).toBe("margherita");
      expect(voteResponse.body.data.vote.sessionId).toBe(testSessionId);
      expect(voteResponse.body.data.totalVotes).toBe(1);
      expect(voteResponse.body.message).toBe("Vote submitted successfully");
      expect(voteResponse.headers["x-session-id"]).toBe(testSessionId);

      // Verify transaction was called with proper parameters
      expect(mockDatabaseService.transaction).toHaveBeenCalled();
      expect(mockDatabaseService.getVoteCountsByOption).toHaveBeenCalledWith(
        testPollId
      );
      expect(mockDatabaseService.getTotalVotesForPoll).toHaveBeenCalledWith(
        testPollId
      );
      expect(mockDatabaseService.getActiveSessionCount).toHaveBeenCalledWith(
        testPollId
      );
    });

    it("should handle concurrent vote processing with database transactions", async () => {
      const mockPoll = {
        id: testPollId,
        title: "Concurrent Voting Test",
        description: "Test concurrent vote handling",
        options: [
          { id: "option1", text: "Option 1", icon: "🍕" },
          { id: "option2", text: "Option 2", icon: "🍕" },
        ],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const sessionId1 = randomUUID();
      const sessionId2 = randomUUID();

      // Mock concurrent transactions
      let transactionCount = 0;
      mockDatabaseService.transaction.mockImplementation(async (callback) => {
        transactionCount++;
        const currentSession = transactionCount === 1 ? sessionId1 : sessionId2;
        const currentOption = transactionCount === 1 ? "option1" : "option2";

        const mockTx = {
          poll: {
            findUnique: jest.fn().mockResolvedValue(mockPoll),
          },
          session: {
            upsert: jest.fn().mockResolvedValue({
              id: currentSession,
              pollId: testPollId,
              connectedAt: new Date(),
              lastSeen: new Date(),
            }),
          },
          vote: {
            upsert: jest.fn().mockResolvedValue({
              id: randomUUID(),
              pollId: testPollId,
              sessionId: currentSession,
              optionId: currentOption,
              votedAt: new Date(),
            }),
          },
        };
        return callback(mockTx);
      });

      // Mock final vote counts after both votes
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({
        option1: 1,
        option2: 1,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(2);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(2);

      // Submit concurrent votes
      const [response1, response2] = await Promise.all([
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId1)
          .send({ optionId: "option1" }),
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId2)
          .send({ optionId: "option2" }),
      ]);

      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);
      expect(response1.body.success).toBe(true);
      expect(response2.body.success).toBe(true);

      // Verify both transactions were processed
      expect(mockDatabaseService.transaction).toHaveBeenCalledTimes(2);
    });

    it("should calculate vote percentages correctly", async () => {
      const mockPoll = {
        id: testPollId,
        title: "Percentage Calculation Test",
        description: "Test vote percentage calculations",
        options: [
          { id: "option1", text: "Option 1", icon: "🍕" },
          { id: "option2", text: "Option 2", icon: "🍕" },
          { id: "option3", text: "Option 3", icon: "🍕" },
        ],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock vote distribution: 6 votes total (3, 2, 1)
      mockDatabaseService.getPoll.mockResolvedValue(mockPoll);
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({
        option1: 3,
        option2: 2,
        option3: 1,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(6);
      mockDatabaseService.getActiveSessionCount.mockResolvedValue(3);

      const response = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.totalVotes).toBe(6);
      expect(response.body.data.options).toHaveLength(3);

      const option1 = response.body.data.options.find(
        (opt: any) => opt.id === "option1"
      );
      const option2 = response.body.data.options.find(
        (opt: any) => opt.id === "option2"
      );
      const option3 = response.body.data.options.find(
        (opt: any) => opt.id === "option3"
      );

      expect(option1.votes).toBe(3);
      expect(option1.percentage).toBe(50); // 3/6 * 100 = 50%
      expect(option2.votes).toBe(2);
      expect(option2.percentage).toBe(33.33); // 2/6 * 100 = 33.33%
      expect(option3.votes).toBe(1);
      expect(option3.percentage).toBe(16.67); // 1/6 * 100 = 16.67%
    });

    it("should handle vote changes (user changing their vote)", async () => {
      const mockPoll = {
        id: testPollId,
        title: "Vote Change Test",
        description: "Test vote changing functionality",
        options: [
          { id: "first-choice", text: "First Choice", icon: "🍕" },
          { id: "second-choice", text: "Second Choice", icon: "🍕" },
        ],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // First vote submission
      mockDatabaseService.transaction.mockImplementationOnce(
        async (callback) => {
          const mockTx = {
            poll: { findUnique: jest.fn().mockResolvedValue(mockPoll) },
            session: {
              upsert: jest.fn().mockResolvedValue({
                id: testSessionId,
                pollId: testPollId,
                connectedAt: new Date(),
                lastSeen: new Date(),
              }),
            },
            vote: {
              upsert: jest.fn().mockResolvedValue({
                id: randomUUID(),
                pollId: testPollId,
                sessionId: testSessionId,
                optionId: "first-choice",
                votedAt: new Date(),
              }),
            },
          };
          return callback(mockTx);
        }
      );

      mockDatabaseService.getVoteCountsByOption.mockResolvedValueOnce({
        "first-choice": 1,
        "second-choice": 0,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValueOnce(1);
      mockDatabaseService.getActiveSessionCount.mockResolvedValueOnce(1);

      // Submit first vote
      const firstVoteResponse = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({ optionId: "first-choice" })
        .expect(200);

      expect(firstVoteResponse.body.data.vote.optionId).toBe("first-choice");

      // Change vote
      mockDatabaseService.transaction.mockImplementationOnce(
        async (callback) => {
          const mockTx = {
            poll: { findUnique: jest.fn().mockResolvedValue(mockPoll) },
            session: {
              upsert: jest.fn().mockResolvedValue({
                id: testSessionId,
                pollId: testPollId,
                connectedAt: new Date(),
                lastSeen: new Date(),
              }),
            },
            vote: {
              upsert: jest.fn().mockResolvedValue({
                id: randomUUID(),
                pollId: testPollId,
                sessionId: testSessionId,
                optionId: "second-choice",
                votedAt: new Date(),
              }),
            },
          };
          return callback(mockTx);
        }
      );

      mockDatabaseService.getVoteCountsByOption.mockResolvedValueOnce({
        "first-choice": 0,
        "second-choice": 1,
      });
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValueOnce(1); // Still 1 total vote
      mockDatabaseService.getActiveSessionCount.mockResolvedValueOnce(1);

      // Submit changed vote
      const changedVoteResponse = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({ optionId: "second-choice" })
        .expect(200);

      expect(changedVoteResponse.body.data.vote.optionId).toBe("second-choice");
      expect(changedVoteResponse.body.data.totalVotes).toBe(1); // Total should still be 1
    });

    it("should validate poll activity and option existence", async () => {
      // Test inactive poll
      const inactivePoll = {
        id: testPollId,
        title: "Inactive Poll",
        options: [{ id: "option1", text: "Option 1", icon: "🍕" }],
        isActive: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDatabaseService.transaction.mockImplementationOnce(
        async (callback) => {
          const mockTx = {
            poll: { findUnique: jest.fn().mockResolvedValue(inactivePoll) },
          };
          return callback(mockTx);
        }
      );

      const inactiveResponse = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({ optionId: "option1" })
        .expect(400);

      expect(inactiveResponse.body.error.message).toBe("Poll is not active");

      // Test invalid option
      const activePoll = {
        id: testPollId,
        title: "Active Poll",
        options: [{ id: "valid-option", text: "Valid Option", icon: "🍕" }],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDatabaseService.transaction.mockImplementationOnce(
        async (callback) => {
          const mockTx = {
            poll: { findUnique: jest.fn().mockResolvedValue(activePoll) },
          };
          return callback(mockTx);
        }
      );

      const invalidOptionResponse = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({ optionId: "invalid-option" })
        .expect(400);

      expect(invalidOptionResponse.body.error.message).toBe(
        "Invalid option ID"
      );
    });
  });
});
