import { Request, Response, NextFunction } from "express";
import { databaseService } from "../services/database.service";
import { CustomError, asyncHandler } from "../middleware/errorHandler";
import { transformPollToResponse } from "../utils/transformers";
import {
  SubmitVoteRequest,
  VoteQueryParams,
  VoteIdParams,
} from "../schemas/vote.schemas";
import { PollIdParams } from "../schemas/poll.schemas";
import { randomUUID } from "crypto";

// Import WebSocket service for real-time broadcasting
let webSocketService: any = null;
try {
  // Dynamic import to avoid circular dependency issues
  const serverModule = require("../index");
  webSocketService = serverModule.webSocketService;
} catch (error) {
  console.warn("⚠️ WebSocket service not available for vote broadcasting");
}

export class VoteController {
  /**
   * Submit a vote for a poll
   * POST /api/polls/:id/vote
   */
  submitVote = asyncHandler(
    async (
      req: Request<PollIdParams, {}, SubmitVoteRequest>,
      res: Response,
      next: NextFunction
    ) => {
      const { id: pollId } = req.params;
      const { optionId } = req.body;

      // Generate or get session ID from request
      // In a real app, this would come from session middleware
      let sessionId = req.headers["x-session-id"] as string;
      if (!sessionId) {
        sessionId = randomUUID();
      }

      // Use database transaction for concurrent vote processing
      const result = await databaseService.transaction(async (tx) => {
        // Check if poll exists and is active
        const poll = await tx.poll.findUnique({
          where: { id: pollId },
        });

        if (!poll) {
          throw new CustomError("Poll not found", 404);
        }

        if (!poll.isActive) {
          throw new CustomError("Poll is not active", 400);
        }

        // Validate that the option exists in the poll
        const pollOptions = poll.options as any[];
        const validOption = pollOptions.find((opt) => opt.id === optionId);
        if (!validOption) {
          throw new CustomError("Invalid option ID", 400);
        }

        // Create or update session
        await tx.session.upsert({
          where: { id: sessionId },
          update: { lastSeen: new Date() },
          create: {
            id: sessionId,
            pollId: pollId,
          },
        });

        // Cast vote (upsert to handle vote changes)
        const vote = await tx.vote.upsert({
          where: {
            pollId_sessionId: {
              pollId: pollId,
              sessionId: sessionId,
            },
          },
          update: {
            optionId: optionId,
            votedAt: new Date(),
          },
          create: {
            pollId: pollId,
            sessionId: sessionId,
            optionId: optionId,
          },
        });

        return { vote, poll };
      });

      // Get updated vote counts and statistics
      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
        databaseService.getActiveSessionCount(pollId),
      ]);

      // Transform poll response with updated vote counts
      const pollResponse = transformPollToResponse(
        result.poll,
        voteCounts,
        totalVotes
      );

      // Broadcast vote update to WebSocket clients
      if (webSocketService) {
        try {
          await webSocketService.broadcastVoteUpdate(
            pollId,
            optionId,
            sessionId
          );
        } catch (error) {
          console.error("❌ Failed to broadcast vote update:", error);
          // Don't fail the request if WebSocket broadcast fails
        }
      }

      // Set session ID in response header for client to store
      res.setHeader("x-session-id", sessionId);

      res.status(200).json({
        success: true,
        data: {
          vote: {
            id: result.vote.id,
            pollId: result.vote.pollId,
            sessionId: result.vote.sessionId,
            optionId: result.vote.optionId,
            votedAt: result.vote.votedAt.toISOString(),
          },
          poll: pollResponse,
          totalVotes,
          activeParticipants: activeSessionCount,
        },
        message: "Vote submitted successfully",
      });
    }
  );

  /**
   * Get votes for a poll with aggregated results
   * GET /api/polls/:id/votes
   */
  getPollVotes = asyncHandler(
    async (
      req: Request<PollIdParams, {}, {}, VoteQueryParams>,
      res: Response,
      next: NextFunction
    ) => {
      const { id: pollId } = req.params;
      const { limit = 50, offset = 0 } = req.query;

      // Check if poll exists
      const poll = await databaseService.getPoll(pollId);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      // Get votes with pagination
      const votes = await databaseService.getVotesForPoll(pollId);
      const totalCount = votes.length;
      const paginatedVotes = votes.slice(offset, offset + limit);

      // Get aggregated statistics
      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
        databaseService.getActiveSessionCount(pollId),
      ]);

      // Transform poll response
      const pollResponse = transformPollToResponse(
        poll,
        voteCounts,
        totalVotes
      );

      res.json({
        success: true,
        data: {
          poll: pollResponse,
          votes: paginatedVotes.map((vote) => ({
            id: vote.id,
            pollId: vote.pollId,
            sessionId: vote.sessionId,
            optionId: vote.optionId,
            votedAt: vote.votedAt.toISOString(),
          })),
          statistics: {
            totalVotes,
            activeParticipants: activeSessionCount,
            voteCounts,
          },
        },
        pagination: {
          total: totalCount,
          limit,
          offset,
          hasMore: offset + limit < totalCount,
        },
      });
    }
  );

  /**
   * Get vote counts and percentages for a poll
   * GET /api/polls/:id/vote-counts
   */
  getVoteCounts = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id: pollId } = req.params;

      // Check if poll exists
      const poll = await databaseService.getPoll(pollId);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      // Get vote statistics
      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(pollId),
        databaseService.getTotalVotesForPoll(pollId),
        databaseService.getActiveSessionCount(pollId),
      ]);

      // Calculate percentages for each option
      const pollOptions = poll.options as any[];
      const optionsWithStats = pollOptions.map((option) => {
        const votes = voteCounts[option.id] || 0;
        const percentage = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;

        return {
          id: option.id,
          text: option.text,
          icon: option.icon,
          votes,
          percentage: Math.round(percentage * 100) / 100, // Round to 2 decimal places
        };
      });

      res.json({
        success: true,
        data: {
          pollId,
          title: poll.title,
          totalVotes,
          activeParticipants: activeSessionCount,
          options: optionsWithStats,
          lastUpdated: poll.updatedAt.toISOString(),
        },
      });
    }
  );

  /**
   * Get user's vote for a specific poll
   * GET /api/polls/:id/my-vote
   */
  getMyVote = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id: pollId } = req.params;
      const sessionId = req.headers["x-session-id"] as string;

      if (!sessionId) {
        return res.json({
          success: true,
          data: {
            hasVoted: false,
            vote: null,
          },
        });
      }

      // Check if poll exists
      const poll = await databaseService.getPoll(pollId);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      // Get user's vote
      const vote = await databaseService.client.vote.findUnique({
        where: {
          pollId_sessionId: {
            pollId: pollId,
            sessionId: sessionId,
          },
        },
      });

      if (!vote) {
        return res.json({
          success: true,
          data: {
            hasVoted: false,
            vote: null,
          },
        });
      }

      return res.json({
        success: true,
        data: {
          hasVoted: true,
          vote: {
            id: vote.id,
            pollId: vote.pollId,
            sessionId: vote.sessionId,
            optionId: vote.optionId,
            votedAt: vote.votedAt.toISOString(),
          },
        },
      });
    }
  );
}

export const voteController = new VoteController();
