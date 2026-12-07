import Link from "next/link";
import WallFeed from "../ui/wall-feed";

export const metadata = { title: "The wall — motio", description: "Strips people chose to show off." };

export default function Wall() {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center gap-4 px-6 pb-12">
      <h1 className="text-3xl font-bold md:text-4xl">the wall</h1>
      <p className="max-w-md text-center">Strips people chose to show off. Hover one to straighten it, tap one to see it big. Finish a strip and press &ldquo;Feature on the wall&rdquo; to add yours.</p>
      <WallFeed />
      <Link href="/booth" className="btn btn-sm">
        Make your own
      </Link>
    </main>
  );
}
