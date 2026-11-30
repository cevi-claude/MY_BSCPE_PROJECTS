// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { approvedLine, matchesResolution, ordinal, resolutionNo, resolvedPrefix, toSignatories } from "./resolutions.ts";

test("number and ordinal formatting", () => {
  assert.equal(resolutionNo(3, 2026), "Resolution No. 003, Series of 2026");
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st"]);
});

test("approved line with and without a date", () => {
  assert.equal(approvedLine("2026-12-05", "AVR, SVCI"), "APPROVED this 5th day of December, 2026 at AVR, SVCI.");
  assert.equal(approvedLine(null, null), "APPROVED this ____ day of ____________, ______.");
});

test("resolved clauses: first is NOW THEREFORE, rest are FURTHER", () => {
  assert.match(resolvedPrefix(0), /^NOW, THEREFORE, BE IT RESOLVED/);
  assert.equal(resolvedPrefix(1), "RESOLVED FURTHER, ");
});

test("search by number, padded number, year-number, and title", () => {
  const r = { number: 3, series_year: 2026, title: "A Resolution approving the CpE Week budget" };
  for (const q of ["3", "003", "2026-003", "2026", "cpe week", "budget 2026"]) assert.ok(matchesResolution(r, q), q);
  for (const q of ["4", "2025", "sportsfest"]) assert.ok(!matchesResolution(r, q), q);
});

test("signatories normalize from the DB default []", () => {
  assert.deepEqual(toSignatories([]), { officers: [], adviser: "", dean: "" });
  assert.equal(toSignatories({ officers: [{ name: "A", position: "Governor" }], adviser: "B" }).officers.length, 1);
});
