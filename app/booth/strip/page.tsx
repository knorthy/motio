"use client";

import Link from "next/link";
import { useState } from "react";
import DesignPicker from "@/app/components/design-picker";
import SheetDownloads from "@/app/components/sheet-downloads";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { composeSheet, grab, SHOTS, type Design } from "@/lib/sheet";

export default function SoloStrip() {
  const [design, setDesign] = useState<Design | null>(null);
  if (!design) return <DesignPicker title="Solo strip" kind="strip" onPick={setDesign} />;
  return <Booth design={design} onChangeDesign={() => setDesign(null)} />;
}

function Booth({ design, onChangeDesign }: { design: Design; onChangeDesign: () => void }) {
  const { videoRef, ready, error, onPlaying } = useCamera();
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [photos, setPhotos] = useState<string[]>([]);
  const [strip, setStrip] = useState("");

  async function shoot() {
    const video = videoRef.current!;
    setBusy(true);
    setStrip("");
    const taken: string[] = [];
    setPhotos([]);
    for (let i = 0; i < SHOTS; i++) {
      for (let s = 3; s > 0; s--) {
        setCount(s);
        await wait(1000);
      }
      setCount(0);
      if (!isLive(video)) return setBusy(false);
      taken.push(grab(video));
      setPhotos([...taken]);
      await wait(500);
    }
    setStrip((await composeSheet([taken], design)).toDataURL("image/png"));
    setBusy(false);
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 p-6">
      <h1 className="text-4xl font-bold">Solo strip</h1>
      <div className="-mt-4 flex gap-5">
        <Link href="/booth" className="underline underline-offset-4">
          Choose another booth
        </Link>
        {!busy && !strip && (
          <button onClick={onChangeDesign} className="cursor-pointer underline underline-offset-4">
            Change design
          </button>
        )}
      </div>

      {error && <p role="alert">{error}</p>}

      <div className="relative w-full overflow-hidden rounded-[22px] border-[3px] border-wine bg-black">
        <video ref={videoRef} autoPlay playsInline muted onPlaying={onPlaying} aria-label="Camera preview" className="aspect-4/3 w-full -scale-x-100 object-cover" />
        <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">
          {count || ""}
        </div>
      </div>

      <button onClick={shoot} disabled={!ready || busy} className="btn">
        {busy ? `Photo ${Math.min(photos.length + 1, SHOTS)} of ${SHOTS}` : strip ? "Retake" : "Take 4 photos"}
      </button>

      {strip && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
          <img src={strip} alt="Your photo strip" className="w-48 shadow-xl" />
          <a href={strip} download="motio-strip.png" className="underline underline-offset-4">
            Download single strip
          </a>
          <SheetDownloads columns={[photos, photos]} design={design} />
        </>
      )}
    </main>
  );
}
