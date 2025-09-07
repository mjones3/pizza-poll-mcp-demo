import { z } from "zod";

// Vote submission schema (for request body)
export const submitVoteSchema = z.object({
  optionId: z
    .string({ required_error: "Option ID is required" })
    .min(1, "Option ID is required"),
});

// Vote query parameters schema
export const voteQuerySchema = z.object({
  pollId: z.string().min(1, "Poll ID is required").optional(),
  sessionId: z.string().min(1, "Session ID is required").optional(),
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

// Vote ID parameter schema
export const voteIdSchema = z.object({
  id: z.string().min(1, "Vote ID is required"),
});

export type SubmitVoteRequest = z.infer<typeof submitVoteSchema>;
export type VoteQueryParams = z.infer<typeof voteQuerySchema>;
export type VoteIdParams = z.infer<typeof voteIdSchema>;
