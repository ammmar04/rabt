import "server-only";
import { dbKind, q as query } from "./db-runtime";

export { dbKind };

// Only the local development database provisions itself. Neon is prepared
// explicitly with npm run db:setup, never by a page request or a build.
let localSetup: Promise<void> | undefined;

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []) {
  if (process.env.NODE_ENV !== "production" && (await dbKind()) === "pglite") {
    localSetup ??= import("./setup").then(({ setupDatabase }) => setupDatabase()).catch((err) => {
      localSetup = undefined;
      throw err;
    });
    await localSetup;
  }
  return query<T>(text, params);
}
