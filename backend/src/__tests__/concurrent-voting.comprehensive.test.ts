import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";
import { randomUUID } from "crypto";

describe("Concurrent Voting - Comprehensive Integration Tests", () => {
  let testPollId: string;

  beforeAll(async () => {
    await databaseService.initialize();
    testPollId = "pizza-poll-2024";

    // Ensure test poll exists
    try {
      await databaseService.createPoll({
        id: testPollId,
        title: "Pizza Poll",
        description: "Vote on whether we should have pizza",
        options: [
          { id: "yes", text: "Yes", icon: "thumbs-up" },
          { id: "no", text: "No", icon: "thumbs-down" },
        ],
        isActive: true,
      });
    } catch (error) {
      // Poll might already exist
    }
  });

  afterAll(async () => {
    await databaseService.cleanup();
  });

  beforeEach(async () => {
    // Clean up votes before each test
    try {
      await databaseService.client.vote.deleteMany({
        where: { pollId: testPollId },
      });
      await databaseService.client.session.deleteMany({
        where: { pollId: testPollId },
      });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe("High Concurrency Vote Submission", () => {
    it("should handle 50 concurrent vote submissions correctly", async () => {
      const concurrentVotes = 50;
      const sessionIds = Array.from({ length: concurrentVotes }, () =>
        randomUUID()
      );

      // Submit all votes concurrently
      const votePromises = sessionIds.map((sessionId, index) =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: index % 2 === 0 ? "yes" : "no" })
      );

      const responses = await Promise.all(votePromises);

      // All votes should succeed
      responses.forEach((response, index) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.vote.sessionId).toBe(sessionIds[index]);
      });

      // Verify final vote counts
      const finalCounts = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(200);

      expect(finalCounts.body.data.totalVotes).toBe(concurrentVotes);

      // Should have 25 yes votes and 25 no votes
      const yesOption = finalCounts.body.data.options.find(
        (opt: any) => opt.id === "yes"
      );
      const noOption = finalCounts.body.data.options.find(
        (opt: any) => opt.id === "no"
      );

      expect(yesOption.votes).toBe(25);
      expect(noOption.votes).toBe(25);
    });

    it("should handle rapid vote changes from same session", async () => {
      const sessionId = randomUUID();
      const voteChanges = 10;

      // Rapidly change votes
      const changePromises = Array.from({ length: voteChanges }, (_, index) =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: index % 2 === 0 ? "yes" : "no" })
      );

      const responses = await Promise.all(changePromises);

      // All requests should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      // Should only have 1 total vote (last one wins)
      const finalCounts = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(200);

      expect(finalCounts.body.data.totalVotes).toBe(1);

      // Final vote should be "no" (last index was odd)
      const myVote = await request(app)
        .get(`/api/polls/${testPollId}/my-vote`)
        .set("x-session-id", sessionId)
        .expect(200);

      expect(myVote.body.data.vote.optionId).toBe("no");
    });

    it("should handle database transaction conflicts gracefully", async () => {
      const sessionId = randomUUID();

      // Create a scenario that might cause transaction conflicts
      // by submitting the same vote multiple times simultaneously
      const conflictPromises = Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "yes" })
      );

      const responses = await Promise.all(conflictPromises);

      // All should succeed (database should handle conflicts)
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      // Should only have 1 vote total
      const finalCounts = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(200);

      expect(finalCounts.body.data.totalVotes).toBe(1);
    });

    it("should maintain data consistency under load", async () => {
      const sessionCount = 20;
      const votesPerSession = 3;

      // Create multiple sessions, each voting multiple times
      const allPromises: Promise<any>[] = [];

      for (let sessionIndex = 0; sessionIndex < sessionCount; sessionIndex++) {
        const sessionId = randomUUID();

        for (let voteIndex = 0; voteIndex < votesPerSession; voteIndex++) {
          allPromises.push(
            request(app)
              .post(`/api/polls/${testPollId}/vote`)
              .set("x-session-id", sessionId)
              .send({
                optionId: (sessionIndex + voteIndex) % 2 === 0 ? "yes" : "no",
              })
          );
        }
      }

      const responses = await Promise.all(allPromises);

      // All votes should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      // Should have exactly sessionCount total votes (one per session)
      const finalCounts = await request(app)
        .get(`/api/polls/${testPollId}/vote-counts`)
        .expect(200);

      expect(finalCounts.body.data.totalVotes).toBe(sessionCount);

      // Verify vote distribution
      const yesOption = finalCounts.body.data.options.find(
        (opt: any) => opt.id === "yes"
      );
      const noOption = finalCounts.body.data.options.find(
        (opt: any) => opt.id === "no"
      );

      expect(yesOption.votes + noOption.votes).toBe(sessionCount);
    });
  });

  describe("Session Conflict Resolution", () => {
    it("should resolve session conflicts when switching polls", async () => {
      const sessionId = randomUUID();

      // Create session for different poll first
      await databaseService.createSession({
        id: sessionId,
        pollId: "different-poll-id",
      });

      // Vote in current poll (should resolve session conflict)
      const response = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "yes" })
        .expect(200);

      expect(response.headers["x-session-conflict"]).toBe("resolved");
      expect(response.body.data.session.pollId).toBe(testPollId);
      expect(response.body.message).toContain("session conflict resolved");
    });

    it("should handle concurrent session conflicts", async () => {
      const sessionId = randomUUID();

      // Create conflicting session
      await databaseService.createSession({
        id: sessionId,
        pollId: "different-poll-id",
      });

      // Submit multiple concurrent votes (all should resolve conflict)
      const conflictPromises = Array.from({ length: 3 }, () =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "yes" })
      );

      const responses = await Promise.all(conflictPromises);

      // All should succeed and resolve conflicts
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.session.pollId).toBe(testPollId);
      });
    });

    it("should handle session validation during concurrent operations", async () => {
      const sessionId = randomUUID();

      // Submit vote to create session
      await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "yes" })
        .expect(200);

      // Manually corrupt session (simulate edge case)
      await databaseService.client.session.update({
        where: { id: sessionId },
        data: { pollId: "corrupted-poll-id" },
      });

      // Subsequent vote should handle corrupted session
      const response = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "no" })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.session.pollId).toBe(testPollId);
    });
  });

  describe("Vote Conflict Resolution", () => {
    it("should detect and resolve vote changes", async () => {
      const sessionId = randomUUID();

      // First vote
      const firstVote = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "yes" })
        .expect(200);

      expect(firstVote.body.data.vote.optionId).toBe("yes");
      expect(firstVote.body.data.conflictResolution).toBeUndefined();

      // Change vote (should trigger conflict resolution)
      const secondVote = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "no" })
        .expect(200);

      expect(secondVote.body.data.vote.optionId).toBe("no");
      expect(secondVote.body.data.conflictResolution).toBeDefined();
      expect(secondVote.body.data.conflictResolution.conflictType).toBe(
        "vote_change"
      );
      expect(
        secondVote.body.data.conflictResolution.previousVote.optionId
      ).toBe("yes");
      expect(secondVote.body.data.conflictResolution.newVote.optionId).toBe(
        "no"
      );
      expect(secondVote.body.data.conflictResolution.resolved).toBe(true);
    });

    it("should handle complex conflict scenarios", async () => {
      const sessionId = randomUUID();

      // Create session with conflicting poll ID
      await databaseService.createSession({
        id: sessionId,
        pollId: "different-poll-id",
      });

      // Create existing vote in different poll
      await databaseService.client.vote.create({
        data: {
          id: randomUUID(),
          pollId: "different-poll-id",
          sessionId: sessionId,
          optionId: "yes",
          votedAt: new Date(),
        },
      });

      // Vote in current poll (should resolve both session and vote conflicts)
      const response = await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "no" })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.vote.optionId).toBe("no");
      expect(response.body.data.session.pollId).toBe(testPollId);
      expect(response.headers["x-session-conflict"]).toBe("resolved");
    });

    it("should handle concurrent vote conflicts", async () => {
      const sessionId = randomUUID();

      // Submit initial vote
      await request(app)
        .post(`/api/polls/${testPollId}/vote`)
        .set("x-session-id", sessionId)
        .send({ optionId: "yes" })
        .expect(200);

      // Submit multiple conflicting votes concurrently
      const conflictPromises = [
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "no" }),
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "yes" }),
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "no" }),
      ];

      const responses = await Promise.all(conflictPromises);

      // All should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      // Final vote should be one of the submitted options
      const finalVote = await request(app)
        .get(`/api/polls/${testPollId}/my-vote`)
        .set("x-session-id", sessionId)
        .expect(200);

      expect(["yes", "no"]).toContain(finalVote.body.data.vote.optionId);
    });
  });

  describe("Error Handling Under Concurrency", () => {
    it("should handle rate limiting during concurrent requests", async () => {
      const sessionId = randomUUID();

      // Submit many requests rapidly to trigger rate limiting
      const rapidPromises = Array.from({ length: 20 }, () =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "yes" })
      );

      const responses = await Promise.allSettled(rapidPromises);

      // Some should succeed, some might be rate limited
      const successful = responses.filter(
        (r) => r.status === "fulfilled" && r.value.status === 200
      );
      const rateLimited = responses.filter(
        (r) => r.status === "fulfilled" && r.value.status === 429
      );

      expect(successful.length).toBeGreaterThan(0);
      // Rate limiting might not trigger in test environment
      expect(successful.length + rateLimited.length).toBe(20);
    });

    it("should handle database connection issues during concurrency", async () => {
      // This test would require mocking database failures
      // For now, we'll test that the system handles errors gracefully

      const sessionId = randomUUID();

      // Submit vote to non-existent poll
      const response = await request(app)
        .post("/api/polls/non-existent-poll/vote")
        .set("x-session-id", sessionId)
        .send({ optionId: "yes" });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain("not found");
    });

    it("should handle invalid vote options during concurrent submission", async () => {
      const sessionIds = Array.from({ length: 5 }, () => randomUUID());

      // Submit votes with invalid options
      const invalidPromises = sessionIds.map((sessionId) =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "invalid-option" })
      );

      const responses = await Promise.all(invalidPromises);

      // All should fail with same error
      responses.forEach((response) => {
        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.error.message).toBe("Invalid option ID");
      });
    });

    it("should handle malformed requests during high load", async () => {
      const sessionId = randomUUID();

      const malformedPromises = [
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({}), // Missing optionId
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: null }),
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "" }),
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send("invalid json"),
      ];

      const responses = await Promise.allSettled(malformedPromises);

      // All should fail gracefully
      responses.forEach((result) => {
        if (result.status === "fulfilled") {
          expect(result.value.status).toBeGreaterThanOrEqual(400);
          expect(result.value.body.success).toBe(false);
        }
      });
    });
  });

  describe("Performance and Scalability", () => {
    it("should maintain response times under concurrent load", async () => {
      const concurrentUsers = 30;
      const sessionIds = Array.from({ length: concurrentUsers }, () =>
        randomUUID()
      );

      const startTime = Date.now();

      const votePromises = sessionIds.map((sessionId) =>
        request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: "yes" })
      );

      const responses = await Promise.all(votePromises);

      const endTime = Date.now();
      const totalTime = endTime - startTime;
      const averageTime = totalTime / concurrentUsers;

      // All should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
      });

      // Average response time should be reasonable (under 1 second per request)
      expect(averageTime).toBeLessThan(1000);

      console.log(
        `Concurrent voting performance: ${concurrentUsers} votes in ${totalTime}ms (avg: ${averageTime.toFixed(
          2
        )}ms per vote)`
      );
    });

    it("should handle memory efficiently during concurrent operations", async () => {
      const initialMemory = process.memoryUsage();

      // Perform many concurrent operations
      const operations = Array.from({ length: 100 }, (_, index) => {
        const sessionId = randomUUID();
        return request(app)
          .post(`/api/polls/${testPollId}/vote`)
          .set("x-session-id", sessionId)
          .send({ optionId: index % 2 === 0 ? "yes" : "no" });
      });

      await Promise.all(operations);

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;

      // Memory increase should be reasonable (less than 50MB)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);

      console.log(
        `Memory usage: ${(memoryIncrease / 1024 / 1024).toFixed(2)}MB increase`
      );
    });
  });
});
