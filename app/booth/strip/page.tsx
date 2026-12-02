"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { stripLayout, WIDTH } from "@/lib/strip";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function SoloStrip() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [taken, setTaken] = useState(0);
  const [strip, setStrip] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined;
    let cancelled = false;

    async function start() {
      try {
        // mediaDevices is undefined on non-HTTPS origins, which lands in the catch too.
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        videoRef.current!.srcObject = stream;
      } catch {
        if (!cancelled) setError("Can't use the camera. Allow camera access, then reload the page.");
      }
    }
    start();

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function shoot() {
    const video = videoRef.current!;
    const { height, slots } = stripLayout(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = height;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, WIDTH, height);

    setBusy(true);
    setStrip("");
    for (const [i, { x, y, w, h }] of slots.entries()) {
      setTaken(i);
      for (let s = 3; s > 0; s--) {
        setCount(s);
        await wait(1000);
      }
      setCount(0);
      // Leaving the page stops the camera; don't build a strip of blank frames.
      if (!(video.srcObject as MediaStream | null)?.active) return setBusy(false);
      // Mirror the saved photo so it matches the preview.
      ctx.save();
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, w, h);
      ctx.restore();
      setTaken(i + 1);
      await wait(500);
    }
    ctx.fillStyle = "#7a1331";
    ctx.font = "bold 32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("motio", WIDTH / 2, height - 36);
    setStrip(canvas.toDataURL("image/png"));
    setBusy(false);
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 p-6">
      <h1 className="text-4xl font-bold">Solo strip</h1>
      <Link href="/booth" className="-mt-4 underline underline-offset-4">
        Choose another booth
      </Link>

      {error && <p role="alert">{error}</p>}

      <div className="relative w-full overflow-hidden rounded-[22px] border-[3px] border-wine bg-black">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onPlaying={() => setReady(true)}
          aria-label="Camera preview"
          className="w-full -scale-x-100"
        />
        <div aria-live="assertive" className="absolute inset-0 flex items-center justify-center text-8xl font-bold text-white drop-shadow-lg">
          {count || ""}
        </div>
      </div>

      <button onClick={shoot} disabled={!ready || busy} className="btn">
        {busy ? `Photo ${Math.min(taken + 1, 4)} of 4` : strip ? "Retake" : "Take 4 photos"}
      </button>

      {strip && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
          <img src={strip} alt="Your photo strip" className="w-64 shadow-xl" />
          <a href={strip} download="motio-strip.png" className="btn">
            Download strip
          </a>
        </>
      )}
    </main>
  );
}
