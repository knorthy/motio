import assert from "node:assert/strict";
import { test } from "node:test";
import { jpegPdf } from "./pdf.ts";
import { coverCrop, DESIGNS, findDesign, frameSlots, STRIP_H, STRIP_W } from "./sheet.ts";

test("frames are 4:3, do not overlap, and stay on their own strip", () => {
  for (const column of [0, 1]) {
    const slots = frameSlots(column);
    assert.equal(slots.length, 4);
    slots.forEach((s, i) => {
      assert.equal(s.w / s.h, 4 / 3);
      assert.ok(s.x >= column * STRIP_W && s.x + s.w <= (column + 1) * STRIP_W && s.y + s.h < STRIP_H);
      if (i) assert.ok(s.y > slots[i - 1].y + slots[i - 1].h);
    });
  }
});

test("crop fills 4:3 from wide and tall cameras without leaving the picture", () => {
  assert.deepEqual(coverCrop(1280, 720), { sx: 160, sy: 0, sw: 960, sh: 720 });
  assert.deepEqual(coverCrop(480, 640), { sx: 0, sy: 140, sw: 480, sh: 360 });
});

test("PDF offsets point at their objects and pages are listed", async () => {
  const pdf = jpegPdf([new Uint8Array([255, 216, 255]), new Uint8Array([255, 216])], [10, 20], [288, 432]);
  const text = Buffer.from(await pdf.arrayBuffer()).toString("latin1");
  assert.match(text, /\/Count 2 /);
  const xref = Number(text.match(/startxref\n(\d+)/)[1]);
  assert.ok(text.slice(xref).startsWith("xref"));
  [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => {
    assert.ok(text.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`), `object ${i + 1}`);
  });
});

test("a design id from a link falls back safely", () => {
  assert.equal(findDesign("hearts").name, "Hearts");
  for (const bad of [null, "", "__proto__", "<script>"]) assert.equal(findDesign(bad), DESIGNS[0]);
});
