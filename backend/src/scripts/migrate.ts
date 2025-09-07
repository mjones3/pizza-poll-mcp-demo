import { exec } from "child_process";
import { promisify } from "util";
import { checkDatabaseHealth } from "../utils/database";

const execAsync = promisify(exec);

/**
 * Run database migrations
 */
async function runMigrations(): Promise<void> {
  try {
    console.log("🔄 Starting database migration...");

    // Check if database is accessible
    console.log("🔍 Checking database connection...");
    const isHealthy = await checkDatabaseHealth();

    if (!isHealthy) {
      throw new Error(
        "Database is not accessible. Please check your DATABASE_URL configuration."
      );
    }

    console.log("✅ Database connection verified");

    // Generate Prisma client
    console.log("🔧 Generating Prisma client...");
    await execAsync("npx prisma generate");
    console.log("✅ Prisma client generated");

    // Run migrations
    console.log("📦 Running database migrations...");
    const { stdout, stderr } = await execAsync(
      "npx prisma migrate dev --name init"
    );

    if (stderr && !stderr.includes("warnings")) {
      console.warn("Migration warnings:", stderr);
    }

    console.log("Migration output:", stdout);
    console.log("✅ Database migrations completed successfully");
  } catch (error) {
    console.error("❌ Migration failed:", error);
    throw error;
  }
}

/**
 * Reset database (development only)
 */
async function resetDatabase(): Promise<void> {
  if (process.env.NODE_ENV !== "development") {
    throw new Error(
      "Database reset is only allowed in development environment"
    );
  }

  try {
    console.log("🔄 Resetting database...");

    const { stdout, stderr } = await execAsync(
      "npx prisma migrate reset --force"
    );

    if (stderr && !stderr.includes("warnings")) {
      console.warn("Reset warnings:", stderr);
    }

    console.log("Reset output:", stdout);
    console.log("✅ Database reset completed successfully");
  } catch (error) {
    console.error("❌ Database reset failed:", error);
    throw error;
  }
}

/**
 * Deploy migrations to production
 */
async function deployMigrations(): Promise<void> {
  try {
    console.log("🚀 Deploying migrations to production...");

    const { stdout, stderr } = await execAsync("npx prisma migrate deploy");

    if (stderr && !stderr.includes("warnings")) {
      console.warn("Deploy warnings:", stderr);
    }

    console.log("Deploy output:", stdout);
    console.log("✅ Production migrations deployed successfully");
  } catch (error) {
    console.error("❌ Production migration deployment failed:", error);
    throw error;
  }
}

// CLI interface
const command = process.argv[2];

switch (command) {
  case "migrate":
    runMigrations().catch((error) => {
      console.error("Migration process failed:", error);
      process.exit(1);
    });
    break;

  case "reset":
    resetDatabase().catch((error) => {
      console.error("Reset process failed:", error);
      process.exit(1);
    });
    break;

  case "deploy":
    deployMigrations().catch((error) => {
      console.error("Deploy process failed:", error);
      process.exit(1);
    });
    break;

  default:
    console.log("Usage: tsx src/scripts/migrate.ts [migrate|reset|deploy]");
    console.log("  migrate - Run development migrations");
    console.log("  reset   - Reset database (development only)");
    console.log("  deploy  - Deploy migrations to production");
    process.exit(1);
}

export { runMigrations, resetDatabase, deployMigrations };
