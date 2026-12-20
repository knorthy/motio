"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { canvasJpeg, jpegPdf } from "@/lib/pdf";
import { canvasBlob } from "@/lib/save";
import { composeSheet, placeOnPaper, sheetFor, sideBySide, type Look, type Layout, type Sticker } from "@/lib/sheet";
import FeatureButton from "./feature-button";
import { useSave } from "./use-save";

type Files = { png: Blob; pdf: Blob; page: string };

// Both files are made as soon as the sheet is ready, so a tap can hand them over at once:
// Safari only opens the share sheet straight from a tap, not after seconds of drawing.
async function makeFiles(sheet: HTMLCanvasElement, copies: number): Promise<Files> {
  const png = await canvasBlob(sheet);
  const paper = sideBySide(sheet, copies);
  const { pageW, pageH, x, y, w, h } = placeOnPaper(paper.width, paper.height);
  const page = document.createElement("canvas");
  page.width = pageW;
  page.height = pageH;
  const ctx = page.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, pageW, pageH);
  ctx.drawImage(paper, x, y, w, h);
  // 300 pixels per inch, 72 points per inch.
  const pdf = jpegPdf([canvasJpeg(page)], [pageW, pageH], [(pageW * 72) / 300, (pageH * 72) / 300]);
  return { png, pdf, page: page.toDataURL("image/jpeg", 0.92) };
}

// "Copy" is the picture to keep; "printable" is a 4x6 PDF.
// `children` are more buttons for the same row, so the row stays on one line.
export default function SheetDownloads({ columns, design, layout, stickers, pairId, children }: { columns: string[][]; design: Look; layout: Layout; stickers: Sticker[]; pairId?: string; children?: ReactNode }) {
  // A single narrow strip prints twice, side by side.
  const copies = columns.length === 1 && sheetFor(layout, design).w === 600 ? 2 : 1;
  const compose = () => composeSheet(columns, design, layout, stickers);
  const { keep, box } = useSave();
  const files = useRef<Promise<Files>>(null);
  const ready = useRef<Files>(null);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let stale = false;
    ready.current = null;
    const made = composeSheet(columns, design, layout, stickers).then((sheet) => makeFiles(sheet, copies));
    files.current = made;
    made.then((f) => !stale && (ready.current = f)).catch(() => {});
    return () => {
      stale = true;
    };
  }, [columns, design, layout, stickers, copies]);

  async function get(which: "png" | "pdf") {
    setProblem("");
    try {
      // Ready files go out with no waiting; otherwise wait, and the manual box covers a lost tap.
      const f = ready.current ?? (await files.current!);
      if (which === "png") await keep(f.png, "motio-strip.png");
      else await keep(f.pdf, "motio-print-4x6.pdf", [f.page]);
    } catch (error) {
      console.error("Download failed:", error);
      setProblem("That didn't work. Tap the strip to enlarge it, then save the picture from there.");
    }
  }

  return (
    <>
      <div className="flex justify-center gap-2 md:justify-start">
        {children}
        <button onClick={() => get("png")} className="btn btn-sm">
          Download copy
        </button>
      </div>
      <FeatureButton compose={compose} pairId={pairId} />
      <button onClick={() => get("pdf")} className="cursor-pointer underline underline-offset-4">
        Download printable (4×6 PDF)
      </button>
      <p className="max-w-xs text-sm">Print at actual size on 4×6 paper, then trim{copies * columns.length > 1 ? " along the dashed line" : ""}.</p>
      {problem && (
        <p role="alert" className="max-w-xs text-sm">
          {problem}
        </p>
      )}
      {box}
    </>
  );
}
