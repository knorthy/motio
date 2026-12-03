import Link from "next/link";
import type { ReactNode } from "react";
import Cherries from "../components/cherries";

const frame = "grid place-items-center rounded-md bg-tint";
const POSE_ORDER = ["smile", "wink", "wow"] as const;

function Strip({ dashed }: { dashed?: boolean }) {
  return (
    <div className="flex h-full flex-col justify-center gap-1 rounded-lg border-2 border-wine p-1">
      {POSE_ORDER.map((pose) => (
        <div key={pose} className={`w-9 flex-1 md:w-12 ${dashed ? "rounded-md border-2 border-dashed border-wine" : frame}`}>
          {!dashed && <Cherries pose={pose} className="h-5 md:h-8" />}
        </div>
      ))}
    </div>
  );
}

const BOOTHS: { href: string; name: string; about: string; preview: ReactNode }[] = [
  { href: "/booth/strip", name: "Solo strip", about: "Take your photos yourself.", preview: <Strip /> },
  {
    href: "/booth/shared",
    name: "Shared strip",
    about: "Send a link and fill one strip together.",
    preview: (
      <>
        <Strip />
        <Strip dashed />
      </>
    ),
  },
  {
    href: "/booth/flip",
    name: "Flipbook",
    about: "Turn your moves into little pages.",
    preview: (
      <div className="flex h-16 w-24 overflow-hidden rounded-lg border-2 border-wine md:h-24 md:w-36">
        <div className="w-3 bg-wine md:w-5" />
        <div className="grid flex-1 place-items-center">
          <Cherries pose="love" className="h-12 md:h-20" />
        </div>
      </div>
    ),
  },
  {
    href: "/booth/song",
    name: "Song booth",
    about: "8 poses, 1 song, 2 strips.",
    preview: (
      <svg viewBox="0 0 64 64" className="h-14 text-wine md:h-24" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M24 46V12l28-6v34" />
        <circle cx="16" cy="48" r="8" />
        <circle cx="44" cy="42" r="8" />
      </svg>
    ),
  },
  {
    href: "/booth/meme",
    name: "Meme booth",
    about: "Copy the meme pose.",
    preview: (
      <>
        <Cherries pose="wow" className="h-10 md:h-14" />
        <Cherries pose="wink" className="h-10 -scale-x-100 md:h-14" />
      </>
    ),
  },
];

export default function ChooseBooth() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-4 px-4 pb-4 md:gap-10 md:px-6">
      <h1 className="text-center text-3xl font-bold md:text-5xl">pick your booth</h1>
      <ul className="grid gap-2 md:grid-cols-5 md:gap-4">
        {BOOTHS.map(({ href, name, about, preview }) => (
          <li key={href} className="grid">
            <Link href={href} className="flex items-center gap-3 rounded-[22px] border-[3px] border-wine bg-paper p-2 transition-transform hover:-translate-y-1 md:flex-col md:p-4 md:text-center">
              <div className="flex h-20 w-24 shrink-0 items-center justify-center gap-1 md:h-40 md:w-full" aria-hidden>
                {preview}
              </div>
              <div>
                <h2 className="text-lg font-bold md:text-xl">{name}</h2>
                <p className="text-sm">{about}</p>
                <span className="btn mt-2 hidden! px-5! py-1.5! text-base! md:inline-block!">Start</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
