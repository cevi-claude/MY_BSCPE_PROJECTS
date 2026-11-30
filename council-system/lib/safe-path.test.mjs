// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { safePath } from "./safe-path.ts";

test("keeps same-site paths, rejects everything that could leave the site", () => {
  assert.equal(safePath("/reset-password"), "/reset-password");
  assert.equal(safePath("/members?x=1"), "/members?x=1");
  for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "evil.com", "", null, undefined]) {
    assert.equal(safePath(bad), "/dashboard", String(bad));
  }
});
