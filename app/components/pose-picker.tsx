"use client";

import Link from "next/link";
import { useState } from "react";
import { POSE_COUNT, POSES } from "@/lib/poses";
import { cropToFrame, readImage } from "@/lib/sheet";

const shuffled = (list: string[]) =>
  list
    .map((value) => ({ value, key: Math.random() }))
    .sort((a, b) => a.key - b.key)
    .map(({ value }) => value);

// Pick the four poses to copy. `ids` are the drawn poses' numbers (-1 for an upload).
// Uploads are off for shared strips: the other person would not receive them.
export default function PosePicker({ title, uploads: canUpload, onDone }: { title: string; uploads: boolean; onDone: (memes: string[], ids: number[]) => void }) {
  const [uploads, setUploads] = useState<{ name: string; src: string }[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [problem, setProblem] = useState("");
  const all = [...uploads, ...POSES];

  function toggle(src: string) {
    setChosen((list) => (list.includes(src) ? list.filter((s) => s !== src) : list.length < POSE_COUNT ? [...list, src] : list));
  }

  async function upload(files: FileList | null) {
    setProblem("");
    for (const file of Array.from(files ?? [])) {
      try {
        const src = await cropToFrame(await readImage(file));
        setUploads((list) => [{ name: file.name, src }, ...list]);
        setChosen((list) => (list.length < POSE_COUNT ? [...list, src] : list));
      } catch {
        setProblem(`Couldn't open ${file.name}. Try a PNG or JPG.`);
      }
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-3 px-4 pb-4">
      <h1 className="text-3xl font-bold md:text-4xl">{title}</h1>
      <p className="text-center">
        Pick {POSE_COUNT} poses to copy. {chosen.length}/{POSE_COUNT}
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
        {canUpload && (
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
        )}
        <button onClick={() => setChosen(shuffled(all.map((p) => p.src)).slice(0, POSE_COUNT))} className="cursor-pointer underline underline-offset-4">
          Surprise me
        </button>
        <button
          onClick={() =>
            onDone(
              chosen,
              chosen.map((src) => POSES.findIndex((p) => p.src === src)),
            )
          }
          disabled={chosen.length < POSE_COUNT}
          className="btn"
        >
          Continue
        </button>
      </div>
      <Link href="/booth" className="underline underline-offset-4">
        Choose another booth
      </Link>
    </main>
  );
}
