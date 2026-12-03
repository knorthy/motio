import Link from "next/link";
import Cherries from "../components/cherries";

const card = "flex items-center gap-4 rounded-[22px] border-[3px] border-wine bg-paper p-3 md:flex-col md:p-5 md:text-center";
const preview = "flex h-28 w-24 shrink-0 items-center justify-center gap-1 md:h-44 md:w-full";
const frame = "grid place-items-center rounded-md bg-tint";

function Strip() {
  return (
    <div className="flex h-full flex-col justify-center gap-1 rounded-lg border-2 border-wine p-1">
      {(["smile", "wink", "wow"] as const).map((pose) => (
        <div key={pose} className={`${frame} w-12 flex-1 md:w-16`}>
          <Cherries pose={pose} className="h-6 md:h-10" />
        </div>
      ))}
    </div>
  );
}

export default function ChooseBooth() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-5 px-6 pb-6 md:gap-10">
      <h1 className="text-center text-3xl font-bold md:text-5xl">pick your booth</h1>
      <ul className="grid gap-3 md:grid-cols-3 md:gap-6">
        <li className="grid">
          <Link href="/booth/strip" className={`${card} transition-transform hover:-translate-y-1`}>
            <div className={preview} aria-hidden>
              <Strip />
            </div>
            <div>
              <h2 className="text-xl font-bold">Solo strip</h2>
              <p className="text-sm">Take four photos yourself.</p>
              <span className="btn mt-2 px-5! py-1.5! text-base!">Start</span>
            </div>
          </Link>
        </li>
        <li className="grid">
          <Link href="/booth/shared" className={`${card} transition-transform hover:-translate-y-1`}>
            <div className={preview} aria-hidden>
              <Strip />
              <div className="flex h-full flex-col gap-1 p-1">
                {[0, 1, 2].map((n) => (
                  <div key={n} className="w-8 flex-1 rounded-md border-2 border-dashed border-wine md:w-12" />
                ))}
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold">Shared strip</h2>
              <p className="text-sm">Send a link and fill one strip together.</p>
              <span className="btn mt-2 px-5! py-1.5! text-base!">Start</span>
            </div>
          </Link>
        </li>
        <li className="grid">
          <Link href="/booth/flip" className={`${card} transition-transform hover:-translate-y-1`}>
            <div className={preview} aria-hidden>
              <div className="flex h-16 w-24 overflow-hidden rounded-lg border-2 border-wine md:h-24 md:w-36">
                <div className="w-3 bg-wine md:w-5" />
                <div className="grid flex-1 place-items-center">
                  <Cherries pose="love" className="h-12 md:h-20" />
                </div>
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold">Flipbook</h2>
              <p className="text-sm">Turn your moves into little pages.</p>
              <span className="btn mt-2 px-5! py-1.5! text-base!">Start</span>
            </div>
          </Link>
        </li>
      </ul>
    </main>
  );
}
