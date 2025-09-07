import { writeFileSync, appendFileSync, existsSync, mkdirSync } from "fs";
import { join } from "path";

interface LogEntry {
  timestamp: string;
  level: "debug" | "info" | "warn" | "error" | "fatal";
  message: string;
  service: string;
  environment: string;
  version: string;
  requestId?: string;
  sessionId?: string;
  userId?: string;
  pollId?: string;
  socketId?: string;
  duration?: number;
  statusCode?: number;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
  metadata?: Record<string, any>;
}

interface LogConfig {
  logLevel: "debug" | "info" | "warn" | "error" | "fatal";
  logToFile: boolean;
  logToConsole: boolean;
  logDirectory: string;
  maxFileSize: number; // in bytes
  maxFiles: number;
  enableStructuredLogging: boolean;
}

class StructuredLoggingService {
  private config: LogConfig;
  private logLevels = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
    fatal: 4,
  };

  constructor() {
    this.config = {
      logLevel: (process.env.LOG_LEVEL as any) || "info",
      logToFile: process.env.LOG_TO_FILE === "true",
      logToConsole: process.env.LOG_TO_CONSOLE !== "false",
      logDirectory: process.env.LOG_DIRECTORY || "./logs",
      maxFileSize: parseInt(process.env.LOG_MAX_FILE_SIZE || "10485760"), // 10MB
      maxFiles: parseInt(process.env.LOG_MAX_FILES || "5"),
      enableStructuredLogging: process.env.STRUCTURED_LOGGING !== "false",
    };

    this.ensureLogDirectory();
  }

  /**
   * Log a debug message
   */
  debug(
    message: string,
    metadata?: Record<string, any>,
    context?: {
      requestId?: string;
      sessionId?: string;
      userId?: string;
      pollId?: string;
      socketId?: string;
    }
  ): void {
    this.log("debug", message, metadata, context);
  }

  /**
   * Log an info message
   */
  info(
    message: string,
    metadata?: Record<string, any>,
    context?: {
      requestId?: string;
      sessionId?: string;
      userId?: string;
      pollId?: string;
      socketId?: string;
    }
  ): void {
    this.log("info", message, metadata, context);
  }

  /**
   * Log a warning message
   */
  warn(
    message: string,
    metadata?: Record<string, any>,
    context?: {
      requestId?: string;
      sessionId?: string;
      userId?: string;
      pollId?: string;
      socketId?: string;
    }
  ): void {
    this.log("warn", message, metadata, context);
  }

  /**
   * Log an error message
   */
  error(
    message: string,
    error?: Error,
    metadata?: Record<string, any>,
    context?: {
      requestId?: string;
      sessionId?: string;
      userId?: string;
      pollId?: string;
      socketId?: string;
    }
  ): void {
    const errorMetadata = error
      ? {
          error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
          },
          ...metadata,
        }
      : metadata;

    this.log("error", message, errorMetadata, context);
  }

  /**
   * Log a fatal error message
   */
  fatal(
    message: string,
    error?: Error,
    metadata?: Record<string, any>,
    context?: {
      requestId?: string;
      sessionId?: string;
      userId?: string;
      pollId?: string;
      socketId?: string;
    }
  ): void {
    const errorMetadata = error
      ? {
          error: {
            name: error.name,
            message: error.message,
            stack: error.stack,
          },
          ...metadata,
        }
      : metadata;

    this.log("fatal", message, errorMetadata, context);
  }

  /**
   * Log API request/response
   */
  logApiRequest(
    method: string,
    path: string,
    statusCode: number,
    duration: number,
    requestId?: string,
    metadata?: Record<string, any>
  ): void {
    const level =
      statusCode >= 500 ? "error" : statusCode >= 400 ? "warn" : "info";

    this.log(
      level,
      `${method} ${path} ${statusCode}`,
      {
        type: "api_request",
        method,
        path,
        statusCode,
        duration,
        ...metadata,
      },
      { requestId }
    );
  }

  /**
   * Log WebSocket events
   */
  logWebSocketEvent(
    event: string,
    socketId: string,
    success: boolean,
    duration?: number,
    metadata?: Record<string, any>
  ): void {
    const level = success ? "info" : "error";

    this.log(
      level,
      `WebSocket ${event}`,
      {
        type: "websocket_event",
        event,
        success,
        duration,
        ...metadata,
      },
      { socketId }
    );
  }

  /**
   * Log database operations
   */
  logDatabaseOperation(
    operation: string,
    success: boolean,
    duration: number,
    metadata?: Record<string, any>
  ): void {
    const level = success ? "info" : "error";

    this.log(level, `Database ${operation}`, {
      type: "database_operation",
      operation,
      success,
      duration,
      ...metadata,
    });
  }

  /**
   * Log performance metrics
   */
  logPerformanceMetric(
    metric: string,
    value: number,
    unit: string,
    metadata?: Record<string, any>
  ): void {
    this.log("info", `Performance metric: ${metric}`, {
      type: "performance_metric",
      metric,
      value,
      unit,
      ...metadata,
    });
  }

  /**
   * Log security events
   */
  logSecurityEvent(
    event: string,
    severity: "low" | "medium" | "high" | "critical",
    metadata?: Record<string, any>
  ): void {
    const level =
      severity === "critical"
        ? "fatal"
        : severity === "high"
        ? "error"
        : "warn";

    this.log(level, `Security event: ${event}`, {
      type: "security_event",
      event,
      severity,
      ...metadata,
    });
  }

  /**
   * Core logging method
   */
  private log(
    level: LogEntry["level"],
    message: string,
    metadata?: Record<string, any>,
    context?: {
      requestId?: string;
      sessionId?: string;
      userId?: string;
      pollId?: string;
      socketId?: string;
    }
  ): void {
    // Check if we should log this level
    if (this.logLevels[level] < this.logLevels[this.config.logLevel]) {
      return;
    }

    const logEntry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      service: "pizza-polling-backend",
      environment: process.env.NODE_ENV || "development",
      version: process.env.npm_package_version || "1.0.0",
      ...context,
      metadata,
    };

    // Console logging
    if (this.config.logToConsole) {
      this.logToConsole(logEntry);
    }

    // File logging
    if (this.config.logToFile) {
      this.logToFile(logEntry);
    }

    // External logging service (if configured)
    if (process.env.EXTERNAL_LOGGING_ENDPOINT) {
      this.logToExternalService(logEntry);
    }
  }

  private logToConsole(entry: LogEntry): void {
    const timestamp = entry.timestamp;
    const level = entry.level.toUpperCase().padEnd(5);
    const message = entry.message;

    let logLine: string;

    if (this.config.enableStructuredLogging) {
      logLine = JSON.stringify(entry);
    } else {
      logLine = `[${timestamp}] [${level}] ${message}`;

      if (entry.metadata) {
        logLine += ` ${JSON.stringify(entry.metadata)}`;
      }
    }

    switch (entry.level) {
      case "debug":
        console.debug(logLine);
        break;
      case "info":
        console.info(logLine);
        break;
      case "warn":
        console.warn(logLine);
        break;
      case "error":
      case "fatal":
        console.error(logLine);
        break;
    }
  }

  private logToFile(entry: LogEntry): void {
    try {
      const logFileName = this.getLogFileName(entry.level);
      const logFilePath = join(this.config.logDirectory, logFileName);
      const logLine = JSON.stringify(entry) + "\n";

      // Check file size and rotate if necessary
      if (existsSync(logFilePath)) {
        const stats = require("fs").statSync(logFilePath);
        if (stats.size > this.config.maxFileSize) {
          this.rotateLogFile(logFilePath);
        }
      }

      appendFileSync(logFilePath, logLine);
    } catch (error) {
      console.error("Failed to write to log file:", error);
    }
  }

  private logToExternalService(entry: LogEntry): void {
    // Only send error and fatal logs to external service to avoid spam
    if (entry.level !== "error" && entry.level !== "fatal") {
      return;
    }

    try {
      fetch(process.env.EXTERNAL_LOGGING_ENDPOINT!, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${process.env.EXTERNAL_LOGGING_API_KEY || ""}`,
        },
        body: JSON.stringify(entry),
      }).catch((error) => {
        console.error("Failed to send log to external service:", error);
      });
    } catch (error) {
      console.error("Error sending log to external service:", error);
    }
  }

  private ensureLogDirectory(): void {
    if (this.config.logToFile && !existsSync(this.config.logDirectory)) {
      mkdirSync(this.config.logDirectory, { recursive: true });
    }
  }

  private getLogFileName(level: string): string {
    const date = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    return `${level}-${date}.log`;
  }

  private rotateLogFile(filePath: string): void {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const rotatedPath = filePath.replace(".log", `-${timestamp}.log`);

      require("fs").renameSync(filePath, rotatedPath);

      // Clean up old log files
      this.cleanupOldLogFiles();
    } catch (error) {
      console.error("Failed to rotate log file:", error);
    }
  }

  private cleanupOldLogFiles(): void {
    try {
      const fs = require("fs");
      const files = fs.readdirSync(this.config.logDirectory);

      const logFiles = files
        .filter((file: string) => file.endsWith(".log"))
        .map((file: string) => ({
          name: file,
          path: join(this.config.logDirectory, file),
          stats: fs.statSync(join(this.config.logDirectory, file)),
        }))
        .sort(
          (a: any, b: any) => b.stats.mtime.getTime() - a.stats.mtime.getTime()
        );

      // Keep only the most recent files
      if (logFiles.length > this.config.maxFiles) {
        const filesToDelete = logFiles.slice(this.config.maxFiles);
        filesToDelete.forEach((file: any) => {
          fs.unlinkSync(file.path);
        });
      }
    } catch (error) {
      console.error("Failed to cleanup old log files:", error);
    }
  }

  /**
   * Get log configuration
   */
  getConfig(): LogConfig {
    return { ...this.config };
  }

  /**
   * Update log configuration
   */
  updateConfig(newConfig: Partial<LogConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.ensureLogDirectory();
  }
}

// Export singleton instance
export const structuredLoggingService = new StructuredLoggingService();
