"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import BoothHeader from "@/app/components/booth-header";
import CaptureBar from "@/app/ui/capture-bar";
import Choices from "@/app/components/choices";
import CopyLink from "@/app/components/copy-link";
import DesignPicker from "@/app/components/design-picker";
import PosePicker from "@/app/components/pose-picker";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import { BeatBar, LINES, playSong, SECONDS, SongPicker } from "@/app/components/song";
import StickerEditor from "@/app/components/sticker-editor";
import StripFrames, { frameStyle } from "@/app/components/strip-frames";
import StripSetup from "@/app/components/strip-setup";
import { isLive, useCamera, wait } from "@/app/components/use-camera";
import { API } from "@/lib/booth-api";
import { poseIds, posesAt } from "@/lib/poses";
import { findDesign, findLayout, grab, photoRatio, readPhotos, sheetFor, type Design, type Layout, type Sticker } from "@/lib/sheet";

// shortcut: STUN only, so some networks cannot connect the live video; add a TURN server when that shows up.
const RTC = { iceServers: [{ urls: "stun:stun.cloudflare.com:3478" }] };

type Status = "connecting" | "waiting" | "together" | "full" | "replaced" | "offline";
type Message =
  | { type: "peers"; count: number }
  | { type: "full" | "replaced" }
  | { type: "offer" | "answer"; sdp: string }
  | { type: "ice"; candidate: RTCIceCandidateInit }
  | { type: "mode"; auto: boolean; secs?: number }
  | { type: "start" | "retake" }
  | { type: "snap"; i: number }
  | { type: "photo"; i: number; data: string };

const TIMERS = [3, 5, 10];
const taken = (photos: string[]) => photos.filter(Boolean).length;

// The link holds the room, layout and design. The creator's browser remembers that it is the host.
function seat() {
  const room = new URL(location.href).searchParams.get("room")!;
  const cid = sessionStorage.getItem("motio-cid") ?? crypto.randomUUID();
  sessionStorage.setItem("motio-cid", cid);
  const role = sessionStorage.getItem("motio-host") === room ? "host" : "guest";
  return { room, cid, role, link: location.href };
}

type Kind = "regular" | "song" | "meme";

// The creator's choices open a new room. The shared link carries all of them.
function createRoom(layout: Layout, design: Design, kind: Kind, memes: number[]) {
  const room = crypto.randomUUID();
  sessionStorage.setItem("motio-host", room);
  const extra = kind === "regular" ? "" : `&kind=${kind}${kind === "meme" ? `&memes=${memes.join(".")}` : ""}`;
  history.replaceState(null, "", `?room=${room}&layout=${layout.id}&design=${design.id}${extra}`);
}

// Before there is a room: what kind of strip, then live or take turns.
function Setup() {
  const [kind, setKind] = useState<Kind | null>(null);
  const [memes, setMemes] = useState<number[]>([]);
  const [live, setLive] = useState(false);

  if (!kind)
    return (
      <Choices
        title="Shared strip"
        question="What kind of strip?"
        choices={[
          { name: "Regular", about: "Classic: you, a strip, no surprises.", onClick: () => setKind("regular") },
          { name: "Song", about: "Pose to the beat, together.", comingSoon: true },
          { name: "Meme", about: "You both copy the same 4 meme poses. Chaos guaranteed.", comingSoon: true },
        ]}
      />
    );
  if (kind === "meme" && !memes.length) return <PosePicker title="Shared meme strip" uploads={false} onDone={(_, ids) => setMemes(ids)} />;
  if (!live) {
    const query = kind === "regular" ? "" : `?kind=${kind}${kind === "meme" ? `&memes=${memes.join(".")}` : ""}`;
    return (
      <Choices
        title="Shared strip"
        question="How will you share it?"
        choices={[
          { name: "Live, together", about: "Both cameras, same time, full pressure.", onClick: () => setLive(true) },
          { name: "Take turns", about: "You go now. They go whenever, and leave a note.", href: `/booth/turns${query}` },
        ]}
      />
    );
  }
  if (kind === "regular") return <StripSetup title="Shared strip" onDone={(layout, design) => createRoom(layout, design, kind, [])} />;
  return <DesignPicker title="Shared strip" kind="strip" onPick={(design) => createRoom(findLayout("classic"), design, kind, memes)} />;
}

function Entry() {
  const params = useSearchParams();
  const room = params.get("room");
  if (!room) return <Setup />;
  const memes = params.get("kind") === "meme" ? poseIds(params.get("memes")) : null;
  const kind: Kind = memes ? "meme" : params.get("kind") === "song" ? "song" : "regular";
  return <Booth key={room} layout={findLayout(params.get("layout"))} design={findDesign(params.get("design"))} kind={kind} memes={memes} />;
}

export default function SharedStrip() {
  return (
    <Suspense>
      <Entry />
    </Suspense>
  );
}

function Booth({ layout, design, kind, memes }: { layout: Layout; design: Design; kind: Kind; memes: number[] | null }) {
  const song = kind === "song";
  const audioRef = useRef<HTMLAudioElement>(null);
  const total = layout.frames.length;
  const ratio = photoRatio(layout, design); // a picture template's holes may have their own shape
  const empty = useMemo(() => Array<string>(total).fill(""), [total]);
  const { videoRef, ready, error, onPlaying } = useCamera();
  const remoteRef = useRef<HTMLVideoElement>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const shootingRef = useRef(false);
  // Refs as well as state: message handlers cannot wait for a re-render.
  const mineRef = useRef(empty);
  const secsRef = useRef(3); // countdown before each photo; 0 is one photo per press
  const flippedRef = useRef(false);
  const [status, setStatus] = useState<Status>("connecting");
  const [role, setRole] = useState("host");
  const [link, setLink] = useState("");
  const [videoFailed, setVideoFailed] = useState(false);
  const [timer, setTimerState] = useState(3);
  const [flipped, setFlippedState] = useState(false);
  const [busy, setBusy] = useState(false);
  const [count, setCount] = useState(0);
  const [mine, setMine] = useState(empty);
  const [theirs, setTheirs] = useState(empty);
  const [theyAsked, setTheyAsked] = useState(false); // they want a retake while I am still reviewing
  const [waiting, setWaiting] = useState(false); // I asked for a retake, they are still reviewing
  const [editing, setEditing] = useState(false);
  const [stickers, setStickers] = useState<Sticker[]>([]); // each person decorates their own copy

  const send = useCallback((message: Message) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(message));
  }, []);

  const setTimer = useCallback((seconds: number) => {
    secsRef.current = seconds;
    setTimerState(seconds);
  }, []);

  const auto = timer > 0;

  const reset = useCallback(() => {
    mineRef.current = empty;
    setMine(empty);
    setTheirs(empty);
    setTheyAsked(false);
  }, [empty]);

  // Keeps my photo for frame i and sends it over. Safe to call twice for the same frame.
  const place = useCallback(
    (i: number, data: string) => {
      if (mineRef.current[i] !== "") return;
      mineRef.current = mineRef.current.with(i, data);
      setMine(mineRef.current);
      send({ type: "photo", i, data });
    },
    [send],
  );

  const capture = useCallback(
    (i: number) => {
      const video = videoRef.current!;
      if (mineRef.current[i] !== "" || !isLive(video) || !video.videoWidth) return;
      place(i, grab(video, ratio, [], !flippedRef.current));
    },
    [place, ratio, videoRef],
  );

  // Auto mode: both browsers run this, one on pressing the button, the other on receiving "start".
  const shoot = useCallback(async () => {
    const video = videoRef.current!;
    if (shootingRef.current || !video.videoWidth) return;
    shootingRef.current = true;
    setBusy(true);
    reset();
    const countdown = async (seconds: number) => {
      for (let s = seconds; s > 0; s--) {
        setCount(s);
        await wait(1000);
      }
      setCount(0);
    };
    if (song) {
      playSong(audioRef.current);
      await countdown(3);
    }
    for (let i = 0; i < total; i++) {
      // A song takes one photo per beat; otherwise each photo gets its own countdown.
      if (song) await wait(SECONDS * 1000);
      else await countdown(secsRef.current);
      if (!isLive(video)) break;
      capture(i);
      if (!song) await wait(700);
    }
    audioRef.current?.pause();
    shootingRef.current = false;
    setBusy(false);
  }, [capture, reset, song, total, videoRef]);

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

    // A frame number from the other browser must point at a real frame.
    const isFrame = (i: number) => Number.isInteger(i) && i >= 0 && i < total;

    async function receive(message: Message) {
      if (message.type === "full" || message.type === "replaced") {
        left = true; // no reconnecting
        hangUp();
        setStatus(message.type);
        socketRef.current?.close();
      } else if (message.type === "peers") {
        const together = message.count === 2;
        setStatus(together ? "together" : "waiting");
        setWaiting(false);
        if (!together) return hangUp();
        // A half-taken set cannot be finished after someone rejoins; a finished one is kept.
        if (!shootingRef.current && taken(mineRef.current) < total) reset();
        if (role !== "host") return;
        send({ type: "mode", auto: secsRef.current > 0, secs: secsRef.current });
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
      } else if (message.type === "mode") {
        setTimer(song || message.auto === true ? (TIMERS.includes(message.secs!) ? message.secs! : 3) : 0);
      } else if (message.type === "start") {
        // Never wipe a finished set the person here has not agreed to retake.
        if (taken(mineRef.current) < total) shoot();
      } else if (message.type === "snap") {
        if (isFrame(message.i)) capture(message.i);
      } else if (message.type === "retake") {
        if (taken(mineRef.current) === total) setTheyAsked(true);
        else reset();
        setWaiting(false);
      } else if (message.type === "photo") {
        // Accept only a JPEG for a real frame.
        const { i, data } = message;
        if (isFrame(i) && String(data).startsWith("data:image/jpeg;base64,")) setTheirs((photos) => photos.with(i, data));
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
  }, [ready, song, total, send, setTimer, reset, capture, shoot, videoRef]);

  function press() {
    if (auto) {
      send({ type: "start" });
      shoot();
    } else {
      const i = mineRef.current.indexOf("");
      send({ type: "snap", i });
      capture(i);
    }
  }

  async function upload(files: File[]) {
    const added = await readPhotos(files, mineRef.current.filter((photo) => photo === "").length, ratio);
    added.forEach((data) => place(mineRef.current.indexOf(""), data));
    return added.length;
  }

  function retake() {
    setEditing(false);
    setWaiting(!theyAsked && status === "together");
    reset();
    send({ type: "retake" });
  }

  const together = status === "together";
  const done = taken(mine);
  const review = done === total && taken(theirs) === total && !busy;
  const columns = useMemo(() => (role === "host" ? [mine, theirs] : [theirs, mine]), [role, mine, theirs]);
  const message = {
    connecting: "Connecting…",
    waiting: role === "host" ? "Send the link, then wait here looking busy." : "Your person stepped out. Waiting…",
    together: videoFailed ? "Live view couldn't connect on this network. Photos still work." : "You're both in!",
    full: "This booth already has two people.",
    replaced: "This booth was opened in another tab.",
    offline: "Can't reach the booth. Trying again…",
  }[status];

  function column(own: boolean) {
    const photos = own ? mine : theirs;
    const next = photos.indexOf(""); // the live camera sits in the next empty frame
    // The host's strip is on the left for both people. CSS order, not DOM order, so the videos stay put.
    const left = own === (role === "host");
    return (
      <div className={`flex flex-col items-center gap-1 p-2 ${left ? "order-1 border-r-2 border-dashed border-wine" : "order-2"}`}>
        <p className="text-sm font-bold">{own ? "You" : "Your person"}</p>
        <StripFrames
          layout={layout}
          design={design}
          className="w-full"
          frame={(i) => (
            <div className="h-full overflow-hidden rounded-md bg-tint">
              {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
              {photos[i] && <img src={photos[i]} alt={`${own ? "Your" : "Their"} photo ${i + 1}`} className="h-full w-full object-cover" />}
            </div>
          )}
        >
          {/* One video element per strip; moving it between frames does not restart it. */}
          <video
            ref={own ? videoRef : remoteRef}
            autoPlay
            playsInline
            muted
            onPlaying={own ? onPlaying : undefined}
            aria-label={own ? "Your live camera" : "Their live camera"}
            style={frameStyle(layout, Math.max(next, 0), design)}
            className={`z-10 ${own && flipped ? "" : "-scale-x-100"} rounded-md border-2 border-wine object-cover ${next < 0 ? "invisible" : ""}`}
          />
          {!design.template && <p className="absolute inset-x-0 bottom-1 text-center text-sm font-bold">motio</p>}
        </StripFrames>
      </div>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col items-center gap-2 px-4 pb-3">
      <BoothHeader title={kind === "regular" ? "Shared strip" : `Shared ${kind} strip`} />

      {error && <p role="alert">{error}</p>}
      <p role="status" className="text-center">
        {error ? "" : message}
      </p>

      {/* Hidden, not removed, during review so both videos stay connected. */}
      <div className={review ? "hidden" : "flex w-full flex-col items-center gap-3 md:flex-row md:items-start md:justify-center md:gap-8"}>
        <div className="flex w-full max-w-xs flex-col items-center gap-3 md:order-2">
          {role === "host" && link && !together && <CopyLink link={link} />}
          {memes && done < total && (
            // eslint-disable-next-line @next/next/no-img-element -- data URL
            <img src={posesAt(memes)[Math.max(mine.indexOf(""), 0)]} alt="Pose to copy" className="h-28 rounded-xl border-[3px] border-wine md:h-40" />
          )}
          {song && (
            <div className="flex w-full flex-col items-center gap-2">
              <p aria-live="polite" className="font-bold">
                {count ? "brace yourself…" : busy ? LINES[done] : "either of you can press start (be brave)"}
              </p>
              <BeatBar total={total} done={done} running={busy && !count} />
              <SongPicker audioRef={audioRef} disabled={busy} />
            </div>
          )}
          <CaptureBar
            onCapture={press}
            captureLabel={busy ? `Photo ${Math.min(done + 1, total)} of ${total}` : auto || done === total ? `Take ${total} photos together` : `Take photo ${done + 1} of ${total}`}
            captureDisabled={!together || busy || waiting || done === total}
            hint={busy ? `Photo ${Math.min(done + 1, total)} of ${total}` : "Press capture, or upload photos. Either of you can start."}
            flipped={flipped}
            onFlip={() => {
              flippedRef.current = !flipped;
              setFlippedState(!flipped);
            }}
            onUpload={upload}
            uploadDisabled={!together || busy || waiting || done === total}
            timer={song ? undefined : timer}
            onTimer={(seconds) => {
              setTimer(seconds);
              send({ type: "mode", auto: seconds > 0, secs: seconds });
            }}
            timerDisabled={busy || done > 0}
          />
          {waiting && <p className="text-center text-sm">Waiting for your person to press Retake.</p>}
          {!busy && done === total && <p className="text-center text-sm">Waiting for their photos. If they don&apos;t arrive, start over.</p>}
          {!busy && done > 0 && (
            <button onClick={retake} className="cursor-pointer underline underline-offset-4">
              Start over
            </button>
          )}
        </div>
        <div className={`relative min-w-0 ${layout.w > 600 ? "max-w-2xl" : "max-w-md"}`} style={{ width: `min(100%, ${(64 * 2 * sheetFor(layout, design).w) / sheetFor(layout, design).h}dvh)` }}>
          <div style={{ background: design.paper, color: design.ink }} className="grid grid-cols-2 rounded-[22px] border-[3px] border-wine">
            {column(true)}
            {column(false)}
          </div>
          <div aria-live="assertive" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-8xl font-bold text-white drop-shadow-[0_2px_8px_rgb(0_0_0/0.8)]">
            {count || ""}
          </div>
          {song && busy && done > 0 && <div key={done} className="shutter pointer-events-none absolute inset-0 z-20 rounded-[22px] bg-white" />}
        </div>
      </div>

      {review && editing && <StickerEditor columns={columns} design={design} layout={layout} stickers={stickers} onChange={setStickers} onDone={() => setEditing(false)} />}

      {review && !editing && (
        <Review title="review your strips" printed={<PrintedSheet columns={columns} design={design} layout={layout} stickers={stickers} />}>
          <p>Love it? Keep it. Hate it? Go again, together.</p>
          {theyAsked && (
            <p role="alert" className="font-bold text-wine">
              Your person wants a retake. Download your copy first if you want to keep this one.
            </p>
          )}
          <SheetDownloads columns={columns} design={design} layout={layout} stickers={stickers}>
            <button onClick={retake} className="btn btn-sm">
              Retake
            </button>
            <button onClick={() => setEditing(true)} className="btn btn-sm">
              Customize
            </button>
          </SheetDownloads>
        </Review>
      )}
    </main>
  );
}
