import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { createPool } from "./index";
import * as schema from "./schema";
import { seedDatabase } from "./seed-data";

async function main() {
  const shouldReset = process.argv.includes("--reset");
  const pool = createPool();
  const db = drizzle(pool, { schema });

  try {
    console.log(
      shouldReset
        ? "Resetting database and seeding synthetic Convolution XII data..."
        : "Seeding synthetic Convolution XII data (idempotent)...",
    );
    const summary = await seedDatabase(db, { reset: shouldReset });
    console.log("Seed complete:", summary);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exitCode = 1;
});
