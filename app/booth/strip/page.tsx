"use client";

import { useMemo, useState } from "react";
import BoothHeader from "@/app/components/booth-header";
import Choices from "@/app/components/choices";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import Shooter from "@/app/components/shooter";
import StickerEditor from "@/app/components/sticker-editor";
import StripSetup from "@/app/components/strip-setup";
import type { Design, Layout, Sticker } from "@/lib/sheet";

export default function SoloStrip() {
  const [regular, setRegular] = useState(false);
  const [choice, setChoice] = useState<{ layout: Layout; design: Design } | null>(null);
  if (!regular)
    return (
      <Choices
        title="Solo strip"
        question="What kind of strip?"
        choices={[
          { name: "Regular", about: "Your layout, your design, your timing.", onClick: () => setRegular(true) },
          { name: "Song", about: "8 poses on the beat, printed as 2 strips.", href: "/booth/song" },
          { name: "Meme", about: "Copy 4 meme poses.", href: "/booth/meme" },
        ]}
      />
    );
  if (!choice) return <StripSetup title="Solo strip" onDone={(layout, design) => setChoice({ layout, design })} />;
  return <Booth {...choice} onChange={() => setChoice(null)} />;
}

function Booth({ layout, design, onChange }: { layout: Layout; design: Design; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const review = photos.length === layout.frames.length && !busy;
  const columns = useMemo(() => [photos], [photos]);

  function retake() {
    setEditing(false);
    setPhotos([]);
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pb-3">
      <BoothHeader title="Solo strip">
        {!busy && !photos.length && (
          <button onClick={onChange} className="cursor-pointer underline underline-offset-4">
            Change layout or design
          </button>
        )}
      </BoothHeader>

      <Shooter layout={layout} design={design} photos={photos} setPhotos={setPhotos} busy={busy} setBusy={setBusy} hidden={review} />

      {review && editing && <StickerEditor columns={columns} design={design} layout={layout} stickers={stickers} onChange={setStickers} onDone={() => setEditing(false)} />}

      {review && !editing && (
        <Review title="review your strip" printed={<PrintedSheet columns={columns} design={design} layout={layout} stickers={stickers} />}>
          <p>Love it? Keep a copy. Not quite? Take them again.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button onClick={retake} className="btn">
              Retake
            </button>
            <button onClick={() => setEditing(true)} className="btn">
              Customize
            </button>
          </div>
          <SheetDownloads columns={columns} design={design} layout={layout} stickers={stickers} />
        </Review>
      )}
    </main>
  );
}
