// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { daysBeforeDate, fbCaption, gcCaption, hashtag, isShortPlatform, reminderCaption } from "./captions.ts";

const input = {
  title: "General Assembly",
  body: "All CpE students are required to attend. Bring your ID.",
  orgShort: "CpE Council",
  event: { name: "General Assembly", date: "2026-12-05", venue: "AVR" },
};

test("fb caption has title, body, long date, venue, hashtag", () => {
  const c = fbCaption(input);
  assert.match(c, /^📢 GENERAL ASSEMBLY\n\nAll CpE students/);
  assert.match(c, /🗓️ Saturday, December 5, 2026/);
  assert.match(c, /📍 AVR\n\n#CpECouncil$/);
});

test("captions without an event or body skip those lines cleanly", () => {
  assert.equal(fbCaption({ ...input, body: "", event: null }), "📢 GENERAL ASSEMBLY\n\n#CpECouncil");
  assert.equal(gcCaption({ ...input, body: "", event: null }), "📢 General Assembly");
});

test("gc caption clips long bodies on a word boundary", () => {
  const c = gcCaption({ ...input, body: "word ".repeat(80) });
  const line = c.split("\n")[1];
  assert.ok(line.length <= 201 && line.endsWith("…"), line);
});

test("gc caption keeps the body's line breaks", () => {
  const c = gcCaption({ ...input, body: "venue: dmlab  \n\n\ncall time: 9:30am", event: null });
  assert.equal(c, "📢 General Assembly\nvenue: dmlab\ncall time: 9:30am");
});

test("reminders pick the template by platform and count down", () => {
  assert.equal(isShortPlatform("Messenger GC"), true);
  assert.equal(isShortPlatform("FB Page"), false);
  assert.match(reminderCaption(input, 3, "Messenger GC"), /^⏰ 3 DAYS TO GO: General Assembly\n📢 General Assembly/);
  assert.match(reminderCaption(input, 0, "FB Page"), /^⏰ TODAY: General Assembly\n\n📢 GENERAL ASSEMBLY/);
});

test("date math crosses month and year boundaries", () => {
  assert.equal(daysBeforeDate("2026-12-05", 7), "2026-11-28");
  assert.equal(daysBeforeDate("2027-01-02", 3), "2026-12-30");
  assert.equal(hashtag("SSG – SVCI"), "#SSGSVCI");
});
