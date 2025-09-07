import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

export class CustomError extends Error implements AppError {
  statusCode: number;
  isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;

    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (
  error: AppError | ZodError | Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let statusCode = 500;
  let message = "Internal Server Error";
  let details: any = undefined;
  let errorType = "UNKNOWN_ERROR";

  // Handle Zod validation errors
  if (error instanceof ZodError) {
    statusCode = 400;
    message = "Validation Error";
    errorType = "VALIDATION_ERROR";
    details = error.errors.map((err) => ({
      field: err.path.join("."),
      message: err.message,
    }));
  }
  // Handle custom app errors
  else if (error instanceof CustomError) {
    statusCode = error.statusCode;
    message = error.message;
    errorType = "CUSTOM_ERROR";
  }
  // Handle known operational errors
  else if ("statusCode" in error && error.statusCode) {
    statusCode = error.statusCode;
    message = error.message;
    errorType = "OPERATIONAL_ERROR";
  }
  // Handle database errors
  else if (
    error.message.includes("Prisma") ||
    error.message.includes("database")
  ) {
    statusCode = 500;
    message =
      process.env.NODE_ENV === "production"
        ? "Database error occurred"
        : error.message;
    errorType = "DATABASE_ERROR";
  }
  // Handle network/connection errors
  else if (
    error.message.includes("ECONNREFUSED") ||
    error.message.includes("timeout")
  ) {
    statusCode = 503;
    message = "Service temporarily unavailable";
    errorType = "CONNECTION_ERROR";
  }
  // Handle unexpected errors
  else {
    console.error("Unexpected error:", error);
    message =
      process.env.NODE_ENV === "production"
        ? "Something went wrong"
        : error.message;
    errorType = "INTERNAL_ERROR";
  }

  // Enhanced error logging with context
  const errorContext = {
    type: errorType,
    statusCode,
    method: req.method,
    url: req.originalUrl,
    userAgent: req.get("User-Agent"),
    ip: req.ip,
    body: req.method !== "GET" ? req.body : undefined,
    query: req.query,
    params: req.params,
    timestamp: new Date().toISOString(),
  };

  // Import and use error logging service
  import("../services/error-logging.service").then(
    ({ errorLoggingService }) => {
      errorLoggingService.logApiError(
        message,
        error,
        req.originalUrl,
        req.method,
        statusCode,
        req.get("X-Request-ID") || undefined
      );
    }
  );

  // Log error details in development
  if (process.env.NODE_ENV !== "production") {
    console.error(`Error ${statusCode}: ${message}`, {
      error: error.stack,
      context: errorContext,
    });
  }

  // Send structured error response
  const errorResponse = {
    success: false,
    error: {
      message,
      statusCode,
      type: errorType,
      timestamp: new Date().toISOString(),
      ...(details && { details }),
      ...(process.env.NODE_ENV !== "production" && {
        stack: error.stack,
        context: errorContext,
      }),
    },
  };

  res.status(statusCode).json(errorResponse);
};

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      message: `Route ${req.originalUrl} not found`,
      statusCode: 404,
    },
  });
};

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
