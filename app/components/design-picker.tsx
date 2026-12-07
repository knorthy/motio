"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CircularCarousel from "@/app/ui/circular-carousel";
import { CARD_H, CARD_W, drawCard, drawCardTop } from "@/lib/flip";
import { DESIGNS, drawStrip, drawTemplate, findLayout, framesFor, type Design, type Layout } from "@/lib/sheet";

type Kind = "strip" | "flip";

// Drawn with the same code as the printout, with blank boxes where the photos will go.
async function preview(design: Design, kind: Kind, layout: Layout) {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "strip" ? layout.w : CARD_W;
  canvas.height = kind === "strip" ? layout.h : CARD_H;
  const ctx = canvas.getContext("2d")!;
  const blank = design.paper === "#e6e9f1" ? "#ffffff" : "#c5cbdc";
  if (kind === "strip") {
    drawStrip(ctx, design, layout);
    ctx.fillStyle = blank;
    framesFor(layout, design).forEach(({ x, y, w, h }) => ctx.fillRect(x, y, w, h));
    await drawTemplate(ctx, design, layout).catch(() => {}); // a picture that won't load: show it plain
  } else {
    const photo = drawCard(ctx, design, 0, 0, 1);
    ctx.fillStyle = blank;
    ctx.fillRect(photo.x, photo.y, photo.w, photo.h);
    await drawCardTop(ctx, design, 0, 0, 1).catch(() => {});
  }
  return canvas.toDataURL("image/png");
}

// The designs turn on a ring; the one in front is the one you pick.
export default function DesignPicker({
  title,
  kind,
  layout = findLayout(null),
  onBack,
  backLabel = "Change layout",
  onPick,
}: {
  title: string;
  kind: Kind;
  layout?: Layout;
  onBack?: () => void;
  backLabel?: string;
  onPick: (design: Design) => void;
}) {
  const [urls, setUrls] = useState<string[]>();
  const [front, setFront] = useState(0);
  useEffect(() => {
    let stale = false;
    Promise.all(DESIGNS.map((design) => preview(design, kind, layout))).then((made) => !stale && setUrls(made));
    return () => {
      stale = true;
    };
  }, [kind, layout]);
  const items = useMemo(() => urls?.map((src, i) => ({ src, alt: `${DESIGNS[i].name} design`, title: DESIGNS[i].name })), [urls]);
  const ratio = kind === "strip" ? layout.w / layout.h : CARD_W / CARD_H;
  const picked = DESIGNS[front];

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center gap-3 px-6 pb-8">
      <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      <p>Spin the wheel. Pick a look.</p>
      <div className="relative h-[min(30rem,56dvh)] w-full">
        {items && (
          <CircularCarousel
            items={items}
            preset="orbit"
            autoplay="off"
            cardWidth={Math.max(90, 360 * ratio)}
            aspectRatio={ratio}
            cornerRadius={6}
            fadeColor="var(--background)"
            captions
            onChange={setFront}
            className="text-foreground"
          />
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 whitespace-nowrap">
        <button onClick={() => onPick(picked)} className="btn btn-sm">
          Use {picked.name}
        </button>
        {onBack && (
          <button onClick={onBack} className="cursor-pointer underline underline-offset-4">
            {backLabel}
          </button>
        )}
        <Link href="/booth" className="underline underline-offset-4">
          Choose another booth
        </Link>
      </div>
    </main>
  );
}
