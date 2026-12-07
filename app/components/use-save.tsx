"use client";

import { useEffect, useRef, useState } from "react";
import { blobUrl, device, save } from "@/lib/save";

type Manual = { url: string; name: string; pictures: string[]; pdf: boolean; inApp: boolean; touch: boolean };

// `keep(file, name, pictures)` saves a file the best way this device allows.
// When the browser won't (in-app browsers, an expired tap), it opens `box`: the pictures to
// press-and-hold or right-click, and a download button that works from a fresh tap.
// `pictures` default to the file itself when it is an image; pass page images for a PDF.
export function useSave() {
  const ref = useRef<HTMLDialogElement>(null);
  const [manual, setManual] = useState<Manual | null>(null);

  useEffect(() => {
    if (manual) ref.current?.showModal();
    return () => {
      if (manual) URL.revokeObjectURL(manual.url);
    };
  }, [manual]);

  async function keep(file: Blob, name: string, pictures?: string[]) {
    // `save` must run first, while the tap still counts.
    const result = await save(file, name);
    if (result !== "manual") return result;
    const pdf = file.type === "application/pdf";
    const { inApp, touch } = device();
    setManual({ url: URL.createObjectURL(file), name, pictures: pictures ?? (pdf ? [] : [await blobUrl(file)]), pdf, inApp, touch });
    return result;
  }

  const box = (
    <dialog ref={ref} aria-label="Save your copy" onClose={() => setManual(null)} className="m-auto w-[min(92vw,28rem)] rounded-[22px] border-[3px] border-wine bg-paper p-5 text-center text-foreground backdrop:bg-black/70">
      {manual && (
        <div className="flex flex-col items-center gap-3">
          <h2 className="text-2xl font-bold">Save your copy</h2>
          {manual.pictures.length > 0 && (
            <>
              <p className="text-sm">
                {manual.touch ? "Press and hold the picture, then choose Save Image or Add to Photos." : "Right-click the picture, then choose Save image as…"}
                {manual.pdf && " These are the same pages as the PDF; print them at actual size."}
              </p>
              <div className="flex max-h-[45dvh] flex-col items-center gap-2 overflow-y-auto">
                {manual.pictures.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize
                  <img key={i} src={src} alt={`Your copy${manual.pictures.length > 1 ? `, page ${i + 1}` : ""}`} className="max-h-[40dvh] max-w-full object-contain shadow-md" style={{ WebkitTouchCallout: "default" }} />
                ))}
              </div>
            </>
          )}
          {manual.inApp ? (
            <p className="text-sm">This app&apos;s built-in browser blocks downloads. For the file itself, open motio in Safari or Chrome and make your strip there.</p>
          ) : (
            <a href={manual.url} download={manual.name} className="btn btn-sm">
              {manual.pdf ? "Download PDF" : "Download picture"}
            </a>
          )}
          <form method="dialog">
            <button className="cursor-pointer underline underline-offset-4">Close</button>
          </form>
        </div>
      )}
    </dialog>
  );

  return { keep, box };
}
