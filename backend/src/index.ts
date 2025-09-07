import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import rateLimit from "express-rate-limit";
import { createServer } from "http";
import { Server } from "socket.io";
import dotenv from "dotenv";
import { databaseService } from "./services/database.service";
import { redisService } from "./services/redis.service";
import { WebSocketService } from "./services/websocket.service";
import { serviceLocator } from "./services/service-locator";
import { validateConfig } from "./utils/config";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import {
  performanceMiddleware,
  requestTrackingMiddleware,
  slowRequestMiddleware,
} from "./middleware/performance.middleware";
import { performanceMonitoringService } from "./services/performance-monitoring.service";
import { structuredLoggingService } from "./services/structured-logging.service";

// Load environment variables
dotenv.config();

// Validate configuration
const config = validateConfig();

const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true,
  },
  transports: ["websocket", "polling"],
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Initialize WebSocket service
const webSocketService = new WebSocketService(io);
serviceLocator.setWebSocketService(webSocketService);

// Set up performance monitoring for WebSocket connections
io.on("connection", (socket) => {
  performanceMonitoringService.trackConnection("connect");

  socket.on("disconnect", () => {
    performanceMonitoringService.trackConnection("disconnect");
  });
});

// Rate limiting middleware
const limiter = rateLimit({
  windowMs: config.RATE_LIMIT_WINDOW_MS, // 15 minutes by default
  max: config.RATE_LIMIT_MAX_REQUESTS, // limit each IP to 100 requests per windowMs
  message: {
    error: "Too many requests from this IP, please try again later.",
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

// Security middleware
app.use(
  helmet({
    crossOriginEmbedderPolicy: false, // Allow Socket.io to work
  })
);

// Logging middleware
app.use(morgan(config.NODE_ENV === "production" ? "combined" : "dev"));

// CORS middleware
app.use(
  cors({
    origin: config.CORS_ORIGIN,
    credentials: true,
  })
);

// Body parsing middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Performance monitoring middleware
app.use(requestTrackingMiddleware);
app.use(performanceMiddleware);
app.use(slowRequestMiddleware(2000)); // Log requests slower than 2 seconds

// Rate limiting middleware (applied to API routes only)
app.use("/api", limiter);

// Import and mount API routes
import apiRoutes from "./routes";
app.use("/api", apiRoutes);

// Basic route
app.get("/", (req, res) => {
  res.json({
    message: "Pizza Polling API Server",
    version: "1.0.0",
    endpoints: {
      health: "/api/health",
      metrics: "/api/metrics",
      polls: "/api/polls",
    },
  });
});

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

const PORT = config.PORT;

// Initialize database and start server
async function startServer() {
  try {
    structuredLoggingService.info("Starting Pizza Polling API Server", {
      version: process.env.npm_package_version || "1.0.0",
      environment: config.NODE_ENV,
      port: PORT,
    });

    // Initialize database connection
    await databaseService.initialize();
    structuredLoggingService.info("Database initialized successfully");

    // Initialize Redis connection (optional - app will work without it)
    try {
      await redisService.initialize();
      structuredLoggingService.info("Redis initialized successfully");
    } catch (redisError) {
      structuredLoggingService.warn(
        "Redis initialization failed, continuing without Redis",
        { fallback: "database-only session management" }
      );
    }

    // Start server
    server.listen(PORT, () => {
      structuredLoggingService.info("Server started successfully", {
        port: PORT,
        endpoints: {
          health: `/api/health`,
          metrics: `/api/metrics`,
          dashboard: `/api/monitoring-dashboard`,
        },
      });
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/api/health`);
      console.log(
        `📈 Monitoring dashboard: http://localhost:${PORT}/api/monitoring-dashboard`
      );
    });
  } catch (error) {
    structuredLoggingService.fatal("Failed to start server", error as Error);
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("🔄 Received SIGTERM, shutting down gracefully...");
  await webSocketService.cleanup();
  await redisService.cleanup();
  await databaseService.cleanup();
  server.close(() => {
    console.log("✅ Server closed");
    process.exit(0);
  });
});

process.on("SIGINT", async () => {
  console.log("🔄 Received SIGINT, shutting down gracefully...");
  await webSocketService.cleanup();
  await redisService.cleanup();
  await databaseService.cleanup();
  server.close(() => {
    console.log("✅ Server closed");
    process.exit(0);
  });
});

// Only start server if not in test environment
if (process.env.NODE_ENV !== "test") {
  startServer();
}

export { app, server, io, webSocketService };
