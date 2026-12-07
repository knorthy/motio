"use client";

import { useRef, useState, type FormEvent } from "react";
import { call } from "@/lib/booth-api";

const MAX = 1000; // the backend refuses more
type Kind = "feedback" | "suggestion";

// The footer's "Feedback & suggestions": a short note that only the site's owner reads, on /moderate/suggestions.
export default function FeedbackBox({ className }: { className?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<Kind>("suggestion");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState("");

  function open() {
    setSent(false);
    setProblem("");
    box.current!.showModal();
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    if (message.trim().length < 3 || busy) return;
    setBusy(true);
    setProblem("");
    try {
      // The page and browser help reproduce problems, such as a download that fails on one kind of phone.
      await call("/suggestions", "POST", { kind, message: message.trim(), contact: contact.trim(), page: location.pathname, device: navigator.userAgent.slice(0, 300) });
      setSent(true);
      setMessage("");
      setContact("");
    } catch (err) {
      setProblem((err as Error).message);
    }
    setBusy(false);
  }

  const choice = (value: Kind, label: string) => (
    <label className={`cursor-pointer rounded-full border-2 border-wine px-4 py-1 text-sm font-bold ${kind === value ? "bg-wine text-paper" : "bg-paper"}`}>
      <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
      {label}
    </label>
  );

  return (
    <>
      <button onClick={open} className={className}>
        Feedback &amp; suggestions
      </button>
      <dialog
        ref={box}
        aria-label="Feedback and suggestions"
        onClick={(e) => e.target === box.current && box.current.close()}
        className="m-auto w-[min(92vw,28rem)] rounded-[22px] border-[3px] border-wine bg-paper p-5 text-center text-foreground backdrop:bg-black/70"
      >
        {sent ? (
          <div className="flex flex-col items-center gap-3">
            <h2 className="text-2xl font-bold">Thank you!</h2>
            <p>It went straight to the person who makes motio.</p>
            <div className="flex gap-2">
              <button onClick={() => setSent(false)} className="btn btn-sm">
                Send another
              </button>
              <button onClick={() => box.current!.close()} className="btn btn-sm">
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={send} className="flex flex-col items-center gap-3">
            <h2 className="text-2xl font-bold">Feedback &amp; suggestions</h2>
            <fieldset className="flex gap-2">
              <legend className="sr-only">What is it?</legend>
              {choice("suggestion", "Suggestion")}
              {choice("feedback", "Feedback")}
            </fieldset>
            <label className="w-full text-left text-sm font-bold">
              {kind === "suggestion" ? "What would make motio better?" : "How was it? Anything not working?"}
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={MAX}
                rows={5}
                required
                className="mt-1 w-full resize-y rounded-2xl border-2 border-wine bg-paper px-4 py-2 font-normal"
              />
              <span className="block text-right font-normal">
                {message.length}/{MAX}
              </span>
            </label>
            <label className="w-full text-left text-sm font-bold">
              Name, @handle or email <span className="font-normal">(optional, if you want a reply)</span>
              <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={80} autoComplete="off" className="mt-1 w-full rounded-full border-2 border-wine bg-paper px-4 py-1 font-normal" />
            </label>
            <p className="text-xs">Only the site&apos;s owner reads these. The page you&apos;re on and your browser type are included, to help fix problems.</p>
            {problem && <p role="alert">{problem}</p>}
            <div className="flex gap-2">
              <button disabled={message.trim().length < 3 || busy} className="btn btn-sm disabled:opacity-50">
                {busy ? "Sending…" : "Send"}
              </button>
              <button type="button" onClick={() => box.current!.close()} className="btn btn-sm">
                Cancel
              </button>
            </div>
          </form>
        )}
      </dialog>
    </>
  );
}
