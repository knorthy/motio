import { TEMPLATES } from "./templates";

// Sizes are pixels at 300 dpi. A classic strip is 600x1800 (2x6 inches); two make a 4x6 print.
const stack = (count: number, w: number, h: number) => Array.from({ length: count }, (_, i) => ({ x: 40, y: 40 + i * (h + 20), w, h }));

export const LAYOUTS = [
  { id: "classic", name: "Classic Strip", w: 600, h: 1800, frames: stack(4, 520, 390) },
  { id: "three", name: "3 Photo Strip", w: 600, h: 1430, frames: stack(3, 520, 390) },
  { id: "double", name: "Double", w: 600, h: 1540, frames: stack(2, 520, 650) },
  {
    id: "grid",
    name: "2 × 2 Grid",
    w: 1200,
    h: 1360,
    frames: [0, 1, 2, 3].map((i) => ({ x: 40 + (i % 2) * 580, y: 40 + Math.floor(i / 2) * 580, w: 540, h: 540 })),
  },
  { id: "wide", name: "Wide", w: 900, h: 1650, frames: stack(3, 820, 461) },
  { id: "square", name: "Square Strip", w: 600, h: 1800, frames: stack(3, 520, 520) },
];
export type Layout = (typeof LAYOUTS)[number];

// `template` names a picture template from lib/templates.ts (app/assets/phototemp): it is drawn over the photos
// and sets the sheet's size and where the photos go. The others are drawn in code.
export type Design = { id: string; name: string; paper: string; ink: string; motif: "" | "heart" | "cherry"; template?: string };

export const DESIGNS: Design[] = [
  { id: "classic", name: "Classic", paper: "#ffffff", ink: "#0b2a8f", motif: "" },
  { id: "burgundy", name: "Cobalt", paper: "#0b2a8f", ink: "#ffffff", motif: "" },
  { id: "hearts", name: "Hearts", paper: "#e6e9f1", ink: "#0b2a8f", motif: "heart" },
  { id: "cherry", name: "Cherry", paper: "#ffffff", ink: "#0b2a8f", motif: "cherry" },
  // Ids are lowercase letters only: they travel in shared links and the backend checks them.
  ...Object.entries(TEMPLATES).map(([id, t]) => ({ id, name: t.name, paper: t.paper, ink: t.ink, motif: "" as const, template: id })),
];

// Ids can come from a shared link, so anything unknown falls back to the first choice.
export const findLayout = (id: string | null) => LAYOUTS.find((l) => l.id === id) ?? LAYOUTS[0];
export const findDesign = (id: string | null) => DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];

const stripTemplate = (layout: Layout, design?: Design) => (design?.template ? TEMPLATES[design.template]?.strips[layout.id] : undefined);

// The layout as this design draws it: a picture template brings its own sheet size and photo spots (same
// number of photos). Safe to call again on its own result. Photos are taken in the shape of its first spot.
export function sheetFor(layout: Layout, design?: Design): Layout {
  const t = stripTemplate(layout, design);
  return t ? { ...layout, w: t.w, h: t.h, frames: t.frames } : layout;
}

// Where the photos go on this design's sheet.
export const framesFor = (layout: Layout, design?: Design) => sheetFor(layout, design).frames;

// The shape photos are taken in, width / height.
export const photoRatio = (layout: Layout, design?: Design) => {
  const { w, h } = framesFor(layout, design)[0];
  return w / h;
};

// The template picture for this design and layout, if there is one.
export const templateSrc = (layout: Layout, design?: Design) => stripTemplate(layout, design)?.src;

// Whether a design can be used with a layout: drawn designs always, templates only where they have a picture.
export const designFits = (design: Design, layout: Layout) => !design.template || Boolean(stripTemplate(layout, design));

// Template pictures are loaded once and kept.
const pictures = new Map<string, Promise<HTMLImageElement>>();
export function picture(src: string) {
  if (!pictures.has(src)) {
    const loading = loadImage(src);
    loading.catch(() => pictures.delete(src)); // try again next time
    pictures.set(src, loading);
  }
  return pictures.get(src)!;
}

// Draws the template picture over a strip whose photos are already in place.
export async function drawTemplate(ctx: CanvasRenderingContext2D, design: Design, layout: Layout, left = 0) {
  const t = stripTemplate(layout, design);
  if (t) ctx.drawImage(await picture(t.src), left, 0, t.w, t.h);
}

// A photo filling a frame without stretching: cut to the frame's shape from its middle.
export function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const { sx, sy, sw, sh } = coverCrop(img.naturalWidth, img.naturalHeight, w / h);
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

// Only filters that are simple colour maths, so the saved photo matches the CSS preview.
// (Safari has no canvas filters, so the photo is filtered pixel by pixel.)
export type FilterOp = readonly ["grayscale" | "sepia" | "saturate" | "brightness" | "contrast", number];
export const FILTERS: { id: string; name: string; ops: FilterOp[] }[] = [
  { id: "normal", name: "Normal", ops: [] },
  { id: "bw", name: "B&W", ops: [["grayscale", 1], ["contrast", 1.1]] },
  { id: "vintage", name: "Vintage", ops: [["sepia", 0.6], ["contrast", 0.95], ["brightness", 1.05]] },
  { id: "soft", name: "Soft film", ops: [["saturate", 0.8], ["contrast", 0.9], ["brightness", 1.1]] },
  { id: "warm", name: "Warm", ops: [["sepia", 0.25], ["saturate", 1.35]] },
  { id: "pop", name: "Pop", ops: [["saturate", 1.6], ["contrast", 1.15]] },
  { id: "moody", name: "Moody", ops: [["saturate", 0.7], ["contrast", 1.2], ["brightness", 0.85]] },
];

export const cssFilter = (ops: FilterOp[]) => ops.map(([name, v]) => `${name}(${v})`).join(" ") || "none";

// The colour matrices from the CSS Filter Effects specification, applied in order.
export function applyFilter(data: Uint8ClampedArray, ops: FilterOp[]) {
  for (const [name, v] of ops) {
    const k = 1 - v;
    const scale = name === "brightness" || name === "contrast" ? v : 1;
    const shift = name === "contrast" ? 127.5 * k : 0;
    const m =
      name === "grayscale"
        ? [0.2126 + 0.7874 * k, 0.7152 - 0.7152 * k, 0.0722 - 0.0722 * k, 0.2126 - 0.2126 * k, 0.7152 + 0.2848 * k, 0.0722 - 0.0722 * k, 0.2126 - 0.2126 * k, 0.7152 - 0.7152 * k, 0.0722 + 0.9278 * k]
        : name === "sepia"
          ? [0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]
          : name === "saturate"
            ? [0.213 + 0.787 * v, 0.715 - 0.715 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 + 0.285 * v, 0.072 - 0.072 * v, 0.213 - 0.213 * v, 0.715 - 0.715 * v, 0.072 + 0.928 * v]
            : [scale, 0, 0, 0, scale, 0, 0, 0, scale];
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      data[i] = m[0] * r + m[1] * g + m[2] * b + shift;
      data[i + 1] = m[3] * r + m[4] * g + m[5] * b + shift;
      data[i + 2] = m[6] * r + m[7] * g + m[8] * b + shift;
    }
  }
}

// A sticker on a finished sheet: centre, width and turn, in sheet pixels and degrees.
export type Sticker = { id: string; src: string; x: number; y: number; w: number; rot: number };

// A design, plus the note the second person leaves in a take-turns strip.
export type Look = Design & { message?: string };

// A note on at most two lines; the second takes whatever is left and is squeezed to fit.
export function splitMessage(text: string, perLine: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  let first = words.shift()!;
  while (words.length && `${first} ${words[0]}`.length <= perLine) first += ` ${words.shift()}`;
  return words.length ? [first, words.join(" ")] : [first];
}

// Where a sheet sits on 4x6 paper: turned to suit its shape, shrunk if needed, never enlarged.
export function placeOnPaper(width: number, height: number) {
  const [pageW, pageH] = width > height ? [1800, 1200] : [1200, 1800];
  const scale = Math.min(1, pageW / width, pageH / height);
  const w = width * scale;
  const h = height * scale;
  return { pageW, pageH, x: (pageW - w) / 2, y: (pageH - h) / 2, w, h };
}

// A small heart or cherry pair centered on x, y.
export function drawMotif(ctx: CanvasRenderingContext2D, design: Design, x: number, y: number, size: number) {
  if (!design.motif) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.fillStyle = design.ink;
  ctx.strokeStyle = design.ink;
  ctx.beginPath();
  if (design.motif === "heart") {
    ctx.moveTo(0, 40);
    ctx.bezierCurveTo(-80, -10, -35, -65, 0, -22);
    ctx.bezierCurveTo(35, -65, 80, -10, 0, 40);
    ctx.fill();
  } else {
    ctx.lineWidth = 6;
    ctx.moveTo(-24, 14);
    ctx.quadraticCurveTo(-16, -22, 14, -40);
    ctx.quadraticCurveTo(14, -10, 26, 18);
    ctx.stroke();
    for (const [cx, cy] of [[-24, 28], [26, 32]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Paper, decorations and name for one strip; the photos are drawn on top.
// A template design only gets its paper colour here; drawTemplate adds the picture after the photos.
export function drawStrip(ctx: CanvasRenderingContext2D, design: Design, layout: Layout, left = 0) {
  const { w, h } = sheetFor(layout, design);
  ctx.fillStyle = design.paper;
  ctx.fillRect(left, 0, w, h);
  if (templateSrc(layout, design)) return;
  ctx.fillStyle = design.ink;
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("motio", left + w / 2, h - 55);
  // Down the side margins, and either side of the name.
  for (const y of [0.25, 0.47, 0.69]) {
    drawMotif(ctx, design, left + 20, h * y, 34);
    drawMotif(ctx, design, left + w - 20, h * y, 34);
  }
  for (const x of [130, w - 130]) drawMotif(ctx, design, left + x, h - 70, 70);
}

// The centered part of a camera picture that fills a frame of this shape without stretching.
export function coverCrop(width: number, height: number, ratio: number) {
  const w = Math.min(width, height * ratio);
  const h = w / ratio;
  return { sx: (width - w) / 2, sy: (height - h) / 2, sw: w, sh: h };
}

// Runs the filter over a finished picture and saves it as a JPEG.
function finish(canvas: HTMLCanvasElement, filter: FilterOp[]) {
  if (filter.length) {
    const ctx = canvas.getContext("2d")!;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    applyFilter(pixels.data, filter);
    ctx.putImageData(pixels, 0, 0);
  }
  return canvas.toDataURL("image/jpeg", 0.85);
}

// One photo from the camera, cut to the frame's shape. Mirrored by default so it matches the preview.
export function grab(video: HTMLVideoElement, ratio = 4 / 3, filter: FilterOp[] = [], mirror = true) {
  const width = 640;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round(width / ratio);
  const ctx = canvas.getContext("2d")!;
  const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight, ratio);
  if (mirror) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, canvas.height);
  return finish(canvas, filter);
}

export async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Reads a picture the person chose; it stays in their browser.
export async function readImage(file: File) {
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
  await loadImage(src); // rejects anything the browser cannot draw
  return src;
}

// Cuts any picture to the shape of a photo frame, so it is never stretched on a strip.
export async function cropToFrame(src: string, ratio = 4 / 3, filter: FilterOp[] = []) {
  const img = await loadImage(src);
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = Math.round(640 / ratio);
  const ctx = canvas.getContext("2d")!;
  const { sx, sy, sw, sh } = coverCrop(img.naturalWidth, img.naturalHeight, ratio);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return finish(canvas, filter);
}

// Photos from pictures the person chose instead of the camera: at most `max`, unreadable files skipped.
export async function readPhotos(files: File[], max: number, ratio: number, filter: FilterOp[] = []) {
  const photos: string[] = [];
  for (const file of files.slice(0, max)) {
    try {
      photos.push(await cropToFrame(await readImage(file), ratio, filter));
    } catch {
      // not a picture the browser can draw
    }
  }
  return photos;
}

// A faint guide where to cut.
function cutLine(ctx: CanvasRenderingContext2D, x: number, height: number) {
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, height);
  ctx.stroke();
}

// The note takes the place of the name at the foot of the last strip.
function drawMessage(ctx: CanvasRenderingContext2D, design: Look, base: Layout, left: number) {
  const layout = sheetFor(base, design);
  const top = Math.max(...layout.frames.map((f) => f.y + f.h)) + 4;
  ctx.fillStyle = design.paper;
  ctx.fillRect(left, top, layout.w, layout.h - top);
  ctx.fillStyle = design.ink;
  ctx.font = "bold 36px sans-serif";
  ctx.textAlign = "center";
  const lines = splitMessage(design.message!, Math.floor(layout.w / 20));
  lines.forEach((line, i) => ctx.fillText(line, left + layout.w / 2, (top + layout.h) / 2 + 12 + (i - (lines.length - 1) / 2) * 44, layout.w - 60));
}

// Draws one strip per column (each a list of photos) onto one uncut sheet, stickers on top.
export async function composeSheet(columns: string[][], design: Look, base: Layout, stickers: Sticker[] = []) {
  const layout = sheetFor(base, design);
  const canvas = document.createElement("canvas");
  canvas.width = columns.length * layout.w;
  canvas.height = layout.h;
  const ctx = canvas.getContext("2d")!;
  for (const [column, photos] of columns.entries()) {
    const images = await Promise.all(photos.map(loadImage));
    const left = column * layout.w;
    drawStrip(ctx, design, layout, left);
    layout.frames.forEach(({ x, y, w, h }, i) => drawCover(ctx, images[i], left + x, y, w, h));
    await drawTemplate(ctx, design, layout, left);
  }
  if (design.message?.trim()) drawMessage(ctx, design, layout, (columns.length - 1) * layout.w);
  for (const { src, x, y, w, rot } of stickers) {
    const img = await loadImage(src);
    const h = w * (img.naturalHeight / img.naturalWidth || 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((rot * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  for (let column = 1; column < columns.length; column++) cutLine(ctx, column * layout.w, layout.h);
  return canvas;
}

// The same sheet repeated left to right, for printing two narrow strips on one page.
export function sideBySide(sheet: HTMLCanvasElement, copies: number) {
  const canvas = document.createElement("canvas");
  canvas.width = sheet.width * copies;
  canvas.height = sheet.height;
  const ctx = canvas.getContext("2d")!;
  for (let i = 0; i < copies; i++) ctx.drawImage(sheet, i * sheet.width, 0);
  for (let i = 1; i < copies; i++) cutLine(ctx, i * sheet.width, sheet.height);
  return canvas;
}
