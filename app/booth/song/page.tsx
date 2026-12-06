"use client";

import { useMemo, useRef, useState } from "react";
import BoothHeader from "@/app/components/booth-header";
import CaptureBar from "@/app/ui/capture-bar";
import DesignPicker from "@/app/components/design-picker";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import { BeatBar, LINES, playSong, SECONDS, SongPicker } from "@/app/components/song";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { cssFilter, FILTERS, findLayout, grab, readPhotos, type Design, type Sticker } from "@/lib/sheet";

const LAYOUT = findLayout("classic");
const BW = FILTERS.find((f) => f.id === "bw")!.ops;
const NONE: Sticker[] = [];

export default function SongBooth() {
  const [design, setDesign] = useState<Design | null>(null);
  if (!design) return <DesignPicker title="Song booth" kind="strip" onPick={setDesign} />;
  return <Booth design={design} onChange={() => setDesign(null)} />;
}

function Booth({ design, onChange }: { design: Design; onChange: () => void }) {
  const { videoRef, ready, error, onPlaying } = useCamera();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const total = LINES.length;
  const review = photos.length === total && !busy;
  const columns = useMemo(() => [photos.slice(0, 4), photos.slice(4)], [photos]);

  async function start() {
    const video = videoRef.current!;
    setBusy(true);
    setPhotos([]);
    playSong(audioRef.current);
    for (let s = 3; s > 0; s--) {
      setCount(s);
      await wait(1000);
    }
    setCount(0);
    for (let i = 0; i < total; i++) {
      await wait(SECONDS * 1000);
      if (!isLive(video)) break;
      const photo = grab(video, 4 / 3, BW, !flipped);
      setPhotos((taken) => [...taken, photo]);
    }
    audioRef.current?.pause();
    setBusy(false);
  }

  async function upload(files: File[]) {
    const added = await readPhotos(files, total - photos.length, 4 / 3, BW);
    setPhotos((taken) => [...taken, ...added].slice(0, total));
    return added.length;
  }

  const line = count ? "get ready…" : busy ? (LINES[photos.length] ?? "done!") : "press start when you're ready";

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pb-3">
      <BoothHeader title="Song booth">
        {!busy && !photos.length && (
          <button onClick={onChange} className="cursor-pointer underline underline-offset-4">
            Change design
          </button>
        )}
      </BoothHeader>
      {error && <p role="alert">{error}</p>}

      {/* Hidden, not removed, during review so the camera stays attached. */}
      <div className={review ? "hidden" : "grid w-full items-center gap-3 md:grid-cols-2 md:gap-10"}>
        <div className="order-2 flex flex-col items-center gap-3 text-center md:order-1 md:items-start md:text-left">
          <h2 className="text-2xl font-bold leading-tight md:text-6xl">
            8 poses, <br className="hidden md:inline" />
            1 song, <br className="hidden md:inline" />2 strips
          </h2>
          <p className="max-w-sm text-sm">One photo for every part of the song. The bar under the camera fills up, and the flash goes off when it&apos;s full.</p>
          <div className="flex gap-3" aria-label={`${photos.length} of ${total} photos taken`}>
            {columns.map((strip, column) => (
              <div key={column} className="flex gap-1">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="block h-6 w-8 overflow-hidden rounded border-2 border-wine">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
                    {strip[i] && <img src={strip[i]} alt={`Photo ${column * 4 + i + 1}`} className="h-full w-full object-cover" />}
                  </span>
                ))}
              </div>
            ))}
          </div>
          <SongPicker audioRef={audioRef} disabled={busy} />
          <CaptureBar
            onCapture={start}
            captureLabel={busy ? `Pose ${Math.min(photos.length + 1, total)} of ${total}` : "Start"}
            captureDisabled={!ready || busy}
            hint={busy ? `Pose ${Math.min(photos.length + 1, total)} of ${total}` : "Press capture to start the song"}
            flipped={flipped}
            onFlip={() => setFlipped(!flipped)}
            onUpload={upload}
            uploadDisabled={busy}
          />
        </div>

        <div className="order-1 flex min-w-0 flex-col items-center gap-2 md:order-2">
          <div className="lace max-w-full [--cam-h:28dvh] md:[--cam-h:50dvh]">
            <div className="relative overflow-hidden bg-black" style={{ width: "calc(var(--cam-h) * 4 / 3)", maxWidth: "100%" }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onPlaying={onPlaying}
                aria-label="Camera preview"
                className={`aspect-4/3 w-full object-cover ${flipped ? "" : "-scale-x-100"}`}
                style={{ filter: cssFilter(BW) }}
              />
              <span className="absolute top-1 right-2 font-bold text-white drop-shadow">
                {Math.min(photos.length + 1, total)}/{total}
              </span>
              <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">
                {count || ""}
              </div>
              {photos.length > 0 && <div key={photos.length} className="shutter pointer-events-none absolute inset-0 bg-white" />}
            </div>
          </div>
          <p aria-live="polite" className="text-xl font-bold md:text-2xl">
            {line}
          </p>
          <BeatBar total={total} done={photos.length} running={busy && !count} />
        </div>
      </div>

      {review && (
        <Review title="your two strips" printed={<PrintedSheet columns={columns} design={design} layout={LAYOUT} stickers={NONE} />}>
          <p>Tap a strip to see it big and save it.</p>
          <SheetDownloads columns={columns} design={design} layout={LAYOUT} stickers={NONE}>
            <button onClick={() => setPhotos([])} className="btn btn-sm">
              Take again
            </button>
          </SheetDownloads>
        </Review>
      )}
    </main>
  );
}
