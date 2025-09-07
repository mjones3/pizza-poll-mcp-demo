#!/usr/bin/env node

const { execSync } = require("child_process");
const path = require("path");

console.log("🧪 Running Comprehensive Test Suite for Pizza Polling App\n");

const testResults = {
  backend: { passed: 0, failed: 0, total: 0 },
  frontend: { passed: 0, failed: 0, total: 0 },
  integration: { passed: 0, failed: 0, total: 0 },
};

// Backend Tests
console.log("📊 Running Backend Tests...");
try {
  const backendResult = execSync(
    "npm test -- --passWithNoTests --testTimeout=10000",
    {
      cwd: path.join(__dirname, "backend"),
      encoding: "utf8",
      stdio: "pipe",
    }
  );

  // Parse Jest output for test results
  const backendMatches = backendResult.match(
    /Tests:\s+(\d+)\s+passed(?:,\s+(\d+)\s+failed)?/
  );
  if (backendMatches) {
    testResults.backend.passed = parseInt(backendMatches[1]) || 0;
    testResults.backend.failed = parseInt(backendMatches[2]) || 0;
    testResults.backend.total =
      testResults.backend.passed + testResults.backend.failed;
  }

  console.log("✅ Backend tests completed successfully");
} catch (error) {
  console.log("❌ Backend tests failed");
  console.log(error.stdout || error.message);
  testResults.backend.failed = 1;
  testResults.backend.total = 1;
}

// Frontend Tests
console.log("\n🎨 Running Frontend Tests...");
try {
  const frontendResult = execSync("npm test -- --run --reporter=verbose", {
    cwd: path.join(__dirname, "ui"),
    encoding: "utf8",
    stdio: "pipe",
  });

  // Parse Vitest output for test results
  const frontendMatches = frontendResult.match(/Tests\s+(\d+)\s+passed/);
  if (frontendMatches) {
    testResults.frontend.passed = parseInt(frontendMatches[1]) || 0;
  }

  const failedMatches = frontendResult.match(/(\d+)\s+failed/);
  if (failedMatches) {
    testResults.frontend.failed = parseInt(failedMatches[1]) || 0;
  }

  testResults.frontend.total =
    testResults.frontend.passed + testResults.frontend.failed;

  console.log("✅ Frontend tests completed");
} catch (error) {
  console.log("❌ Frontend tests had issues");
  console.log(error.stdout || error.message);
  testResults.frontend.failed = 1;
  testResults.frontend.total = 1;
}

// Summary
console.log("\n📋 Test Summary:");
console.log("================");
console.log(
  `Backend:  ${testResults.backend.passed} passed, ${testResults.backend.failed} failed (${testResults.backend.total} total)`
);
console.log(
  `Frontend: ${testResults.frontend.passed} passed, ${testResults.frontend.failed} failed (${testResults.frontend.total} total)`
);

const totalPassed = testResults.backend.passed + testResults.frontend.passed;
const totalFailed = testResults.backend.failed + testResults.frontend.failed;
const totalTests = testResults.backend.total + testResults.frontend.total;

console.log(
  `\nOverall:  ${totalPassed} passed, ${totalFailed} failed (${totalTests} total)`
);

if (totalFailed === 0) {
  console.log("\n🎉 All tests passed!");
  process.exit(0);
} else {
  console.log("\n⚠️  Some tests failed. Check the output above for details.");
  process.exit(1);
}
