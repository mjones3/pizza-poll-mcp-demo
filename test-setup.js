#!/usr/bin/env node

/**
 * Quick setup test script to verify the Pizza Polling App is working correctly
 */

const { spawn } = require("child_process");
const fetch = require("node-fetch").default || require("node-fetch");

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  cyan: "\x1b[36m",
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logSuccess(message) {
  log(`✅ ${message}`, colors.green);
}

function logError(message) {
  log(`❌ ${message}`, colors.red);
}

function logInfo(message) {
  log(`ℹ️  ${message}`, colors.blue);
}

function logWarning(message) {
  log(`⚠️  ${message}`, colors.yellow);
}

async function testBackendHealth() {
  try {
    logInfo("Testing backend health endpoint...");
    const response = await fetch("http://localhost:3001/api/health");

    if (response.ok) {
      const data = await response.json();
      logSuccess(`Backend is healthy: ${data.status}`);
      return true;
    } else {
      logError(`Backend health check failed: ${response.status}`);
      return false;
    }
  } catch (error) {
    logError(`Backend health check failed: ${error.message}`);
    return false;
  }
}

async function testBackendAPI() {
  try {
    logInfo("Testing backend API endpoints...");

    // Test metrics endpoint
    const metricsResponse = await fetch("http://localhost:3001/api/metrics");
    if (metricsResponse.ok) {
      logSuccess("Metrics endpoint is working");
    } else {
      logWarning("Metrics endpoint returned non-200 status");
    }

    // Test polls endpoint
    const pollsResponse = await fetch("http://localhost:3001/api/polls");
    if (pollsResponse.ok) {
      const polls = await pollsResponse.json();
      logSuccess(
        `Polls endpoint is working (found ${polls.data?.length || 0} polls)`
      );
    } else {
      logWarning("Polls endpoint returned non-200 status");
    }

    return true;
  } catch (error) {
    logError(`API test failed: ${error.message}`);
    return false;
  }
}

async function startBackendServer() {
  return new Promise((resolve, reject) => {
    logInfo("Starting backend server...");

    const backendProcess = spawn("npm", ["run", "dev"], {
      cwd: "backend",
      stdio: "pipe",
      shell: true,
    });

    let serverReady = false;
    const timeout = setTimeout(() => {
      if (!serverReady) {
        backendProcess.kill();
        reject(new Error("Backend server startup timeout"));
      }
    }, 30000); // 30 second timeout

    backendProcess.stdout.on("data", (data) => {
      const output = data.toString();
      if (
        output.includes("Server running on port") ||
        output.includes("🚀 Server running")
      ) {
        serverReady = true;
        clearTimeout(timeout);
        logSuccess("Backend server started successfully");
        resolve(backendProcess);
      }
    });

    backendProcess.stderr.on("data", (data) => {
      const output = data.toString();
      if (output.includes("Error") || output.includes("EADDRINUSE")) {
        clearTimeout(timeout);
        reject(new Error(`Backend server error: ${output}`));
      }
    });

    backendProcess.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

async function waitForServer(maxAttempts = 30) {
  logInfo("Waiting for server to be ready...");

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await fetch("http://localhost:3001/api/health");
      if (response.ok) {
        logSuccess("Server is responding");
        return true;
      }
    } catch (error) {
      // Server not ready yet
    }

    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  throw new Error("Server did not respond after maximum attempts");
}

async function main() {
  log("\n🍕 Pizza Polling App - Setup Test\n", colors.cyan);

  let backendProcess = null;

  try {
    // Start backend server
    backendProcess = await startBackendServer();

    // Wait for server to be ready
    await waitForServer();

    // Test backend health
    const healthOk = await testBackendHealth();
    if (!healthOk) {
      throw new Error("Backend health check failed");
    }

    // Test API endpoints
    const apiOk = await testBackendAPI();
    if (!apiOk) {
      throw new Error("API tests failed");
    }

    log(
      "\n🎉 All tests passed! The Pizza Polling App is ready to use.\n",
      colors.green
    );
    log("Next steps:", colors.cyan);
    log("1. Keep the backend server running");
    log("2. In a new terminal, start the frontend: cd ui && npm run dev");
    log("3. Open http://localhost:5173 in your browser");
    log("4. Create polls and start voting!\n");

    // Keep server running
    log("Backend server is running. Press Ctrl+C to stop.\n", colors.yellow);

    // Handle graceful shutdown
    process.on("SIGINT", () => {
      log("\n🛑 Shutting down...", colors.yellow);
      if (backendProcess) {
        backendProcess.kill();
      }
      process.exit(0);
    });

    // Keep the process alive
    await new Promise(() => {});
  } catch (error) {
    logError(`Setup test failed: ${error.message}`);

    if (backendProcess) {
      backendProcess.kill();
    }

    process.exit(1);
  }
}

// Handle missing node-fetch
if (typeof fetch === "undefined") {
  logWarning("node-fetch not found, using a simple HTTP test instead");

  // Simple alternative without fetch
  const http = require("http");

  global.fetch = (url) => {
    return new Promise((resolve, reject) => {
      const req = http.get(url, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            status: res.statusCode,
            json: () => Promise.resolve(JSON.parse(data)),
          });
        });
      });

      req.on("error", reject);
      req.setTimeout(5000, () => {
        req.destroy();
        reject(new Error("Request timeout"));
      });
    });
  };
}

if (require.main === module) {
  main().catch((error) => {
    logError(`Unhandled error: ${error.message}`);
    process.exit(1);
  });
}
