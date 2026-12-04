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
    <div
      data-paused={paused}
      className="flex flex-col items-center gap-4"
    >
      <div className="flex items-center gap-6 md:flex-col">
        {/* Photo strip with halftone and stitched label edge */}
        <div 
          role="img" 
          aria-label="Sample photo strip with halftone treatment" 
          className="w-48 md:w-56 bg-label border border-foreground p-2 stitched halftone"
        >
          {STRIP.map((pose, i) => (
            <div key={pose} className="relative mb-2 last:mb-0 overflow-hidden bg-background/5">
              <Cherries pose={pose} className="mx-auto h-28 md:h-32 py-2" />
            </div>
          ))}
          <div className="mt-2 pt-2 border-t border-foreground/20 text-center text-[10px] uppercase tracking-wider font-bold">
            MOTIO
          </div>
        </div>

        {/* Flipbook with rigid label aesthetic */}
        <div 
          role="img" 
          aria-label="Sample flipbook" 
          className="flex h-40 w-56 md:h-48 md:w-64 overflow-hidden bg-label border border-foreground"
        >
          {/* Binding edge with barcode-style decoration */}
          <div className="flex w-6 md:w-8 flex-col items-center justify-around bg-foreground py-3">
            {[0, 1, 2].map((n) => (
              <span key={n} className="h-1 w-3 md:w-4 bg-label" />
            ))}
          </div>
          <div className="relative flex-1">
            <div className="absolute inset-0 grid place-items-center">
              <Cherries {...FLIP[(page + FLIP.length - 1) % FLIP.length]} className="h-3/4 w-5/6" />
            </div>
            <div key={page} className="page-turn absolute inset-0 grid place-items-center bg-label">
              <Cherries {...FLIP[page]} className="h-3/4 w-5/6" />
            </div>
          </div>
        </div>
      </div>

      <button 
        onClick={() => setPaused(!paused)} 
        aria-pressed={paused} 
        className="cursor-pointer text-[10px] uppercase tracking-wider underline underline-offset-2 opacity-60 hover:opacity-100 transition-opacity motion-reduce:hidden"
      >
        {paused ? "Play" : "Pause"}
      </button>
    </div>
  );
}
