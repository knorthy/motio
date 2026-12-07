import type { CSSProperties, ReactNode } from "react";
import { framesFor, templateSrc, type Design, type Layout } from "@/lib/sheet";

// Places something over one photo frame of a layout, at whatever width the strip is shown.
// With a template design, the frames are the template's holes.
export function frameStyle(layout: Layout, i: number, design?: Design): CSSProperties {
  const { x, y, w, h } = framesFor(layout, design)[i];
  const pct = (value: number, total: number) => `${(value / total) * 100}%`;
  return { position: "absolute", left: pct(x, layout.w), top: pct(y, layout.h), width: pct(w, layout.w), height: pct(h, layout.h) };
}

// A template design's picture is laid over the frames, so the strip looks as it will print.
export default function StripFrames({
  layout,
  design,
  frame,
  className = "",
  style,
  children,
}: {
  layout: Layout;
  design?: Design;
  frame: (i: number) => ReactNode;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const template = templateSrc(layout, design);
  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${layout.w} / ${layout.h}`, ...style }}>
      {layout.frames.map((_, i) => (
        <div key={i} style={frameStyle(layout, i, design)}>
          {frame(i)}
        </div>
      ))}
      {template && (
        // eslint-disable-next-line @next/next/no-img-element -- drawn to the strip's exact size; nothing to optimize
        <img src={template} alt="" aria-hidden draggable={false} className="pointer-events-none absolute inset-0 h-full w-full select-none" />
      )}
      {children}
    </div>
  );
}
