"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import AutoToggle from "@/app/components/auto-toggle";
import BoothHeader from "@/app/components/booth-header";
import CopyLink from "@/app/components/copy-link";
import DesignPicker from "@/app/components/design-picker";
import PosePicker from "@/app/components/pose-picker";
import Review, { PrintedSheet } from "@/app/components/review";
import SheetDownloads from "@/app/components/sheet-downloads";
import Shooter from "@/app/components/shooter";
import StickerEditor from "@/app/components/sticker-editor";
import StripSetup from "@/app/components/strip-setup";
import { call } from "@/lib/booth-api";
import { poseIds, posesAt } from "@/lib/poses";
import { findDesign, findLayout, type Design, type Layout, type Sticker } from "@/lib/sheet";

// `first` is null while it is a surprise; `second` until the other person has finished.
type Kind = string; // "regular", "song" or "meme"
type Saved = { layout: string; design: string; kind: Kind; memes: number[]; message: string; first: string[] | null; second: string[] | null };

const NONE: Sticker[] = [];
// Set in the browser of the person who started the strip: "email" or "link".
const mineKey = (id: string) => `motio-pair-${id}`;
const main = "mx-auto flex w-full max-w-5xl flex-col items-center gap-3 px-4 pb-3";
const field = "w-full max-w-xs rounded-full border-2 border-wine bg-paper px-4 py-1.5";

function Problem({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="font-bold text-wine">
      {text}
    </p>
  ) : null;
}

// The first person: shoot one half, then save it and get a link.
function FirstHalf({ layout, design, kind, memes }: { layout: Layout; design: Design; kind: Kind; memes: number[] }) {
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [hide, setHide] = useState(false);
  const [mail, setMail] = useState(false); // whether the backend can send email at all
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const review = photos.length === layout.frames.length && !busy;
  const columns = useMemo(() => [photos], [photos]);
  const poses = useMemo(() => (memes.length ? posesAt(memes) : undefined), [memes]);

  useEffect(() => {
    call<{ mail: boolean }>("/features").then(
      (features) => setMail(features.mail),
      () => {},
    );
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setProblem("");
    const id = crypto.randomUUID();
    try {
      await call(`/pairs/${id}`, "PUT", { layout: layout.id, design: design.id, kind, memes, hide, photos, email: mail ? email.trim() : "" });
      localStorage.setItem(mineKey(id), mail && email.trim() ? "email" : "link");
      history.replaceState(null, "", `?pair=${id}`);
    } catch (err) {
      setProblem((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <main className={main}>
      <BoothHeader title="Take turns: your half" />
      <Shooter layout={layout} design={design} photos={photos} setPhotos={setPhotos} busy={busy} setBusy={setBusy} partner={poses} partnerName="Meme" song={kind === "song"} hidden={review} />
      {review && (
        <Review title="your half" printed={<PrintedSheet columns={columns} design={design} layout={layout} stickers={NONE} />}>
          <form onSubmit={save} className="flex flex-col items-center gap-3 md:items-start">
            <AutoToggle auto={hide} onChange={setHide} label="Keep my poses a surprise" />
            {mail ? (
              <label className="flex w-full flex-col items-center gap-1 text-sm md:items-start">
                Email me when theirs is done (optional)
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" maxLength={254} className={field} />
              </label>
            ) : (
              <p className="text-sm">Email notices aren&apos;t switched on, so check your link later to see theirs.</p>
            )}
            <button type="submit" disabled={saving} className="btn">
              {saving ? "Saving…" : "Save and get link"}
            </button>
          </form>
          <button onClick={() => setPhotos([])} disabled={saving} className="cursor-pointer underline underline-offset-4">
            Retake
          </button>
          <Problem text={problem} />
          <p className="max-w-xs text-xs">Your photos are kept online for 14 days so your person can open them, then deleted. Anyone with the link can see them. Your email is used for one notice only.</p>
        </Review>
      )}
    </main>
  );
}

// The first person, back before the other has finished.
function Waiting({ id, saved, notify, reload, problem }: { id: string; saved: Saved; notify: boolean; reload: () => void; problem: string }) {
  const layout = findLayout(saved.layout);
  const design = findDesign(saved.design);
  const columns = useMemo(() => (saved.first ? [saved.first] : null), [saved.first]);
  const words = (
    <>
      <p>
        Send this link to your person. {notify ? "We'll email you when they've done their half." : "Open it again later to see their half."}
      </p>
      <CopyLink link={`${location.origin}/booth/turns?pair=${id}`} />
      <button onClick={reload} className="cursor-pointer underline underline-offset-4">
        Check now
      </button>
      <Problem text={problem} />
    </>
  );
  return (
    <main className={main}>
      <BoothHeader title="Take turns" />
      {columns ? (
        <Review title="your half is saved" printed={<PrintedSheet columns={columns} design={design} layout={layout} stickers={NONE} />}>
          {words}
        </Review>
      ) : (
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <h2 className="text-3xl font-bold">your half is saved</h2>
          <p>Your poses stay hidden until theirs are done.</p>
          {words}
        </div>
      )}
    </main>
  );
}

// The second person: shoot the other half and leave a note.
function SecondHalf({ id, saved, reload }: { id: string; saved: Saved; reload: () => Promise<void> }) {
  const layout = findLayout(saved.layout);
  const design = findDesign(saved.design);
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const secret = useMemo(() => [], []);
  const memes = poseIds(saved.memes);
  const review = photos.length === layout.frames.length && !busy;
  const look = useMemo(() => ({ ...design, message }), [design, message]);
  const columns = useMemo(() => (saved.first ? [saved.first, photos] : [photos]), [saved.first, photos]);

  async function send(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    setProblem("");
    try {
      await call(`/pairs/${id}`, "POST", { photos, message });
    } catch (err) {
      setProblem((err as Error).message);
      setSending(false);
    }
    // On success this shows the finished strip; after an error the photos are still here.
    await reload();
  }

  return (
    <main className={main}>
      <BoothHeader title="Take turns: the other half" />
      {!review && <p className="text-center text-sm">{saved.first ? "Their strip is on the left. Copy the pose or surprise them." : "Their poses are a surprise until you send yours."}</p>}
      <Shooter layout={layout} design={design} photos={photos} setPhotos={setPhotos} busy={busy} setBusy={setBusy} partner={saved.first ?? secret} guides={memes ? posesAt(memes) : undefined} song={saved.kind === "song"} hidden={review} />
      {review && (
        <Review title="your half" printed={<PrintedSheet columns={columns} design={look} layout={layout} stickers={NONE} />}>
          <form onSubmit={send} className="flex flex-col items-center gap-3 md:items-start">
            <label className="flex w-full flex-col items-center gap-1 text-sm md:items-start">
              Add a message to the strip (optional)
              <input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={60} className={field} />
            </label>
            <button type="submit" disabled={sending} className="btn">
              {sending ? "Sending…" : "Send my half"}
            </button>
          </form>
          <button onClick={() => setPhotos([])} disabled={sending} className="cursor-pointer underline underline-offset-4">
            Retake
          </button>
          <Problem text={problem} />
          <p className="max-w-xs text-xs">Your photos and message are kept online for 14 days, then deleted. Once sent, they can&apos;t be changed.</p>
        </Review>
      )}
    </main>
  );
}

// Both halves are in.
function Finished({ id, saved }: { id: string; saved: Saved }) {
  const layout = findLayout(saved.layout);
  const [editing, setEditing] = useState(false);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const look = useMemo(() => ({ ...findDesign(saved.design), message: saved.message }), [saved.design, saved.message]);
  const columns = useMemo(() => [saved.first!, saved.second!], [saved.first, saved.second]);
  return (
    <main className={main}>
      <BoothHeader title="Take turns" />
      {editing ? (
        <StickerEditor columns={columns} design={look} layout={layout} stickers={stickers} onChange={setStickers} onDone={() => setEditing(false)} />
      ) : (
        <Review title="your strip is complete" printed={<PrintedSheet columns={columns} design={look} layout={layout} stickers={stickers} />}>
          <p>Both halves are in. Keep a copy: the online one is deleted after 14 days.</p>
          <SheetDownloads columns={columns} design={look} layout={layout} stickers={stickers} pairId={id}>
            <button onClick={() => setEditing(true)} className="btn btn-sm">
              Customize
            </button>
          </SheetDownloads>
        </Review>
      )}
    </main>
  );
}

function Pair({ id }: { id: string }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [problem, setProblem] = useState("");
  const load = useCallback(
    () =>
      call<Saved>(`/pairs/${encodeURIComponent(id)}`).then(
        (data) => {
          setSaved(data);
          setProblem("");
        },
        (err: Error) => setProblem(err.message),
      ),
    [id],
  );
  useEffect(() => {
    load();
  }, [load]);

  // A failed reload keeps what is already on screen, so unsent photos are not lost.
  if (!saved)
    return (
      <main className={main}>
        <BoothHeader title="Take turns" />
        <p role="status">{problem || "Opening the strip…"}</p>
      </main>
    );
  if (saved.second) return <Finished id={id} saved={saved} />;
  const mine = localStorage.getItem(mineKey(id));
  if (mine) return <Waiting id={id} saved={saved} notify={mine === "email"} reload={load} problem={problem} />;
  return <SecondHalf id={id} saved={saved} reload={load} />;
}

// Song and meme strips always use the classic four-photo layout.
function Start({ kind, ids }: { kind: Kind; ids: number[] | null }) {
  const [memes, setMemes] = useState(ids);
  const [choice, setChoice] = useState<{ layout: Layout; design: Design } | null>(null);
  if (kind === "meme" && !memes) return <PosePicker title="Take turns" uploads={false} onDone={(_, chosen) => setMemes(chosen)} />;
  if (!choice) {
    if (kind === "regular") return <StripSetup title="Take turns" onDone={(layout, design) => setChoice({ layout, design })} />;
    return <DesignPicker title="Take turns" kind="strip" onPick={(design) => setChoice({ layout: findLayout("classic"), design })} />;
  }
  return <FirstHalf {...choice} kind={kind} memes={kind === "meme" ? memes! : []} />;
}

function Entry() {
  const params = useSearchParams();
  const id = params.get("pair");
  if (id) return <Pair key={id} id={id} />;
  const asked = params.get("kind");
  const kind = asked === "song" || asked === "meme" ? asked : "regular";
  return <Start key={kind} kind={kind} ids={poseIds(params.get("memes"))} />;
}

export default function TakeTurns() {
  return (
    <Suspense>
      <Entry />
    </Suspense>
  );
}
