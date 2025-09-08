import { PrismaClient } from "@prisma/client";
import { connectDatabase, disconnectDatabase } from "../utils/database";

const prisma = new PrismaClient();

interface PizzaPollOption {
  id: string;
  text: string;
  icon: string;
}

const pizzaPollOptions: PizzaPollOption[] = [
  {
    id: "yes",
    text: "Yes",
    icon: "thumbs-up",
  },
  {
    id: "no",
    text: "No",
    icon: "thumbs-down",
  },
];

const PIZZA_POLL_ID = "pizza-poll-2024";

async function seedPizzaPoll() {
  try {
    console.log("🍕 Starting pizza poll seeding...");

    // Connect to database
    await connectDatabase();

    // Check if pizza poll already exists
    const existingPoll = await prisma.poll.findUnique({
      where: { id: PIZZA_POLL_ID },
    });

    if (existingPoll) {
      console.log("🍕 Pizza poll already exists, updating...");

      // Update existing poll
      const updatedPoll = await prisma.poll.update({
        where: { id: PIZZA_POLL_ID },
        data: {
          title: "Pizza Poll",
          description: "Vote on whether we should have pizza",
          options: JSON.stringify(pizzaPollOptions),
          isActive: true,
          updatedAt: new Date(),
        },
      });

      console.log(
        `✅ Updated pizza poll: ${updatedPoll.title} (ID: ${updatedPoll.id})`
      );
    } else {
      console.log("🍕 Creating new pizza poll...");

      // Create new pizza poll with predefined ID
      const poll = await prisma.poll.create({
        data: {
          id: PIZZA_POLL_ID,
          title: "Pizza Poll",
          description: "Vote on whether we should have pizza",
          options: JSON.stringify(pizzaPollOptions),
          isActive: true,
        },
      });

      console.log(`✅ Created pizza poll: ${poll.title} (ID: ${poll.id})`);
    }

    // Display current poll stats
    const totalVotes = await prisma.vote.count({
      where: { pollId: PIZZA_POLL_ID },
    });

    const voteCounts = await prisma.vote.groupBy({
      by: ["optionId"],
      where: { pollId: PIZZA_POLL_ID },
      _count: {
        optionId: true,
      },
    });

    const voteStats = voteCounts.reduce((acc, vote) => {
      acc[vote.optionId] = vote._count.optionId;
      return acc;
    }, {} as Record<string, number>);

    console.log("\n📊 Pizza Poll Stats:");
    console.log(`   Total Votes: ${totalVotes}`);
    console.log(`   Yes Votes: ${voteStats.yes || 0}`);
    console.log(`   No Votes: ${voteStats.no || 0}`);

    if (totalVotes > 0) {
      const yesPercentage = Math.round(
        ((voteStats.yes || 0) / totalVotes) * 100
      );
      const noPercentage = Math.round(((voteStats.no || 0) / totalVotes) * 100);
      console.log(`   Yes: ${yesPercentage}%, No: ${noPercentage}%`);
    }

    console.log("\n🎉 Pizza poll seeding completed successfully!");

    return PIZZA_POLL_ID;
  } catch (error) {
    console.error("❌ Pizza poll seeding failed:", error);
    throw error;
  } finally {
    await disconnectDatabase();
  }
}

// Run seeding if this script is executed directly
if (require.main === module) {
  seedPizzaPoll().catch((error) => {
    console.error("Pizza poll seeding process failed:", error);
    process.exit(1);
  });
}

export { seedPizzaPoll, PIZZA_POLL_ID };
