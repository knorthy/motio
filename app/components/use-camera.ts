import { useEffect, useRef, useState } from "react";

// Starts the front camera into the returned video ref and stops it when the page is left.
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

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
      setReady(false);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return { videoRef, ready, error, onPlaying: () => setReady(true) };
}

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Leaving the page stops the camera; shooting loops check this so they never save blank frames.
export const isLive = (video: HTMLVideoElement) => (video.srcObject as MediaStream | null)?.active === true;
