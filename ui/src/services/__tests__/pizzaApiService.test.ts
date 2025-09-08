/**
 * Unit tests for Pizza API Service
 */

import {
  describe,
  it,
  expect,
  beforeEach,
  afterEach,
  vi,
  type Mock,
} from "vitest";
import { pizzaApiService, type PizzaApiError } from "../pizzaApiService";

// Mock fetch globally
const mockFetch = vi.fn() as Mock;
(globalThis as any).fetch = mockFetch;

// Mock localStorage
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
Object.defineProperty(window, "localStorage", {
  value: mockLocalStorage,
});

// Mock console.log to avoid noise in tests
vi.spyOn(console, "log").mockImplementation(() => {});

describe("PizzaApiService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  afterEach(() => {
    pizzaApiService.clearSession();
  });

  describe("Session Management", () => {
    it("should create a new session when none exists", () => {
      // Create a new service instance to trigger session creation
      const newService = new (pizzaApiService.constructor as any)();
      expect(newService.getSessionId()).toBeTruthy();
      expect(newService.isSessionValid()).toBe(true);
    });

    it("should clear session correctly", () => {
      pizzaApiService.clearSession();
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith(
        "pizza-poll-session-id"
      );
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith(
        "pizza-poll-session-created-at"
      );
      expect(pizzaApiService.getSessionId()).toBeNull();
    });

    it("should provide session statistics", () => {
      const stats = pizzaApiService.getSessionStats();
      expect(stats).toHaveProperty("sessionId");
      expect(stats).toHaveProperty("isValid");
      expect(stats).toHaveProperty("age");
      expect(stats).toHaveProperty("expiresIn");
    });
  });

  describe("API Requests", () => {
    const mockSuccessResponse = {
      success: true,
      data: {
        id: "pizza-poll-2024",
        title: "Pizza Poll",
        options: [
          {
            id: "yes",
            text: "Yes",
            icon: "thumbs-up",
            votes: 5,
            percentage: 71.43,
          },
          {
            id: "no",
            text: "No",
            icon: "thumbs-down",
            votes: 2,
            percentage: 28.57,
          },
        ],
        totalVotes: 7,
        activeParticipants: 3,
        isActive: true,
        createdAt: "2024-01-01T00:00:00Z",
        updatedAt: "2024-01-01T12:00:00Z",
      },
    };

    beforeEach(() => {
      mockFetch.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Map(),
        json: () => Promise.resolve(mockSuccessResponse),
      });
    });

    describe("getPollData", () => {
      it("should fetch poll data successfully", async () => {
        const result = await pizzaApiService.getPollData();

        expect(mockFetch).toHaveBeenCalledWith(
          "http://localhost:3001/api/polls/pizza-poll-2024/vote-counts",
          expect.objectContaining({
            headers: expect.objectContaining({
              "Content-Type": "application/json",
              "x-session-id": expect.any(String),
            }),
          })
        );
        expect(result).toEqual(mockSuccessResponse);
      });

      it("should not retry on client errors", async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 404,
          headers: new Map(),
          json: () => Promise.resolve({ message: "Poll not found" }),
        });

        await expect(pizzaApiService.getPollData()).rejects.toMatchObject({
          success: false,
          error: {
            statusCode: 404,
            message: "Pizza poll not found. Please refresh the page.",
          },
        });
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });
    });

    describe("submitVote", () => {
      const mockVoteResponse = {
        success: true,
        data: {
          vote: {
            id: "vote-123",
            pollId: "pizza-poll-2024",
            sessionId: "session-123",
            optionId: "yes",
            votedAt: "2024-01-01T12:00:00Z",
          },
          poll: mockSuccessResponse.data,
          totalVotes: 8,
          activeParticipants: 3,
          session: {
            id: "session-123",
            pollId: "pizza-poll-2024",
            connectedAt: "2024-01-01T11:00:00Z",
            lastSeen: "2024-01-01T12:00:00Z",
          },
        },
        message: "Vote submitted successfully",
      };

      beforeEach(() => {
        mockFetch.mockResolvedValue({
          ok: true,
          status: 200,
          headers: new Map(),
          json: () => Promise.resolve(mockVoteResponse),
        });
      });

      it("should submit vote successfully", async () => {
        const result = await pizzaApiService.submitVote("yes");

        expect(mockFetch).toHaveBeenCalledWith(
          "http://localhost:3001/api/polls/pizza-poll-2024/vote",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ optionId: "yes" }),
            headers: expect.objectContaining({
              "Content-Type": "application/json",
              "x-session-id": expect.any(String),
            }),
          })
        );
        expect(result).toEqual(mockVoteResponse);
      });

      it("should handle rate limiting with retry-after header", async () => {
        mockFetch.mockResolvedValue({
          ok: false,
          status: 429,
          headers: new Map([["retry-after", "30"]]),
          json: () => Promise.resolve({ message: "Rate limited" }),
        });

        await expect(pizzaApiService.submitVote("yes")).rejects.toMatchObject({
          success: false,
          error: {
            statusCode: 429,
            retryAfter: 30,
            message:
              "Too many requests. Please wait 30 seconds before trying again.",
          },
        });
      });
    });

    describe("getMyVote", () => {
      const mockMyVoteResponse = {
        success: true,
        data: {
          hasVoted: true,
          vote: {
            id: "vote-123",
            pollId: "pizza-poll-2024",
            sessionId: "session-123",
            optionId: "yes" as const,
            votedAt: "2024-01-01T12:00:00Z",
          },
        },
      };

      it("should get user vote successfully", async () => {
        mockFetch.mockResolvedValue({
          ok: true,
          status: 200,
          headers: new Map(),
          json: () => Promise.resolve(mockMyVoteResponse),
        });

        const result = await pizzaApiService.getMyVote();

        expect(mockFetch).toHaveBeenCalledWith(
          "http://localhost:3001/api/polls/pizza-poll-2024/my-vote",
          expect.objectContaining({
            headers: expect.objectContaining({
              "x-session-id": expect.any(String),
            }),
          })
        );
        expect(result).toEqual(mockMyVoteResponse);
      });
    });

    describe("validateSession", () => {
      it("should return invalid when no session exists", async () => {
        pizzaApiService.clearSession();

        const result = await pizzaApiService.validateSession();
        expect(result.success).toBe(true);
        expect(result.data.isValid).toBe(false);
        expect(result.data.sessionId).toBe("");
      });
    });
  });

  describe("Error Handling", () => {
    it("should handle network errors", async () => {
      mockFetch.mockRejectedValue(new TypeError("Failed to fetch"));

      await expect(pizzaApiService.getPollData()).rejects.toMatchObject({
        success: false,
        error: {
          message:
            "Unable to connect to pizza poll server. Please check your internet connection.",
          statusCode: 0,
        },
      });
    });

    it("should enhance error messages based on status codes", async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 503,
        headers: new Map(),
        json: () => Promise.resolve({ message: "Generic error" }),
      });

      await expect(pizzaApiService.getPollData()).rejects.toMatchObject({
        success: false,
        error: {
          statusCode: 503,
          message:
            "Pizza poll service temporarily unavailable. Please try again.",
        },
      });
    });
  });
});
