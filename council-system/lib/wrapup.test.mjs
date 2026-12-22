// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { approvedDuring, laterThan, rate, termCash } from "./wrapup.ts";

const sem = (id, start_date, end_date, is_active = false, created_at = "2026-11-30T00:00:00Z") => ({ id, name: id, start_date, end_date, is_active, created_at });
const first = sem("1st", "2026-08-01", "2026-12-20");
const second = sem("2nd", "2027-01-05", null, true);

test("cash carries from one semester to the next", () => {
  const t1 = { income: 100_00, expenses: 30_00 };
  const t2 = { income: 50_00, expenses: 80_00 };
  const all = { income: 150_00, expenses: 110_00 };
  assert.deepEqual(termCash(all, t1, [t2]), { opening: 0, closing: 70_00 });
  assert.deepEqual(termCash(all, t2, []), { opening: 70_00, closing: 40_00 }); // latest = all-time cash
});

test("later semesters go by start date, then by when they were added", () => {
  assert.deepEqual(laterThan(first, [second, first]).map((s) => s.id), ["2nd"]);
  assert.deepEqual(laterThan(second, [second, first]), []);
  const a = sem("a", null, null, false, "2026-06-01T00:00:00Z");
  const b = sem("b", null, null, false, "2026-06-01T09:00:00Z");
  assert.deepEqual(laterThan(a, [a, b]).map((s) => s.id), ["b"]);
  assert.deepEqual(laterThan(b, [a, b]), []);
});

test("resolutions go by approval date, both ends included", () => {
  const r = ["2026-07-31", "2026-08-01", "2026-12-20", "2026-12-21", "2027-02-01", null].map((approved_date) => ({ approved_date }));
  assert.deepEqual(approvedDuring(first, r).map((x) => x.approved_date), ["2026-08-01", "2026-12-20"]);
  assert.deepEqual(approvedDuring(second, r).map((x) => x.approved_date), ["2027-02-01"]);
  assert.equal(approvedDuring(sem("x", null, null, true), r), null);
  assert.equal(approvedDuring(sem("x", "2026-08-01", null), r), null);
});

test("attendance rate", () => {
  assert.equal(rate(2, 3), 67);
  assert.equal(rate(0, 0), null);
});
