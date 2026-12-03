"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import DesignPicker from "@/app/components/design-picker";
import SheetDownloads from "@/app/components/sheet-downloads";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { findDesign, grab, SHOTS, type Design } from "@/lib/sheet";

const API = process.env.NEXT_PUBLIC_BOOTH_API ?? "http://localhost:8787";
// shortcut: STUN only, so some networks cannot connect the live video; add a TURN server when that shows up.
const RTC = { iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] };
const EMPTY = Array<string>(SHOTS).fill("");

type Status = "connecting" | "waiting" | "together" | "full" | "replaced" | "offline";
type Message =
  | { type: "peers"; count: number }
  | { type: "full" | "replaced" }
  | { type: "offer" | "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  | { type: "start" }
  | { type: "photo"; i: number; data: string };

// The link holds the room and its design. The creator's browser remembers that it is the host.
function seat() {
  const room = new URL(location.href).searchParams.get("room")!;
  const cid = sessionStorage.getItem("motio-cid") ?? crypto.randomUUID();
  sessionStorage.setItem("motio-cid", cid);
  const role = sessionStorage.getItem("motio-host") === room ? "host" : "guest";
  return { room, cid, role, link: location.href };
}

// The creator picks the design, which opens a new room. The shared link carries both.
function createRoom(design: Design) {
  const room = crypto.randomUUID();
  sessionStorage.setItem("motio-host", room);
  history.replaceState(null, "", `?room=${room}&design=${design.id}`);
}

function Entry() {
  const params = useSearchParams();
  const room = params.get("room");
  if (!room) return <DesignPicker title="Shared strip" kind="strip" onPick={createRoom} />;
  return <Booth key={room} design={findDesign(params.get("design"))} />;
}

export default function SharedStrip() {
  return (
    <Suspense>
      <Entry />
    </Suspense>
  );
}

function Booth({ design }: { design: Design }) {
  const { videoRef, ready, error, onPlaying } = useCamera();
  const remoteRef = useRef<HTMLVideoElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const shootingRef = useRef(false);
  const [status, setStatus] = useState<Status>("connecting");
  const [role, setRole] = useState("host");
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [mine, setMine] = useState(EMPTY);
  const [theirs, setTheirs] = useState(EMPTY);

  const send = (message: Message) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(message));
  };

  // Both browsers run this: one on pressing the button, the other on receiving "start".
  const shoot = useCallback(async () => {
    const video = videoRef.current!;
    if (shootingRef.current || !video.videoWidth) return;
    shootingRef.current = true;
    setBusy(true);
    setMine(EMPTY);
    setTheirs(EMPTY);
    for (let i = 0; i < SHOTS; i++) {
      for (let s = 3; s > 0; s--) {
        setCount(s);
        await wait(1000);
      }
      setCount(0);
      if (!isLive(video)) break;
      const data = grab(video);
      setMine((photos) => photos.with(i, data));
      send({ type: "photo", i, data });
      await wait(700);
    }
    shootingRef.current = false;
    setBusy(false);
  }, [videoRef]);

  useEffect(() => {
    if (!ready) return;
    const { room, cid, role, link } = seat();
    const stream = videoRef.current!.srcObject as MediaStream;
    const remote = remoteRef.current!;
    let peer: RTCPeerConnection | undefined;
    let retry: ReturnType<typeof setTimeout>;
    let delay = 1000;
    let left = false;

    function hangUp() {
      peer?.close();
      peer = undefined;
      remote.srcObject = null;
    }

    function call() {
      hangUp();
      const pc = new RTCPeerConnection(RTC);
      peer = pc;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.onicecandidate = (e) => e.candidate && send({ type: "ice", candidate: e.candidate.toJSON() });
      pc.ontrack = (e) => (remote.srcObject = e.streams[0]);
      pc.onconnectionstatechange = () => setVideoFailed(pc.connectionState === "failed");
      return pc;
    }

    async function receive(message: Message) {
      if (message.type === "full" || message.type === "replaced") {
        left = true; // no reconnecting
        hangUp();
        setStatus(message.type);
        socketRef.current?.close();
      } else if (message.type === "peers") {
        const together = message.count === 2;
        setStatus(together ? "together" : "waiting");
        if (!together) return hangUp();
        if (role !== "host") return;
        const pc = call();
        await pc.setLocalDescription(await pc.createOffer());
        send({ type: "offer", sdp: pc.localDescription!.sdp });
      } else if (message.type === "offer") {
        const pc = call();
        await pc.setRemoteDescription({ type: "offer", sdp: message.sdp });
        await pc.setLocalDescription(await pc.createAnswer());
        send({ type: "answer", sdp: pc.localDescription!.sdp });
      } else if (message.type === "answer") {
        await peer?.setRemoteDescription({ type: "answer", sdp: message.sdp });
      } else if (message.type === "ice") {
        await peer?.addIceCandidate(message.candidate);
      } else if (message.type === "start") {
        shoot();
      } else if (message.type === "photo") {
        // From the other browser: accept only a JPEG for one of the four slots.
        const { i, data } = message;
        if (Number.isInteger(i) && i >= 0 && i < SHOTS && String(data).startsWith("data:image/jpeg;base64,"))
          setTheirs((photos) => photos.with(i, data));
      }
    }

    function connect() {
      setRole(role);
      setLink(link);
      setStatus("connecting");
      const url = new URL(`/rooms/${room}?role=${role}&cid=${cid}`, API);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(url);
      socketRef.current = socket;
      socket.onopen = () => (delay = 1000);
      // A stale or malformed message must not break the booth.
      socket.onmessage = (e) => receive(JSON.parse(e.data)).catch(console.warn);
      socket.onclose = () => {
        if (left) return;
        hangUp();
        setStatus("offline");
        // Back off so an outage does not burn through the free daily requests.
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30_000);
      };
    }
    // Deferred a tick so React state is not set synchronously inside the effect.
    retry = setTimeout(connect, 0);

    return () => {
      left = true;
      clearTimeout(retry);
      socketRef.current?.close();
      hangUp();
    };
  }, [ready, shoot, videoRef]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Clipboard blocked: select the link so it can be copied by hand.
      linkRef.current?.select();
    }
  }

  const together = status === "together";
  const taken = mine.filter(Boolean).length;
  const complete = taken === SHOTS && theirs.every(Boolean);
  const columns: [string[], string[]] = role === "host" ? [mine, theirs] : [theirs, mine];
  const message = {
    connecting: "Connecting…",
    waiting: role === "host" ? "Send the link, then wait here for your person." : "Waiting for your person to come back…",
    together: videoFailed ? "Live view couldn't connect on this network. Photos still work." : "You're both in!",
    full: "This booth already has two people.",
    replaced: "This booth was opened in another tab.",
    offline: "Can't reach the booth. Trying again…",
  }[status];

  function column(own: boolean) {
    const photos = own ? mine : theirs;
    const next = photos.findIndex((p) => !p); // the live camera sits in the next empty frame
    // The host's strip is on the left for both people. CSS order, not DOM order, so the videos stay put.
    const left = own === (role === "host");
    return (
      <div className={`flex flex-col items-center gap-1.5 p-2 ${left ? "order-1 border-r-2 border-dashed border-wine" : "order-2"}`}>
        <p className="text-sm font-bold">{own ? "You" : "Your person"}</p>
        <div className="grid w-full grid-rows-4 gap-1.5">
          {photos.map((photo, i) => (
            <div key={i} style={{ gridRow: i + 1, gridColumn: 1 }} className="aspect-4/3 overflow-hidden rounded-lg bg-tint">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
              {photo && <img src={photo} alt={`${own ? "Your" : "Their"} photo ${i + 1}`} className="h-full w-full object-cover" />}
            </div>
          ))}
          {/* One video element per strip; changing its row moves it without restarting it. */}
          <video
            ref={own ? videoRef : remoteRef}
            autoPlay
            playsInline
            muted
            onPlaying={own ? onPlaying : undefined}
            aria-label={own ? "Your live camera" : "Their live camera"}
            style={{ gridRow: next + 1 || 1, gridColumn: 1 }}
            className={`z-10 aspect-4/3 w-full -scale-x-100 rounded-lg border-2 border-wine object-cover ${next < 0 ? "invisible" : ""}`}
          />
        </div>
        <p className="text-sm font-bold">motio</p>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 px-6 pb-8">
      <h1 className="text-3xl font-bold">Shared strip</h1>
      <Link href="/booth" className="-mt-2 text-sm underline underline-offset-4">
        Choose another booth
      </Link>

      {error && <p role="alert">{error}</p>}
      <p role="status" className="text-center">
        {error ? "" : message}
      </p>

      {role === "host" && link && !together && (
        <div className="flex w-full flex-col items-center gap-2">
          <button onClick={copyLink} className="btn">
            {copied ? "Link copied!" : "Share link"}
          </button>
          <p aria-live="polite" className="text-sm">
            {copied ? "Now paste it in a message." : ""}
          </p>
          <input ref={linkRef} readOnly value={link} aria-label="Booth link" onFocus={(e) => e.target.select()} className="w-full max-w-sm rounded-full border-2 border-wine bg-paper px-4 py-1 text-center text-sm" />
        </div>
      )}

      <div className="relative w-full max-w-md">
        <div style={{ background: design.paper, color: design.ink }} className="grid grid-cols-2 rounded-[22px] border-[3px] border-wine">
          {column(true)}
          {column(false)}
        </div>
        <div aria-live="assertive" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-8xl font-bold text-white drop-shadow-[0_2px_8px_rgb(0_0_0/0.8)]">
          {count || ""}
        </div>
      </div>

      <button
        onClick={() => {
          send({ type: "start" });
          shoot();
        }}
        disabled={!together || busy}
        className="btn"
      >
        {busy ? `Photo ${Math.min(taken + 1, SHOTS)} of ${SHOTS}` : taken ? "Retake together" : "Take 4 photos together"}
      </button>
      {!busy && taken === SHOTS && !complete && <p className="text-center text-sm">Waiting for their photos. If they don&apos;t arrive, retake.</p>}

      {complete && <SheetDownloads columns={columns} design={design} />}
    </main>
  );
}
