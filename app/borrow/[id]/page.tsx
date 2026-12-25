import InventorySync from "@/components/InventorySync";
import Link from "next/link";
import type { Metadata } from "next";
import { getPublicItems, getPublicCopy, getPublicSettings } from "@/lib/public-wardrobe";
import BorrowFlow, { type BorrowCopy } from "@/components/BorrowFlow";

const COPY_KEYS: (keyof BorrowCopy)[] = [
  "when_heading", "when_intro", "slot_note", "contact_heading", "contact_intro",
  "contribute_heading", "contribute_lead", "contribute_body", "send_notice",
  "done_heading", "done_body", "done_after",
];

export const revalidate = 0;

export const metadata: Metadata = {
  title: "Borrow — Rabt",
  description: "Request an item from the Rabt wardrobe in three short steps.",
};

export default async function BorrowPage({ params }: { params: Promise<{ id: string }> }) {
  const renderedAt = Date.now();
  const { id } = await params;
  const [items, settings, c] = await Promise.all([
    getPublicItems(), getPublicSettings(), getPublicCopy("borrowing"),
  ]);
  const item = items.find(i => i.id === id);

  if (!item) {
    return (
      <section className="wrap wrap--narrow section--tight">
        <div className="blank">
          <p>That item isn’t available to borrow right now.</p>
          <Link className="btn btn--ghost" style={{ marginTop: "1.2rem" }} href="/catalogue">
            Back to the catalogue
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="wrap wrap--narrow section--tight">
      <InventorySync renderedAt={renderedAt} />
      <BorrowFlow
        item={item}
        settings={settings}
        copy={Object.fromEntries(COPY_KEYS.map((k) => [k, c.t(k)])) as BorrowCopy}
      />
    </section>
  );
}
