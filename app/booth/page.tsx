import Link from "next/link";
import type { ReactNode } from "react";
import PixelCard from "../ui/pixel-card";

// The denim strip designs, trimmed to the strip itself (see public/cards).
const pic = (name: string) => (
  // eslint-disable-next-line @next/next/no-img-element -- already sized for this spot
  <img src={`/cards/${name}.webp`} alt="" draggable={false} className="max-h-full max-w-full select-none rounded-sm object-contain shadow-lg transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2" />
);

const BOOTHS: { href?: string; name: string; about: string; preview: ReactNode; comingSoon?: boolean }[] = [
  { href: "/booth/strip", name: "Solo strip", about: "Just you, a song, or a meme you have to copy.", preview: pic("solo") },
  { href: "/booth/shared", name: "Shared strip", about: "Drag a faraway friend into it.", preview: pic("shared") },
  { href: "/booth/flip", name: "Flipbook", about: "Your moves, as a tiny movie.", preview: pic("flip") },
];

export default function ChooseBooth() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-4 px-4 pb-4 md:gap-10 md:px-6">
      <h1 className="text-center text-3xl font-bold md:text-5xl">choose your booth</h1>
      <ul className="grid gap-2 md:grid-cols-3 md:gap-6">
        {BOOTHS.map((booth) => (
          <li key={booth.name} className="grid">
            {booth.comingSoon ? (
              <div className="card flex cursor-not-allowed items-center gap-4 border-dashed p-3 opacity-60 md:flex-col md:items-stretch md:p-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-tint p-2 md:h-56 md:w-full md:p-5" aria-hidden>
                  {booth.preview}
                </div>
                <div className="flex min-w-0 flex-1 items-end justify-between gap-3 md:px-1 md:pb-1">
                  <div className="text-left">
                    <h2 className="text-lg font-bold md:text-2xl">{booth.name}</h2>
                    <p className="mt-0.5 text-sm opacity-80">{booth.about}</p>
                    <p className="mt-2 text-sm font-bold text-wine">Coming soon</p>
                  </div>
                </div>
              </div>
            ) : (
              <PixelCard href={booth.href!} className="card flex items-center gap-4 p-3 md:flex-col md:items-stretch md:p-4">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-tint p-2 md:h-56 md:w-full md:p-5" aria-hidden>
                  {booth.preview}
                </div>
                <div className="flex min-w-0 flex-1 items-end justify-between gap-3 md:px-1 md:pb-1">
                  <div className="text-left">
                    <h2 className="text-lg font-bold md:text-2xl">{booth.name}</h2>
                    <p className="mt-0.5 text-sm opacity-80">{booth.about}</p>
                  </div>
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-wine text-[var(--background)] transition-transform duration-300 group-hover:translate-x-1 md:size-11">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </span>
                </div>
              </PixelCard>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
