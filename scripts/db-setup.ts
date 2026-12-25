import { setupDatabase } from "../lib/setup.ts";

if (!process.env.DATABASE_URL?.trim()) {
  throw new Error("Set DATABASE_URL to the target Neon database before running db:setup.");
}
await setupDatabase();
console.log("Rabt database setup complete.");
