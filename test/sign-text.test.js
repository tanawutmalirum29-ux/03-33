import test from "node:test";
import assert from "node:assert/strict";
import { drawSignText } from "../src/sign-text.js";

function fixture(metrics) {
  const calls = [];
  const ctx = {
    save() { calls.push(["save"]); },
    restore() { calls.push(["restore"]); },
    measureText() { return metrics; },
    translate(...args) { calls.push(["translate", ...args]); },
    scale(...args) { calls.push(["scale", ...args]); },
    fillText(...args) { calls.push(["fillText", ...args]); },
  };
  return { ctx, calls };
}

test("wide Thai lettering is centered, scaled and not cropped by fillText maxWidth", () => {
  const { ctx, calls } = fixture({ width: 315, actualBoundingBoxLeft: -4, actualBoundingBoxRight: 319, actualBoundingBoxAscent: 70, actualBoundingBoxDescent: 10 });
  drawSignText(ctx, "ทางออก", 256, 96);
  assert.equal(ctx.textAlign, "left");
  assert.equal(ctx.textBaseline, "alphabetic");
  assert.deepEqual(calls[1], ["translate", 128, 48]);
  const scale = calls[2][1];
  assert.equal(scale, 220 / 315);
  const [method, text, x, y] = calls[3];
  assert.equal(method, "fillText");
  assert.equal(text, "ทางออก");
  assert.equal(calls[3].length, 4);
  assert.equal(128 + (x + 4) * scale, 18);
  assert.equal(128 + (x + 319) * scale, 238);
  assert((48 + (y - 70) * scale) >= 14);
  assert((48 + (y + 10) * scale) <= 82);
  assert.deepEqual(calls.at(-1), ["restore"]);
});

test("older canvas metrics still keep the whole line within the sign", () => {
  const { ctx, calls } = fixture({ width: 100 });
  drawSignText(ctx, "301", 256, 96);
  assert.deepEqual(calls[2], ["scale", 1, 1]);
  assert.deepEqual(calls[3], ["fillText", "301", -50, 19.5]);
});
