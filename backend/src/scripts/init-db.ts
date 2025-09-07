import { runMigrations } from "./migrate";
import { seedDatabase } from "./seed";

/**
 * Initialize database with migrations and seed data
 */
async function initializeDatabase(): Promise<void> {
  try {
    console.log("🚀 Initializing database...");

    // Run migrations first
    await runMigrations();

    // Then seed the database
    await seedDatabase();

    console.log("🎉 Database initialization completed successfully!");
  } catch (error) {
    console.error("❌ Database initialization failed:", error);
    throw error;
  }
}

// Run initialization if this script is executed directly
if (require.main === module) {
  initializeDatabase().catch((error) => {
    console.error("Database initialization process failed:", error);
    process.exit(1);
  });
}

export { initializeDatabase };
