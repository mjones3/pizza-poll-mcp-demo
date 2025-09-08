import { PrismaClient } from "@prisma/client";
import { connectDatabase, disconnectDatabase } from "../utils/database";
import { seedPizzaPoll } from "./seed-pizza-poll";

const prisma = new PrismaClient();

interface PollOption {
  id: string;
  text: string;
  icon: string;
}

const samplePollOptions: PollOption[] = [
  {
    id: "margherita",
    text: "Margherita",
    icon: "🍕",
  },
  {
    id: "pepperoni",
    text: "Pepperoni",
    icon: "🍕",
  },
  {
    id: "hawaiian",
    text: "Hawaiian",
    icon: "🍍",
  },
  {
    id: "meat-lovers",
    text: "Meat Lovers",
    icon: "🥓",
  },
  {
    id: "veggie",
    text: "Veggie Supreme",
    icon: "🥬",
  },
  {
    id: "bbq-chicken",
    text: "BBQ Chicken",
    icon: "🍗",
  },
];

async function seedDatabase() {
  try {
    console.log("🌱 Starting database seeding...");

    // Connect to database
    await connectDatabase();

    // Clear existing data (in development only)
    if (process.env.NODE_ENV === "development") {
      console.log("🧹 Clearing existing data...");
      await prisma.vote.deleteMany();
      await prisma.session.deleteMany();
      await prisma.poll.deleteMany();
    }

    // Create sample poll
    console.log("📊 Creating sample poll...");
    const poll = await prisma.poll.create({
      data: {
        title: "Friday Pizza Party - What should we order?",
        description:
          "Help us decide what pizza to order for our Friday team lunch! Vote for your favorite option.",
        options: JSON.stringify(samplePollOptions),
        isActive: true,
      },
    });

    console.log(`✅ Created poll: ${poll.title} (ID: ${poll.id})`);

    // Create some sample votes for demonstration
    console.log("🗳️ Creating sample votes...");
    const sampleVotes = [
      { sessionId: "demo-session-1", optionId: "margherita" },
      { sessionId: "demo-session-2", optionId: "pepperoni" },
      { sessionId: "demo-session-3", optionId: "pepperoni" },
      { sessionId: "demo-session-4", optionId: "hawaiian" },
      { sessionId: "demo-session-5", optionId: "meat-lovers" },
      { sessionId: "demo-session-6", optionId: "pepperoni" },
      { sessionId: "demo-session-7", optionId: "veggie" },
      { sessionId: "demo-session-8", optionId: "margherita" },
    ];

    for (const vote of sampleVotes) {
      await prisma.vote.create({
        data: {
          pollId: poll.id,
          sessionId: vote.sessionId,
          optionId: vote.optionId,
        },
      });
    }

    console.log(`✅ Created ${sampleVotes.length} sample votes`);

    // Create sample active sessions
    console.log("👥 Creating sample sessions...");
    const activeSessions = [
      "demo-session-1",
      "demo-session-2",
      "demo-session-3",
    ];

    for (const sessionId of activeSessions) {
      await prisma.session.create({
        data: {
          id: sessionId,
          pollId: poll.id,
          lastSeen: new Date(),
        },
      });
    }

    console.log(`✅ Created ${activeSessions.length} active sessions`);

    // Seed pizza poll
    console.log("\n🍕 Seeding pizza poll...");
    await seedPizzaPoll();

    // Display seeding summary
    const totalPolls = await prisma.poll.count();
    const totalVotes = await prisma.vote.count();
    const totalSessions = await prisma.session.count();

    console.log("\n📈 Seeding Summary:");
    console.log(`   Polls: ${totalPolls}`);
    console.log(`   Votes: ${totalVotes}`);
    console.log(`   Active Sessions: ${totalSessions}`);
    console.log("\n🎉 Database seeding completed successfully!");
  } catch (error) {
    console.error("❌ Database seeding failed:", error);
    throw error;
  } finally {
    await disconnectDatabase();
  }
}

// Run seeding if this script is executed directly
if (require.main === module) {
  seedDatabase().catch((error) => {
    console.error("Seeding process failed:", error);
    process.exit(1);
  });
}

export { seedDatabase };
