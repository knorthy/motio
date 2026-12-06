"use client";

import { useEffect, useRef } from "react";
import { OceanEngine } from "./ascii-sharks/engine";

const BUBBLES = [
  { left: "8%", size: 8, seconds: 14, delay: -3 },
  { left: "27%", size: 14, seconds: 18, delay: -11 },
  { left: "52%", size: 6, seconds: 12, delay: -6 },
  { left: "71%", size: 10, seconds: 16, delay: -1 },
  { left: "90%", size: 12, seconds: 20, delay: -14 },
] as const;

// Two whale sharks and a shark swimming behind every page, drawn in letters by ./ascii-sharks
// (from github.com/stackedlol/ascii-sharks, MIT). There are no fish, so they just patrol.
const SHARKS = [
  { kind: "whale", size: 1 },
  { kind: "classic", size: 0.8 },
  { kind: "whale", size: 0.6 },
] as const;

// "#rrggbb" or "rgb(...)" from any CSS color, by letting a canvas parse it.
function rgb(ctx: CanvasRenderingContext2D, css: string) {
  ctx.fillStyle = "#000";
  ctx.fillStyle = css.trim();
  const hex = ctx.fillStyle as string;
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

export default function Ocean() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const engine = new OceanEngine(canvas, SHARKS.map((s) => ({ ...s })), { fish: 0, pointer: false, clearCentre: false, contain: true });
    const picker = document.createElement("canvas").getContext("2d")!;
    // The sharks follow the theme: the text color for the body, the page color for the letters on it.
    const recolor = () =>
      engine.renderer.setInk(
        rgb(picker, getComputedStyle(canvas).color),
        rgb(picker, getComputedStyle(document.documentElement).getPropertyValue("--background")),
      );
    recolor();
    const watch = new MutationObserver(recolor);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      watch.disconnect();
      engine.destroy();
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[-1] overflow-hidden text-wine">
      <canvas ref={canvasRef} className="block size-full font-mono opacity-60" />
      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="bubble absolute bottom-0 rounded-full bg-current opacity-50 motion-reduce:hidden"
          style={{ left: b.left, width: b.size, height: b.size, animationDuration: `${b.seconds}s`, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}
