import { databaseService } from "../services/database.service";

async function testGetPolls() {
  try {
    console.log("🔍 Testing getAllPolls...");

    await databaseService.initialize();

    const polls = await databaseService.getAllPolls();

    console.log(`Found ${polls.length} polls:`);
    polls.forEach((poll, index) => {
      console.log(
        `${index + 1}. ${poll.title} (${poll.id}) - Active: ${poll.isActive}`
      );
    });

    // Test specific pizza poll
    const pizzaPoll = await databaseService.getPoll("pizza-poll-2024");
    if (pizzaPoll) {
      console.log("\n✅ Pizza poll found via getPoll:");
      console.log(`   Title: ${pizzaPoll.title}`);
      console.log(`   Options: ${JSON.stringify(pizzaPoll.options)}`);
    } else {
      console.log("\n❌ Pizza poll not found via getPoll");
    }
  } catch (error) {
    console.error("❌ Test failed:", error);
  } finally {
    await databaseService.cleanup();
  }
}

testGetPolls();
