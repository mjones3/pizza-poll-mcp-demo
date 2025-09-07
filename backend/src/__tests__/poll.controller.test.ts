import request from "supertest";
import { app } from "../index";
import { databaseService } from "../services/database.service";

// Mock the database service
jest.mock("../services/database.service");
const mockDatabaseService = databaseService as jest.Mocked<
  typeof databaseService
>;

describe("Poll Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /api/polls", () => {
    it("should create a new poll with valid data", async () => {
      const mockPoll = {
        id: "test-poll-id",
        title: "Favorite Pizza",
        description: "Choose your favorite pizza",
        options: [
          {
            id: "pepperoni",
            text: "Pepperoni",
            icon: "🍕",
            votes: 0,
            percentage: 0,
          },
          {
            id: "margherita",
            text: "Margherita",
            icon: "🍕",
            votes: 0,
            percentage: 0,
          },
        ],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDatabaseService.createPoll.mockResolvedValue(mockPoll);

      const response = await request(app)
        .post("/api/polls")
        .send({
          title: "Favorite Pizza",
          description: "Choose your favorite pizza",
          options: [
            { id: "pepperoni", text: "Pepperoni", icon: "🍕" },
            { id: "margherita", text: "Margherita", icon: "🍕" },
          ],
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Favorite Pizza");
      expect(response.body.data.options).toHaveLength(2);
    });

    it("should return 400 for invalid poll data", async () => {
      const response = await request(app)
        .post("/api/polls")
        .send({
          title: "", // Invalid: empty title
          options: [{ id: "pepperoni", text: "Pepperoni", icon: "🍕" }], // Invalid: only one option
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });

    it("should return 400 for duplicate option IDs", async () => {
      const response = await request(app)
        .post("/api/polls")
        .send({
          title: "Test Poll",
          options: [
            { id: "same-id", text: "Option 1", icon: "🍕" },
            { id: "same-id", text: "Option 2", icon: "🍕" }, // Duplicate ID
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toContain(
        "Option IDs must be unique"
      );
    });
  });

  describe("GET /api/polls", () => {
    it("should return all polls", async () => {
      const mockPolls = [
        {
          id: "poll-1",
          title: "Pizza Poll",
          description: "Choose pizza",
          options: [{ id: "option-1", text: "Pepperoni", icon: "🍕" }],
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      // Set up all the mocks that the controller will call
      mockDatabaseService.getAllPolls.mockResolvedValue(mockPolls);
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({});
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(0);

      const response = await request(app).get("/api/polls");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.pagination).toBeDefined();

      // Verify the mocks were called
      expect(mockDatabaseService.getAllPolls).toHaveBeenCalled();
    });
  });

  describe("GET /api/polls/:id", () => {
    it("should return a specific poll", async () => {
      const mockPollWithStats = {
        id: "poll-1",
        title: "Pizza Poll",
        description: "Choose pizza",
        options: [],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        voteCounts: {},
        totalVotes: 0,
        activeSessionCount: 2,
      };

      mockDatabaseService.getPollWithStats.mockResolvedValue(mockPollWithStats);

      const response = await request(app).get("/api/polls/poll-1");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.id).toBe("poll-1");
      expect(response.body.data.activeParticipants).toBe(2);
    });

    it("should return 404 for non-existent poll", async () => {
      mockDatabaseService.getPollWithStats.mockResolvedValue(null);

      const response = await request(app).get("/api/polls/non-existent");

      expect(response.status).toBe(404);
      expect(response.body.error.message).toContain("Poll not found");
    });
  });

  describe("PUT /api/polls/:id", () => {
    it("should update a poll", async () => {
      const existingPoll = {
        id: "poll-1",
        title: "Old Title",
        description: "Old description",
        options: [],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      const updatedPoll = {
        ...existingPoll,
        title: "New Title",
        description: "New description",
      };

      mockDatabaseService.getPoll.mockResolvedValue(existingPoll);
      mockDatabaseService.updatePoll.mockResolvedValue(updatedPoll);
      mockDatabaseService.getVoteCountsByOption.mockResolvedValue({});
      mockDatabaseService.getTotalVotesForPoll.mockResolvedValue(0);

      const response = await request(app).put("/api/polls/poll-1").send({
        title: "New Title",
        description: "New description",
      });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("New Title");
    });
  });

  describe("DELETE /api/polls/:id", () => {
    it("should delete a poll", async () => {
      const existingPoll = {
        id: "poll-1",
        title: "Poll to Delete",
        description: "This will be deleted",
        options: [],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockDatabaseService.getPoll.mockResolvedValue(existingPoll);
      mockDatabaseService.deletePoll.mockResolvedValue(existingPoll);

      const response = await request(app).delete("/api/polls/poll-1");

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain("Poll deleted successfully");
    });
  });
});
