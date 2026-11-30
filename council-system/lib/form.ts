export type ActionState = { error?: string; ok?: string } | null;

export const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const optional = (fd: FormData, k: string) => text(fd, k) || null;

// Money stays a string all the way to numeric(12,2). Never parse to float. Returns null if malformed.
export const money = (v: string) => (/^\d{1,10}(\.\d{1,2})?$/.test(v) ? v : null);
export const positiveMoney = (v: string) => (money(v) && Number(v) > 0 ? v : null);

// Today in Asia/Manila as YYYY-MM-DD.
export const todayManila = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

// Postgres error code → message an officer can act on.
export function dbError(e: { code?: string; message: string }, unique = "That record already exists.") {
  if (e.code === "23505") return unique;
  if (e.code === "42501") return "You don't have permission to do that.";
  return e.message;
}

// Matches no row: lets a query run (and return nothing) when there is no active semester.
export const NO_SEMESTER = "00000000-0000-0000-0000-000000000000";
