import { seedPizzaPoll } from "./seed-pizza-poll";

/**
 * Production-safe pizza poll seeding script
 * This script only creates/updates the pizza poll without affecting other data
 */
async function seedPizzaPollForProduction() {
  try {
    console.log("🍕 Starting production pizza poll seeding...");

    const pollId = await seedPizzaPoll();

    console.log(`✅ Pizza poll ready for production with ID: ${pollId}`);
    console.log(
      "🚀 You can now use this poll in your pizza voting application!"
    );
  } catch (error) {
    console.error("❌ Production pizza poll seeding failed:", error);
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  seedPizzaPollForProduction();
}

export { seedPizzaPollForProduction };
