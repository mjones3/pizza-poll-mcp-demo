import { z } from "zod";

// Poll option schema
export const pollOptionSchema = z.object({
  id: z.string().min(1, "Option ID is required"),
  text: z
    .string()
    .min(1, "Option text is required")
    .max(200, "Option text too long"),
  icon: z.string().min(1, "Option icon is required"),
});

// Create poll request schema
export const createPollSchema = z.object({
  title: z.string().min(1, "Title is required").max(255, "Title too long"),
  description: z.string().max(1000, "Description too long").optional(),
  options: z
    .array(pollOptionSchema)
    .min(2, "At least 2 options are required")
    .max(10, "Maximum 10 options allowed"),
});

// Update poll request schema
export const updatePollSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(255, "Title too long")
    .optional(),
  description: z.string().max(1000, "Description too long").optional(),
  options: z
    .array(pollOptionSchema)
    .min(2, "At least 2 options are required")
    .max(10, "Maximum 10 options allowed")
    .optional(),
  isActive: z.boolean().optional(),
});

// Poll ID parameter schema
export const pollIdSchema = z.object({
  id: z.string().min(1, "Poll ID is required"),
});

// Query parameters for poll listing
export const pollQuerySchema = z.object({
  active: z
    .string()
    .optional()
    .transform((val) => (val === undefined ? undefined : val === "true")),
  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine((val) => val === undefined || (val > 0 && val <= 100), {
      message: "Limit must be between 1 and 100",
    }),
  offset: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .refine((val) => val === undefined || val >= 0, {
      message: "Offset must be non-negative",
    }),
});

// Vote request schema
export const voteRequestSchema = z.object({
  pollId: z.string().min(1, "Poll ID is required"),
  optionId: z.string().min(1, "Option ID is required"),
});

// Session validation schema
export const sessionIdSchema = z.object({
  sessionId: z
    .string()
    .min(1, "Session ID is required")
    .max(255, "Session ID too long"),
});

// WebSocket event schemas
export const joinPollEventSchema = z.object({
  pollId: z.string().min(1, "Poll ID is required"),
});

export const castVoteEventSchema = z.object({
  pollId: z.string().min(1, "Poll ID is required"),
  optionId: z.string().min(1, "Option ID is required"),
});

export const leavePollEventSchema = z.object({
  pollId: z.string().min(1, "Poll ID is required"),
});

export type CreatePollRequest = z.infer<typeof createPollSchema>;
export type UpdatePollRequest = z.infer<typeof updatePollSchema>;
export type PollIdParams = z.infer<typeof pollIdSchema>;
export type PollQueryParams = z.infer<typeof pollQuerySchema>;
export type VoteRequest = z.infer<typeof voteRequestSchema>;
export type SessionIdParams = z.infer<typeof sessionIdSchema>;
export type JoinPollEvent = z.infer<typeof joinPollEventSchema>;
export type CastVoteEvent = z.infer<typeof castVoteEventSchema>;
export type LeavePollEvent = z.infer<typeof leavePollEventSchema>;
