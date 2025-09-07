interface ErrorLogEntry {
  id: string;
  timestamp: Date;
  level: "error" | "warn" | "info" | "debug";
  message: string;
  error?: Error;
  context?: Record<string, any>;
  stack?: string;
  userId?: string;
  sessionId?: string;
  requestId?: string;
  endpoint?: string;
  method?: string;
  userAgent?: string;
  ip?: string;
}

interface ErrorStats {
  total: number;
  byLevel: Record<string, number>;
  byType: Record<string, number>;
  recent: ErrorLogEntry[];
}

class ErrorLoggingService {
  private errorLogs: ErrorLogEntry[] = [];
  private maxLogSize: number = 1000;
  private logRetentionHours: number = 24;

  /**
   * Log an error with context
   */
  logError(
    message: string,
    error?: Error,
    context?: Record<string, any>,
    level: "error" | "warn" | "info" | "debug" = "error"
  ): void {
    const logEntry: ErrorLogEntry = {
      id: this.generateId(),
      timestamp: new Date(),
      level,
      message,
      error,
      context,
      stack: error?.stack,
      ...context,
    };

    // Add to in-memory log
    this.errorLogs.push(logEntry);

    // Maintain log size
    if (this.errorLogs.length > this.maxLogSize) {
      this.errorLogs.shift();
    }

    // Console logging with appropriate level
    this.consoleLog(logEntry);

    // In production, you might want to send to external logging service
    if (process.env.NODE_ENV === "production" && level === "error") {
      this.sendToExternalLoggingService(logEntry);
    }

    // Clean up old logs periodically
    this.cleanupOldLogs();
  }

  /**
   * Log WebSocket specific errors
   */
  logWebSocketError(
    message: string,
    error?: Error,
    socketId?: string,
    sessionId?: string,
    pollId?: string
  ): void {
    this.logError(message, error, {
      type: "WEBSOCKET_ERROR",
      socketId,
      sessionId,
      pollId,
    });
  }

  /**
   * Log database errors
   */
  logDatabaseError(
    message: string,
    error?: Error,
    query?: string,
    params?: any[]
  ): void {
    this.logError(message, error, {
      type: "DATABASE_ERROR",
      query,
      params,
    });
  }

  /**
   * Log API errors
   */
  logApiError(
    message: string,
    error?: Error,
    endpoint?: string,
    method?: string,
    statusCode?: number,
    requestId?: string
  ): void {
    this.logError(message, error, {
      type: "API_ERROR",
      endpoint,
      method,
      statusCode,
      requestId,
    });
  }

  /**
   * Log voting errors
   */
  logVotingError(
    message: string,
    error?: Error,
    pollId?: string,
    sessionId?: string,
    optionId?: string
  ): void {
    this.logError(message, error, {
      type: "VOTING_ERROR",
      pollId,
      sessionId,
      optionId,
    });
  }

  /**
   * Get error statistics
   */
  getErrorStats(): ErrorStats {
    const byLevel: Record<string, number> = {};
    const byType: Record<string, number> = {};

    this.errorLogs.forEach((log) => {
      byLevel[log.level] = (byLevel[log.level] || 0) + 1;

      const type = log.context?.type || "UNKNOWN";
      byType[type] = (byType[type] || 0) + 1;
    });

    return {
      total: this.errorLogs.length,
      byLevel,
      byType,
      recent: this.errorLogs.slice(-10),
    };
  }

  /**
   * Get recent errors
   */
  getRecentErrors(limit: number = 50): ErrorLogEntry[] {
    return this.errorLogs.slice(-limit);
  }

  /**
   * Get errors by type
   */
  getErrorsByType(type: string, limit: number = 50): ErrorLogEntry[] {
    return this.errorLogs
      .filter((log) => log.context?.type === type)
      .slice(-limit);
  }

  /**
   * Get errors by level
   */
  getErrorsByLevel(level: string, limit: number = 50): ErrorLogEntry[] {
    return this.errorLogs.filter((log) => log.level === level).slice(-limit);
  }

  /**
   * Clear all logs
   */
  clearLogs(): void {
    this.errorLogs = [];
  }

  /**
   * Export logs for analysis
   */
  exportLogs(): string {
    return JSON.stringify(this.errorLogs, null, 2);
  }

  /**
   * Check if there are critical errors in the last hour
   */
  hasCriticalErrors(hours: number = 1): boolean {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

    return this.errorLogs.some(
      (log) => log.timestamp > cutoff && log.context?.type?.includes("CRITICAL")
    );
  }

  /**
   * Get error rate (errors per minute)
   */
  getErrorRate(minutes: number = 60): number {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    const recentErrors = this.errorLogs.filter(
      (log) => log.timestamp > cutoff && log.level === "error"
    );

    return recentErrors.length / minutes;
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private consoleLog(logEntry: ErrorLogEntry): void {
    const timestamp = logEntry.timestamp.toISOString();
    const prefix = `[${timestamp}] [${logEntry.level.toUpperCase()}]`;

    switch (logEntry.level) {
      case "error":
        console.error(`${prefix} ${logEntry.message}`, {
          error: logEntry.error,
          context: logEntry.context,
          stack: logEntry.stack,
        });
        break;
      case "warn":
        console.warn(`${prefix} ${logEntry.message}`, {
          context: logEntry.context,
        });
        break;
      case "info":
        console.info(`${prefix} ${logEntry.message}`, {
          context: logEntry.context,
        });
        break;
      case "debug":
        if (process.env.NODE_ENV === "development") {
          console.debug(`${prefix} ${logEntry.message}`, {
            context: logEntry.context,
          });
        }
        break;
    }
  }

  private cleanupOldLogs(): void {
    const cutoff = new Date(
      Date.now() - this.logRetentionHours * 60 * 60 * 1000
    );
    this.errorLogs = this.errorLogs.filter((log) => log.timestamp > cutoff);
  }

  private sendToExternalLoggingService(logEntry: ErrorLogEntry): void {
    // In a real application, you would send this to a service like:
    // - Winston with external transports
    // - Sentry
    // - LogRocket
    // - Datadog
    // - Custom logging endpoint

    // Example implementation for a custom logging endpoint:
    try {
      // Only send critical errors to external service to avoid spam
      if (logEntry.level === "error" && process.env.LOGGING_ENDPOINT) {
        fetch(process.env.LOGGING_ENDPOINT, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.LOGGING_API_KEY || ""}`,
          },
          body: JSON.stringify({
            ...logEntry,
            service: "pizza-polling-backend",
            environment: process.env.NODE_ENV || "development",
            version: process.env.npm_package_version || "1.0.0",
          }),
        }).catch((err) => {
          console.error("Failed to send log to external service:", err);
        });
      }
    } catch (error) {
      console.error("Error sending log to external service:", error);
    }
  }

  /**
   * Create error report for client-side error reporting
   */
  public createErrorReport(
    error: Error,
    context?: Record<string, any>
  ): {
    id: string;
    timestamp: string;
    message: string;
    stack?: string;
    context?: Record<string, any>;
    severity: "low" | "medium" | "high" | "critical";
  } {
    const severity = this.determineSeverity(error, context);

    return {
      id: this.generateId(),
      timestamp: new Date().toISOString(),
      message: error.message,
      stack: error.stack,
      context,
      severity,
    };
  }

  /**
   * Determine error severity based on error type and context
   */
  private determineSeverity(
    error: Error,
    context?: Record<string, any>
  ): "low" | "medium" | "high" | "critical" {
    const errorMessage = error.message.toLowerCase();
    const errorType = context?.type?.toLowerCase() || "";

    // Critical errors - system is unusable
    if (
      errorMessage.includes("database connection") ||
      errorMessage.includes("redis connection") ||
      errorType.includes("critical") ||
      errorMessage.includes("out of memory")
    ) {
      return "critical";
    }

    // High errors - major functionality is broken
    if (
      errorMessage.includes("websocket") ||
      errorMessage.includes("vote") ||
      errorMessage.includes("poll") ||
      errorType.includes("websocket") ||
      errorType.includes("voting")
    ) {
      return "high";
    }

    // Medium errors - some functionality is impaired
    if (
      errorMessage.includes("validation") ||
      errorMessage.includes("authentication") ||
      errorMessage.includes("authorization") ||
      errorType.includes("api")
    ) {
      return "medium";
    }

    // Low errors - minor issues
    return "low";
  }

  /**
   * Get error trends and patterns
   */
  public getErrorTrends(hours: number = 24): {
    totalErrors: number;
    errorsByHour: Record<string, number>;
    topErrorTypes: Array<{ type: string; count: number }>;
    errorRate: number;
    criticalErrors: number;
  } {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
    const recentErrors = this.errorLogs.filter((log) => log.timestamp > cutoff);

    // Group errors by hour
    const errorsByHour: Record<string, number> = {};
    const errorTypeCounts: Record<string, number> = {};

    recentErrors.forEach((log) => {
      const hour = log.timestamp.toISOString().slice(0, 13); // YYYY-MM-DDTHH
      errorsByHour[hour] = (errorsByHour[hour] || 0) + 1;

      const type = log.context?.type || "UNKNOWN";
      errorTypeCounts[type] = (errorTypeCounts[type] || 0) + 1;
    });

    // Get top error types
    const topErrorTypes = Object.entries(errorTypeCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([type, count]) => ({ type, count }));

    // Calculate error rate (errors per hour)
    const errorRate = recentErrors.length / hours;

    // Count critical errors
    const criticalErrors = recentErrors.filter(
      (log) =>
        this.determineSeverity(
          log.error || new Error(log.message),
          log.context
        ) === "critical"
    ).length;

    return {
      totalErrors: recentErrors.length,
      errorsByHour,
      topErrorTypes,
      errorRate,
      criticalErrors,
    };
  }
}

// Export singleton instance
export const errorLoggingService = new ErrorLoggingService();
