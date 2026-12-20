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
  const [mode, setMode] = useState<"single" | "selecting" | "arranging">("single");
  const [selectedForArrange, setSelectedForArrange] = useState<number[]>([]);
  const [arrangedStrips, setArrangedStrips] = useState<Array<{
    index: number;
    x: number;
    y: number;
    rotation: number;
  }>>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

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
      setMode("single");
      setSelectedForArrange([]);
      setArrangedStrips([]);
      box.current!.showModal();
    }
  }, [open]);

  const shown = place(items, aspect);
  const current = items[open];
  const step = (by: number) => setOpen((o) => (o + by + items.length) % items.length);
  
  const closeModal = () => {
    box.current!.close();
    setOpen(-1);
    setMode("single");
    setSelectedForArrange([]);
    setArrangedStrips([]);
  };
  
  const startSelecting = () => {
    setMode("selecting");
    setSelectedForArrange([open]);
  };
  
  const toggleSelection = (index: number) => {
    if (selectedForArrange.includes(index)) {
      setSelectedForArrange(selectedForArrange.filter(i => i !== index));
    } else {
      setSelectedForArrange([...selectedForArrange, index]);
    }
  };
  
  const finishSelecting = () => {
    if (selectedForArrange.length === 0) return;
    
    // Initialize positions for selected strips
    const arranged = selectedForArrange.map((index, i) => ({
      index,
      x: (i - selectedForArrange.length / 2) * 100,
      y: 0,
      rotation: 0,
    }));
    
    setArrangedStrips(arranged);
    setMode("arranging");
  };
  
  const handleMouseDown = (e: React.MouseEvent, stripIdx: number) => {
    setDragging(stripIdx);
    setDragStart({ x: e.clientX, y: e.clientY });
  };
  
  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragging === null) return;
    
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    
    setArrangedStrips(strips => strips.map((strip, i) => 
      i === dragging ? { ...strip, x: strip.x + dx, y: strip.y + dy } : strip
    ));
    
    setDragStart({ x: e.clientX, y: e.clientY });
  };
  
  const handleMouseUp = () => {
    setDragging(null);
  };
  
  const rotateStrip = (stripIdx: number, degrees: number) => {
    setArrangedStrips(strips => strips.map((strip, i) => 
      i === stripIdx ? { ...strip, rotation: strip.rotation + degrees } : strip
    ));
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
        onClose={() => closeModal()}
        onClick={(e) => e.target === box.current && closeModal()}
        onKeyDown={(e) => {
          if (mode === "single") {
            if (e.key === "ArrowRight") step(1);
            if (e.key === "ArrowLeft") step(-1);
          }
        }}
        onMouseMove={mode === "arranging" ? handleMouseMove : undefined}
        onMouseUp={mode === "arranging" ? handleMouseUp : undefined}
        className="fixed inset-0 m-0 flex h-screen w-screen items-center justify-center border-0 bg-transparent p-0 backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        {/* Single strip view */}
        {mode === "single" && current && (
          <div className="relative flex flex-col items-center gap-4">
            <button
              onClick={closeModal}
              className="absolute -top-12 right-0 flex h-10 w-10 items-center justify-center rounded-full bg-white text-2xl leading-none shadow-lg hover:bg-gray-100"
              aria-label="Close"
            >
              ×
            </button>
            
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={current.src}
              alt="A photo strip someone put on the wall"
              className="max-h-[70dvh] max-w-[min(80vw,30rem)] rounded-sm shadow-2xl"
            />
            
            {current.name && <p className="font-bold text-white drop-shadow-lg">{`@${current.name}`}</p>}
            
            <div className="flex items-center justify-center gap-3">
              <button onClick={() => step(-1)} aria-label="Previous" className="btn btn-sm">
                &lt;
              </button>
              <button onClick={startSelecting} className="btn btn-sm" aria-label="Add more strips">
                +
              </button>
              <button onClick={() => step(1)} aria-label="Next" className="btn btn-sm">
                &gt;
              </button>
            </div>
          </div>
        )}
        
        {/* Selection mode */}
        {mode === "selecting" && (
          <div className="relative h-full w-full overflow-y-auto p-8">
            <button
              onClick={closeModal}
              className="fixed top-8 right-8 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-white text-2xl leading-none shadow-lg hover:bg-gray-100"
              aria-label="Close"
            >
              ×
            </button>
            
            <h2 className="mb-6 text-center text-2xl font-bold text-white drop-shadow-lg">Select strips to arrange</h2>
            
            <div className="mx-auto grid max-w-5xl grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {items.map((item, i) => (
                <button
                  key={item.id}
                  onClick={() => toggleSelection(i)}
                  className={`relative cursor-pointer rounded-lg p-2 transition-all ${
                    selectedForArrange.includes(i)
                      ? "bg-wine/30 ring-4 ring-wine"
                      : "bg-white/10 hover:bg-white/20"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.src}
                    alt="Strip thumbnail"
                    className="h-auto w-full rounded-sm"
                  />
                  {selectedForArrange.includes(i) && (
                    <div className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-wine text-white shadow-lg">
                      ✓
                    </div>
                  )}
                </button>
              ))}
            </div>
            
            <div className="fixed bottom-8 left-1/2 -translate-x-1/2">
              <button
                onClick={finishSelecting}
                disabled={selectedForArrange.length === 0}
                className="btn disabled:opacity-50"
              >
                Done ({selectedForArrange.length} selected)
              </button>
            </div>
          </div>
        )}
        
        {/* Arranging mode */}
        {mode === "arranging" && (
          <div className="relative h-full w-full">
            <button
              onClick={closeModal}
              className="fixed top-8 right-8 z-50 flex h-10 w-10 items-center justify-center rounded-full bg-white text-2xl leading-none shadow-lg hover:bg-gray-100"
              aria-label="Close"
            >
              ×
            </button>
            
            <div className="flex h-full items-center justify-center">
              {arrangedStrips.map((strip, i) => {
                const item = items[strip.index];
                return (
                  <div
                    key={item.id}
                    className="absolute cursor-move"
                    style={{
                      transform: `translate(${strip.x}px, ${strip.y}px) rotate(${strip.rotation}deg)`,
                      zIndex: dragging === i ? 100 : 50,
                    }}
                    onMouseDown={(e) => handleMouseDown(e, i)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.src}
                      alt="Draggable strip"
                      className="pointer-events-none max-h-[60dvh] max-w-[25rem] rounded-sm shadow-2xl"
                      draggable={false}
                    />
                    
                    {/* Rotation controls */}
                    <div className="absolute -bottom-12 left-1/2 flex -translate-x-1/2 gap-2">
                      <button
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          rotateStrip(i, -15);
                        }}
                        className="btn btn-sm"
                        aria-label="Rotate left"
                      >
                        ↺
                      </button>
                      <button
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          rotateStrip(i, 15);
                        }}
                        className="btn btn-sm"
                        aria-label="Rotate right"
                      >
                        ↻
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            
            <p className="fixed bottom-8 left-1/2 -translate-x-1/2 text-center text-white drop-shadow-lg">
              Drag to move • Use buttons to rotate
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
