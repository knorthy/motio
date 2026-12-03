"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import BoothHeader from "@/app/components/booth-header";
import DesignPicker from "@/app/components/design-picker";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { cssFilter, FILTERS, findLayout, grab, type Design, type Sticker } from "@/lib/sheet";

// shortcut: every pose gets the same 3 seconds, whatever the song; time them to a track once one is chosen.
const SECONDS = 3;
// Our own lines, not lyrics, one per pose.
const LINES = ["big smile!", "now a wink", "hands on your cheeks", "peace sign", "blow a kiss", "look away, all shy", "your silliest face", "last one, make it count"];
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
  const [song, setSong] = useState<{ name: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [photos, setPhotos] = useState<string[]>([]);
  const total = LINES.length;
  const review = photos.length === total && !busy;
  const columns = useMemo(() => [photos.slice(0, 4), photos.slice(4)], [photos]);

  // Leaving the page stops the music.
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  async function start() {
    const video = videoRef.current!;
    const audio = audioRef.current!;
    setBusy(true);
    setPhotos([]);
    if (song) {
      audio.currentTime = 0;
      // Started inside the press, which phones require. A file that will not play just stays silent.
      audio.play().catch(() => {});
    }
    for (let s = 3; s > 0; s--) {
      setCount(s);
      await wait(1000);
    }
    setCount(0);
    for (let i = 0; i < total; i++) {
      await wait(SECONDS * 1000);
      if (!isLive(video)) break;
      const photo = grab(video, 4 / 3, BW);
      setPhotos((taken) => [...taken, photo]);
    }
    audio.pause();
    setBusy(false);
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
      <audio ref={audioRef} src={song?.url} />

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
          <label className="max-w-xs cursor-pointer truncate rounded-full border-2 border-dashed border-wine px-4 py-1 text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-wine">
            {song ? `Song: ${song.name}` : "Add a song from your device (optional)"}
            <input
              type="file"
              accept="audio/*"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                if (song) URL.revokeObjectURL(song.url);
                setSong({ name: file.name, url: URL.createObjectURL(file) });
              }}
            />
          </label>
          <button onClick={start} disabled={!ready || busy} className="btn">
            {busy ? `Pose ${Math.min(photos.length + 1, total)} of ${total}` : "Start"}
          </button>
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
                className="aspect-4/3 w-full -scale-x-100 object-cover"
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
          <div className="flex w-full max-w-sm gap-1" aria-hidden>
            {LINES.map((_, i) => (
              <span key={i} className="block h-2 flex-1 overflow-hidden rounded-full bg-tint">
                {i < photos.length && <span className="block h-full bg-wine" />}
                {i === photos.length && busy && !count && <span className="beat block h-full bg-wine" style={{ animationDuration: `${SECONDS}s` }} />}
              </span>
            ))}
          </div>
        </div>
      </div>

      {review && (
        <Review title="your two strips" printed={<PrintedSheet columns={columns} design={design} layout={LAYOUT} stickers={NONE} />}>
          <p>Tap a strip to see it big and save it.</p>
          <button onClick={() => setPhotos([])} className="btn">
            Take again
          </button>
          <SheetDownloads columns={columns} design={design} layout={LAYOUT} stickers={NONE} />
        </Review>
      )}
    </main>
  );
}
