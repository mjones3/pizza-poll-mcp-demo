#!/usr/bin/env node

// Production build script that excludes test files from TypeScript compilation
import { execSync } from "child_process";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import path from "path";

console.log("🏗️  Starting production build...");

// Create a temporary tsconfig for production build
const productionTsConfig = {
  compilerOptions: {
    target: "ES2022",
    useDefineForClassFields: true,
    lib: ["ES2022", "DOM", "DOM.Iterable"],
    module: "ESNext",
    skipLibCheck: true,
    moduleResolution: "bundler",
    allowImportingTsExtensions: true,
    verbatimModuleSyntax: false,
    moduleDetection: "force",
    noEmit: true,
    jsx: "react-jsx",
    strict: true,
    noFallthroughCasesInSwitch: true,
    types: ["node", "vitest/globals"],
    esModuleInterop: true,
    allowSyntheticDefaultImports: true,
  },
  include: ["src/**/*"],
  exclude: [
    "src/**/*.test.ts",
    "src/**/*.test.tsx",
    "src/**/__tests__/**/*",
    "node_modules",
  ],
};

// Write temporary config
writeFileSync(
  "tsconfig.build.json",
  JSON.stringify(productionTsConfig, null, 2)
);

try {
  console.log("📦 Running TypeScript compilation...");
  execSync("npx tsc --project tsconfig.build.json", { stdio: "inherit" });

  console.log("🎯 Running Vite build...");
  execSync("npx vite build", { stdio: "inherit" });

  console.log("✅ Production build completed successfully!");
} catch (error) {
  console.error("❌ Build failed:", error.message);
  process.exit(1);
} finally {
  // Clean up temporary config
  try {
    execSync("rm tsconfig.build.json");
  } catch (e) {
    // Ignore cleanup errors
  }
}
