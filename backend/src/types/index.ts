// Poll types
export * from "./poll.types";

// Vote types
export * from "./vote.types";

// Session types
export * from "./session.types";

// Common types
export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: Date;
  };
}

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}

// Validation types
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

// WebSocket event types
export interface WebSocketEventData {
  event: string;
  data: any;
  timestamp: string;
}

// Error codes
export enum ErrorCodes {
  VALIDATION_ERROR = "VALIDATION_ERROR",
  NOT_FOUND = "NOT_FOUND",
  UNAUTHORIZED = "UNAUTHORIZED",
  FORBIDDEN = "FORBIDDEN",
  INTERNAL_ERROR = "INTERNAL_ERROR",
  DATABASE_ERROR = "DATABASE_ERROR",
  WEBSOCKET_ERROR = "WEBSOCKET_ERROR",
  POLL_INACTIVE = "POLL_INACTIVE",
  OPTION_NOT_FOUND = "OPTION_NOT_FOUND",
  SESSION_EXPIRED = "SESSION_EXPIRED",
}
