"use client";

import FeedbackBox from "./feedback-box";

// Where the code lives, for anyone who wants to help. Change these two lines to point somewhere else.
const REPO = "https://github.com/knorthy/motio";

export default function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-1 px-6 pb-5 text-sm">
      <span>© motio</span>
      <a href={REPO} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
        Contribute to motio
      </a>
      <FeedbackBox className="cursor-pointer underline underline-offset-4" />
    </footer>
  );
}
