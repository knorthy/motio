"use client";

import Link from "next/link";
import { useState } from "react";
import { LAYOUTS, type Design, type Layout } from "@/lib/sheet";
import PixelCard from "@/app/ui/pixel-card";
import DesignPicker from "./design-picker";
import StripFrames from "./strip-frames";

const TINTS = ["#e6e9f1", "#a9b6dc", "#6d82c4", "#2f4aa8"];

// The two choices made before a strip booth starts: layout first, then design.
export default function StripSetup({ title, onDone }: { title: string; onDone: (layout: Layout, design: Design) => void }) {
  const [selected, setSelected] = useState(LAYOUTS[0]);
  const [layout, setLayout] = useState<Layout | null>(null);

  if (layout) return <DesignPicker title={title} kind="strip" layout={layout} onBack={() => setLayout(null)} onPick={(design) => onDone(layout, design)} />;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 px-6 pb-8">
      <h1 className="text-3xl font-bold md:text-4xl">Pick your strip</h1>
      <ul className="grid w-full grid-cols-3 gap-2 md:gap-4">
        {LAYOUTS.map((option) => {
          const on = option === selected;
          return (
            <li key={option.id} className="grid">
              <PixelCard
                as="button"
                onClick={() => setSelected(option)}
                aria-pressed={on}
                className={`relative flex cursor-pointer flex-col items-center gap-1 rounded-3xl border-2 p-2 transition-colors ${on ? "border-wine bg-tint" : "border-tint bg-paper"}`}
              >
                {option.id === "classic" && (
                  <span className="absolute -top-3 left-2 -rotate-3 rounded-full bg-wine px-3 py-0.5 text-xs font-bold text-background">Recommended</span>
                )}
                {on && (
                  <svg viewBox="0 0 24 24" className="absolute top-3 right-1.5 size-5 text-wine md:size-6" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                )}
                <div className="flex h-[min(11rem,17dvh)] items-center" aria-hidden>
                  <StripFrames
                    layout={option}
                    className="bg-white shadow-md"
                    style={{ height: option.id === "grid" ? "70%" : "100%" }}
                    frame={(i) => (
                      <div className="grid h-full place-items-center text-sm font-bold" style={{ background: TINTS[i], color: i > 1 ? "#fff" : "#0b2a8f" }}>
                        {i + 1}
                      </div>
                    )}
                  />
                </div>
                <span className="text-sm font-bold md:text-base">{option.name}</span>
                <span className="rounded-full border-2 border-wine px-3 text-xs">{option.frames.length} photos</span>
              </PixelCard>
            </li>
          );
        })}
      </ul>
      <button onClick={() => setLayout(selected)} className="btn">
        Continue
      </button>
      <Link href="/booth" className="underline underline-offset-4">
        Choose another booth
      </Link>
    </main>
  );
}
