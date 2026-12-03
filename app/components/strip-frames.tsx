import type { CSSProperties, ReactNode } from "react";
import type { Layout } from "@/lib/sheet";

// Places something over one photo frame of a layout, at whatever width the strip is shown.
export function frameStyle(layout: Layout, i: number): CSSProperties {
  const { x, y, w, h } = layout.frames[i];
  const pct = (value: number, total: number) => `${(value / total) * 100}%`;
  return { position: "absolute", left: pct(x, layout.w), top: pct(y, layout.h), width: pct(w, layout.w), height: pct(h, layout.h) };
}

export default function StripFrames({
  layout,
  frame,
  className = "",
  style,
  children,
}: {
  layout: Layout;
  frame: (i: number) => ReactNode;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div className={`relative ${className}`} style={{ aspectRatio: `${layout.w} / ${layout.h}`, ...style }}>
      {layout.frames.map((_, i) => (
        <div key={i} style={frameStyle(layout, i)}>
          {frame(i)}
        </div>
      ))}
      {children}
    </div>
  );
}
