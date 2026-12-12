export type ActionState = { error?: string; ok?: string } | null;

export const text = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
export const optional = (fd: FormData, k: string) => text(fd, k) || null;
// "n/a", "none", "-" typed into an optional field mean blank, so filters don't grow a fake "n/a" option.
export const notNone = (v: string | null) => (v && /^(n\/?a|none|-+|—)$/i.test(v.trim()) ? null : v);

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

// "Paid on" from a form. Blank or today → no value, so the DB stamps now() and same-day order stays right.
// An earlier day → noon Manila that day. Future dates are refused.
export function paidOn(fd: FormData, today = todayManila()): { at?: string; error?: string } {
  const d = text(fd, "paid_on");
  if (!d || d === today) return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { error: "Pick a valid payment date." };
  if (d > today) return { error: "The payment date can't be in the future." };
  return { at: `${d}T12:00:00+08:00` };
}

// Spread one payment over charges in the order given (oldest first). null: more than they owe.
export function allocate(cents: number, charges: { id: string; remaining: number }[]) {
  const out: { id: string; cents: number }[] = [];
  let left = cents;
  for (const c of charges) {
    if (left <= 0) break;
    const take = Math.min(left, c.remaining);
    if (take > 0) out.push({ id: c.id, cents: take });
    left -= take;
  }
  return left > 0 ? null : out;
}

// Suggested next OR number: the last one plus one, keeping its zero padding ("0187" → "0188").
// Only for plain numbers; anything else (or none yet) suggests nothing.
// ponytail: a suggestion, not a sequence; two officers can pick the same one. A DB sequence per council fixes that.
export function nextReceipt(last: string | null | undefined) {
  if (!last || !/^\d{1,12}$/.test(last)) return "";
  return String(Number(last) + 1).padStart(last.length, "0");
}
