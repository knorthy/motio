"use client";

import { useEffect, useRef, useState, type Dispatch, type KeyboardEvent, type PointerEvent, type SetStateAction } from "react";
import { composeSheet, readImage, sheetFor, type Layout, type Look, type Sticker } from "@/lib/sheet";
import { PALETTE } from "@/lib/stickers";

type Point = { x: number; y: number };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const newId = () => String(Math.random());

// Decorate the finished sheet: the strip on the left, stickers and uploads on the right.
export default function StickerEditor({
  columns,
  design,
  layout,
  stickers,
  onChange,
  onDone,
}: {
  columns: string[][];
  design: Look;
  layout: Layout;
  stickers: Sticker[];
  onChange: Dispatch<SetStateAction<Sticker[]>>;
  onDone: () => void;
}) {
  const sheet = sheetFor(layout, design); // a picture template may have its own size
  const width = columns.length * sheet.w;
  const height = sheet.h;
  const sheetRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<((to: Point) => void) | null>(null);
  const [base, setBase] = useState("");
  const [selected, setSelected] = useState("");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let stale = false;
    composeSheet(columns, design, layout).then((sheet) => !stale && setBase(sheet.toDataURL("image/png")));
    return () => {
      stale = true;
    };
  }, [columns, design, layout]);

  // A screen position in sheet pixels.
  function toSheet({ clientX, clientY }: { clientX: number; clientY: number }) {
    const box = sheetRef.current!.getBoundingClientRect();
    return { x: ((clientX - box.left) * width) / box.width, y: ((clientY - box.top) * height) / box.height };
  }

  // The centre stays on the sheet and the size stays sensible, so a sticker cannot get lost.
  function update(id: string, change: Partial<Sticker>) {
    onChange((list) =>
      list.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...change };
        return { ...next, x: clamp(next.x, 0, width), y: clamp(next.y, 0, height), w: clamp(next.w, 40, width) };
      }),
    );
  }

  function add(src: string, w: number, at?: Point) {
    const id = newId();
    const offset = (stickers.length % 5) * 30; // so repeated taps don't stack exactly
    const { x, y } = at ?? { x: width / 2 + offset, y: height / 2 + offset };
    onChange((list) => [...list, { id, src, w, rot: 0, x: clamp(x, 0, width), y: clamp(y, 0, height) }]);
    setSelected(id);
  }

  function remove(id: string) {
    onChange((list) => list.filter((s) => s.id !== id));
  }

  async function upload(files: FileList | null) {
    setProblem("");
    for (const file of Array.from(files ?? [])) {
      try {
        add(await readImage(file), 260);
      } catch {
        setProblem(`Couldn't open ${file.name}. Try a PNG or JPG.`);
      }
    }
  }

  function startDrag(e: PointerEvent<HTMLElement>, id: string, move: (to: Point) => void) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus();
    setSelected(id);
    dragRef.current = move;
  }

  function startMove(e: PointerEvent<HTMLElement>, s: Sticker) {
    const from = toSheet(e);
    startDrag(e, s.id, (to) => update(s.id, { x: s.x + to.x - from.x, y: s.y + to.y - from.y }));
  }

  // The corner handle: pulling away makes it bigger, circling turns it.
  function startResize(e: PointerEvent<HTMLElement>, s: Sticker) {
    const measure = (p: Point) => ({ far: Math.hypot(p.x - s.x, p.y - s.y) || 1, angle: (Math.atan2(p.y - s.y, p.x - s.x) * 180) / Math.PI });
    const from = measure(toSheet(e));
    startDrag(e, s.id, (to) => {
      const now = measure(to);
      update(s.id, { w: (s.w * now.far) / from.far, rot: s.rot + now.angle - from.angle });
    });
  }

  function onKey(e: KeyboardEvent, s: Sticker) {
    const changes: Record<string, Partial<Sticker>> = {
      ArrowLeft: { x: s.x - 12 },
      ArrowRight: { x: s.x + 12 },
      ArrowUp: { y: s.y - 12 },
      ArrowDown: { y: s.y + 12 },
      "+": { w: s.w * 1.1 },
      "=": { w: s.w * 1.1 },
      "-": { w: s.w / 1.1 },
      r: { rot: s.rot + 15 },
    };
    if (e.key === "Delete" || e.key === "Backspace") remove(s.id);
    else if (changes[e.key]) update(s.id, changes[e.key]);
    else return;
    e.preventDefault();
  }

  const place = (s: Sticker) => ({
    left: `${(s.x / width) * 100}%`,
    top: `${(s.y / height) * 100}%`,
    width: `${(s.w / width) * 100}%`,
    transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
  });
  const stop = () => (dragRef.current = null);
  const handle = "absolute grid size-7 touch-none cursor-pointer place-items-center rounded-full bg-wine text-background";

  return (
    <section aria-label="Customize your strip" className="grid w-full max-w-4xl items-center justify-items-center gap-4 md:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="relative [--sheet-h:34dvh] md:[--sheet-h:74dvh]" style={{ width: `min(100%, calc(var(--sheet-h) * ${width / height}))`, aspectRatio: `${width} / ${height}` }}>
        <div
          ref={sheetRef}
          className="absolute inset-0 select-none"
          onPointerDown={() => setSelected("")}
          onPointerMove={(e) => dragRef.current?.(toSheet(e))}
          onPointerUp={stop}
          onPointerCancel={stop}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const sticker = PALETTE.find((p) => p.name === e.dataTransfer.getData("text/plain"));
            if (sticker) add(sticker.src, 150, toSheet(e));
          }}
        >
          {/* Clipped like the print, so what hangs off the edge looks the way it will save. */}
          <div className="absolute inset-0 overflow-hidden shadow-xl">
            {/* eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize */}
            {base && <img src={base} alt="Your strip" draggable={false} className="h-full w-full" />}
            {stickers.map((s) => (
              // eslint-disable-next-line @next/next/no-img-element -- local data URL, nothing to optimize
              <img key={s.id} src={s.src} alt="" draggable={false} className="pointer-events-none absolute" style={place(s)} />
            ))}
          </div>
          {/* Unclipped controls on top, so handles stay reachable at the edges. */}
          {stickers.map((s, i) => (
            <div key={s.id} className="absolute" style={place(s)}>
              <button
                aria-label={`Sticker ${i + 1}. Arrow keys move, plus and minus resize, R turns, Delete removes.`}
                onPointerDown={(e) => startMove(e, s)}
                onFocus={() => setSelected(s.id)}
                onKeyDown={(e) => onKey(e, s)}
                className={`block w-full cursor-move touch-none ${selected === s.id ? "outline-2 outline-wine outline-dashed" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- invisible copy that gives the button its shape */}
                <img src={s.src} alt="" draggable={false} className="w-full opacity-0" />
              </button>
              {selected === s.id && (
                <>
                  <button aria-label="Remove sticker" onPointerDown={(e) => e.stopPropagation()} onClick={() => remove(s.id)} className={`${handle} -top-3.5 -right-3.5`}>
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden>
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                  <button aria-label="Resize and turn sticker" onPointerDown={(e) => startResize(e, s)} className={`${handle} -right-3.5 -bottom-3.5`}>
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M7 7l10 10M7 13V7h6M17 11v6h-6" />
                    </svg>
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-[22px] border-[3px] border-wine bg-paper p-3">
        <label className="w-full cursor-pointer rounded-full border-[3px] border-dashed border-wine py-2 text-center font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-wine">
          Upload your own image
          <input
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            onChange={(e) => {
              upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {problem && (
          <p role="alert" className="text-sm">
            {problem}
          </p>
        )}
        <div className="grid max-h-[19dvh] w-full grid-cols-6 gap-1.5 overflow-y-auto p-1 md:max-h-[48dvh]">
          {PALETTE.map(({ name, src }) => (
            <button
              key={name}
              aria-label={`Add ${name}`}
              title={name}
              draggable
              onDragStart={(e) => e.dataTransfer.setData("text/plain", name)}
              onClick={() => add(src, 150)}
              // White in both themes: it shows how the sticker prints.
              className="aspect-square cursor-pointer rounded-lg border-2 border-tint bg-white p-1 hover:border-wine"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG data URL */}
              <img src={src} alt="" className="h-full w-full" />
            </button>
          ))}
        </div>
        <p className="text-center text-sm">Tap or drag onto your strip, then drag to move it.</p>
        <button onClick={onDone} className="btn">
          Done
        </button>
      </div>
    </section>
  );
}
