import { PrismaClient } from "@prisma/client";
import { config } from "../utils/config";

const prisma = new PrismaClient();

async function seedProduction() {
  console.log("🌱 Starting production database seeding...");

  try {
    // Create default pizza poll
    const defaultPoll = await prisma.poll.upsert({
      where: { id: "default-pizza-poll" },
      update: {},
      create: {
        id: "default-pizza-poll",
        title: "Choose Your Favorite Pizza",
        description: "Vote for your preferred pizza option",
        options: [
          {
            id: "margherita",
            text: "Margherita",
            icon: "🍕",
            votes: 0,
            percentage: 0,
          },
          {
            id: "pepperoni",
            text: "Pepperoni",
            icon: "🍕",
            votes: 0,
            percentage: 0,
          },
          {
            id: "hawaiian",
            text: "Hawaiian",
            icon: "🍍",
            votes: 0,
            percentage: 0,
          },
          {
            id: "meat-lovers",
            text: "Meat Lovers",
            icon: "🥓",
            votes: 0,
            percentage: 0,
          },
          {
            id: "veggie",
            text: "Veggie Supreme",
            icon: "🥬",
            votes: 0,
            percentage: 0,
          },
        ],
        isActive: true,
      },
    });

    console.log("✅ Created default pizza poll:", defaultPoll.title);

    // Create system health check poll (for monitoring)
    const healthPoll = await prisma.poll.upsert({
      where: { id: "system-health-check" },
      update: {},
      create: {
        id: "system-health-check",
        title: "System Health Check",
        description: "Internal poll for system monitoring",
        options: [
          {
            id: "healthy",
            text: "System Healthy",
            icon: "✅",
            votes: 0,
            percentage: 0,
          },
          {
            id: "degraded",
            text: "System Degraded",
            icon: "⚠️",
            votes: 0,
            percentage: 0,
          },
        ],
        isActive: false, // Not active by default
      },
    });

    console.log("✅ Created system health check poll");

    // Create audit triggers for all tables
    await prisma.$executeRaw`
      DO $$
      BEGIN
        -- Add audit trigger to polls table
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'polls_audit_trigger') THEN
          CREATE TRIGGER polls_audit_trigger
            AFTER INSERT OR UPDATE OR DELETE ON "Poll"
            FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
        END IF;

        -- Add audit trigger to votes table
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'votes_audit_trigger') THEN
          CREATE TRIGGER votes_audit_trigger
            AFTER INSERT OR UPDATE OR DELETE ON "Vote"
            FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
        END IF;

        -- Add audit trigger to sessions table
        IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'sessions_audit_trigger') THEN
          CREATE TRIGGER sessions_audit_trigger
            AFTER INSERT OR UPDATE OR DELETE ON "Session"
            FOR EACH ROW EXECUTE FUNCTION audit_trigger_function();
        END IF;
      END
      $$;
    `;

    console.log("✅ Created audit triggers for all tables");

    // Create indexes for better performance
    await prisma.$executeRaw`
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_poll_active ON "Poll"(is_active);
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_vote_poll_id ON "Vote"(poll_id);
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_vote_session_id ON "Vote"(session_id);
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_session_poll_id ON "Session"(poll_id);
      CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_session_last_seen ON "Session"(last_seen);
    `;

    console.log("✅ Created performance indexes");

    // Verify the seeding
    const pollCount = await prisma.poll.count();
    const activePolls = await prisma.poll.count({ where: { isActive: true } });

    console.log(`📊 Database seeding completed:`);
    console.log(`   - Total polls: ${pollCount}`);
    console.log(`   - Active polls: ${activePolls}`);
  } catch (error) {
    console.error("❌ Error during production seeding:", error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run seeding if this file is executed directly
if (require.main === module) {
  seedProduction()
    .then(() => {
      console.log("🎉 Production seeding completed successfully!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 Production seeding failed:", error);
      process.exit(1);
    });
}

export { seedProduction };
