"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { call } from "@/lib/booth-api";
import { forgetMine, mineToken, rememberMine } from "@/lib/wall";

const SIDE = 520; // the wall only needs a small picture
const MAX_CHARS = 110_000; // the server turns away anything over 120,000

// A small JPEG of the finished sheet, shrunk until it is light enough for the wall.
function small(sheet: HTMLCanvasElement) {
  const scale = Math.min(1, SIDE / Math.max(sheet.width, sheet.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sheet.width * scale);
  canvas.height = Math.round(sheet.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(sheet, 0, 0, canvas.width, canvas.height);
  let photo = "";
  for (const quality of [0.8, 0.65, 0.5, 0.35]) {
    photo = canvas.toDataURL("image/jpeg", quality);
    if (photo.length <= MAX_CHARS) break;
  }
  return { photo, ratio: canvas.width / canvas.height };
}

// "Feature on the wall": asks first, then puts a small copy of the strip on the public wall.
export default function FeatureButton({ compose }: { compose: () => Promise<HTMLCanvasElement> }) {
  const box = useRef<HTMLDialogElement>(null);
  const [picture, setPicture] = useState<ReturnType<typeof small>>();
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState("");
  const [problem, setProblem] = useState("");

  async function open() {
    setProblem("");
    setPosted("");
    setPicture(undefined);
    box.current!.showModal();
    setPicture(small(await compose()));
  }

  async function send() {
    if (!picture || !agreed) return;
    setBusy(true);
    setProblem("");
    try {
      const { id, token } = await call<{ id: string; token: string }>("/wall", "POST", { ...picture, name: name.trim() });
      rememberMine(id, token);
      setPosted(id);
    } catch (e) {
      setProblem((e as Error).message);
    }
    setBusy(false);
  }

  async function takeDown() {
    try {
      await call(`/wall/${posted}`, "DELETE", undefined, { "X-Wall-Token": mineToken(posted) });
      forgetMine(posted);
      box.current!.close();
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  return (
    <>
      <button onClick={open} className="btn btn-sm">
        Feature on the wall
      </button>
      <dialog ref={box} aria-label="Feature on the wall" className="m-auto w-[min(92vw,26rem)] rounded-[22px] border-[3px] border-wine bg-paper p-5 text-center text-foreground backdrop:bg-black/70">
        {posted ? (
          <div className="flex flex-col items-center gap-3">
            <h2 className="text-2xl font-bold">Sent for review!</h2>
            <p>It goes up on the wall of fame once it&apos;s accepted. Not every strip gets picked. You can withdraw it from this browser any time.</p>
            {problem && <p role="alert">{problem}</p>}
            <div className="flex gap-2">
              <Link href="/#wall" onClick={() => box.current!.close()} className="btn btn-sm">
                See the wall
              </Link>
              <button onClick={takeDown} className="btn btn-sm">
                Withdraw it
              </button>
            </div>
            <button onClick={() => box.current!.close()} className="cursor-pointer underline underline-offset-4">
              Close
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <h2 className="text-2xl font-bold">Feature on the wall</h2>
            {picture ? (
              // eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize
              <img src={picture.photo} alt="Your strip, as it will look on the wall" className="max-h-[38dvh] max-w-full rounded-sm shadow-md" />
            ) : (
              <p>Getting your strip ready…</p>
            )}
            <label className="w-full text-left text-sm font-bold">
              Name or @handle <span className="font-normal">(optional)</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={21} autoComplete="off" className="mt-1 w-full rounded-full border-2 border-wine bg-paper px-4 py-1 font-normal" />
            </label>
            <label className="flex items-start gap-2 text-left text-sm">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-4 shrink-0 accent-wine" />
              Send this strip to be shown, with the people in it, on the public wall of fame. If it is accepted, anyone who visits can see it until it is taken down.
            </label>
            {problem && <p role="alert">{problem}</p>}
            <div className="flex gap-2">
              <button onClick={send} disabled={!picture || !agreed || busy} className="btn btn-sm disabled:opacity-50">
                {busy ? "Sending…" : "Send for review"}
              </button>
              <button onClick={() => box.current!.close()} className="btn btn-sm">
                Not now
              </button>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
