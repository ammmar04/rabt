"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Compare server timestamps only. A tab that was hidden, restored from
// history, or prefetched before an edit should catch up as soon as it opens.
export default function InventorySync({ renderedAt }: { renderedAt: number }) {
  const router = useRouter();
  // The static marker can regenerate just after a detail page. Refresh at
  // most once per version even if that page was already current.
  const checked = useRef(renderedAt);
  useEffect(() => {
    let pending = false;
    const controller = new AbortController();
    async function check() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const res = await fetch("/api/inventory-version", {
          cache: "no-store", signal: controller.signal,
        });
        if (!res.ok) return;
        const version = await res.json();
        if (typeof version === "number" && version > Math.max(renderedAt, checked.current)
            && !controller.signal.aborted) {
          checked.current = version;
          router.refresh();
        }
      } catch {
        // Keep the current view while offline. The next visible check retries.
      } finally {
        pending = false;
      }
    }
    void check();
    const timer = window.setInterval(check, 5000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pageshow", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pageshow", check);
    };
  }, [renderedAt, router]);
  return null;
}
