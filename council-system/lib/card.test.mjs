// Run: npm test
// The card page draws QRs with uqr and the door scanner reads them with jsQR: check they agree.
import assert from "node:assert/strict";
import { test } from "node:test";
import { encode } from "uqr";
import jsQR from "jsqr";

test("the door scanner reads the member card QR", () => {
  const text = "cs1:Xk3fP9qLm2aZ8rT1wVb4nC0d";
  const { data } = encode(text, { border: 2, boostEcc: true }); // same options as lib/card.ts
  const scale = 6;
  const px = data.length * scale;
  const rgba = new Uint8ClampedArray(px * px * 4).fill(255);
  for (let y = 0; y < px; y++)
    for (let x = 0; x < px; x++)
      if (data[Math.floor(y / scale)][Math.floor(x / scale)]) rgba.fill(0, (y * px + x) * 4, (y * px + x) * 4 + 3);
  assert.equal(jsQR(rgba, px, px, { inversionAttempts: "dontInvert" })?.data, text);
});
