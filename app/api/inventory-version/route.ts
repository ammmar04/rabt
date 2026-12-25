import { unstable_cache } from "next/cache";

// A tiny static response, regenerated on demand after an inventory mutation.
// Checking for a change never connects to Postgres, even on a cold start.
export const dynamic = "force-static";

const publishedAt = unstable_cache(async () => Date.now(), ["rabt-published-at"], {
  tags: ["rabt-inventory"],
});

export async function GET() {
  return Response.json(await publishedAt());
}
