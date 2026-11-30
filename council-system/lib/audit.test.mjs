// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { describeChange } from "./audit.ts";

test("update lists only changed, visible fields", () => {
  const before = { id: "1", org_id: "o", amount: 150, description: "Dues", due_date: null };
  const after = { id: "1", org_id: "o", amount: 200, description: "Dues", due_date: "2026-12-10" };
  const d = describeChange("update", before, after);
  assert.equal(d.label, "Dues");
  assert.deepEqual(d.changes, [
    { field: "amount", from: "150", to: "200" },
    { field: "due_date", from: "—", to: "2026-12-10" },
  ]);
});

test("insert and delete show the row's own values, not ids", () => {
  const row = { id: "1", member_id: "m", amount: 25, type: "fine", obligation_id: "x" };
  assert.deepEqual(describeChange("insert", null, row), {
    label: "₱25",
    changes: [
      { field: "amount", from: "", to: "25" },
      { field: "type", from: "", to: "fine" },
    ],
  });
  assert.equal(describeChange("delete", { name: "GA", date: "2026-12-05" }, null).changes[0].from, "GA");
});
