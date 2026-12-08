// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { describeChange, groupRows, show } from "./audit.ts";

test("update lists only changed, visible fields, in plain words", () => {
  const before = { id: "1", org_id: "o", amount: 150, description: "Dues", due_date: null };
  const after = { id: "1", org_id: "o", amount: 200, description: "Dues", due_date: "2026-12-10" };
  const d = describeChange("update", before, after);
  assert.equal(d.label, "Dues · ₱200.00");
  assert.deepEqual(d.changes, [
    { field: "Amount", from: "₱150.00", to: "₱200.00" },
    { field: "Due", from: "—", to: "Dec 10, 2026" },
  ]);
});

test("insert and delete show the row's own values, not ids", () => {
  const row = { id: "1", member_id: "m", amount: 25, type: "fine", obligation_id: "x" };
  assert.deepEqual(describeChange("insert", null, row), {
    label: "₱25.00",
    changes: [
      { field: "Amount", from: "", to: "₱25.00" },
      { field: "Type", from: "", to: "fine" },
    ],
  });
  assert.equal(describeChange("delete", { name: "GA", date: "2026-12-05" }, null).changes[0].from, "GA");
});

test("labels name the member and event behind the ids", () => {
  const names = { member: new Map([["m", "Ana Reyes"]]), event: new Map([["e", "General Assembly"]]) };
  assert.equal(describeChange("insert", null, { member_id: "m", event_id: "e", source: "manual" }, names).label, "Ana Reyes · General Assembly");
  assert.equal(describeChange("insert", null, { member_id: "m", amount: 100, type: "payment" }, names).label, "Ana Reyes · ₱100.00");
});

test("values read like people write them", () => {
  assert.equal(show("late_after", "08:50:00"), "8:50 AM");
  assert.equal(show("late_after", "13:05:00"), "1:05 PM");
  assert.equal(show("locked", false), "No");
  assert.equal(show("whereas", ["a", "", "b"]), "a / b");
});

test("rows from one action group together", () => {
  const r = (actor, at, table = "obligations") => ({ actor_id: actor, action: "insert", table_name: table, created_at: at });
  const groups = groupRows([r("a", "t1"), r("a", "t1"), r("a", "t1"), r("b", "t1"), r("a", "t2"), r("a", "t2", "payments")]);
  assert.deepEqual(groups.map((g) => g.length), [3, 1, 1, 1]);
});
