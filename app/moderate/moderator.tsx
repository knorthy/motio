"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { call } from "@/lib/booth-api";

type Entry = { id: string; src: string; name?: string; at: number; approved: boolean; pairId?: string };

export const STORE = "motio-owner-key"; // shared with /moderate/suggestions, so one unlock opens both

// Where the owner accepts or rejects strips people want on the wall. Without the right key the backend sends nothing.
export default function Moderator() {
  const [key, setKey] = useState("");
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (k: string) => {
    setBusy(true);
    setProblem("");
    try {
      setEntries(await call<Entry[]>("/wall/all", "GET", undefined, { "X-Wall-Token": k }));
      sessionStorage.setItem(STORE, k); // gone when the tab closes
    } catch (e) {
      setEntries(null);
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

  async function act(id: string, method: "POST" | "DELETE") {
    try {
      await call(`/wall/${id}`, method, undefined, { "X-Wall-Token": key });
      setEntries((all) => all && (method === "DELETE" ? all.filter((e) => e.id !== id) : all.map((e) => (e.id === id ? { ...e, approved: true } : e))));
    } catch (e) {
      setProblem((e as Error).message);
    }
  }

  async function downloadFull(entry: Entry) {
    setBusy(true);
    try {
      if (entry.pairId) {
        // Full resolution available - fetch from pairs endpoint
        type Saved = { layout: string; design: string; kind: string; memes: number[]; message: string; first: string[] | null; second: string[] | null };
        const saved = await call<Saved>(`/pairs/${entry.pairId}`, "GET", undefined, { "X-Wall-Token": key });
        
        // Reconstruct the full strip
        const { findDesign, findLayout, composeSheet } = await import("@/lib/sheet");
        const layout = findLayout(saved.layout);
        const design = { ...findDesign(saved.design), message: saved.message };
        const columns = saved.second ? [saved.first!, saved.second!] : [saved.first!];
        
        const sheet = await composeSheet(columns, design, layout, []);
        
        // Download it
        sheet.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `motio-${entry.id}-full.png`;
            link.style.display = "none";
            document.body.appendChild(link);
            link.click();
            setTimeout(() => {
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
            }, 100);
          }
        }, "image/png");
      } else {
        // No pairId - download the preview version
        const response = await fetch(entry.src);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `motio-${entry.id}-preview.png`;
        link.style.display = "none";
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }, 100);
      }
    } catch (error) {
      console.error("Download failed:", error);
      alert("Download failed: " + (error as Error).message);
    }
    setBusy(false);
  }

  async function archive(entry: Entry) {
    if (!confirm(`Archive this strip? It will be downloaded and then deleted from the wall.`)) return;
    
    setBusy(true);
    try {
      // Download first
      await downloadFull(entry);
      
      // Wait a moment to ensure download started
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Then delete
      await call(`/wall/${entry.id}`, "DELETE", undefined, { "X-Wall-Token": key });
      setEntries((all) => all && all.filter((e) => e.id !== entry.id));
    } catch (error) {
      console.error("Archive failed:", error);
      alert("Archive failed: " + (error as Error).message);
    }
    setBusy(false);
  }

  if (!entries)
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

  const waiting = entries.filter((e) => !e.approved);
  const shown = entries.filter((e) => e.approved);
  const card = (e: Entry) => (
    <li key={e.id} className="flex flex-col items-center gap-2 rounded-2xl border-2 border-wine bg-paper p-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- a small data URL from the booth's own server */}
      <img src={e.src} alt="A strip sent for the wall" className="max-h-72 max-w-full rounded-sm bg-white shadow-md" />
      <p className="text-sm">
        {e.name ? `@${e.name}` : "no name"} · {new Date(e.at).toLocaleString()}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {!e.approved && (
          <button onClick={() => act(e.id, "POST")} className="btn btn-sm" title="Accept" aria-label="Accept">
            ✓
          </button>
        )}
        <button onClick={() => act(e.id, "DELETE")} className="btn btn-sm" title="Delete" aria-label="Delete">
          ✕
        </button>
        <button onClick={() => downloadFull(e)} disabled={busy} className="btn btn-sm disabled:opacity-50" title={e.pairId ? "Download Full" : "Download Preview"} aria-label={e.pairId ? "Download Full" : "Download Preview"}>
          ↓
        </button>
        <button onClick={() => archive(e)} disabled={busy} className="btn btn-sm disabled:opacity-50" title="Archive (download + delete)" aria-label="Archive">
          📦
        </button>
      </div>
    </li>
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center gap-5 px-6 pb-12">
      <h1 className="text-3xl font-bold md:text-4xl">review wall strips</h1>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/moderate/suggestions" className="btn btn-sm">
          Suggestions
        </Link>
        <button onClick={() => load(key)} disabled={busy} className="btn btn-sm">
          Refresh
        </button>
        <button
          onClick={() => {
            sessionStorage.removeItem(STORE);
            setEntries(null);
            setKey("");
          }}
          className="btn btn-sm"
        >
          Lock
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
      <section className="w-full">
        <h2 className="mb-3 text-center text-2xl font-bold">waiting for you ({waiting.length})</h2>
        {waiting.length ? <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">{waiting.map(card)}</ul> : <p className="text-center">Nothing waiting.</p>}
      </section>
      <section className="w-full">
        <h2 className="mb-3 text-center text-2xl font-bold">on the wall ({shown.length})</h2>
        {shown.length ? <ul className="grid grid-cols-2 gap-4 md:grid-cols-3">{shown.map(card)}</ul> : <p className="text-center">Nothing on the wall yet.</p>}
      </section>
    </main>
  );
}
