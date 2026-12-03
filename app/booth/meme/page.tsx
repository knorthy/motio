"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import BoothHeader from "@/app/components/booth-header";
import DesignPicker from "@/app/components/design-picker";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import Shooter from "@/app/components/shooter";
import StickerEditor from "@/app/components/sticker-editor";
import { POSES } from "@/lib/poses";
import { cropToFrame, findLayout, readImage, type Design, type Sticker } from "@/lib/sheet";

const LAYOUT = findLayout("classic");
const NEEDED = LAYOUT.frames.length;

const shuffled = (list: string[]) =>
  list
    .map((value) => ({ value, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ value }) => value);

// Pick the four poses to copy, from the drawn ones or the person's own meme pictures.
function PosePicker({ onDone }: { onDone: (memes: string[]) => void }) {
  const [uploads, setUploads] = useState<{ name: string; src: string }[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [problem, setProblem] = useState("");
  const all = [...uploads, ...POSES];

  function toggle(src: string) {
    setChosen((list) => (list.includes(src) ? list.filter((s) => s !== src) : list.length < NEEDED ? [...list, src] : list));
  }

  async function upload(files: FileList | null) {
    setProblem("");
    for (const file of Array.from(files ?? [])) {
      try {
        const src = await cropToFrame(await readImage(file));
        setUploads((list) => [{ name: file.name, src }, ...list]);
        setChosen((list) => (list.length < NEEDED ? [...list, src] : list));
      } catch {
        setProblem(`Couldn't open ${file.name}. Try a PNG or JPG.`);
      }
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-3 px-4 pb-4">
      <h1 className="text-3xl font-bold md:text-4xl">Meme booth</h1>
      <p className="text-center">
        Pick {NEEDED} poses to copy. {chosen.length}/{NEEDED}
      </p>
      <ul className="grid max-h-[52dvh] w-full grid-cols-3 gap-2 overflow-y-auto p-1 md:grid-cols-4">
        {all.map(({ name, src }) => {
          const order = chosen.indexOf(src);
          return (
            <li key={src}>
              <button
                onClick={() => toggle(src)}
                aria-pressed={order >= 0}
                className={`relative w-full cursor-pointer rounded-2xl border-[3px] p-1 text-xs font-bold ${order >= 0 ? "border-wine bg-tint" : "border-tint bg-paper"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL */}
                <img src={src} alt="" className="aspect-4/3 w-full rounded-lg object-cover" />
                <span className="block truncate">{name}</span>
                {order >= 0 && <span className="absolute top-0 right-0 grid size-6 place-items-center rounded-full bg-wine text-background">{order + 1}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      {problem && <p role="alert">{problem}</p>}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <label className="cursor-pointer rounded-full border-[3px] border-dashed border-wine px-4 py-2 font-bold has-focus-visible:outline-3 has-focus-visible:outline-wine">
          Upload your own meme
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        <button onClick={() => setChosen(shuffled(all.map((p) => p.src)).slice(0, NEEDED))} className="cursor-pointer underline underline-offset-4">
          Surprise me
        </button>
        <button onClick={() => onDone(chosen)} disabled={chosen.length < NEEDED} className="btn">
          Continue
        </button>
      </div>
      <Link href="/booth" className="underline underline-offset-4">
        Choose another booth
      </Link>
    </main>
  );
}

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
  if (!memes) return <PosePicker onDone={setMemes} />;
  if (!design) return <DesignPicker title="Meme booth" kind="strip" onBack={restart} backLabel="Change poses" onPick={setDesign} />;
  return <Booth memes={memes} design={design} onNewPoses={restart} />;
}
