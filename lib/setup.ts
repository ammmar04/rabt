import { readFileSync } from "node:fs";
import { join } from "node:path";
import { exec } from "./db-runtime.ts";
import { migrate } from "./migrate.ts";
import { seedIfEmpty } from "./seed.ts";

// Setup uses the underlying adapter directly so it cannot trigger itself.
export async function setupDatabase(): Promise<void> {
  await exec(readFileSync(join(process.cwd(), "db", "schema.sql"), "utf8"));
  await migrate();
  await seedIfEmpty();
}
