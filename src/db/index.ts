import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import * as schema from "./schema";

export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>;

declare global {
  // eslint-disable-next-line no-var
  var __convolutionDbPool: Pool | undefined;
}

export function getDatabaseUrl(): string {
  return (
    process.env.DATABASE_URL ??
    "postgresql://postgres:postgres@localhost:5432/convolution_notifications"
  );
}

export function createPool(connectionString = getDatabaseUrl()): Pool {
  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}

export function getPool(): Pool {
  if (!globalThis.__convolutionDbPool) {
    globalThis.__convolutionDbPool = createPool();
  }
  return globalThis.__convolutionDbPool;
}

export function getDb(): AppDatabase {
  return drizzle(getPool(), { schema });
}

export async function closeDb(): Promise<void> {
  if (globalThis.__convolutionDbPool) {
    await globalThis.__convolutionDbPool.end();
    globalThis.__convolutionDbPool = undefined;
  }
}

export { schema };
