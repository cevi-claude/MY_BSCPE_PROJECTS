// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { allocate, nextReceipt, notNone, paidOn } from "./form.ts";

const fd = (v) => { const f = new FormData(); if (v !== undefined) f.set("paid_on", v); return f; };

test("paidOn: blank or today lets the DB stamp now()", () => {
  assert.deepEqual(paidOn(fd(), "2026-12-08"), {});
  assert.deepEqual(paidOn(fd("2026-12-08"), "2026-12-08"), {});
});

test("paidOn: an earlier day is noon Manila", () => {
  assert.deepEqual(paidOn(fd("2026-12-05"), "2026-12-08"), { at: "2026-12-05T12:00:00+08:00" });
});

test("paidOn: future or malformed dates are refused", () => {
  assert.ok(paidOn(fd("2026-12-09"), "2026-12-08").error);
  assert.ok(paidOn(fd("12/05/2026"), "2026-12-08").error);
});

test("notNone: placeholder words become blank, real values stay", () => {
  for (const v of ["n/a", "N/A", "na", "None", "-", "--", "—"]) assert.equal(notNone(v), null, v);
  assert.equal(notNone("BSCpE 4-A"), "BSCpE 4-A");
  assert.equal(notNone("Nathan"), "Nathan");
  assert.equal(notNone(null), null);
});

test("allocate: oldest first, partial on the last one, refuses overpaying", () => {
  const ch = [{ id: "a", remaining: 2500 }, { id: "b", remaining: 5000 }];
  assert.deepEqual(allocate(7500, ch), [{ id: "a", cents: 2500 }, { id: "b", cents: 5000 }]);
  assert.deepEqual(allocate(3000, ch), [{ id: "a", cents: 2500 }, { id: "b", cents: 500 }]);
  assert.deepEqual(allocate(1000, ch), [{ id: "a", cents: 1000 }]);
  assert.equal(allocate(7501, ch), null);
  assert.equal(allocate(100, []), null);
});

test("nextReceipt: keeps padding, ignores non-numbers", () => {
  assert.equal(nextReceipt("0187"), "0188");
  assert.equal(nextReceipt("0999"), "1000");
  assert.equal(nextReceipt("41"), "42");
  assert.equal(nextReceipt("OR-12"), "");
  assert.equal(nextReceipt(null), "");
});
