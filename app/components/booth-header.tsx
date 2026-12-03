import Link from "next/link";
import type { ReactNode } from "react";

// Compact title row, so a booth fits on one screen.
export default function BoothHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-center gap-x-5 text-sm">
      <h1 className="text-2xl font-bold">{title}</h1>
      <Link href="/booth" className="underline underline-offset-4">
        Choose another booth
      </Link>
      {children}
    </div>
  );
}
