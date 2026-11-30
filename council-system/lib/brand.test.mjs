// Run: npm test
import assert from "node:assert/strict";
import { test } from "node:test";
import { brandPalette, contrast } from "./brand.ts";

test("contrast matches the WCAG reference values", () => {
  assert.equal(contrast("#000000", "#ffffff").toFixed(1), "21.0");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
});

test("text on the brand colour is always readable, whatever the colour", () => {
  for (const c of ["#1a3a7a", "#ffd400", "#ffffff", "#000000", "#e91e63", "#7cfc00", "#00bcd4", "#ff9800", "#808080", "#5b2c83"]) {
    const p = brandPalette(c);
    assert.ok(contrast(p.brand, p.ink) >= 3, `${c}: ink ${p.ink} only ${contrast(p.brand, p.ink).toFixed(2)}:1`);
    assert.ok(contrast(p.strong, "#ffffff") >= 4.5, `${c}: strong ${p.strong} only ${contrast(p.strong, "#ffffff").toFixed(2)}:1 on white`);
  }
});

test("dark brands get white text, light brands get dark text", () => {
  assert.equal(brandPalette("#1a3a7a").ink, "#ffffff");
  assert.equal(brandPalette("#ffd400").ink, "#14172b");
  assert.equal(brandPalette("#ffffff").ink, "#14172b");
});

test("navy needs no darkening; yellow is darkened until readable on white", () => {
  assert.equal(brandPalette("#1a3a7a").strong, "#1a3a7a");
  assert.notEqual(brandPalette("#ffd400").strong, "#ffd400");
});

test("bad input falls back to the default navy", () => {
  assert.equal(brandPalette("red").brand, "#1a3a7a");
  assert.equal(brandPalette(null).brand, "#1a3a7a");
  assert.equal(brandPalette("#ABCDEF").brand, "#abcdef");
});
