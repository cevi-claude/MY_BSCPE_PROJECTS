// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { mapRoster } from "./roster-csv.ts";

test("maps headers case-insensitively, flags new vs existing, skips bad and duplicate rows", () => {
  const headers = ["NAME", "Id  Number", "Section", "Year Level"];
  const records = [
    { NAME: " Juan  Dela Cruz ", "Id  Number": "2023-0001", Section: "A", "Year Level": "3" },
    { NAME: "Maria Santos", "Id  Number": "2023-0002", Section: "", "Year Level": "" },
    { NAME: "", "Id  Number": "2023-0003", Section: "A", "Year Level": "3" },
    { NAME: "Juan Again", "Id  Number": "2023-0001", Section: "B", "Year Level": "3" },
  ];
  const out = mapRoster(headers, records, new Set(["2023-0002"]));
  assert.deepEqual(out.rows, [
    { id_number: "2023-0001", full_name: "Juan Dela Cruz", section: "A", year_level: "3", isNew: true },
    { id_number: "2023-0002", full_name: "Maria Santos", section: null, year_level: null, isNew: false },
  ]);
  assert.deepEqual(out.skipped.map((s) => s.line), [4, 5]);
});

test("errors when required columns are missing", () => {
  assert.match(mapRoster(["Student", "Course"], [], new Set()).error, /Name.*ID Number/);
});
