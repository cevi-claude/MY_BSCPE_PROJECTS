// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { crc32, toCsv, toXlsx } from "./export.ts";

test("csv quotes commas, quotes, newlines and starts with a BOM", () => {
  assert.equal(toCsv(["a", "b"], [["x,y", 'say "hi"'], [null, 150]]), '﻿a,b\r\n"x,y","say ""hi"""\r\n,150');
});

test("crc32 matches the standard check value", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("xlsx is a 5-entry zip with escaped inline strings and numeric cells", () => {
  const bytes = toXlsx(["Name", "Amount"], [["Dela Cruz & Sons <ñ>", 150.5]], "Report");
  const text = new TextDecoder().decode(bytes);
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]); // "PK\3\4"
  const end = bytes.length - 22;
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  assert.equal(view.getUint32(end, true), 0x06054b50);
  assert.equal(view.getUint16(end + 10, true), 5);
  assert.match(text, /<t xml:space="preserve">Dela Cruz &amp; Sons &lt;ñ&gt;<\/t>/);
  assert.match(text, /<c r="B2"><v>150.5<\/v><\/c>/);
});
