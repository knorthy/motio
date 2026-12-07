"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { composeSheet, type Layout, type Look, type Sticker } from "@/lib/sheet";
import { canvasBlob } from "@/lib/save";
import Printer from "./printer";
import { useSave } from "./use-save";

// The review screen: choices on the left, the printer on the right.
export default function Review({ title, children, printed }: { title: string; children: ReactNode; printed: ReactNode }) {
  return (
    <section aria-label="Review your photos" className="grid w-full max-w-4xl items-start gap-4 md:grid-cols-2 md:gap-8">
      <div className="order-2 flex flex-col items-center gap-3 text-center md:order-1 md:items-start md:self-center md:text-left">
        <h2 className="text-2xl font-bold md:text-5xl">{title}</h2>
        {children}
      </div>
      <div className="order-1 flex flex-col items-center md:order-2">{printed}</div>
    </section>
  );
}

// Prints one strip per column. Tapping a strip enlarges it, to save it or close it again.
// `columns` and `stickers` must keep the same identity between renders, or the sheet is redrawn each time.
export function PrintedSheet({ columns, design, layout, stickers }: { columns: string[][]; design: Look; layout: Layout; stickers: Sticker[] }) {
  const [strips, setStrips] = useState<string[]>([]);
  const [files, setFiles] = useState<Blob[]>([]); // made ahead, so a tap can save at once
  const [zoomed, setZoomed] = useState(0);
  const zoomRef = useRef<HTMLDialogElement>(null);
  const { keep, box } = useSave();

  useEffect(() => {
    let stale = false;
    composeSheet(columns, design, layout, stickers).then(async (sheet) => {
      if (stale) return;
      const canvases = columns.map((_, i) => {
        const strip = document.createElement("canvas");
        strip.width = sheet.width / columns.length; // a picture template may have its own size
        strip.height = sheet.height;
        strip.getContext("2d")!.drawImage(sheet, -i * strip.width, 0);
        return strip;
      });
      setStrips(canvases.map((c) => c.toDataURL("image/png")));
      const blobs = await Promise.all(canvases.map((c) => canvasBlob(c)));
      if (!stale) setFiles(blobs);
    });
    return () => {
      stale = true;
    };
  }, [columns, design, layout, stickers]);

  if (!strips.length) return <p>Warming up the printer…</p>;
  return (
    <>
      <Printer
        prints={strips.map((src, i) => (
          <button
            key={i}
            onClick={() => {
              setZoomed(i);
              zoomRef.current?.showModal();
            }}
            aria-label={`Enlarge strip ${i + 1}`}
            className="flex h-full w-full cursor-zoom-in items-start justify-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
            <img src={src} alt={`Printed strip ${i + 1}`} className="max-h-full max-w-full object-contain shadow-xl" />
          </button>
        ))}
      />
      <dialog ref={zoomRef} aria-label="Strip" className="m-auto rounded-[22px] border-[3px] border-wine bg-paper p-4 text-foreground backdrop:bg-black/70">
        <div className="flex flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
          <img src={strips[zoomed]} alt={`Strip ${zoomed + 1}, enlarged`} className="max-h-[70dvh] max-w-[80vw] object-contain shadow-lg" />
          <button onClick={() => files[zoomed] && keep(files[zoomed], `motio-strip-${zoomed + 1}.png`, [strips[zoomed]])} disabled={!files[zoomed]} className="btn disabled:opacity-50">
            Save this strip
          </button>
          <form method="dialog">
            <button className="cursor-pointer underline underline-offset-4">Close</button>
          </form>
        </div>
      </dialog>
      {box}
    </>
  );
}
