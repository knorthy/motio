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
    scale: number;
  }>>([]);
  const [dragging, setDragging] = useState<number | null>(null);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [resizing, setResizing] = useState<number | null>(null);
  const [resizeStart, setResizeStart] = useState({ scale: 1, y: 0 });
  const [rotating, setRotating] = useState<number | null>(null);
  const [rotateStart, setRotateStart] = useState({ rotation: 0, x: 0, y: 0, centerX: 0, centerY: 0 });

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
      x: (i - selectedForArrange.length / 2) * 150,
      y: 0,
      rotation: 0,
      scale: 1,
    }));
    
    setArrangedStrips(arranged);
    setMode("arranging");
  };
  
  const handleMouseDown = (e: React.MouseEvent, stripIdx: number) => {
    e.preventDefault();
    setDragging(stripIdx);
    setDragStart({ x: e.clientX, y: e.clientY });
    
    // Bring to front
    setArrangedStrips(strips => {
      const updated = [...strips];
      const strip = updated.splice(stripIdx, 1)[0];
      updated.push(strip);
      return updated;
    });
  };
  
  const handleMouseMove = (e: React.MouseEvent) => {
    if (dragging !== null) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      
      setArrangedStrips(strips => {
        const idx = strips.length - 1; // Always the last one (brought to front)
        return strips.map((strip, i) => 
          i === idx ? { ...strip, x: strip.x + dx, y: strip.y + dy } : strip
        );
      });
      
      setDragStart({ x: e.clientX, y: e.clientY });
    } else if (resizing !== null) {
      const dy = e.clientY - resizeStart.y;
      const scaleDelta = dy * -0.002; // Drag up = bigger, down = smaller
      
      setArrangedStrips(strips => {
        const idx = strips.length - 1;
        return strips.map((strip, i) => 
          i === idx ? { ...strip, scale: Math.max(0.3, Math.min(2, resizeStart.scale + scaleDelta)) } : strip
        );
      });
    } else if (rotating !== null) {
      // Calculate angle from center
      const dx = e.clientX - rotateStart.centerX;
      const dy = e.clientY - rotateStart.centerY;
      const currentAngle = Math.atan2(dy, dx) * (180 / Math.PI);
      
      const startDx = rotateStart.x - rotateStart.centerX;
      const startDy = rotateStart.y - rotateStart.centerY;
      const startAngle = Math.atan2(startDy, startDx) * (180 / Math.PI);
      
      const angleDelta = currentAngle - startAngle;
      
      setArrangedStrips(strips => {
        const idx = strips.length - 1;
        return strips.map((strip, i) => 
          i === idx ? { ...strip, rotation: rotateStart.rotation + angleDelta } : strip
        );
      });
    }
  };
  
  const handleMouseUp = () => {
    setDragging(null);
    setResizing(null);
    setRotating(null);
  };
  
  const startResizing = (e: React.MouseEvent, stripIdx: number) => {
    e.stopPropagation();
    setResizing(stripIdx);
    const strip = arrangedStrips[stripIdx];
    setResizeStart({ scale: strip.scale, y: e.clientY });
    
    // Bring to front
    setArrangedStrips(strips => {
      const updated = [...strips];
      const s = updated.splice(stripIdx, 1)[0];
      updated.push(s);
      return updated;
    });
  };
  
  const startRotating = (e: React.MouseEvent, stripIdx: number) => {
    e.stopPropagation();
    setRotating(stripIdx);
    
    const strip = arrangedStrips[stripIdx];
    // Get center of the strip in screen coordinates
    const target = e.currentTarget.parentElement?.parentElement;
    if (target) {
      const rect = target.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      
      setRotateStart({
        rotation: strip.rotation,
        x: e.clientX,
        y: e.clientY,
        centerX,
        centerY,
      });
    }
    
    // Bring to front
    setArrangedStrips(strips => {
      const updated = [...strips];
      const s = updated.splice(stripIdx, 1)[0];
      updated.push(s);
      return updated;
    });
  };
  
  // Check if device is mobile
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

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
        className="fixed inset-0 m-0 flex h-screen w-screen items-center justify-center overflow-hidden border-0 bg-transparent p-0 backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      >
        {/* Single strip view */}
        {mode === "single" && current && (
          <div className="relative flex flex-col items-center gap-4">
            <button
              onClick={closeModal}
              className="absolute -right-16 top-0 text-4xl font-bold text-white hover:text-gray-300"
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
              {!isMobile && (
                <button onClick={startSelecting} className="btn btn-sm" aria-label="Add more strips">
                  +
                </button>
              )}
              <button onClick={() => step(1)} aria-label="Next" className="btn btn-sm">
                &gt;
              </button>
            </div>
          </div>
        )}
        
        {/* Selection mode */}
        {mode === "selecting" && (
          <div className="relative flex h-full w-full flex-col overflow-hidden p-8">
            <button
              onClick={closeModal}
              className="absolute right-8 top-8 z-50 text-4xl font-bold text-white hover:text-gray-300"
              aria-label="Close"
            >
              ×
            </button>
            
            <h2 className="mb-6 text-center text-2xl font-bold text-white drop-shadow-lg">Select strips to arrange</h2>
            
            <div className="scrollbar-hide flex-1 overflow-y-auto">
              <div className="mx-auto grid max-w-7xl grid-cols-5 gap-2 md:grid-cols-8 lg:grid-cols-10">
                {items.map((item, i) => (
                  <button
                    key={item.id}
                    onClick={() => toggleSelection(i)}
                    className={`relative cursor-pointer rounded-lg p-1 transition-all ${
                      selectedForArrange.includes(i)
                        ? "bg-wine/30 ring-2 ring-wine"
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
                      <div className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-wine text-xs text-white shadow-lg">
                        ✓
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
            
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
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
          <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
            <button
              onClick={closeModal}
              className="absolute right-8 top-8 z-50 text-4xl font-bold text-white hover:text-gray-300"
              aria-label="Close"
            >
              ×
            </button>
            
            {arrangedStrips.map((strip, i) => {
              const item = items[strip.index];
              return (
                <div
                  key={item.id}
                  className="absolute cursor-move select-none"
                  style={{
                    transform: `translate(${strip.x}px, ${strip.y}px) rotate(${strip.rotation}deg) scale(${strip.scale})`,
                    zIndex: 50 + i,
                  }}
                  onMouseDown={(e) => handleMouseDown(e, i)}
                >
                  <div className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.src}
                      alt="Draggable strip"
                      className="pointer-events-none h-auto w-64 rounded-sm shadow-2xl"
                      draggable={false}
                    />
                    
                    {/* Resize handle (right side) */}
                    <div
                      onMouseDown={(e) => startResizing(e, i)}
                      className="absolute top-1/2 -right-8 flex h-16 w-8 -translate-y-1/2 cursor-ns-resize items-center justify-center rounded bg-white/80 text-xs shadow-lg hover:bg-white"
                      title="Drag to resize"
                    >
                      ⇕
                    </div>
                    
                    {/* Rotation controls */}
                    <div className="absolute -bottom-14 left-1/2 flex -translate-x-1/2 gap-2">
                      <button
                        onMouseDown={(e) => startRotating(e, i)}
                        className="btn btn-sm"
                        aria-label="Rotate left"
                      >
                        ↺
                      </button>
                      <button
                        onMouseDown={(e) => startRotating(e, i)}
                        className="btn btn-sm"
                        aria-label="Rotate right"
                      >
                        ↻
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            
            <p className="fixed bottom-8 left-1/2 -translate-x-1/2 text-center text-sm text-white drop-shadow-lg">
              Drag to move • Right handle to resize • Hold rotate button and drag
            </p>
          </div>
        )}
      </dialog>
    </>
  );
}
