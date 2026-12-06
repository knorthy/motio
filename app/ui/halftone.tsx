"use client";

import { useEffect, useRef } from "react";
import { paintDots } from "./dots";

export type Shape = "sparkle" | "star" | "flower";

const clamp = (v: number) => Math.min(1, Math.max(0, v));

// Each shape maps a point (x, y in -1..1) at time t to 0..1: 0 is outside, 1 is deep inside.
const FIELD: Record<Shape, (x: number, y: number, t: number) => number> = {
  sparkle: (x, y, t) => {
    const s = 0.88 + 0.12 * Math.sin(t * 3);
    return clamp((1 - Math.sqrt(Math.abs(x / s)) - Math.sqrt(Math.abs(y / s))) * 1.8);
  },
  star: (x, y, t) => {
    const zig = Math.abs((((Math.atan2(y, x) - t * 0.25) * 5) / (2 * Math.PI)) % 1) * 2 - 1;
    return clamp((0.4 + 0.6 * Math.abs(zig) - Math.hypot(x, y)) * 3);
  },
  flower: (x, y, t) => {
    const a = Math.atan2(y, x) - t * 0.3;
    // |cos| keeps the petals continuous across the atan2 seam at any rotation
    const R = (0.5 + 0.5 * Math.abs(Math.cos(2.5 * a))) * (0.88 + 0.1 * Math.sin(t * 2 + a * 5));
    const r = Math.hypot(x, y);
    return r > R ? 0 : clamp(((R - r) / R) * 1.6 + 0.8 * Math.max(0, 1 - r / 0.3));
  },
};

// Halftone dot art in the current text color: dots are biggest in the middle of a shape and shrink to nothing at its edge.
export default function Halftone({ shape, size, cells = 36, className = "" }: { shape: Shape; size: number; cells?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const cell = size / cells;

    const draw = (t: number) => {
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = getComputedStyle(canvas).color;
      paintDots(ctx, cells, cells, cell, (c, r) => FIELD[shape](((c + 0.5) / cells) * 2 - 1, ((r + 0.5) / cells) * 2 - 1, t));
    };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(0);
    let id = 0;
    let last = -Infinity;
    const frame = (now: number) => {
      id = requestAnimationFrame(frame);
      if (now - last < 45) return; // ~22fps is plenty for dots and keeps several canvases cheap
      last = now;
      draw(now / 1000);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [shape, size, cells]);

  return <canvas ref={ref} aria-hidden style={{ width: size, height: size }} className={`block text-wine ${className}`} />;
}
