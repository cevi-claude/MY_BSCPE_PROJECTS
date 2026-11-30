// Turns an audit_log row (before/after JSON) into something a person can read. Pure, tested.

type Json = Record<string, unknown> | null;

const HIDDEN = new Set(["id", "org_id", "created_at", "recorded_by", "received_by", "semester_id"]);
const LABEL_FIELDS = ["name", "title", "description", "full_name", "platform"];

export const TABLE_LABEL: Record<string, string> = {
  obligations: "Charge",
  payments: "Payment",
  expenses: "Expense",
  events: "Event",
  attendance: "Attendance",
  resolutions: "Resolution",
};

const show = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

export function describeChange(action: string, before: Json, after: Json) {
  const row = after ?? before ?? {};
  const label =
    LABEL_FIELDS.map((f) => row[f]).find((v) => typeof v === "string" && v) ??
    (row.amount != null ? `₱${row.amount}` : row.number != null ? `No. ${row.number}` : "");

  let changes: { field: string; from: string; to: string }[] = [];
  if (action === "update" && before && after) {
    changes = Object.keys(after)
      .filter((k) => !HIDDEN.has(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
      .map((k) => ({ field: k, from: show(before[k]), to: show(after[k]) }));
  } else {
    const src = (action === "delete" ? before : after) ?? {};
    changes = Object.keys(src)
      .filter((k) => !HIDDEN.has(k) && src[k] != null && src[k] !== "" && !k.endsWith("_id"))
      .map((k) => ({ field: k, from: action === "delete" ? show(src[k]) : "", to: action === "delete" ? "" : show(src[k]) }));
  }
  return { label: String(label), changes };
}
