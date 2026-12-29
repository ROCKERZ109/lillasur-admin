import type { Announcement } from "@/types";

const announcementThemes = ["midnight", "flour", "olive"] as const;
const announcementFonts = ["display", "body"] as const;

export function isSafeAnnouncementUrl(value: string): boolean {
  if (!value || /[\s\\]/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function validateAnnouncement(value: Omit<Announcement, "id">): void {
  const limits = {
    titleSv: 120,
    title: 120,
    messageSv: 800,
    message: 800,
    image: 2048,
    imageAltSv: 160,
    imageAlt: 160,
    linkUrl: 2048,
    linkLabelSv: 60,
    linkLabel: 60,
  } as const;
  for (const [field, limit] of Object.entries(limits)) {
    const text = value[field as keyof typeof limits];
    if (typeof text !== "string" || text.length > limit)
      throw new Error(`Invalid ${field} (maximum ${limit} characters).`);
  }
  if (!value.titleSv.trim() || !value.messageSv.trim())
    throw new Error("Swedish title and message are required.");
  if (Boolean(value.title.trim()) !== Boolean(value.message.trim()))
    throw new Error(
      "Provide both English title and message, or leave both empty.",
    );
  if (
    value.image &&
    (!isSafeAnnouncementUrl(value.image) || !value.imageAltSv.trim())
  )
    throw new Error("Provide a safe image URL and Swedish image description.");
  if (
    value.linkUrl &&
    (!isSafeAnnouncementUrl(value.linkUrl) || !value.linkLabelSv.trim())
  )
    throw new Error("Provide a safe link URL and Swedish button label.");
  if (
    typeof value.published !== "boolean" ||
    !Number.isInteger(value.sortOrder) ||
    value.sortOrder < 0
  )
    throw new Error("Invalid publication status or display order.");
  for (const date of [value.startsAt, value.endsAt]) {
    if (
      typeof date !== "string" ||
      (date &&
        (!/^\d{4}-\d{2}-\d{2}T/.test(date) ||
          !Number.isFinite(Date.parse(date))))
    )
      throw new Error("Invalid publication date.");
  }
  if (
    value.startsAt &&
    value.endsAt &&
    Date.parse(value.endsAt) <= Date.parse(value.startsAt)
  )
    throw new Error("End time must be after start time.");
  if (
    (value.theme !== undefined && !announcementThemes.includes(value.theme)) ||
    (value.headingFont !== undefined &&
      !announcementFonts.includes(value.headingFont)) ||
    (value.bodyFont !== undefined &&
      !announcementFonts.includes(value.bodyFont))
  ) {
    throw new Error("Invalid announcement theme or font.");
  }
}

export function getActiveAnnouncements(
  items: Announcement[],
  now: number = Date.now(),
): Announcement[] {
  return items
    .filter((item) => {
      try {
        validateAnnouncement(item);
        return (
          item.published &&
          (!item.startsAt || Date.parse(item.startsAt) <= now) &&
          (!item.endsAt || now < Date.parse(item.endsAt))
        );
      } catch {
        return false;
      }
    })
    .sort(
      (first, second) =>
        first.sortOrder - second.sortOrder || first.id.localeCompare(second.id),
    );
}
