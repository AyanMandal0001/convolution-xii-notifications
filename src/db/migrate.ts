import "dotenv/config";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createPool, getDatabaseUrl } from "./index";

async function runMigrations() {
  const connectionString = getDatabaseUrl();
  const pool = createPool(connectionString);
  const db = drizzle(pool);
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");

  console.log(`Running migrations from ${migrationsFolder}...`);
  try {
    await migrate(db, { migrationsFolder });
    console.log("Migrations applied successfully.");
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exitCode = 1;
});
