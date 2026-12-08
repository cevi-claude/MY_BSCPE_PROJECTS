// Turns an audit_log row (before/after JSON) into something a person can read. Pure, tested.

type Json = Record<string, unknown> | null;
// Names for the ids a row points at (members, events); the page fills these from the DB.
export type Names = { member?: Map<string, string>; event?: Map<string, string> };

const HIDDEN = new Set(["id", "org_id", "created_at", "recorded_by", "received_by", "semester_id", "posted_by", "certified_by"]);
const LABEL_FIELDS = ["name", "title", "description", "platform"];
const MONEY = new Set(["amount", "late_fine", "member_fine", "officer_fine"]);

export const TABLE_LABEL: Record<string, string> = {
  obligations: "Charge",
  payments: "Payment",
  expenses: "Expense",
  events: "Event",
  attendance: "Attendance",
  resolutions: "Resolution",
};
export const TABLE_PLURAL: Record<string, string> = {
  obligations: "charges",
  payments: "payments",
  expenses: "expenses",
  events: "events",
  attendance: "check-ins",
  resolutions: "resolutions",
};

const FIELD_LABEL: Record<string, string> = {
  late_after: "Late after",
  half_fine_no_time_out: "Half fine without Time Out",
  require_time_out: "Time Out required",
  fines_generated: "Fines generated",
  member_fine: "Member fine",
  officer_fine: "Officer fine",
  due_date: "Due",
  paid_at: "Paid",
  receipt_no: "OR no.",
  receipt_path: "Receipt",
  approved_date: "Approved",
  series_year: "Series of",
  time_in: "Time In",
  time_out: "Time Out",
  raw_name: "Name in file",
  certified_at: "Certified",
};
export const fieldLabel = (k: string) => FIELD_LABEL[k] ?? k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, " ");

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const day = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
const stamp = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
const clock = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export function show(k: string, v: unknown) {
  if (v == null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (MONEY.has(k) && !Number.isNaN(Number(v))) return peso.format(Number(v));
  if (Array.isArray(v)) return v.filter((x) => x !== "" && x != null).map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(" / ") || "—";
  if (typeof v === "object") return JSON.stringify(v);
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return day.format(new Date(`${s}T00:00:00+08:00`));
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return stamp.format(new Date(s));
  if (/^\d{2}:\d{2}(:\d{2})?$/.test(s)) return clock(s);
  return s;
}

export function describeChange(action: string, before: Json, after: Json, names: Names = {}) {
  const row = after ?? before ?? {};
  const id = (k: string) => (typeof row[k] === "string" ? (row[k] as string) : "");
  const own = LABEL_FIELDS.map((f) => row[f]).find((v) => typeof v === "string" && v) as string | undefined;
  // Who and what: member, the row's own name/description (or resolution number), the event, the amount.
  const label = [
    names.member?.get(id("member_id")),
    own ?? (row.number != null ? `No. ${String(row.number).padStart(3, "0")}` : undefined),
    own ? undefined : names.event?.get(id("event_id")),
    row.amount != null ? show("amount", row.amount) : undefined,
  ]
    .filter(Boolean)
    .join(" · ");

  let changes: { field: string; from: string; to: string }[] = [];
  if (action === "update" && before && after) {
    changes = Object.keys(after)
      .filter((k) => !HIDDEN.has(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
      .map((k) => ({ field: fieldLabel(k), from: show(k, before[k]), to: show(k, after[k]) }));
  } else {
    const src = (action === "delete" ? before : after) ?? {};
    changes = Object.keys(src)
      .filter((k) => !HIDDEN.has(k) && src[k] != null && src[k] !== "" && !k.endsWith("_id"))
      .map((k) => ({ field: fieldLabel(k), from: action === "delete" ? show(k, src[k]) : "", to: action === "delete" ? "" : show(k, src[k]) }));
  }
  return { label, changes };
}

// Rows written by one action (same person, table, action, and transaction time) become one group.
export function groupRows<T extends { actor_id: string | null; action: string; table_name: string; created_at: string }>(rows: T[]) {
  const groups: T[][] = [];
  for (const r of rows) {
    const g = groups.at(-1);
    const head = g?.[0];
    if (head && head.actor_id === r.actor_id && head.action === r.action && head.table_name === r.table_name && head.created_at === r.created_at) g.push(r);
    else groups.push([r]);
  }
  return groups;
}
