"use client";

import { useRef } from "react";
import FeedbackBox from "./feedback-box";

// Where the code lives, for anyone who wants to help. Change these two lines to point somewhere else.
const REPO = "https://github.com/knorthy/motio";
const CREATOR = "Tiffany Lyssa";

export default function SiteFooter() {
  const about = useRef<HTMLDialogElement>(null);
  const link = "underline underline-offset-4";
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-1 px-6 pb-5 text-sm">
      <span>© motio</span>
      <a href={REPO} target="_blank" rel="noopener noreferrer" className={link}>
        Contribute to motio
      </a>
      <button onClick={() => about.current!.showModal()} className={`cursor-pointer ${link}`}>
        About the creator
      </button>
      <FeedbackBox className={`cursor-pointer ${link}`} />

      <dialog
        ref={about}
        aria-label="About the creator"
        onClick={(e) => e.target === about.current && about.current.close()}
        className="m-auto w-[min(92vw,26rem)] rounded-[22px] border-[3px] border-wine bg-paper p-5 text-center text-foreground backdrop:bg-black/70"
      >
        <div className="flex flex-col items-center gap-3">
          <h2 className="text-2xl font-bold">About the creator</h2>
          <p>
            motio is made by {CREATOR}: a free little photobooth that runs in your browser, with no sign-up and no app.
          </p>
          <p>
            It&apos;s open source. Found a bug or have an idea? Add it on{" "}
            <a href={REPO} target="_blank" rel="noopener noreferrer" className={link}>
              GitHub
            </a>
            .
          </p>
          <button onClick={() => about.current!.close()} className="btn btn-sm">
            Close
          </button>
        </div>
      </dialog>
    </footer>
  );
}
