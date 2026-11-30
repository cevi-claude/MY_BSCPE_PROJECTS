// Maps parsed roster CSV records (Papa Parse, header: true) to member rows. Pure, so it's testable.

export type RosterCsvRow = {
  id_number: string;
  full_name: string;
  section: string | null;
  year_level: string | null;
  email?: string | null;
};

const ALIASES: Record<keyof RosterCsvRow, string[]> = {
  full_name: ["name", "full name", "full_name", "student name"],
  id_number: ["id number", "id_number", "id no", "id no.", "student id", "id"],
  section: ["section"],
  year_level: ["year level", "year_level", "year"],
  email: ["email", "email address"],
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const clean = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");

export type RosterResult =
  | { error: string }
  | { rows: (RosterCsvRow & { isNew: boolean })[]; skipped: { line: number; reason: string }[] };

export function mapRoster(headers: string[], records: Record<string, string>[], existingIds: Set<string>): RosterResult {
  const col: Partial<Record<keyof RosterCsvRow, string>> = {};
  for (const [key, names] of Object.entries(ALIASES) as [keyof RosterCsvRow, string[]][]) {
    col[key] = headers.find((h) => names.includes(norm(h)));
  }
  if (!col.full_name || !col.id_number) {
    return { error: `The file needs "Name" and "ID Number" columns. Found: ${headers.join(", ") || "none"}.` };
  }

  const rows: (RosterCsvRow & { isNew: boolean })[] = [];
  const skipped: { line: number; reason: string }[] = [];
  const seen = new Set<string>();
  records.forEach((rec, i) => {
    const line = i + 2; // header is line 1
    const row: RosterCsvRow = {
      id_number: clean(rec[col.id_number!]),
      full_name: clean(rec[col.full_name!]),
      section: clean(col.section && rec[col.section]) || null,
      year_level: clean(col.year_level && rec[col.year_level]) || null,
      ...(col.email ? { email: clean(rec[col.email]).toLowerCase() || null } : {}),
    };
    if (!row.id_number || !row.full_name) return skipped.push({ line, reason: "missing name or ID number" });
    if (seen.has(row.id_number)) return skipped.push({ line, reason: `duplicate ID number ${row.id_number}` });
    seen.add(row.id_number);
    rows.push({ ...row, isNew: !existingIds.has(row.id_number) });
  });
  return { rows, skipped };
}
