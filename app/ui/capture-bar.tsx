"use client";

import { useRef, useState } from "react";
import RubberSegment from "./rubber-segment";

const TIMERS = [0, 3, 5, 10];
const round = "grid size-9 place-items-center rounded-full border-2 border-wine bg-paper text-wine transition-transform enabled:cursor-pointer enabled:hover:-translate-y-0.5 disabled:opacity-45";
const icon = { viewBox: "0 0 24 24", className: "size-4", fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

// The camera menu: flip the picture, upload photos instead, press capture, and pick a timer.
// `onUpload` returns how many photos it used; `timer` is left out where the booth sets its own pace.
export default function CaptureBar({
  onCapture,
  captureLabel,
  captureDisabled,
  hint,
  flipped,
  onFlip,
  onUpload,
  uploadDisabled,
  timer,
  onTimer,
  timerDisabled,
}: {
  onCapture: () => void;
  captureLabel: string;
  captureDisabled?: boolean;
  hint: string;
  flipped: boolean;
  onFlip: () => void;
  onUpload: (files: File[]) => Promise<number>;
  uploadDisabled?: boolean;
  timer?: number;
  onTimer?: (seconds: number) => void;
  timerDisabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");

  async function chosen(files: File[]) {
    setNote((await onUpload(files)) ? "" : "Couldn't use that file. Choose a picture.");
  }

  return (
    <div className="flex w-full flex-col items-center gap-1">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
        <div className="flex flex-col items-center gap-1 text-[0.7rem] font-bold tracking-wider uppercase">
          <button type="button" onClick={onFlip} aria-pressed={flipped} aria-label="Flip" className={`${round} ${flipped ? "bg-tint" : ""}`}>
            <svg {...icon}>
              <path d="M12 3v18M8 7 3 17h5zM16 7l5 10h-5z" />
            </svg>
          </button>
          Flip
        </div>

        <div className="flex flex-col items-center gap-1 text-[0.7rem] font-bold tracking-wider uppercase">
          <button type="button" onClick={() => input.current!.click()} disabled={uploadDisabled} aria-label="Upload photos" className={round}>
            <svg {...icon}>
              <path d="M12 16V4M7 9l5-5 5 5M4 15v4h16v-4" />
            </svg>
          </button>
          Upload
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              chosen([...e.target.files!]);
              e.target.value = ""; // so the same picture can be chosen again
            }}
          />
        </div>

        <button
          type="button"
          onClick={onCapture}
          disabled={captureDisabled}
          aria-label={captureLabel}
          className="grid size-20 place-items-center rounded-full bg-wine/25 transition-transform enabled:cursor-pointer enabled:hover:scale-105 disabled:opacity-45"
        >
          <span className="grid size-16 place-items-center rounded-full border-[5px] border-paper bg-wine/70">
            <span className="size-8 rounded-full border-[3px] border-paper" />
          </span>
        </button>

        {timer !== undefined && onTimer && (
          <div className="flex flex-col items-center gap-1">
            <span className="text-[0.7rem] font-bold tracking-wider uppercase">Timer</span>
            <RubberSegment
              items={TIMERS.map((seconds) => (seconds ? `${seconds}s` : "Off"))}
              value={timer ? `${timer}s` : "Off"}
              onChange={(label) => onTimer(label === "Off" ? 0 : parseInt(label))}
              disabled={timerDisabled}
              aria-label="Timer"
              size="sm"
              radius={10}
              trackColor="var(--tint)"
              thumbColor="var(--wine)"
              textColor="var(--foreground)"
              activeTextColor="var(--background)"
            />
          </div>
        )}
      </div>
      <p aria-live="polite" className="text-center text-sm italic">
        {note || hint}
      </p>
    </div>
  );
}
