import { z } from "zod";

// Session creation schema
export const createSessionSchema = z.object({
  pollId: z.string().min(1, "Poll ID is required"),
  sessionId: z
    .string()
    .min(1, "Session ID is required")
    .max(255, "Session ID too long"),
});

// Session update schema
export const updateSessionSchema = z.object({
  lastSeen: z.date().optional(),
});

// Session query parameters schema
export const sessionQuerySchema = z.object({
  pollId: z.string().min(1, "Poll ID is required").optional(),
  active: z
    .string()
    .optional()
    .transform((val) => val === "true"),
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

// Session ID parameter schema
export const sessionIdParamSchema = z.object({
  id: z.string().min(1, "Session ID is required"),
});

export type CreateSessionRequest = z.infer<typeof createSessionSchema>;
export type UpdateSessionRequest = z.infer<typeof updateSessionSchema>;
export type SessionQueryParams = z.infer<typeof sessionQuerySchema>;
export type SessionIdParamType = z.infer<typeof sessionIdParamSchema>;
