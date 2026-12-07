import Link from "next/link";
import Halftone from "./ui/halftone";
import Pocket from "./ui/pocket";
import SeaStar from "./ui/sea-star";
import SiteFooter from "./components/site-footer";
import WallFeed from "./ui/wall-feed";

export default function Home() {
  return (
    <>
      <main className="mx-auto flex min-h-[calc(100dvh-5.5rem)] w-full max-w-6xl flex-1 flex-col items-center justify-center gap-6 px-6 pb-4 md:flex-row md:justify-between md:gap-12 lg:pr-18">
        <div className="w-full md:w-auto">
          <SeaStar className="mb-3 hidden size-[min(10rem,17dvh)] md:block" />
          <h1 className="text-4xl font-bold leading-[1.05] md:text-[min(3.5rem,10dvh)] lg:text-[min(4.75rem,10dvh)]">
            made
            <br />
            in moments
          </h1>
          <p className="mt-3 max-w-md text-base md:mt-5 md:text-xl">
            motio is a free photobooth that lives in your browser. Open it on any phone or laptop and walk away with a classic strip of memories, no sign-up needed.
          </p>
          <Link href="/booth" className="btn mt-4 md:mt-7">
            Get in the booth
          </Link>
          <div aria-hidden className="twinkle mt-5 flex items-center gap-4">
            {[18, 28, 16, 28, 18].map((size, i) => (
              <Halftone key={i} shape="sparkle" size={size} cells={14} />
            ))}
          </div>
        </div>
        <Pocket />
      </main>
      <section id="wall" aria-label="Wall of fame" className="mx-auto w-full max-w-4xl scroll-mt-4 border-t border-dashed border-wine/30 px-6 pt-12 pb-10 md:pt-16">
        <WallFeed quiet />
      </section>
      <SiteFooter />
    </>
  );
}
