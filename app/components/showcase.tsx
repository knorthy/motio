"use client";

import { useEffect, useState } from "react";
import Cherries, { type Pose } from "./cherries";

const STRIP: Pose[] = ["smile", "wink", "wow", "love"];
const FLIP: { pose: Pose; lift: number }[] = [
  { pose: "smile", lift: 0 },
  { pose: "smile", lift: 8 },
  { pose: "wow", lift: 16 },
  { pose: "wink", lift: 8 },
  { pose: "love", lift: 0 },
  { pose: "love", lift: -4 },
];

export default function Showcase() {
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setPage((p) => (p + 1) % FLIP.length), 600);
    return () => clearInterval(id);
  }, [paused]);

  return (
    // --h is one strip frame's height; everything scales from it so the page fits one screen.
    <div
      data-paused={paused}
      className="flex flex-col items-center gap-3 [--h:clamp(2.5rem,min(calc((100dvh_-_29rem)/4.5),18vw),6rem)] md:[--h:clamp(3rem,calc((100dvh_-_14rem)/5.8),6rem)]"
    >
      <div className="flex items-center gap-4 md:flex-col md:gap-5">
      <div role="img" aria-label="Sample photo strip of two cartoon cherries posing" className="sway w-[calc(var(--h)*2.1)] rounded-[18px] border-[3px] border-wine bg-paper p-2 shadow-[0_18px_30px_-12px_rgb(74_13_31/0.35)]">
        {STRIP.map((pose, i) => (
          <div key={pose} className="relative mb-1.5 overflow-hidden rounded-xl bg-tint">
            <Cherries pose={pose} className="mx-auto h-(--h) py-1" />
            <div className="flash absolute inset-0 bg-white" style={{ animationDelay: `${i * 1.5}s` }} />
          </div>
        ))}
        <p className="text-center text-sm font-bold text-wine">motio</p>
      </div>

      <div role="img" aria-label="Sample flipbook of two cartoon cherries hopping" className="flex h-[calc(var(--h)*1.8)] w-[calc(var(--h)*2.4)] overflow-hidden md:w-[calc(var(--h)*3)] rounded-[18px] border-[3px] border-wine bg-paper shadow-[0_18px_30px_-12px_rgb(74_13_31/0.35)]">
        <div className="flex w-5 flex-col md:w-10 items-center justify-around bg-wine py-3">
          {[0, 1, 2].map((n) => (
            <span key={n} className="h-1 w-2.5 rounded-full md:w-5 bg-background" />
          ))}
        </div>
        <div className="relative flex-1">
          {/* the previous page stays underneath while the next one turns over it */}
          <div className="absolute inset-0 grid place-items-center">
            <Cherries {...FLIP[(page + FLIP.length - 1) % FLIP.length]} className="h-3/4 w-5/6" />
          </div>
          <div key={page} className="page-turn absolute inset-0 grid place-items-center bg-paper">
            <Cherries {...FLIP[page]} className="h-3/4 w-5/6" />
          </div>
        </div>
      </div>
      </div>

      <button onClick={() => setPaused(!paused)} aria-pressed={paused} className="cursor-pointer text-sm underline underline-offset-4 motion-reduce:hidden">
        {paused ? "Play animation" : "Pause animation"}
      </button>
    </div>
  );
}
