// Attendance rules and QR-export CSV matching. Pure functions, tested in attendance.test.mjs.

// Same rule as generate_event_fines() in SQL.
export const isPresent = (a: { time_in: string | null; time_out: string | null } | undefined, requireTimeOut: boolean) =>
  !!a?.time_in && (!requireTimeOut || !!a.time_out);

// Has a Time In but is missing the Time Out the event requires.
export const noTimeOut = (a: { time_in: string | null; time_out: string | null } | undefined, requireTimeOut: boolean) =>
  !!a?.time_in && !isPresent(a, requireTimeOut);

// Late = scanned Time In after the event's cutoff (Asia/Manila wall time, "HH:MM" or "HH:MM:SS").
// Manual check-ins don't count: their time is when the officer pressed Save, not when the student arrived.
export function isLate(
  a: { time_in: string | null; source?: string | null } | undefined,
  eventDate: string,
  lateAfter: string | null,
) {
  if (!lateAfter || !a?.time_in || a.source === "manual") return false;
  return Date.parse(a.time_in) > Date.parse(`${eventDate}T${lateAfter.slice(0, 5)}:00+08:00`);
}

const clock = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" });
// "08:50:00" → "8:50 AM"
export const clockLabel = (hhmm: string) => clock.format(new Date(`2000-01-01T${hhmm.slice(0, 5)}:00+08:00`));

// Fine in cents for one person. Same rule as generate_event_fines() in SQL: absent → full rate;
// no Time Out → half the rate (rounded to the centavo) if the event says so, else full; present → 0.
// Plus the late fine when the scanned Time In is after the cutoff (added on top: one fine per person per event).
export function fineCents(
  a: { time_in: string | null; time_out: string | null; source?: string | null } | undefined,
  ev: { require_time_out: boolean; half_fine_no_time_out: boolean; date?: string; late_after?: string | null },
  rateCents: number,
  lateCents = 0,
) {
  const late = isLate(a, ev.date ?? "", ev.late_after ?? null) ? lateCents : 0;
  if (isPresent(a, ev.require_time_out)) return late;
  return late + (noTimeOut(a, ev.require_time_out) && ev.half_fine_no_time_out ? Math.round(rateCents / 2) : rateCents);
}

// What generate_event_fines() would create: one fine per active member who owes something.
// Used for the confirm text on the event page and on Home. Rates are in centavos.
export function finesDue(
  ev: { require_time_out: boolean; half_fine_no_time_out: boolean; date?: string; late_after?: string | null },
  rates: { officer: number; member: number; late: number },
  members: { id: string; active: boolean; officer: boolean }[],
  att: Map<string, { time_in: string | null; time_out: string | null; source?: string | null }>,
) {
  const due = members
    .filter((m) => m.active)
    .map((m) => fineCents(att.get(m.id), ev, m.officer ? rates.officer : rates.member, rates.late))
    .filter((c) => c > 0);
  return { count: due.length, total: due.reduce((s, c) => s + c, 0) };
}

// Spec: lowercase, trimmed, collapsed spaces.
export const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

const ALIASES = {
  name: ["name", "full name", "student name"],
  id: ["id number", "id", "id no", "id no.", "student id", "id_number"],
  timeIn: ["time in", "timein", "time_in", "in", "check in", "check-in"],
  timeOut: ["time out", "timeout", "time_out", "out", "check out", "check-out"],
} as const;
export type Column = keyof typeof ALIASES;
export type Columns = Partial<Record<Column, string>>;

export function detectColumns(headers: string[]): Columns {
  const cols: Columns = {};
  for (const key of Object.keys(ALIASES) as Column[]) {
    cols[key] = headers.find((h) => (ALIASES[key] as readonly string[]).includes(normName(h)));
  }
  return cols;
}

// Scan time → UTC ISO string. Times without an offset are Asia/Manila (+08:00). A bare time ("7:52 AM")
// takes the event's date. "" → null, unreadable → "invalid".
export function parseScanTime(raw: string | undefined, eventDate: string): string | null | "invalid" {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/T.*([zZ]|[+-]\d{2}:?\d{2})$/.test(s)) {
    const t = Date.parse(s);
    return Number.isNaN(t) ? "invalid" : new Date(t).toISOString();
  }
  let y: number, mo: number, d: number, rest: string;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T]+(.*)$/);
  if (m) [y, mo, d, rest] = [+m[1], +m[2], +m[3], m[4]];
  else if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ ,]+(.*)$/))) [y, mo, d, rest] = [+m[3], +m[1], +m[2], m[4]];
  else {
    const [ey, em, ed] = eventDate.split("-").map(Number);
    [y, mo, d, rest] = [ey, em, ed, s];
  }
  const t = rest.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?$/);
  if (!t) return "invalid";
  let h = +t[1];
  const min = +t[2];
  const sec = +(t[3] ?? 0);
  const ampm = t[4]?.toUpperCase();
  if (ampm) {
    if (h < 1 || h > 12) return "invalid";
    h = (h % 12) + (ampm === "PM" ? 12 : 0);
  }
  if (h > 23 || min > 59 || sec > 59 || mo < 1 || mo > 12 || d < 1 || d > 31) return "invalid";
  const p = (n: number) => String(n).padStart(2, "0");
  const ms = Date.parse(`${y}-${p(mo)}-${p(d)}T${p(h)}:${p(min)}:${p(sec)}+08:00`);
  return Number.isNaN(ms) ? "invalid" : new Date(ms).toISOString();
}

export type RosterMember = { id: string; id_number: string; full_name: string };
export type Scan = { line: number; name: string; id_number: string; time_in: string | null; time_out: string | null };
export type MatchedScan = {
  member_id: string;
  raw_name: string;
  time_in: string | null;
  time_out: string | null;
  scans: number;
  matched_by: "id" | "name" | "manual";
};

// Earliest Time In, latest Time Out across a member's scans (ISO UTC strings compare correctly as text).
export function mergeScan(into: MatchedScan | undefined, s: Omit<MatchedScan, "scans"> & { scans?: number }): MatchedScan {
  if (!into) return { ...s, scans: s.scans ?? 1 };
  const min = (a: string | null, b: string | null) => (a && b ? (a < b ? a : b) : a ?? b);
  const max = (a: string | null, b: string | null) => (a && b ? (a > b ? a : b) : a ?? b);
  return { ...into, time_in: min(into.time_in, s.time_in), time_out: max(into.time_out, s.time_out), scans: into.scans + (s.scans ?? 1) };
}

export function matchScans(
  records: Record<string, string>[],
  cols: Columns,
  roster: RosterMember[],
  eventDate: string,
) {
  const byId = new Map(roster.map((m) => [m.id_number.trim().toLowerCase(), m]));
  const nameCount = new Map<string, number>();
  roster.forEach((m) => nameCount.set(normName(m.full_name), (nameCount.get(normName(m.full_name)) ?? 0) + 1));
  const byName = new Map(roster.filter((m) => nameCount.get(normName(m.full_name)) === 1).map((m) => [normName(m.full_name), m]));

  const matched = new Map<string, MatchedScan>();
  const unmatched: Scan[] = [];
  const invalid: { line: number; reason: string }[] = [];

  records.forEach((rec, i) => {
    const line = i + 2;
    const name = (cols.name ? rec[cols.name] : "")?.trim() ?? "";
    const idNumber = (cols.id ? rec[cols.id] : "")?.trim() ?? "";
    const tin = parseScanTime(cols.timeIn ? rec[cols.timeIn] : "", eventDate);
    const tout = parseScanTime(cols.timeOut ? rec[cols.timeOut] : "", eventDate);
    if (!name && !idNumber) return;
    if (tin === "invalid" || tout === "invalid") {
      invalid.push({ line, reason: `can't read the time for ${name || idNumber}` });
      return;
    }
    const byIdHit = idNumber ? byId.get(idNumber.toLowerCase()) : undefined;
    const member = byIdHit ?? (name ? byName.get(normName(name)) : undefined);
    if (!member) {
      unmatched.push({ line, name, id_number: idNumber, time_in: tin, time_out: tout });
      return;
    }
    matched.set(
      member.id,
      mergeScan(matched.get(member.id), {
        member_id: member.id,
        raw_name: name,
        time_in: tin,
        time_out: tout,
        matched_by: byIdHit ? "id" : "name",
      }),
    );
  });

  return { matched, unmatched, invalid };
}
