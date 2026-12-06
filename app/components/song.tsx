"use client";

import { useEffect, useState, type RefObject } from "react";

// shortcut: every pose gets the same 3 seconds, whatever the song; time them to a track once one is chosen.
export const SECONDS = 3;
// Our own lines, not lyrics, one per pose.
export const LINES = ["big smile!", "now a wink", "hands on your cheeks", "peace sign", "blow a kiss", "look away, all shy", "your most unhinged face", "last one, act natural"];

// Call from the button press itself, which phones require. A file that will not play stays silent.
export function playSong(audio: HTMLAudioElement | null) {
  if (!audio?.getAttribute("src")) return;
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

// The person may play a song from their own device; nothing is uploaded.
export function SongPicker({ audioRef, disabled }: { audioRef: RefObject<HTMLAudioElement | null>; disabled: boolean }) {
  const [song, setSong] = useState<{ name: string; url: string } | null>(null);

  // Leaving the page stops the music.
  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, [audioRef]);

  return (
    <>
      <audio ref={audioRef} src={song?.url} />
      <label className="max-w-xs cursor-pointer truncate rounded-full border-2 border-dashed border-wine px-4 py-1 text-sm font-bold has-focus-visible:outline-3 has-focus-visible:outline-wine">
        {song ? `Song: ${song.name}` : "Add your own song (optional)"}
        <input
          type="file"
          accept="audio/*"
          disabled={disabled}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            if (song) URL.revokeObjectURL(song.url);
            setSong({ name: file.name, url: URL.createObjectURL(file) });
          }}
        />
      </label>
    </>
  );
}

// One segment per pose; the current one fills up until its photo is taken.
export function BeatBar({ total, done, running }: { total: number; done: number; running: boolean }) {
  return (
    <div className="flex w-full max-w-sm gap-1" aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="block h-2 flex-1 overflow-hidden rounded-full bg-tint">
          {i < done && <span className="block h-full bg-wine" />}
          {i === done && running && <span className="beat block h-full bg-wine" style={{ animationDuration: `${SECONDS}s` }} />}
        </span>
      ))}
    </div>
  );
}
