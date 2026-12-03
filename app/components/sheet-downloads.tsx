import { canvasJpeg, jpegPdf } from "@/lib/pdf";
import { composeSheet, STRIP_H, STRIP_W, type Design } from "@/lib/sheet";
import { save } from "@/lib/save";

// Print and image downloads for an uncut 4x6 sheet of two strips.
export default function SheetDownloads({ columns, design }: { columns: [string[], string[]]; design: Design }) {
  async function pdf() {
    const sheet = await composeSheet(columns, design);
    save(jpegPdf([canvasJpeg(sheet)], [STRIP_W * 2, STRIP_H], [288, 432]), "motio-print-4x6.pdf");
  }
  async function image() {
    const sheet = await composeSheet(columns, design);
    sheet.toBlob((blob) => blob && save(blob, "motio-sheet.png"));
  }
  return (
    <div className="flex flex-col items-center gap-3">
      <button onClick={pdf} className="btn">
        Download printable (4×6 PDF)
      </button>
      <button onClick={image} className="cursor-pointer underline underline-offset-4">
        Download as image
      </button>
      <p className="max-w-xs text-center text-sm">Print at actual size on 4×6 paper, then cut along the dashed line.</p>
    </div>
  );
}
