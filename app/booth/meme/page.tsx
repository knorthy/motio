"use client";

import { useMemo, useState } from "react";
import BoothHeader from "@/app/components/booth-header";
import DesignPicker from "@/app/components/design-picker";
import PosePicker from "@/app/components/pose-picker";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import Shooter from "@/app/components/shooter";
import StickerEditor from "@/app/components/sticker-editor";
import { findLayout, type Design, type Sticker } from "@/lib/sheet";

const LAYOUT = findLayout("classic");
const NEEDED = LAYOUT.frames.length;

function Booth({ memes, design, onNewPoses }: { memes: string[]; design: Design; onNewPoses: () => void }) {
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const review = photos.length === NEEDED && !busy;
  const columns = useMemo(() => [memes, photos], [memes, photos]);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pb-3">
      <BoothHeader title="Meme booth">
        {!busy && !photos.length && (
          <button onClick={onNewPoses} className="cursor-pointer underline underline-offset-4">
            New poses
          </button>
        )}
      </BoothHeader>
      <Shooter layout={LAYOUT} design={design} photos={photos} setPhotos={setPhotos} busy={busy} setBusy={setBusy} partner={memes} partnerName="Meme" hidden={review} />

      {review && editing && <StickerEditor columns={columns} design={design} layout={LAYOUT} stickers={stickers} onChange={setStickers} onDone={() => setEditing(false)} />}

      {review && !editing && (
        <Review title="nailed it?" printed={<PrintedSheet columns={columns} design={design} layout={LAYOUT} stickers={stickers} />}>
          <p>The meme on one strip, you on the other.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <button onClick={() => setPhotos([])} className="btn">
              Retake
            </button>
            <button onClick={() => setEditing(true)} className="btn">
              Customize
            </button>
          </div>
          <SheetDownloads columns={columns} design={design} layout={LAYOUT} stickers={stickers} />
        </Review>
      )}
    </main>
  );
}

export default function MemeBooth() {
  const [memes, setMemes] = useState<string[] | null>(null);
  const [design, setDesign] = useState<Design | null>(null);
  const restart = () => {
    setMemes(null);
    setDesign(null);
  };
  if (!memes) return <PosePicker title="Meme booth" uploads onDone={setMemes} />;
  if (!design) return <DesignPicker title="Meme booth" kind="strip" onBack={restart} backLabel="Change poses" onPick={setDesign} />;
  return <Booth memes={memes} design={design} onNewPoses={restart} />;
}
