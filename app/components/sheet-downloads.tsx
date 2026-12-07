import type { ReactNode } from "react";
import { canvasJpeg, jpegPdf } from "@/lib/pdf";
import { composeSheet, placeOnPaper, sideBySide, type Look, type Layout, type Sticker } from "@/lib/sheet";
import { save } from "@/lib/save";
import FeatureButton from "./feature-button";

// "Copy" is the picture to keep; "printable" is a 4x6 PDF.
// `children` are more buttons for the same row, so the row stays on one line.
export default function SheetDownloads({ columns, design, layout, stickers, children }: { columns: string[][]; design: Look; layout: Layout; stickers: Sticker[]; children?: ReactNode }) {
  // A single narrow strip prints twice, side by side.
  const copies = columns.length === 1 && layout.w === 600 ? 2 : 1;
  const compose = () => composeSheet(columns, design, layout, stickers);

  async function image() {
    const sheet = await compose();
    sheet.toBlob((blob) => blob && save(blob, "motio-strip.png"));
  }
  async function pdf() {
    const sheet = sideBySide(await compose(), copies);
    const { pageW, pageH, x, y, w, h } = placeOnPaper(sheet.width, sheet.height);
    const page = document.createElement("canvas");
    page.width = pageW;
    page.height = pageH;
    const ctx = page.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, pageW, pageH);
    ctx.drawImage(sheet, x, y, w, h);
    // 300 pixels per inch, 72 points per inch.
    save(jpegPdf([canvasJpeg(page)], [pageW, pageH], [(pageW * 72) / 300, (pageH * 72) / 300]), "motio-print-4x6.pdf");
  }
  return (
    <>
      <div className="flex justify-center gap-2 md:justify-start">
        {children}
        <button onClick={image} className="btn btn-sm">
          Download copy
        </button>
      </div>
      <FeatureButton compose={compose} />
      <button onClick={pdf} className="cursor-pointer underline underline-offset-4">
        Download printable (4×6 PDF)
      </button>
      <p className="max-w-xs text-sm">Print at actual size on 4×6 paper, then trim{copies * columns.length > 1 ? " along the dashed line" : ""}.</p>
    </>
  );
}
