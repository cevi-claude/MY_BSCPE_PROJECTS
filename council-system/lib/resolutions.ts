// Standard Philippine student council resolution format. Pure, tested in resolutions.test.mjs.
// When the council's own template arrives, the wording here is what changes.

export type Signatories = { officers: { name: string; position: string }[]; adviser: string; dean: string };
export const emptySignatories = (): Signatories => ({ officers: [], adviser: "", dean: "" });

// Old rows default to [] in the DB; normalize anything to the object shape.
export function toSignatories(v: unknown): Signatories {
  const o = (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Partial<Signatories>;
  return {
    officers: Array.isArray(o.officers) ? o.officers.filter((x) => x && typeof x.name === "string") : [],
    adviser: typeof o.adviser === "string" ? o.adviser : "",
    dean: typeof o.dean === "string" ? o.dean : "",
  };
}

export const resolutionNo = (number: number, year: number) => `Resolution No. ${String(number).padStart(3, "0")}, Series of ${year}`;

export function ordinal(n: number) {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${s}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function approvedLine(date: string | null, place: string | null) {
  if (!date) return `APPROVED this ____ day of ____________, ______${place ? ` at ${place}` : ""}.`;
  const [y, m, d] = date.split("-").map(Number);
  return `APPROVED this ${ordinal(d)} day of ${MONTHS[m - 1]}, ${y}${place ? ` at ${place}` : ""}.`;
}

export const whereasPrefix = () => "WHEREAS, ";
export const resolvedPrefix = (i: number) => (i === 0 ? "NOW, THEREFORE, BE IT RESOLVED, as it is hereby resolved, " : "RESOLVED FURTHER, ");

// Search by number ("3", "003", "2026-003"), year, or title words.
export function matchesResolution(r: { number: number; series_year: number; title: string }, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const no = String(r.number).padStart(3, "0");
  const keys = [String(r.number), no, `${r.series_year}-${no}`, String(r.series_year), r.title.toLowerCase()];
  return q.split(/\s+/).every((w) => keys.some((k) => k.includes(w) || k === w.replace(/^0+/, "")));
}

// Why a resolution can't be approved yet, or null. Blank clauses and the starter title don't count.
export function approvalProblem(r: { title: string | null; whereas: unknown; resolved: unknown }) {
  const filled = (v: unknown) => Array.isArray(v) && v.some((c) => typeof c === "string" && c.trim() !== "");
  const title = (r.title ?? "").trim().toUpperCase();
  if (!title || title === "A RESOLUTION") return "Write the full title first.";
  if (!filled(r.whereas)) return "Add at least one WHEREAS clause first.";
  if (!filled(r.resolved)) return "Add at least one RESOLVED clause first.";
  return null;
}
