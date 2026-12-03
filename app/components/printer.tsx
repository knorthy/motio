import type { CSSProperties, ReactNode } from "react";

// A little printer: a head with a slot, two rails and a tray. Each print comes out of the slot in
// turn and drops into its place, side by side.
export default function Printer({ prints }: { prints: ReactNode[] }) {
  const rail = "absolute inset-y-0 w-2 border-x-2 border-wine bg-tint";
  return (
    <div className="w-full max-w-md [--print-h:34dvh] md:[--print-h:60dvh]">
      <div className="relative z-10 flex h-9 items-center justify-center rounded-xl border-[3px] border-wine bg-tint shadow-lg" aria-hidden>
        <span className="absolute left-4 text-xs font-bold">motio</span>
        <span className="h-2 w-1/2 rounded-full bg-wine" />
      </div>
      <div className="relative overflow-hidden px-8">
        <span className={`${rail} left-3`} aria-hidden />
        <span className={`${rail} right-3`} aria-hidden />
        <div className="relative flex h-[var(--print-h)] justify-center gap-2 py-2">
          {prints.map((print, i) => (
            <div
              key={i}
              className="drop flex min-w-0 items-start justify-center"
              style={
                {
                  flex: prints.length > 1 ? "1 1 0" : "0 1 auto",
                  // Starts under the slot in the middle, then moves to its own side.
                  "--from": prints.length > 1 ? (i === 0 ? "calc(50% + 0.25rem)" : "calc(-50% - 0.25rem)") : "0px",
                  animationDelay: `${i * 2.4}s`,
                } as CSSProperties
              }
            >
              {print}
            </div>
          ))}
        </div>
      </div>
      <div className="relative z-10 h-6 rounded-b-xl border-[3px] border-wine bg-tint shadow-md" aria-hidden />
    </div>
  );
}
