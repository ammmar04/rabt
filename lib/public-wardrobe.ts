import "server-only";
import { cache } from "react";
import { unstable_cache, revalidatePath, updateTag } from "next/cache";
import { resolvePage } from "./content";
import { getItems, getCategories, getSettings, getStoredContent } from "./queries";

const INVENTORY = "rabt-inventory";
const CONTENT = "rabt-content";

// Cache only public, serializable data. Use one inventory key for every
// category, item ID and related rail, including requests from crawlers.
const readItems = unstable_cache(async () => {
  const items = await getItems();
  // A hold reference is a private lookup credential.
  return items.map(item => ({ ...item, hold_ref: null }));
}, ["rabt-public-items-v1"], { tags: [INVENTORY] });

// Share a single snapshot between generateMetadata and the page render.
export const getPublicItems = cache(readItems);

export const getPublicCategories = unstable_cache(getCategories, ["rabt-categories"], {
  tags: [INVENTORY],
});
export const getPublicSettings = unstable_cache(getSettings, ["rabt-settings"], {
  tags: [CONTENT],
});
const readCopy = unstable_cache(getStoredContent, ["rabt-copy"], { tags: [CONTENT] });

export async function getPublicCopy(page: string) {
  return resolvePage(page, await readCopy(page));
}

// Server Actions only. Expire immediately so the first visitor after a write
// waits for fresh data instead of seeing the previous availability.
export function inventoryChanged() {
  updateTag(INVENTORY);
  revalidatePath("/item/[id]", "page");
  revalidatePath("/api/inventory-version");
}

export function contentChanged() {
  updateTag(CONTENT);
  revalidatePath("/item/[id]", "page");
}
