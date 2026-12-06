"use client";

// A sea star breathing in very small dots, from MetalForge (https://metalforge.xyz): ./sea-star holds its
// engine, minus the card around it. It takes the page's text color, so it follows light and dark.
import { useEffect, useRef } from "react";
import { DotAtlas, levels, makeBufs, makeGrid, parseColor, drawDots } from "./sea-star/engine.js";
import { SeaStar as Star } from "./sea-star/creature.js";

const SPACE = 270; // the star is drawn in a square this big, whatever size the canvas is
const FPS = 30;
const KNOBS = {
  seed: 7, style: 0, pixels: 0, cell: 2.6, dot: 0.9, rate: 0.22, jitter: 0.9, invAt: 0.8, invShare: 0.72, sparse: 0.3,
  spark: 0, dust: 0, dustReach: 26, starArm: 118, starCurl: 0.18, starBreath: 0.6,
};

export default function SeaStar({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const star = new Star();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let size = 0;
    let scale = 1;
    let grid: ReturnType<typeof makeGrid>;
    let bufs: ReturnType<typeof makeBufs>;
    let atlas: InstanceType<typeof DotAtlas>;
    let color = "";
    let shades: string[] = [];
    let clock = 0;
    let last = -1;
    let before = performance.now();
    let raf = 0;
    let visible = true;

    const build = () => {
      size = canvas.getBoundingClientRect().width;
      if (!size) return false;
      scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = canvas.height = Math.round(size * scale);
      grid = makeGrid(size, size, KNOBS);
      bufs = makeBufs(grid.cols * grid.rows);
      atlas = new DotAtlas(grid.cw, scale, KNOBS.dot, false);
      return true;
    };

    const draw = () => {
      if (!size && !build()) return;
      const css = getComputedStyle(canvas).color;
      if (css !== color) {
        color = css;
        const [r, g, b] = parseColor(css);
        shades = levels({ strong: css, weak: `rgba(${r},${g},${b},0.22)` }, 7);
      }
      star.step(0, clock, KNOBS);
      const { cols, rows, cw, ch, ox, oy } = grid;
      const to = SPACE / size;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bufs.dens[r * cols + c] = star.sample((ox + (c + 0.5) * cw) * to, (oy + (r + 0.5) * ch) * to, KNOBS, clock);
        }
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawDots(ctx, atlas, grid, bufs, { strong: color }, shades, [], KNOBS, clock);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const tick = Math.floor((now / 1000) * FPS);
      if (!visible || tick === last) return;
      last = tick;
      clock += Math.min(0.1, (now - before) / 1000);
      before = now;
      draw();
    };

    const watch = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    watch.observe(canvas);
    const resize = new ResizeObserver(() => {
      if (build()) draw();
    });
    resize.observe(canvas);
    // A still star in reduced motion still has to change color with the theme.
    const theme = new MutationObserver(draw);
    if (reduce) theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      resize.disconnect();
      theme.disconnect();
    };
  }, []);

  return <canvas ref={ref} aria-hidden className={`block text-wine ${className}`} />;
}
