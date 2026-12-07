import assert from "node:assert/strict";
import { test } from "node:test";
import { jpegPdf } from "./pdf.ts";
import { poseIds, posesAt } from "./poses.ts";
import { applyFilter, coverCrop, cssFilter, DESIGNS, FILTERS, designFits, findDesign, findLayout, framesFor, LAYOUTS, photoRatio, sheetFor, placeOnPaper, splitMessage } from "./sheet.ts";

test("a note fits on two lines without losing words", () => {
  assert.deepEqual(splitMessage("  ", 30), []);
  assert.deepEqual(splitMessage("miss you", 30), ["miss you"]);
  assert.deepEqual(splitMessage("wish you were here with me tonight, see you soon", 30), ["wish you were here with me", "tonight, see you soon"]);
  assert.deepEqual(splitMessage("x".repeat(60), 30), ["x".repeat(60)]);
});

test("saved photos get the same filter maths as the CSS preview", () => {
  const pixel = (ops) => {
    const data = new Uint8ClampedArray([200, 100, 50, 255]);
    applyFilter(data, ops);
    return [...data];
  };
  assert.deepEqual(pixel([]), [200, 100, 50, 255]);
  assert.deepEqual(pixel([["grayscale", 1]]), [118, 118, 118, 255]);
  assert.deepEqual(pixel([["brightness", 2]]), [255, 200, 100, 255]);
  assert.deepEqual(pixel([["contrast", 0]]), [128, 128, 128, 255]);
  assert.deepEqual(pixel([["sepia", 1]]), [165, 147, 114, 255]);
  assert.deepEqual(pixel([["saturate", 1]]), [200, 100, 50, 255]);
  assert.equal(cssFilter([]), "none");
  assert.equal(cssFilter(FILTERS[1].ops), "grayscale(1) contrast(1.1)");
});

test("every layout keeps its frames on the strip, apart, and above the name", () => {
  assert.deepEqual(LAYOUTS.map((l) => l.frames.length), [4, 3, 2, 4, 3, 3]);
  for (const { id, w, h, frames } of LAYOUTS) {
    frames.forEach((a, i) => {
      assert.ok(a.x >= 0 && a.x + a.w <= w && a.y >= 0 && a.y + a.h <= h - 130, id);
      for (const b of frames.slice(i + 1)) assert.ok(a.x + a.w <= b.x || a.y + a.h <= b.y, `${id} overlap`);
    });
  }
});

test("sheets fit on 4x6 paper and a classic pair prints at true size", () => {
  assert.deepEqual(placeOnPaper(1200, 1800), { pageW: 1200, pageH: 1800, x: 0, y: 0, w: 1200, h: 1800 });
  for (const { w, h } of LAYOUTS) {
    for (const columns of [1, 2]) {
      const p = placeOnPaper(w * columns, h);
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= p.pageW + 0.001 && p.y + p.h <= p.pageH + 0.001);
      assert.ok(Math.abs(p.w / p.h - (w * columns) / h) < 0.001, "not stretched");
    }
  }
});

test("crop fills a frame from wide and tall cameras without leaving the picture", () => {
  assert.deepEqual(coverCrop(1280, 720, 4 / 3), { sx: 160, sy: 0, sw: 960, sh: 720 });
  assert.deepEqual(coverCrop(480, 640, 4 / 3), { sx: 0, sy: 140, sw: 480, sh: 360 });
  assert.deepEqual(coverCrop(640, 480, 1), { sx: 80, sy: 0, sw: 480, sh: 480 });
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

test("ids from a shared link fall back safely", () => {
  assert.equal(findDesign("hearts").name, "Hearts");
  assert.equal(findLayout("grid").frames.length, 4);
  for (const bad of [null, "", "__proto__", "<script>"]) {
    assert.equal(findDesign(bad), DESIGNS[0]);
    assert.equal(findLayout(bad), LAYOUTS[0]);
  }
});

test("pose numbers from a link are checked", () => {
  assert.deepEqual(poseIds("0.3.5.7"), [0, 3, 5, 7]);
  assert.ok(posesAt([0, 1, 2, 3]).every((src) => src.startsWith("data:image/svg+xml,")));
  for (const bad of [null, "", "0.1.2", "0.0.1.2", "0.1.2.99", "a.b.c.d", [0, 1, 2, -1]]) assert.equal(poseIds(bad), null);
});

test("picture templates: right photo count, holes inside the sheet, photos keep a steady shape", () => {
  const templated = DESIGNS.filter((d) => d.template);
  assert.ok(templated.length >= 7);
  const drawn = ["headline", "receipt", "ticket", "boarding", "airmail"];
  for (const design of templated) {
    assert.match(design.id, /^[a-z]{1,20}$/, "ids travel in links and the backend only takes lowercase letters");
    assert.equal(findDesign(design.id), design);
    const fits = LAYOUTS.filter((layout) => designFits(design, layout));
    assert.ok(fits.length > 0, `${design.id} fits some layout`);
    if (drawn.includes(design.id)) assert.equal(fits.length, LAYOUTS.length, `${design.id} is drawn for every layout`);
    for (const layout of LAYOUTS) {
      if (!fits.includes(layout)) {
        assert.equal(framesFor(layout, design), layout.frames, "elsewhere it falls back to the layout");
        continue;
      }
      const sheet = sheetFor(layout, design);
      assert.deepEqual(sheetFor(sheet, design), sheet, "asking twice gives the same sheet");
      assert.equal(sheet.frames.length, layout.frames.length);
      const want = drawn.includes(design.id) ? layout.frames[0].w / layout.frames[0].h : photoRatio(layout, design);
      for (const f of sheet.frames) {
        const tolerance = drawn.includes(design.id) ? 0.01 : 0.05; // fitted pictures' holes differ a little
        assert.ok(Math.abs(f.w / f.h - want) / want < tolerance, `${design.id}/${layout.id}: photos keep their shape`);
        assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= sheet.w && f.y + f.h <= sheet.h, `${design.id}/${layout.id}: inside the sheet`);
      }
    }
  }
  assert.equal(framesFor(findLayout("classic"), findDesign("hearts")), findLayout("classic").frames, "drawn designs keep the layout's frames");
  assert.ok(!designFits(findDesign("cards"), findLayout("classic")), "a template is only offered where it has a picture");
});
