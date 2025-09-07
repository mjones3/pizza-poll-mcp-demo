import { Request, Response, NextFunction } from "express";
import { databaseService } from "../services/database.service";
import { CustomError, asyncHandler } from "../middleware/errorHandler";
import { transformPollToResponse } from "../utils/transformers";
import {
  CreatePollRequest,
  UpdatePollRequest,
  PollIdParams,
  PollQueryParams,
} from "../schemas/poll.schemas";

export class PollController {
  /**
   * Create a new poll
   * POST /api/polls
   */
  createPoll = asyncHandler(
    async (
      req: Request<{}, {}, CreatePollRequest>,
      res: Response,
      next: NextFunction
    ) => {
      const { title, description, options } = req.body;

      // Validate that option IDs are unique
      const optionIds = options.map((opt) => opt.id);
      const uniqueIds = new Set(optionIds);
      if (optionIds.length !== uniqueIds.size) {
        throw new CustomError("Option IDs must be unique", 400);
      }

      // Create poll in database
      const poll = await databaseService.createPoll({
        title,
        description,
        options: options.map((opt) => ({
          ...opt,
          votes: 0,
          percentage: 0,
        })),
        isActive: true,
      });

      const pollResponse = transformPollToResponse(poll, {}, 0);

      res.status(201).json({
        success: true,
        data: pollResponse,
        message: "Poll created successfully",
      });
    }
  );

  /**
   * Get all polls
   * GET /api/polls
   */
  getAllPolls = asyncHandler(
    async (
      req: Request<{}, {}, {}, PollQueryParams>,
      res: Response,
      next: NextFunction
    ) => {
      const { active, limit = 50, offset = 0 } = req.query;

      // Get polls from database
      let polls = await databaseService.getAllPolls();

      // Filter by active status if specified
      if (active !== undefined) {
        polls = polls.filter((poll) => poll.isActive === active);
      }

      // Apply pagination
      const totalCount = polls.length;
      const paginatedPolls = polls.slice(offset, offset + limit);

      // Transform polls with vote counts
      const pollsWithStats = await Promise.all(
        paginatedPolls.map(async (poll) => {
          const [voteCounts, totalVotes] = await Promise.all([
            databaseService.getVoteCountsByOption(poll.id),
            databaseService.getTotalVotesForPoll(poll.id),
          ]);

          return transformPollToResponse(poll, voteCounts, totalVotes);
        })
      );

      res.json({
        success: true,
        data: pollsWithStats,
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
   * Get a specific poll by ID
   * GET /api/polls/:id
   */
  getPoll = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id } = req.params;

      const pollWithStats = await databaseService.getPollWithStats(id);

      if (!pollWithStats) {
        throw new CustomError("Poll not found", 404);
      }

      const { voteCounts, totalVotes, activeSessionCount, ...poll } =
        pollWithStats;
      const pollResponse = transformPollToResponse(
        poll,
        voteCounts,
        totalVotes
      );

      res.json({
        success: true,
        data: {
          ...pollResponse,
          activeParticipants: activeSessionCount,
        },
      });
    }
  );

  /**
   * Update a poll
   * PUT /api/polls/:id
   */
  updatePoll = asyncHandler(
    async (
      req: Request<PollIdParams, {}, UpdatePollRequest>,
      res: Response,
      next: NextFunction
    ) => {
      const { id } = req.params;
      const { title, description, options, isActive } = req.body;

      // Check if poll exists
      const existingPoll = await databaseService.getPoll(id);
      if (!existingPoll) {
        throw new CustomError("Poll not found", 404);
      }

      // Validate option IDs are unique if options are being updated
      if (options) {
        const optionIds = options.map((opt) => opt.id);
        const uniqueIds = new Set(optionIds);
        if (optionIds.length !== uniqueIds.size) {
          throw new CustomError("Option IDs must be unique", 400);
        }

        // If updating options, preserve existing vote counts
        const existingVoteCounts = await databaseService.getVoteCountsByOption(
          id
        );
        const updatedOptions = options.map((opt) => ({
          ...opt,
          votes: existingVoteCounts[opt.id] || 0,
          percentage: 0, // Will be recalculated
        }));

        // Update poll with new options
        const updatedPoll = await databaseService.updatePoll(id, {
          title,
          description,
          options: updatedOptions,
          isActive,
        });

        const totalVotes = await databaseService.getTotalVotesForPoll(id);
        const pollResponse = transformPollToResponse(
          updatedPoll,
          existingVoteCounts,
          totalVotes
        );

        res.json({
          success: true,
          data: pollResponse,
          message: "Poll updated successfully",
        });
      } else {
        // Update poll without changing options
        const updatedPoll = await databaseService.updatePoll(id, {
          title,
          description,
          isActive,
        });

        const [voteCounts, totalVotes] = await Promise.all([
          databaseService.getVoteCountsByOption(id),
          databaseService.getTotalVotesForPoll(id),
        ]);

        const pollResponse = transformPollToResponse(
          updatedPoll,
          voteCounts,
          totalVotes
        );

        res.json({
          success: true,
          data: pollResponse,
          message: "Poll updated successfully",
        });
      }
    }
  );

  /**
   * Delete a poll
   * DELETE /api/polls/:id
   */
  deletePoll = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id } = req.params;

      // Check if poll exists
      const existingPoll = await databaseService.getPoll(id);
      if (!existingPoll) {
        throw new CustomError("Poll not found", 404);
      }

      // Delete poll (cascade will handle votes and sessions)
      await databaseService.deletePoll(id);

      res.json({
        success: true,
        message: "Poll deleted successfully",
      });
    }
  );

  /**
   * Get poll results
   * GET /api/polls/:id/results
   */
  getPollResults = asyncHandler(
    async (req: Request<PollIdParams>, res: Response, next: NextFunction) => {
      const { id } = req.params;

      const poll = await databaseService.getPoll(id);
      if (!poll) {
        throw new CustomError("Poll not found", 404);
      }

      const [voteCounts, totalVotes, activeSessionCount] = await Promise.all([
        databaseService.getVoteCountsByOption(id),
        databaseService.getTotalVotesForPoll(id),
        databaseService.getActiveSessionCount(id),
      ]);

      const pollResponse = transformPollToResponse(
        poll,
        voteCounts,
        totalVotes
      );

      res.json({
        success: true,
        data: {
          pollId: id,
          title: poll.title,
          totalVotes,
          activeParticipants: activeSessionCount,
          options: pollResponse.options,
          lastUpdated: poll.updatedAt.toISOString(),
        },
      });
    }
  );
}

export const pollController = new PollController();
