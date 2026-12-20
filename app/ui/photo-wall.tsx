"use client";

// A corkboard of photos, in the way of the wall on rollbooth.com: scattered, overlapping, each a little crooked and
// held up by tape or a pin. Hovering one straightens it and brings it to the front; clicking opens it large.
// Where each photo sits comes from its id, so the wall looks the same every time it loads.
import { useEffect, useRef, useState } from "react";

export type WallItem = { id: string; src: string; ratio: number; name?: string; pairId?: string };

const TAPES = ["#ffcdd2", "#ffecb3", "#c8e6c9", "#bbdefb", "#e1bee7"];
const PINS = ["#c0392b", "#2e86c1", "#27ae60", "#d4ac0d"];

function rand(id: string, salt: number) {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return ((h >>> 0) % 10000) / 10000;
}

// A jittered grid, so photos spread over the whole board and still overlap. Photos keep a small size however few
// there are, so a wall with one strip is not one giant strip. `aspect` is the board's width over its height.
function place(items: WallItem[], aspect: number) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(items.length * aspect)));
  const rows = Math.max(1, Math.ceil(items.length / cols));
  return items.map((item, i) => {
    const wide = Math.min(100 / cols, 14) * (0.95 + rand(item.id, 1) * 0.4);
    const w = Math.min(wide, (70 * item.ratio) / aspect); // never taller than 70% of the board
    const h = (w * aspect) / item.ratio; // as a percentage of the board's height
    const left = (i % cols) * (100 / cols) + (rand(item.id, 2) - 0.5) * (100 / cols) * 0.5;
    const top = Math.floor(i / cols) * (100 / rows) + (rand(item.id, 3) - 0.3) * (100 / rows) * 0.6;
    return {
      item,
      w,
      left: Math.max(-1, Math.min(left, 101 - w)),
      top: Math.max(-3, Math.min(top, 103 - h)),
      tilt: (rand(item.id, 4) - 0.5) * 18,
      z: 10 + Math.floor(rand(item.id, 5) * 20),
      pin: rand(item.id, 6) > 0.7,
      deco: rand(item.id, 7),
      turn: (rand(item.id, 8) - 0.5) * 16,
    };
  });
}

export default function PhotoWall({ items }: { items: WallItem[] }) {
  const board = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDialogElement>(null);
  const [aspect, setAspect] = useState(1.5);
  const [open, setOpen] = useState(-1);
  const [selectedStrips, setSelectedStrips] = useState<number[]>([]);

  // The board fills the space it is given, so its shape is whatever that space is.
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setAspect(Math.min(3, Math.max(0.4, width / height)));
    });
    watch.observe(board.current!);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    if (open >= 0 && !box.current!.open) {
      setSelectedStrips([open]);
      box.current!.showModal();
    }
  }, [open]);

  const shown = place(items, aspect);
  const current = items[open];
  const step = (by: number) => setOpen((o) => (o + by + items.length) % items.length);
  
  const addStrip = () => {
    // Add current strip to selection if not already added
    if (!selectedStrips.includes(open)) {
      setSelectedStrips([...selectedStrips, open]);
    }
  };
  
  const removeStrip = (index: number) => {
    const newSelection = selectedStrips.filter(i => i !== index);
    if (newSelection.length === 0) {
      box.current!.close();
    } else {
      setSelectedStrips(newSelection);
      setOpen(newSelection[0]);
    }
  };
  
  const closeModal = () => {
    box.current!.close();
    setSelectedStrips([]);
  };
  
  // Generate random position for each strip in the selection
  const getStripPosition = (stripIndex: number, totalStrips: number) => {
    // Use strip ID as seed for consistent positioning
    const seed = items[stripIndex].id.charCodeAt(0) + stripIndex;
    const angle = (seed % 30) - 15; // -15 to 15 degrees
    const offsetX = ((seed * 7) % 60) - 30; // -30 to 30px
    const offsetY = ((seed * 11) % 60) - 30; // -30 to 30px
    const scale = totalStrips > 1 ? 0.85 : 1; // Slightly smaller when multiple
    
    return {
      transform: `rotate(${angle}deg) translate(${offsetX}px, ${offsetY}px) scale(${scale})`,
      zIndex: stripIndex === open ? 20 : 10 + stripIndex,
    };
  };

  return (
    <>
      <div ref={board} className="relative h-full w-full">
        {shown.map(({ item, w, left, top, tilt, z, pin, deco, turn }, i) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setOpen(i)}
            aria-label={item.name ? `See this strip by @${item.name}` : "See this strip"}
            className="absolute cursor-zoom-in rounded-[1px] border-0 bg-white p-[2px] pb-[6px] shadow-[0_2px_6px_var(--lift)] transition-[transform,box-shadow] duration-200 [transform:rotate(var(--tilt))] hover:z-60! hover:shadow-[0_12px_28px_var(--lift)] hover:[transform:rotate(0deg)_scale(1.6)] focus-visible:z-60! focus-visible:[transform:rotate(0deg)_scale(1.6)] focus-visible:outline-2 focus-visible:outline-wine motion-reduce:transition-none"
            style={{ left: `${left}%`, top: `${top}%`, width: `${w}%`, zIndex: z, "--tilt": `${tilt}deg` } as React.CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a small data URL from the booth's own server */}
            <img src={item.src} alt="" draggable={false} className="block h-auto w-full bg-tint" style={{ aspectRatio: item.ratio }} />
            {pin ? (
              <i className="absolute top-[-3px] left-1/2 -ml-1 size-2 rounded-full shadow-[inset_-1px_-1px_0_rgb(0_0_0/.25),0_1px_2px_rgb(0_0_0/.3)]" style={{ background: PINS[Math.floor(deco * PINS.length)] }} />
            ) : (
              <i className="absolute top-[-5px] left-1/2 h-2 w-1/2 shadow-[0_1px_2px_rgb(0_0_0/.1)]" style={{ background: TAPES[Math.floor(deco * TAPES.length)], transform: `translateX(-50%) rotate(${turn}deg)`, opacity: 0.85 }} />
            )}
          </button>
        ))}
      </div>

      <dialog
        ref={box}
        aria-label="A strip on the wall"
        onClose={() => setOpen(-1)}
        onClick={(e) => e.target === box.current && closeModal()}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
        className="fixed inset-0 m-0 flex h-screen w-screen items-center justify-center border-0 bg-transparent p-0 backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        {current && (
          <div className="relative flex flex-col items-center gap-4">
            {/* Multiple strips display */}
            <div className="relative flex items-center justify-center">
              {selectedStrips.map((stripIndex) => {
                const strip = items[stripIndex];
                const position = getStripPosition(stripIndex, selectedStrips.length);
                return (
                  <div
                    key={strip.id}
                    className="absolute transition-all duration-300"
                    style={position}
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpen(stripIndex);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={strip.src}
                      alt="A photo strip someone put on the wall"
                      className="max-h-[70dvh] max-w-[min(80vw,30rem)] cursor-pointer rounded-sm shadow-2xl"
                    />
                    {selectedStrips.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeStrip(stripIndex);
                        }}
                        className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-wine text-white shadow-lg hover:bg-wine/80"
                        aria-label="Remove strip"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            
            {current.name && <p className="mt-2 font-bold text-white drop-shadow-lg">{`@${current.name}`}</p>}
            
            <div className="flex items-center justify-center gap-3">
              {items.length > 1 && (
                <button onClick={() => step(-1)} aria-label="Previous" className="btn btn-sm">
                  ←
                </button>
              )}
              <button onClick={closeModal} className="btn btn-sm">
                Close
              </button>
              {items.length > 1 && (
                <button onClick={() => step(1)} aria-label="Next" className="btn btn-sm">
                  →
                </button>
              )}
              {!selectedStrips.includes(open) && (
                <button onClick={addStrip} className="btn btn-sm" aria-label="Add strip to preview">
                  +
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
