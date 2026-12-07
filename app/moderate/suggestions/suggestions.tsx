"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/booth-api";
import { STORE } from "../moderator";

type Note = { id: string; at: number; kind: "feedback" | "suggestion"; message: string; contact?: string; page?: string; device?: string };
type Filter = "all" | Note["kind"];

// What people sent from the footer's "Feedback & suggestions" box. Same owner key as the wall.
export default function Suggestions() {
  const [key, setKey] = useState("");
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (k: string) => {
    setBusy(true);
    setProblem("");
    try {
      setNotes(await call<Note[]>("/suggestions", "GET", undefined, { "X-Wall-Token": k }));
      sessionStorage.setItem(STORE, k); // gone when the tab closes
    } catch (e) {
      setNotes(null);
      sessionStorage.removeItem(STORE);
      setProblem((e as Error).message);
    }
    setBusy(false);
  }, []);

  useEffect(() => {
    const saved = sessionStorage.getItem(STORE);
    if (saved) {
      setKey(saved);
      load(saved);
    }
  }, [load]);

  async function remove(id: string) {
    try {
      await call(`/suggestions/${id}`, "DELETE", undefined, { "X-Wall-Token": key });
      setNotes((all) => all && all.filter((n) => n.id !== id));
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  if (!notes)
    return (
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-3 px-6 pb-12">
        <h1 className="text-3xl font-bold">owner only</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(key.trim());
          }}
          className="flex w-full flex-col items-center gap-3"
        >
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="owner key" autoComplete="off" aria-label="Owner key" className="w-full rounded-full border-2 border-wine bg-paper px-4 py-2 text-center" />
          <button disabled={!key.trim() || busy} className="btn btn-sm disabled:opacity-50">
            {busy ? "Checking…" : "Open"}
          </button>
        </form>
        {problem && <p role="alert">{problem}</p>}
      </main>
    );

  const count = (k: Note["kind"]) => notes.filter((n) => n.kind === k).length;
  const shown = filter === "all" ? notes : notes.filter((n) => n.kind === filter);
  const tab = (value: Filter, label: string) => (
    <button onClick={() => setFilter(value)} aria-pressed={filter === value} className={`rounded-full border-2 border-wine px-4 py-1 text-sm font-bold ${filter === value ? "bg-wine text-paper" : "bg-paper"}`}>
      {label}
    </button>
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-5 px-6 pb-12">
      <h1 className="text-3xl font-bold md:text-4xl">feedback &amp; suggestions</h1>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/moderate" className="btn btn-sm">
          Wall strips
        </Link>
        <button onClick={() => load(key)} disabled={busy} className="btn btn-sm">
          {busy ? "Loading…" : "Refresh"}
        </button>
        <button
          onClick={() => {
            sessionStorage.removeItem(STORE);
            setNotes(null);
            setKey("");
          }}
          className="btn btn-sm"
        >
          Lock
        </button>
      </div>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Show">
        {tab("all", `All (${notes.length})`)}
        {tab("suggestion", `Suggestions (${count("suggestion")})`)}
        {tab("feedback", `Feedback (${count("feedback")})`)}
      </div>
      {problem && <p role="alert">{problem}</p>}
      {shown.length ? (
        <ul className="flex w-full flex-col gap-3">
          {shown.map((n) => (
            <li key={n.id} className="flex flex-col gap-2 rounded-2xl border-2 border-wine bg-paper p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="rounded-full bg-wine px-3 py-0.5 font-bold text-paper">{n.kind === "feedback" ? "Feedback" : "Suggestion"}</span>
                <span>{new Date(n.at).toLocaleString()}</span>
              </div>
              <p className="whitespace-pre-wrap break-words">{n.message}</p>
              <div className="flex flex-wrap items-end justify-between gap-2 text-xs">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span>From: {n.contact || "anonymous"}</span>
                  {n.page && <span>Page: {n.page}</span>}
                  {n.device && <span className="break-all opacity-70">{n.device}</span>}
                </div>
                <button onClick={() => remove(n.id)} className="btn btn-sm">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing here yet.</p>
      )}
    </main>
  );
}
