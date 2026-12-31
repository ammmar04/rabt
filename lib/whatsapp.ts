import { fullDate, type Lending, type Request, type ReturnBucket } from "./types";
import { isoDate, time24, waDigits, whatsapp } from "./validate";

function salam(name: string) {
  return name?.trim() ? `Salam ${name.trim()}!` : "Salam!";
}

// Most garment names already include the colour.
function garment(item: Request | Lending) {
  const name = item.item_name.trim();
  const colour = item.item_colour?.trim();
  if (!name) return colour;
  return colour && !name.toLowerCase().includes(colour.toLowerCase()) ? `${name} — ${colour}` : name;
}

function pickupSlot(request: Request) {
  const date = isoDate(request.requested_date, { label: "Collection date" }).value;
  const time = time24(request.requested_time, { label: "Collection time" }).value;
  if (!date || !time) return null;

  // A selected slot is already in campus time.
  const hour = Number(time.slice(0, 2));
  const clock = `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? "AM" : "PM"}`;
  return `${fullDate(date)} at ${clock}`;
}

export function requestMessage(request: Request): string {
  const item = garment(request) || request.item_id || "your item";
  const size = request.size ? ` (Size ${request.size})` : "";
  const pickup = pickupSlot(request);
  return [
    `${salam(request.person_name)} 🤍`,
    "I trust you’re doing well.",
    `This is Rabt reaching out regarding your request ${request.ref} for ${item}${size}.`,
    pickup
      ? `You selected ${pickup} for collection. Could you please confirm if this works for you?`
      : "Could you please share a convenient date and time for collection?",
    "Also, kindly share your expected return date and time so we can update it on the Rabt portal.",
    pickup ? "Please confirm both details in your reply." : "Please include both details in your reply.",
    "Looking forward to having you be a part of Rabt! 🌿",
  ].join("\n\n");
}

export function returnWhatsAppLink(lending: Lending, bucket: ReturnBucket): string | null {
  if (lending.returned_at || lending.contact_method !== "WhatsApp") return null;
  const phone = whatsapp(lending.contact_value).value;
  const wa = phone && waDigits(phone);
  if (!wa || wa.startsWith("0")) return null;

  let reminder = "Could we agree on a date and time for your Rabt Wardrobe return?";
  if (lending.due_date) {
    const due = bucket === "today" ? "is due today"
      : `${bucket === "overdue" ? "was" : "is"} due on ${fullDate(lending.due_date)}`;
    reminder = `Just a gentle reminder that your Rabt Wardrobe return ${due}.`;
  }

  const item = [garment(lending), lending.item_size && `Size ${lending.item_size}`, lending.item_id];
  const message = [
    `${salam(lending.borrower_name)} I trust you're doing well and that everything went smoothly with your borrowed item (${item.filter(Boolean).join(", ")}). 🤍`,
    `${reminder} Whenever convenient, please coordinate the return with us so we can make the item available for another student who might need it.`,
    "Thank you for being a part of Rabt and helping us keep this little circle of sharing going. 🌿",
  ].join("\n\n");
  return `https://wa.me/${wa}?text=${encodeURIComponent(message)}`;
}
