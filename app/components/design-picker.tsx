"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { CARD_H, CARD_W, drawCard } from "@/lib/flip";
import { DESIGNS, drawStrip, frameSlots, STRIP_H, STRIP_W, type Design } from "@/lib/sheet";

// Drawn with the same code as the printout, with blank boxes where the photos will go.
function Preview({ design, kind }: { design: Design; kind: "strip" | "flip" }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const blank = design.paper === "#f6dde3" ? "#ffffff" : "#e9c3cd";
    if (kind === "strip") {
      drawStrip(ctx, design, 0);
      ctx.fillStyle = blank;
      frameSlots().forEach(({ x, y, w, h }) => ctx.fillRect(x, y, w, h));
    } else {
      const photo = drawCard(ctx, design, 0, 0, 1);
      ctx.fillStyle = blank;
      ctx.fillRect(photo.x, photo.y, photo.w, photo.h);
    }
  }, [design, kind]);

  return kind === "strip" ? (
    <canvas ref={ref} width={STRIP_W} height={STRIP_H} aria-hidden className="h-[min(15rem,34dvh)] shadow-md" />
  ) : (
    <canvas ref={ref} width={CARD_W} height={CARD_H} aria-hidden className="w-full shadow-md" />
  );
}

export default function DesignPicker({ title, kind, onPick }: { title: string; kind: "strip" | "flip"; onPick: (design: Design) => void }) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 px-6 pb-8">
      <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      <p>Pick your design to start.</p>
      <ul className={`grid w-full grid-cols-2 gap-4 ${kind === "strip" ? "md:grid-cols-4" : ""}`}>
        {DESIGNS.map((design) => (
          <li key={design.id} className="grid">
            <button
              onClick={() => onPick(design)}
              className="flex cursor-pointer flex-col items-center justify-between gap-2 rounded-[22px] border-[3px] border-wine bg-paper p-3 font-bold transition-transform hover:-translate-y-1"
            >
              <Preview design={design} kind={kind} />
              {design.name}
            </button>
          </li>
        ))}
      </ul>
      <Link href="/booth" className="underline underline-offset-4">
        Choose another booth
      </Link>
    </main>
  );
}
