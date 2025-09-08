import { describe, it, expect, beforeEach, vi } from "vitest";
import { apiService } from "../apiService";

// Mock fetch globally
globalThis.fetch = vi.fn();

describe("ApiService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Clear localStorage
    localStorage.clear();
  });

  describe("submitVote", () => {
    it("should submit a vote successfully", async () => {
      const mockResponse = {
        success: true,
        data: {
          vote: {
            id: "test-vote-id",
            pollId: "pizza-poll-2024",
            sessionId: "test-session-id",
            optionId: "yes",
            votedAt: "2024-01-01T00:00:00.000Z",
          },
          poll: {
            id: "pizza-poll-2024",
            title: "Pizza Poll",
            options: [
              {
                id: "yes",
                text: "Yes",
                icon: "thumbs-up",
                votes: 1,
                percentage: 100,
              },
              {
                id: "no",
                text: "No",
                icon: "thumbs-down",
                votes: 0,
                percentage: 0,
              },
            ],
            totalVotes: 1,
            isActive: true,
          },
          totalVotes: 1,
          activeParticipants: 1,
        },
        message: "Vote submitted successfully",
      };

      (fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
        headers: {
          get: (name: string) =>
            name === "x-session-id" ? "new-session-id" : null,
        },
      });

      const result = await apiService.submitVote("yes");

      expect(fetch).toHaveBeenCalledWith(
        "http://localhost:3001/api/polls/pizza-poll-2024/vote",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({ optionId: "yes" }),
        })
      );

      expect(result).toEqual(mockResponse);
    });

    it("should handle API errors", async () => {
      const mockErrorResponse = {
        message: "Poll not found",
        code: "POLL_NOT_FOUND",
      };

      (fetch as any).mockResolvedValueOnce({
        ok: false,
        status: 404,
        json: async () => mockErrorResponse,
        headers: {
          get: () => null,
        },
      });

      await expect(apiService.submitVote("yes")).rejects.toEqual({
        success: false,
        error: {
          message: "Poll not found",
          code: "POLL_NOT_FOUND",
          statusCode: 404,
        },
      });
    });

    it("should handle network errors", async () => {
      (fetch as any).mockRejectedValueOnce(new Error("Network error"));

      await expect(apiService.submitVote("yes")).rejects.toEqual({
        success: false,
        error: {
          message: "Network error. Please check your connection and try again.",
          statusCode: 0,
        },
      });
    });
  });

  describe("getPollData", () => {
    it("should fetch poll data successfully", async () => {
      const mockResponse = {
        success: true,
        data: {
          pollId: "pizza-poll-2024",
          title: "Pizza Poll",
          totalVotes: 2,
          activeParticipants: 1,
          options: [
            {
              id: "yes",
              text: "Yes",
              icon: "thumbs-up",
              votes: 1,
              percentage: 50,
            },
            {
              id: "no",
              text: "No",
              icon: "thumbs-down",
              votes: 1,
              percentage: 50,
            },
          ],
          lastUpdated: "2024-01-01T00:00:00.000Z",
        },
      };

      (fetch as any).mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
        headers: {
          get: () => null,
        },
      });

      const result = await apiService.getPollData();

      expect(fetch).toHaveBeenCalledWith(
        "http://localhost:3001/api/polls/pizza-poll-2024/vote-counts",
        expect.objectContaining({
          headers: expect.objectContaining({
            "Content-Type": "application/json",
          }),
        })
      );

      expect(result).toEqual(mockResponse);
    });
  });
});
