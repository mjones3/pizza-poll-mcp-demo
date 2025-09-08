import { PrismaClient } from "@prisma/client";
import { connectDatabase, disconnectDatabase } from "../utils/database";
import { PIZZA_POLL_ID } from "./seed-pizza-poll";

const prisma = new PrismaClient();

async function verifyPizzaPoll() {
  try {
    console.log("🔍 Verifying pizza poll setup...");

    await connectDatabase();

    // Check if pizza poll exists
    const poll = await prisma.poll.findUnique({
      where: { id: PIZZA_POLL_ID },
    });

    if (!poll) {
      console.error("❌ Pizza poll not found!");
      return false;
    }

    console.log("✅ Pizza poll found:");
    console.log(`   ID: ${poll.id}`);
    console.log(`   Title: ${poll.title}`);
    console.log(`   Description: ${poll.description}`);
    console.log(`   Active: ${poll.isActive}`);
    console.log(`   Created: ${poll.createdAt}`);

    // Parse and verify options
    const options = JSON.parse(poll.options as string);
    console.log("\n📋 Poll Options:");

    options.forEach((option: any, index: number) => {
      console.log(
        `   ${index + 1}. ${option.text} (${option.id}) - Icon: ${option.icon}`
      );
    });

    // Verify required options exist
    const hasYesOption = options.some(
      (opt: any) => opt.id === "yes" && opt.icon === "thumbs-up"
    );
    const hasNoOption = options.some(
      (opt: any) => opt.id === "no" && opt.icon === "thumbs-down"
    );

    if (!hasYesOption) {
      console.error("❌ Missing 'Yes' option with thumbs-up icon");
      return false;
    }

    if (!hasNoOption) {
      console.error("❌ Missing 'No' option with thumbs-down icon");
      return false;
    }

    console.log("\n✅ Pizza poll structure is correct!");
    console.log("🎉 Ready for pizza voting application!");

    return true;
  } catch (error) {
    console.error("❌ Verification failed:", error);
    return false;
  } finally {
    await disconnectDatabase();
  }
}

// Run verification if this script is executed directly
if (require.main === module) {
  verifyPizzaPoll().then((success) => {
    process.exit(success ? 0 : 1);
  });
}

export { verifyPizzaPoll };
