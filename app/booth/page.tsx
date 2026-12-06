import Link from "next/link";
import type { ReactNode } from "react";
import PixelCard from "../ui/pixel-card";

// The denim strip designs, trimmed to the strip itself (see public/cards).
const pic = (name: string) => (
  // eslint-disable-next-line @next/next/no-img-element -- already sized for this spot
  <img src={`/cards/${name}.webp`} alt="" draggable={false} className="max-h-full max-w-full select-none object-contain shadow-md" />
);

const BOOTHS: { href: string; name: string; about: string; preview: ReactNode }[] = [
  { href: "/booth/strip", name: "Solo strip", about: "Regular, to a song, or copying memes.", preview: pic("solo") },
  { href: "/booth/shared", name: "Shared strip", about: "With someone far away: regular, song or meme.", preview: pic("shared") },
  { href: "/booth/flip", name: "Flipbook", about: "Turn your moves into little pages.", preview: pic("flip") },
];

export default function ChooseBooth() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-4 px-4 pb-4 md:gap-10 md:px-6">
      <h1 className="text-center text-3xl font-bold md:text-5xl">pick your booth</h1>
      <ul className="grid gap-2 md:grid-cols-3 md:gap-6">
        {BOOTHS.map(({ href, name, about, preview }) => (
          <li key={href} className="grid">
            <PixelCard href={href} className="flex items-center gap-3 rounded-[22px] border-[3px] border-wine bg-paper p-2 transition-transform hover:-translate-y-1 md:flex-col md:p-4 md:text-center">
              <div className="flex h-20 w-24 shrink-0 items-center justify-center md:h-48 md:w-full" aria-hidden>
                {preview}
              </div>
              <div>
                <h2 className="text-lg font-bold md:text-xl">{name}</h2>
                <p className="text-sm">{about}</p>
                <span className="btn mt-2 hidden! px-5! py-1.5! text-base! md:inline-block!">Start</span>
              </div>
            </PixelCard>
          </li>
        ))}
      </ul>
    </main>
  );
}
