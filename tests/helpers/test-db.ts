import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { AppDatabase } from "@/db";
import * as schema from "@/db/schema";
import { seedDatabase } from "@/db/seed-data";

export interface TestDbContext {
  client: PGlite;
  db: AppDatabase;
  close: () => Promise<void>;
}

/**
 * Spins up an isolated, real PostgreSQL instance (via PGlite WASM) for each test
 * suite, applies the exact generated Drizzle migrations from ./drizzle, and
 * optionally seeds synthetic Convolution XII data.
 */
export async function createTestDatabase(
  options: { seed?: boolean } = { seed: true },
): Promise<TestDbContext> {
  const client = new PGlite();
  const db = drizzle(client, { schema }) as unknown as AppDatabase;
  const migrationsFolder = path.resolve(process.cwd(), "drizzle");

  await migrate(db as Parameters<typeof migrate>[0], { migrationsFolder });

  if (options.seed !== false) {
    await seedDatabase(db);
  }

  return {
    client,
    db,
    close: async () => {
      await client.close();
    },
  };
}
