"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CaptureBar from "@/app/ui/capture-bar";
import DesignPicker from "@/app/components/design-picker";
import Printer from "@/app/components/printer";
import Review from "@/app/components/review";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { FLIP_FRAMES, FLIP_MS, flipSheets, SHEET_H, SHEET_W } from "@/lib/flip";
import { canvasJpeg, jpegPdf } from "@/lib/pdf";
import { save } from "@/lib/save";
import { grab, readPhotos, type Design } from "@/lib/sheet";

export default function Flipbook() {
  const [design, setDesign] = useState<Design | null>(null);
  if (!design) return <DesignPicker title="Flipbook" kind="flip" onPick={setDesign} />;
  return <Booth design={design} onChangeDesign={() => setDesign(null)} />;
}

function Booth({ design, onChangeDesign }: { design: Design; onChangeDesign: () => void }) {
  const { videoRef, ready, error, onPlaying } = useCamera();
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [timer, setTimer] = useState(3); // seconds before recording starts
  const [flipped, setFlipped] = useState(false);
  const [frames, setFrames] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(() => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const done = frames.length === FLIP_FRAMES;
  const review = done && !busy;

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
    for (let s = timer; s > 0; s--) {
      setCount(s);
      await wait(1000);
    }
    setCount(0);
    const taken: string[] = [];
    while (taken.length < FLIP_FRAMES) {
      if (!isLive(video)) return setBusy(false);
      taken.push(grab(video, 4 / 3, [], !flipped));
      setFrames([...taken]);
      await wait(FLIP_MS);
    }
    setBusy(false);
  }

  // shortcut: fewer pictures than frames repeat in turn, so a few photos still make a flipbook.
  async function upload(files: File[]) {
    const added = await readPhotos(files, FLIP_FRAMES, 4 / 3);
    if (added.length) {
      setFrames(Array.from({ length: FLIP_FRAMES }, (_, i) => added[i % added.length]));
      setPage(0);
    }
    return added.length;
  }

  async function download() {
    const sheets = await flipSheets(frames, design);
    save(jpegPdf(sheets.map(canvasJpeg), [SHEET_W, SHEET_H], [595, 842]), "motio-flipbook.pdf");
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col items-center gap-5 px-6 pb-8">
      <h1 className="text-3xl font-bold">Flipbook</h1>
      <div className="-mt-3 flex gap-5 text-sm">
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

      {/* Hidden, not removed, during review so the camera stays attached. */}
      <div className={review ? "hidden" : "flex w-full max-w-xl flex-col items-center gap-5"}>
        <div className="relative w-full overflow-hidden rounded-[22px] border-[3px] border-wine bg-black">
          <video ref={videoRef} autoPlay playsInline muted onPlaying={onPlaying} aria-label="Camera preview" className={`aspect-4/3 w-full object-cover ${flipped ? "" : "-scale-x-100"}`} />
          <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">
            {count || ""}
          </div>
        </div>
        <CaptureBar
          onCapture={record}
          captureLabel={busy ? (count ? "Get ready" : `Move! ${frames.length} of ${FLIP_FRAMES}`) : "Record 3 seconds"}
          captureDisabled={!ready || busy}
          hint={busy ? (count ? "Get ready…" : `Move! ${frames.length}/${FLIP_FRAMES}`) : "Press capture to record 3 seconds, or upload photos to flip through"}
          flipped={flipped}
          onFlip={() => setFlipped(!flipped)}
          onUpload={upload}
          uploadDisabled={busy}
          timer={timer}
          onTimer={setTimer}
          timerDisabled={busy}
        />
      </div>

      {review && (
        <Review
          title="review your flipbook"
          printed={
            <Printer
              prints={[
                <div key="book" className="flex w-full max-w-sm self-center overflow-hidden rounded-[18px] border-[3px] border-wine bg-paper shadow-xl">
                  <div className="w-8 shrink-0" style={{ background: design.paper }} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
                  <img src={frames[page]} alt="Your flipbook playing" className="min-w-0 flex-1" />
                </div>,
              ]}
            />
          }
        >
          <p>Love it? Keep a copy. Not quite? Record it again.</p>
          <button onClick={() => setFrames([])} className="btn">
            Retake
          </button>
          <button onClick={download} className="btn">
            Download copy (A4 PDF)
          </button>
          <button onClick={() => setPaused(!paused)} aria-pressed={paused} className="cursor-pointer text-sm underline underline-offset-4">
            {paused ? "Play" : "Pause"}
          </button>
          <p className="max-w-sm text-sm">Print, cut along the lines, stack the pages with number 1 on top, and staple the wide left edge.</p>
        </Review>
      )}
    </main>
  );
}
