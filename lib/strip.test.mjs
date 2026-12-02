import assert from "node:assert/strict";
import { test } from "node:test";
import { stripLayout, SHOTS, WIDTH } from "./strip.ts";

test("shots keep aspect ratio, do not overlap, and fit the strip", () => {
  for (const [vw, vh] of [[640, 480], [1280, 720], [480, 640]]) {
    const { height, slots } = stripLayout(vw, vh);
    assert.equal(slots.length, SHOTS);
    slots.forEach((s, i) => {
      assert.ok(Math.abs(s.w / s.h - vw / vh) < 0.01);
      assert.ok(s.x + s.w <= WIDTH && s.y + s.h < height);
      if (i) assert.ok(s.y > slots[i - 1].y + slots[i - 1].h);
    });
  }
});
