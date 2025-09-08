import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";

describe("Session Management and Vote Conflict Resolution Integration", () => {
  const pollId = "pizza-poll-2024";
  let sessionId1: string;
  let sessionId2: string;

  beforeAll(async () => {
    await databaseService.initialize();

    // Create test poll
    try {
      await databaseService.createPoll({
        title: "Pizza Poll",
        description: "Vote on whether we should have pizza",
        options: [
          { id: "yes", text: "Yes", icon: "thumbs-up" },
          { id: "no", text: "No", icon: "thumbs-down" },
        ],
        isActive: true,
      });
    } catch (error) {
      // Poll might already exist, that's okay
    }
  });

  afterAll(async () => {
    await databaseService.cleanup();
  });

  describe("Session ID Generation and Management", () => {
    it("should generate session ID when not provided", async () => {
      const response = await request(app)
        .post(`/api/polls/${pollId}/vote`)
        .send({ optionId: "yes" })
        .expect(200);

      expect(response.headers["x-session-id"]).toBeDefined();
      expect(response.body.success).toBe(true);
      expect(response.body.data.session).toBeDefined();
      expect(response.body.data.session.id).toBe(
        response.headers["x-session-id"]
      );

      sessionId1 = response.headers["x-session-id"];
    });

    it("should use provided session ID", async () => {
      const testSessionId = "test-session-123";

      const response = await request(app)
        .post(`/api/polls/${pollId}/vote`)
        .set("x-session-id", testSessionId)
        .send({ optionId: "no" })
        .expect(200);

      expect(response.headers["x-session-id"]).toBe(testSessionId);
      expect(response.body.data.session.id).toBe(testSessionId);

      sessionId2 = testSessionId;
    });

    it("should get session information", async () => {
      const response = await request(app)
        .get(`/sessions/${sessionId1}`)
        .expect(200);

      expect(response.body.session).toBeDefined();
      expect(response.body.session.id).toBe(sessionId1);
      expect(response.body.session.pollId).toBe(pollId);
      expect(response.body.vote).toBeDefined();
      expect(response.body.vote.optionId).toBe("yes");
    });
  });

  describe("Vote Conflict Resolution", () => {
    it("should handle vote changes (conflict resolution)", async () => {
      // First vote
      const firstVote = await request(app)
        .post(`/api/polls/${pollId}/vote`)
        .set("x-session-id", sessionId1)
        .send({ optionId: "yes" })
        .expect(200);

      expect(firstVote.body.data.vote.optionId).toBe("yes");

      // Change vote (should trigger conflict resolution)
      const secondVote = await request(app)
        .post(`/api/polls/${pollId}/vote`)
        .set("x-session-id", sessionId1)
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

    it("should handle concurrent votes correctly", async () => {
      const concurrentSessionId = "concurrent-session-456";

      // Submit two votes concurrently
      const [vote1, vote2] = await Promise.all([
        request(app)
          .post(`/api/polls/${pollId}/vote`)
          .set("x-session-id", concurrentSessionId)
          .send({ optionId: "yes" }),
        request(app)
          .post(`/api/polls/${pollId}/vote`)
          .set("x-session-id", concurrentSessionId)
          .send({ optionId: "no" }),
      ]);

      // Both should succeed (one will overwrite the other)
      expect(vote1.status).toBe(200);
      expect(vote2.status).toBe(200);

      // Check final vote state
      const finalVote = await request(app)
        .get(`/api/polls/${pollId}/my-vote`)
        .set("x-session-id", concurrentSessionId)
        .expect(200);

      expect(finalVote.body.data.hasVoted).toBe(true);
      expect(["yes", "no"]).toContain(finalVote.body.data.vote.optionId);
    });
  });

  describe("Session Cleanup and Management", () => {
    it("should clean up inactive sessions", async () => {
      // Create a session
      await request(app)
        .post(`/api/polls/${pollId}/vote`)
        .set("x-session-id", "cleanup-test-session")
        .send({ optionId: "yes" })
        .expect(200);

      // Manually update the session to be old (simulate inactive session)
      await databaseService.client.session.update({
        where: { id: "cleanup-test-session" },
        data: { lastSeen: new Date(Date.now() - 2 * 60 * 60 * 1000) }, // 2 hours ago
      });

      // Trigger cleanup
      const cleanupResponse = await request(app)
        .post("/api/sessions/cleanup")
        .send({ timeoutMinutes: 60 }) // 1 hour timeout
        .expect(200);

      expect(
        cleanupResponse.body.cleanup.database.sessionsRemoved
      ).toBeGreaterThan(0);
    });

    it("should get session statistics", async () => {
      const response = await request(app)
        .get(`/api/sessions/stats?pollId=${pollId}`)
        .expect(200);

      expect(response.body.statistics).toBeDefined();
      expect(response.body.statistics.activeSessions).toBeGreaterThanOrEqual(0);
      expect(response.body.statistics.totalVotes).toBeGreaterThanOrEqual(0);
      expect(
        response.body.statistics.connectedParticipants
      ).toBeGreaterThanOrEqual(0);
    });

    it("should validate session correctly", async () => {
      // Test with valid session
      const validationResult = await databaseService.validateSession(
        sessionId1,
        pollId
      );
      expect(validationResult.isValid).toBe(true);
      expect(validationResult.session).toBeDefined();
      expect(validationResult.conflicts).toBeUndefined();

      // Test with non-existent session
      const invalidResult = await databaseService.validateSession(
        "non-existent-session",
        pollId
      );
      expect(invalidResult.isValid).toBe(false);
    });
  });

  describe("Session Conflict Detection", () => {
    it("should detect and resolve session poll conflicts", async () => {
      const conflictSessionId = "conflict-session-789";

      // Create session for a different poll first (simulate conflict)
      await databaseService.createSession({
        id: conflictSessionId,
        pollId: "different-poll-id",
      });

      // Now vote in the current poll (should resolve conflict)
      const response = await request(app)
        .post(`/api/polls/${pollId}/vote`)
        .set("x-session-id", conflictSessionId)
        .send({ optionId: "yes" })
        .expect(200);

      expect(response.headers["x-session-conflict"]).toBe("resolved");
      expect(response.body.data.session.pollId).toBe(pollId);
      expect(response.body.message).toContain("session conflict resolved");
    });

    it("should get session with vote information", async () => {
      const sessionWithVote = await databaseService.getSessionWithVote(
        sessionId1,
        pollId
      );

      expect(sessionWithVote.session).toBeDefined();
      expect(sessionWithVote.vote).toBeDefined();
      expect(sessionWithVote.hasConflicts).toBe(false);
      expect(sessionWithVote.session!.id).toBe(sessionId1);
      expect(sessionWithVote.vote!.sessionId).toBe(sessionId1);
    });
  });
});
