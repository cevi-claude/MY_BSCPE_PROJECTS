// Caption templates for social posts. Pure, tested in captions.test.mjs. An AI option can come later
// through a server route; these stay as the fallback.

export type CaptionEvent = { name: string; date: string; venue: string | null };
export type CaptionInput = { title: string; body: string; orgShort: string; event?: CaptionEvent | null };

export const DEFAULT_PLATFORMS = ["FB Page", "Messenger GC"];
export const REMINDER_OFFSETS = [7, 3, 1, 0];

const longDate = new Intl.DateTimeFormat("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "Asia/Manila" });
const shortDate = new Intl.DateTimeFormat("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "Asia/Manila" });
const asDate = (d: string) => new Date(`${d}T00:00:00+08:00`);

export const hashtag = (s: string) => "#" + s.replace(/[^\p{L}\p{N}]+/gu, "");

// Group chats get the short version; everything else (FB Page, IG...) gets the full one.
export const isShortPlatform = (platform: string) => /gc|group|messenger|chat|sms/i.test(platform);

// Keeps line breaks (a GC message reads fine with them); only runs of spaces and blank lines collapse.
function clip(s: string, max: number) {
  const t = s.trim().replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{2,}/g, "\n");
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(" ") > max * 0.6 ? cut.lastIndexOf(" ") : max).replace(/[,.;:]$/, "") + "…";
}

const tidy = (lines: (string | false | null | undefined)[]) =>
  lines
    .filter((l): l is string => typeof l === "string")
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export function fbCaption({ title, body, orgShort, event }: CaptionInput) {
  return tidy([
    `📢 ${title.trim().toUpperCase()}`,
    "",
    body.trim(),
    "",
    event && `🗓️ ${longDate.format(asDate(event.date))}`,
    event?.venue && `📍 ${event.venue}`,
    "",
    hashtag(orgShort),
  ]);
}

export function gcCaption({ title, body, event }: CaptionInput) {
  return tidy([
    `📢 ${title.trim()}`,
    body.trim() && clip(body, 200),
    event && `🗓️ ${shortDate.format(asDate(event.date))}${event.venue ? ` · 📍 ${event.venue}` : ""}`,
  ]);
}

export const countdown = (daysBefore: number) => (daysBefore === 0 ? "TODAY" : daysBefore === 1 ? "TOMORROW" : `${daysBefore} DAYS TO GO`);

export function reminderCaption(input: CaptionInput & { event: CaptionEvent }, daysBefore: number, platform: string) {
  const head = `⏰ ${countdown(daysBefore)}: ${input.event.name}`;
  return isShortPlatform(platform) ? tidy([head, gcCaption(input)]) : tidy([head, "", fbCaption(input)]);
}

// YYYY-MM-DD minus n days (calendar math in UTC, so no timezone drift).
export function daysBeforeDate(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d - n)).toISOString().slice(0, 10);
}
