// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { clockLabel, detectColumns, fineCents, isLate, isPresent, matchScans, noTimeOut, parseScanTime, finesDue } from "./attendance.ts";

test("parses export time formats as Asia/Manila", () => {
  assert.equal(parseScanTime("2026-12-05 07:52", "2026-12-05"), "2026-12-04T23:52:00.000Z");
  assert.equal(parseScanTime("12/5/2026 7:52 PM", "2026-12-05"), "2026-12-05T11:52:00.000Z");
  assert.equal(parseScanTime("12:03 AM", "2026-12-05"), "2026-12-04T16:03:00.000Z");
  assert.equal(parseScanTime("2026-12-05T07:52:00Z", "2026-12-05"), "2026-12-05T07:52:00.000Z");
  assert.equal(parseScanTime("", "2026-12-05"), null);
  assert.equal(parseScanTime("half past seven", "2026-12-05"), "invalid");
  assert.equal(parseScanTime("25:00", "2026-12-05"), "invalid");
});

test("matches by ID, then unique name; merges duplicate scans; keeps unmatched", () => {
  const headers = ["Name", "ID Number", "Time In", "Time Out"];
  const cols = detectColumns(headers);
  assert.deepEqual(cols, { name: "Name", id: "ID Number", timeIn: "Time In", timeOut: "Time Out" });

  const roster = [
    { id: "m1", id_number: "2023-0001", full_name: "Juan Dela Cruz" },
    { id: "m2", id_number: "2023-0002", full_name: "Maria Santos" },
    { id: "m3", id_number: "2023-0003", full_name: "Pedro Reyes" },
  ];
  const row = (Name, id, tin, tout) => ({ Name, "ID Number": id, "Time In": tin, "Time Out": tout });
  const { matched, unmatched, invalid } = matchScans(
    [
      row("Juan Dela Cruz", "2023-0001", "2026-12-05 07:52", "2026-12-05 12:03"),
      row("Juan Dela Cruz", "2023-0001", "2026-12-05 07:50", ""), // duplicate: earlier in
      row("  maria   SANTOS ", "WRONG-ID", "2026-12-05 07:58", "2026-12-05 12:01"), // name fallback
      row("Unknown Visitor", "2024-9999", "2026-12-05 08:30", "2026-12-05 09:00"),
      row("Pedro Reyes", "2023-0003", "soon", ""),
    ],
    cols,
    roster,
    "2026-12-05",
  );

  const juan = matched.get("m1");
  assert.equal(juan.scans, 2);
  assert.equal(juan.time_in, "2026-12-04T23:50:00.000Z");
  assert.equal(juan.time_out, "2026-12-05T04:03:00.000Z");
  assert.equal(matched.get("m2").matched_by, "name");
  assert.deepEqual(unmatched.map((u) => u.line), [5]);
  assert.deepEqual(invalid.map((u) => u.line), [6]);
});

test("present needs Time In, and Time Out when required", () => {
  assert.equal(isPresent({ time_in: "x", time_out: null }, false), true);
  assert.equal(isPresent({ time_in: "x", time_out: null }, true), false);
  assert.equal(isPresent(undefined, false), false);
});

test("half fine for a missing Time Out only when the event asks for it", () => {
  const both = { time_in: "x", time_out: "y" };
  const inOnly = { time_in: "x", time_out: null };
  const half = { require_time_out: true, half_fine_no_time_out: true };
  const full = { require_time_out: true, half_fine_no_time_out: false };
  assert.equal(fineCents(both, half, 5000), 0);
  assert.equal(fineCents(undefined, half, 5000), 5000); // absent: full fine
  assert.equal(fineCents(inOnly, half, 5000), 2500); // no Time Out: half
  assert.equal(fineCents(inOnly, half, 2525), 1263); // rounds like SQL round(12.625, 2)
  assert.equal(fineCents(inOnly, full, 5000), 5000); // setting off: counts as absent
  assert.equal(fineCents(inOnly, { require_time_out: false, half_fine_no_time_out: true }, 5000), 0); // Time Out not required
  assert.equal(noTimeOut(inOnly, true), true);
  assert.equal(noTimeOut(undefined, true), false);
});

test("late = scanned Time In after the cutoff, Manila time", () => {
  const at = (hhmm) => ({ time_in: parseScanTime(`2026-12-05 ${hhmm}`, "2026-12-05") });
  assert.equal(isLate(at("08:50"), "2026-12-05", "08:50:00"), false); // on the dot is on time
  assert.equal(isLate(at("08:51"), "2026-12-05", "08:50:00"), true);
  assert.equal(isLate(at("09:17"), "2026-12-05", "08:50"), true);
  assert.equal(isLate(at("09:17"), "2026-12-05", null), false); // no cutoff set
  assert.equal(isLate({ ...at("09:17"), source: "manual" }, "2026-12-05", "08:50"), false); // manual time = save time
  assert.equal(isLate(undefined, "2026-12-05", "08:50"), false);
  assert.match(clockLabel("08:50:00"), /^8:50\s?AM$/i);
});

test("late fine is added on top of whatever else the person owes", () => {
  const ev = { require_time_out: true, half_fine_no_time_out: true, date: "2026-12-05", late_after: "08:50:00" };
  const scan = (tin, tout) => ({ time_in: parseScanTime(`2026-12-05 ${tin}`, "2026-12-05"), time_out: tout });
  assert.equal(fineCents(scan("08:40", "x"), ev, 5000, 2000), 0); // on time, present
  assert.equal(fineCents(scan("09:17", "x"), ev, 5000, 2000), 2000); // late, present
  assert.equal(fineCents(scan("09:17", null), ev, 5000, 2000), 4500); // late + half for no Time Out
  assert.equal(fineCents(undefined, ev, 5000, 2000), 5000); // absent: never late
  assert.equal(fineCents({ ...scan("09:17", "x"), source: "manual" }, ev, 5000, 2000), 0); // manual: not late
  assert.equal(fineCents(scan("09:17", "x"), { ...ev, late_after: null }, 5000, 2000), 0); // no cutoff
  assert.equal(fineCents(scan("09:17", "x"), ev, 5000), 0); // no late fine set
});

test("finesDue: active members only, officer and member rates, late on top", () => {
  const ev = { require_time_out: false, half_fine_no_time_out: false, date: "2026-12-05", late_after: "08:00" };
  const rates = { officer: 5000, member: 2500, late: 1000 };
  const members = [
    { id: "a", active: true, officer: true }, // absent officer: 50
    { id: "b", active: true, officer: false }, // absent member: 25
    { id: "c", active: true, officer: false }, // present on time: 0
    { id: "d", active: true, officer: false }, // present, late: 10
    { id: "e", active: false, officer: false }, // inactive: never fined
  ];
  const att = new Map([
    ["c", { time_in: "2026-12-05T07:50:00+08:00", time_out: null }],
    ["d", { time_in: "2026-12-05T08:30:00+08:00", time_out: null }],
  ]);
  assert.deepEqual(finesDue(ev, rates, members, att), { count: 3, total: 8500 });
  assert.deepEqual(finesDue(ev, rates, [], new Map()), { count: 0, total: 0 });
});
