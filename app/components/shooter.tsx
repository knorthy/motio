"use client";

import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import { cssFilter, FILTERS, grab, type Design, type Layout } from "@/lib/sheet";
import AutoToggle from "./auto-toggle";
import { BeatBar, LINES, playSong, SECONDS, SongPicker } from "./song";
import StripFrames from "./strip-frames";
import { isLive, useCamera, wait } from "./use-camera";

// A strip that fills up as photos are taken.
function LiveStrip({ layout, design, photos, current, name, width }: { layout: Layout; design: Design; photos: string[]; current: number; name: string; width: string }) {
  return (
    <StripFrames
      layout={layout}
      className="shrink-0 rounded-lg border-[3px] border-wine"
      style={{ width, background: design.paper, color: design.ink }}
      frame={(i) => (
        <div className={`grid h-full place-items-center overflow-hidden rounded bg-tint text-foreground ${i === current ? "outline-2 outline-wine outline-dashed" : ""}`}>
          {photos[i] ? (
            // eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize
            <img src={photos[i]} alt={`${name} ${i + 1}`} className="h-full w-full object-cover" />
          ) : (
            <span className="font-bold">{i + 1}</span>
          )}
        </div>
      )}
    >
      <p className="absolute inset-x-0 bottom-1 text-center text-sm font-bold">motio</p>
    </StripFrames>
  );
}

// The camera screen, one page: your strip on the left, camera and controls on the right.
// `partner` is a strip to copy (a meme set, or the other person's half); empty if it is a secret.
// `guides` shows other poses over the camera instead. `song` shoots on a beat.
export default function Shooter({
  layout,
  design,
  photos,
  setPhotos,
  busy,
  setBusy,
  partner,
  partnerName = "Their photo",
  guides,
  song,
  hidden,
}: {
  layout: Layout;
  design: Design;
  photos: string[];
  setPhotos: Dispatch<SetStateAction<string[]>>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  partner?: string[];
  partnerName?: string;
  guides?: string[];
  song?: boolean;
  hidden: boolean;
}) {
  const { videoRef, ready, error, onPlaying } = useCamera();
  const [auto, setAuto] = useState(true);
  const [filter, setFilter] = useState(FILTERS[0]);
  const [count, setCount] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const total = layout.frames.length;
  const ratio = layout.frames[0].w / layout.frames[0].h;
  const guide = (guides ?? partner)?.[photos.length];
  const timed = auto || song;
  const stripWidth = `min(${partner ? 20 : 28}vw, ${(70 * layout.w) / layout.h}dvh)`;

  // Takes one photo; false if the camera has gone (the person left the page).
  function snap() {
    const video = videoRef.current!;
    if (!isLive(video)) return false;
    const photo = grab(video, ratio, filter.ops);
    setPhotos((taken) => [...taken, photo]);
    return true;
  }

  async function countdown() {
    for (let s = 3; s > 0; s--) {
      setCount(s);
      await wait(1000);
    }
    setCount(0);
  }

  async function shoot() {
    if (!timed) return void snap();
    setBusy(true);
    setPhotos([]);
    if (song) {
      playSong(audioRef.current);
      await countdown();
    }
    for (let i = 0; i < total; i++) {
      // A song takes one photo per beat; otherwise each photo gets its own countdown.
      if (song) await wait(SECONDS * 1000);
      else await countdown();
      if (!snap()) break;
      if (!song) await wait(500);
    }
    audioRef.current?.pause();
    setBusy(false);
  }

  // Hidden, not removed, during review so the camera stays attached.
  return (
    <div className={hidden ? "hidden" : "flex w-full flex-col items-center gap-3"}>
      {error && <p role="alert">{error}</p>}
      <div className="flex w-full items-start justify-center gap-2 md:gap-6">
        {partner && <LiveStrip layout={layout} design={design} photos={partner} current={photos.length} name={partnerName} width={stripWidth} />}
        <LiveStrip layout={layout} design={design} photos={photos} current={photos.length} name="Photo" width={stripWidth} />

        <div className="flex min-w-0 flex-1 flex-col items-center gap-3">
          {!song && <AutoToggle auto={auto} onChange={setAuto} disabled={busy || photos.length > 0} />}
          <div className="relative overflow-hidden rounded-[22px] border-[3px] border-wine bg-black" style={{ width: `min(100%, ${(song ? 34 : 44) * ratio}dvh)` }}>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onPlaying={onPlaying}
              aria-label="Camera preview"
              className="w-full -scale-x-100 object-cover"
              style={{ aspectRatio: ratio, filter: cssFilter(filter.ops) }}
            />
            {guide && (
              // eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize
              <img src={guide} alt="Pose to copy" className="absolute top-2 left-2 w-[36%] rounded-lg border-2 border-white shadow-lg" />
            )}
            <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">
              {count || ""}
            </div>
            {song && photos.length > 0 && <div key={photos.length} className="shutter pointer-events-none absolute inset-0 bg-white" />}
          </div>
          {song && (
            <>
              <p aria-live="polite" className="text-center font-bold">
                {count ? "get ready…" : busy ? LINES[photos.length] : "press start when you're ready"}
              </p>
              <BeatBar total={total} done={photos.length} running={busy && !count} />
              <SongPicker audioRef={audioRef} disabled={busy} />
            </>
          )}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <button onClick={shoot} disabled={!ready || busy} className="btn">
              {busy ? `Photo ${Math.min(photos.length + 1, total)} of ${total}` : timed ? `Take ${total} photos` : `Take photo ${photos.length + 1} of ${total}`}
            </button>
            {!busy && photos.length > 0 && (
              <button onClick={() => setPhotos([])} className="cursor-pointer underline underline-offset-4">
                Start over
              </button>
            )}
          </div>
          <div className="max-w-full overflow-x-auto">
            <div role="group" aria-label="Filters" className="flex w-max gap-2 p-1">
              {FILTERS.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setFilter(option)}
                  disabled={busy}
                  aria-pressed={option === filter}
                  className="flex cursor-pointer flex-col items-center text-xs disabled:cursor-default disabled:opacity-45"
                >
                  <span className={`block size-12 overflow-hidden rounded-xl border-[3px] ${option === filter ? "border-wine" : "border-tint"}`}>
                    <span className="block h-full bg-[linear-gradient(135deg,#c9cfdc,#1e3fb5_55%,#0b2a8f)]" style={{ filter: cssFilter(option.ops) }} />
                  </span>
                  {option.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
