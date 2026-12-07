"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import CircularCarousel from "@/app/ui/circular-carousel";
import { CARD_H, CARD_W, drawCard, drawCardTop, flipTemplate } from "@/lib/flip";
import { designFits, DESIGNS, drawStrip, drawTemplate, findLayout, sheetFor, type Design, type Layout } from "@/lib/sheet";

type Kind = "strip" | "flip";

// Drawn with the same code as the printout, with blank boxes where the photos will go.
// Every card on the wheel has the layout's shape; a template with its own shape is shown whole inside it.
async function preview(design: Design, kind: Kind, layout: Layout) {
  const canvas = document.createElement("canvas");
  canvas.width = kind === "strip" ? layout.w : CARD_W;
  canvas.height = kind === "strip" ? layout.h : CARD_H;
  const ctx = canvas.getContext("2d")!;
  const blank = design.paper === "#e6e9f1" ? "#ffffff" : "#c5cbdc";
  if (kind === "strip") {
    const sheet = sheetFor(layout, design);
    const own = document.createElement("canvas");
    own.width = sheet.w;
    own.height = sheet.h;
    const octx = own.getContext("2d")!;
    drawStrip(octx, design, layout);
    octx.fillStyle = blank;
    sheet.frames.forEach(({ x, y, w, h }) => octx.fillRect(x, y, w, h));
    await drawTemplate(octx, design, layout).catch(() => {}); // a picture that won't load: show it plain
    const k = Math.min(layout.w / sheet.w, layout.h / sheet.h);
    ctx.drawImage(own, (layout.w - sheet.w * k) / 2, (layout.h - sheet.h * k) / 2, sheet.w * k, sheet.h * k);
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
  // Picture templates are offered only where they have a picture: some fit one layout, some have no flipbook page.
  const designs = useMemo(() => DESIGNS.filter((d) => (kind === "strip" ? designFits(d, layout) : !d.template || flipTemplate(d))), [kind, layout]);
  const [urls, setUrls] = useState<string[]>();
  const [front, setFront] = useState(0);
  useEffect(() => {
    let stale = false;
    Promise.all(designs.map((design) => preview(design, kind, layout))).then((made) => !stale && setUrls(made));
    return () => {
      stale = true;
    };
  }, [designs, kind, layout]);
  const items = useMemo(() => urls?.map((src, i) => ({ src, alt: `${designs[i].name} design`, title: designs[i].name })), [urls, designs]);
  const ratio = kind === "strip" ? layout.w / layout.h : CARD_W / CARD_H;
  const picked = designs[front] ?? designs[0];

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
