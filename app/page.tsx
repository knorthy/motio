import Link from "next/link";
import Cherries from "./components/cherries";
import Pocket from "./components/pocket";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-6 px-6 pb-4 md:flex-row md:justify-between md:gap-12 lg:pr-18">
      <div className="w-full md:w-auto">
        <Cherries className="mb-3 hidden h-[min(5rem,9dvh)] -rotate-12 md:block" />
        <h1 className="text-4xl font-bold leading-[1.05] md:text-[min(3.5rem,10dvh)] lg:text-[min(4.75rem,10dvh)]">
          little booth,
          <br />
          sweet memories
        </h1>
        <p className="mt-3 max-w-md text-base md:mt-5 md:text-xl">
          Take four photos and keep them as a strip. Free, no sign-up.
        </p>
        <p className="mt-2 max-w-md text-sm md:text-base">
          Solo or long distance, with songs and memes, or as a flipbook.
        </p>
        <Link href="/booth" className="btn mt-4 md:mt-7">
          Start booth
        </Link>
        <p aria-hidden className="twinkle mt-5 select-none text-lg tracking-[0.3em]">
          ✦ ˚ ༘ ⋆｡˚ ✧ ˚｡⋆ ༘ ˚ ✦
        </p>
      </div>
      <Pocket />
    </main>
  );
}
