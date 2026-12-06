"use client";

import { useRef, useState } from "react";

// One press copies the link, ready to paste into a message.
export default function CopyLink({ link }: { link: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      // Clipboard blocked: select the link so it can be copied by hand.
      ref.current?.select();
    }
  }

  return (
    <div className="flex w-full flex-col items-center gap-2">
      <button onClick={copy} className="btn">
        {copied ? "Link copied!" : "Share link"}
      </button>
      <p aria-live="polite" className="text-sm">
        {copied ? "Now paste it where they will see it." : ""}
      </p>
      <input ref={ref} readOnly value={link} aria-label="Booth link" onFocus={(e) => e.target.select()} className="w-full max-w-sm rounded-full border-2 border-wine bg-paper px-4 py-1 text-center text-sm" />
    </div>
  );
}
