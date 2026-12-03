"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import DesignPicker from "@/app/components/design-picker";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { FLIP_FRAMES, FLIP_MS, flipSheets, SHEET_H, SHEET_W } from "@/lib/flip";
import { canvasJpeg, jpegPdf } from "@/lib/pdf";
import { save } from "@/lib/save";
import { grab, type Design } from "@/lib/sheet";

export default function Flipbook() {
  const [design, setDesign] = useState<Design | null>(null);
  if (!design) return <DesignPicker title="Flipbook" kind="flip" onPick={setDesign} />;
  return <Booth design={design} onChangeDesign={() => setDesign(null)} />;
}

function Booth({ design, onChangeDesign }: { design: Design; onChangeDesign: () => void }) {
  const { videoRef, ready, error, onPlaying } = useCamera();
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [frames, setFrames] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(() => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const done = frames.length === FLIP_FRAMES;

  useEffect(() => {
    if (!done || paused) return;
    const id = setInterval(() => setPage((p) => (p + 1) % FLIP_FRAMES), FLIP_MS);
    return () => clearInterval(id);
  }, [done, paused]);

  async function record() {
    const video = videoRef.current!;
    setBusy(true);
    setFrames([]);
    setPage(0);
    for (let s = 3; s > 0; s--) {
      setCount(s);
      await wait(1000);
    }
    setCount(0);
    const taken: string[] = [];
    while (taken.length < FLIP_FRAMES) {
      if (!isLive(video)) return setBusy(false);
      taken.push(grab(video));
      setFrames([...taken]);
      await wait(FLIP_MS);
    }
    setBusy(false);
  }

  async function download() {
    const sheets = await flipSheets(frames, design);
    save(jpegPdf(sheets.map(canvasJpeg), [SHEET_W, SHEET_H], [595, 842]), "motio-flipbook.pdf");
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col items-center gap-5 p-6">
      <h1 className="text-4xl font-bold">Flipbook</h1>
      <div className="-mt-3 flex gap-5">
        <Link href="/booth" className="underline underline-offset-4">
          Choose another booth
        </Link>
        {!busy && !done && (
          <button onClick={onChangeDesign} className="cursor-pointer underline underline-offset-4">
            Change design
          </button>
        )}
      </div>

      {error && <p role="alert">{error}</p>}

      <div className="relative w-full overflow-hidden rounded-[22px] border-[3px] border-wine bg-black">
        <video ref={videoRef} autoPlay playsInline muted onPlaying={onPlaying} aria-label="Camera preview" className="aspect-4/3 w-full -scale-x-100 object-cover" />
        <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">
          {count || ""}
        </div>
      </div>

      <button onClick={record} disabled={!ready || busy} className="btn">
        {busy ? (count ? "Get ready…" : `Move! ${frames.length}/${FLIP_FRAMES}`) : done ? "Retake" : "Record 3 seconds"}
      </button>

      {done && !busy && (
        <>
          <div className="flex w-full max-w-sm overflow-hidden rounded-[18px] border-[3px] border-wine bg-paper">
            <div className="w-10" style={{ background: design.paper }} />
            {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
            <img src={frames[page]} alt="Your flipbook playing" className="min-w-0 flex-1" />
          </div>
          <button onClick={() => setPaused(!paused)} aria-pressed={paused} className="cursor-pointer text-sm underline underline-offset-4">
            {paused ? "Play" : "Pause"}
          </button>
          <button onClick={download} className="btn">
            Download printable (A4 PDF)
          </button>
          <p className="max-w-sm text-center text-sm">
            Print, cut along the lines, stack the pages with number 1 on top, and staple the wide left edge.
          </p>
        </>
      )}
    </main>
  );
}
