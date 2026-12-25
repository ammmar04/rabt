import { imageSrc } from "@/lib/image-urls";
import Link from "next/link";
import StatusBadge from "./StatusBadge";
import { itemStatus, itemTitle, niceDate, type Item } from "@/lib/types";

export default function ItemCard({
  item,
  typeLabel,
  delay,
  reveal = true,
}: {
  item: Item;
  typeLabel?: string;
  delay?: number;
  /**
   * Scroll-reveal is for static page sections. Grids that re-render as the
   * viewer filters pass `false`, so results appear the moment they match
   * instead of waiting on an observer that never saw them.
   */
  reveal?: boolean;
}) {
  const out = !itemStatus(item.status).borrowable;
  const backOn = out && itemStatus(item.status).hasReturnDate ? niceDate(item.available_from) : "";
  const title = itemTitle(item);
  return (
    <article
      className={`item${reveal ? " reveal" : ""}${out ? " item--out" : ""}`}
      data-d={reveal ? delay : undefined}
    >
      <div className="item__media">
        <span className="tag item__tag">{item.id}</span>
        <span className="item__status">
          <StatusBadge status={item.status} />
        </span>
        <Link prefetch={false} href={`/item/${item.id}`} aria-label={`View ${title}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc(item.image_url) || "/img/items/placeholder.svg"}
            alt={item.name}
            width={800}
            height={1000}
            loading="lazy"
            decoding="async"
          />
        </Link>
        <div className="item__cta">
          <Link className="btn btn--sm btn--block" prefetch={false} href={`/item/${item.id}`}>
            {out ? "View item" : "View / Borrow"}
          </Link>
        </div>
      </div>
      <div className="item__body">
        <Link prefetch={false} href={`/item/${item.id}`}>
          <h3 className="item__name">{item.name}</h3>
        </Link>
        <div className="item__meta">
          <span>{typeLabel || item.type}</span>
          <span>{item.colour}</span>
        </div>
        {(item.size || backOn) && (
          <div className="item__sizes">
            {item.size && <span>Size {item.size}</span>}
            {backOn && <em className="item__back">Back {backOn}</em>}
          </div>
        )}
      </div>
    </article>
  );
}
