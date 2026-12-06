"use client";

import { useEffect, useState } from "react";

// w is the card's width as a fraction of the pocket's width, so tall strips and the wide grid peek out evenly.
const CARDS = [
  { src: "/home/2.png", w: 0.38 },
  { src: "/home/3.png", w: 0.58 },
  { src: "/home/4.png", w: 0.3 },
  { src: "/home/5.png", w: 0.38 },
];
// A fan of four places at the pocket's mouth; x is a percent of the pocket's width.
const SLOTS = [
  { x: 20, rot: -20, z: 1 },
  { x: 41, rot: -6, z: 3 },
  { x: 60, rot: 6, z: 4 },
  { x: 80, rot: 20, z: 2 },
];

export default function Pocket() {
  // Every tick each card moves to the next place in the fan; the last one swings back to the first.
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setStep((s) => s + 1), 2400);
    return () => clearInterval(id);
  }, [paused]);

  return (
    <div className="flex flex-col items-center gap-3 [--w:min(calc((100dvh_-_10rem)/2),72vw,28rem)]">
      <div role="img" aria-label="Photo strips swapping places in a denim pocket" className="relative h-[calc(var(--w)*2)] w-(--w)">
        {CARDS.map((card, i) => {
          const slot = SLOTS[(i + step) % SLOTS.length];
          return (
            // zero-size anchor at the pocket's mouth: the card grows upward from it and tilts around it
            <div
              key={card.src}
              className="absolute bottom-[calc(var(--w)*0.8)] size-0 transition-[left,transform] duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ left: `${slot.x}%`, transform: `rotate(${slot.rot}deg)`, zIndex: slot.z }}
            >
              <img
                src={card.src}
                alt=""
                draggable={false}
                className="absolute bottom-0 left-0 h-auto max-w-none -translate-x-1/2 select-none"
                style={{ width: `calc(var(--w) * ${card.w})` }}
              />
            </div>
          );
        })}
        <img src="/home/6.png" alt="" draggable={false} className="pointer-events-none absolute bottom-0 z-10 w-full select-none" />
      </div>

      <button onClick={() => setPaused(!paused)} aria-pressed={paused} className="cursor-pointer text-sm underline underline-offset-4 motion-reduce:hidden">
        {paused ? "Play animation" : "Pause animation"}
      </button>
    </div>
  );
}
