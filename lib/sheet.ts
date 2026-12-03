// A photo strip is 2x6 inches at 300 dpi; two side by side make an uncut 4x6 print.
export const STRIP_W = 600;
export const STRIP_H = 1800;
export const SHOTS = 4;

export const DESIGNS = [
  { id: "classic", name: "Classic", paper: "#ffffff", ink: "#7a1331", motif: "" },
  { id: "burgundy", name: "Burgundy", paper: "#7a1331", ink: "#ffffff", motif: "" },
  { id: "hearts", name: "Hearts", paper: "#f6dde3", ink: "#7a1331", motif: "heart" },
  { id: "cherry", name: "Cherry", paper: "#ffffff", ink: "#7a1331", motif: "cherry" },
] as const;
export type Design = (typeof DESIGNS)[number];

// The id can come from a shared link, so anything unknown falls back to the first design.
export const findDesign = (id: string | null) => DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];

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
export function drawStrip(ctx: CanvasRenderingContext2D, design: Design, column: number) {
  const left = column * STRIP_W;
  ctx.fillStyle = design.paper;
  ctx.fillRect(left, 0, STRIP_W, STRIP_H);
  ctx.fillStyle = design.ink;
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("motio", left + STRIP_W / 2, STRIP_H - 55);
  // Down the side margins between frames, and either side of the name.
  for (const y of [440, 850, 1260]) {
    drawMotif(ctx, design, left + 20, y, 34);
    drawMotif(ctx, design, left + STRIP_W - 20, y, 34);
  }
  for (const x of [130, STRIP_W - 130]) drawMotif(ctx, design, left + x, STRIP_H - 70, 70);
}

export function frameSlots(column = 0) {
  return Array.from({ length: SHOTS }, (_, i) => ({ x: column * STRIP_W + 40, y: 40 + i * 410, w: 520, h: 390 }));
}

// The centered part of a camera picture that fills a 4:3 frame without stretching.
export function coverCrop(width: number, height: number, ratio = 4 / 3) {
  const w = Math.min(width, height * ratio);
  const h = w / ratio;
  return { sx: (width - w) / 2, sy: (height - h) / 2, sw: w, sh: h };
}

// One 4:3 photo from the camera, mirrored so it matches the preview.
export function grab(video: HTMLVideoElement, width = 640) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = (width * 3) / 4;
  const ctx = canvas.getContext("2d")!;
  const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight);
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

export async function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

// Draws one strip per column (each a list of 4 photos) onto one uncut sheet.
export async function composeSheet(columns: string[][], design: Design) {
  const canvas = document.createElement("canvas");
  canvas.width = columns.length * STRIP_W;
  canvas.height = STRIP_H;
  const ctx = canvas.getContext("2d")!;
  for (const [column, photos] of columns.entries()) {
    const images = await Promise.all(photos.map(loadImage));
    drawStrip(ctx, design, column);
    frameSlots(column).forEach(({ x, y, w, h }, i) => ctx.drawImage(images[i], x, y, w, h));
  }
  // A faint guide where to cut the strips apart.
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 12]);
  for (let column = 1; column < columns.length; column++) {
    ctx.beginPath();
    ctx.moveTo(column * STRIP_W, 0);
    ctx.lineTo(column * STRIP_W, STRIP_H);
    ctx.stroke();
  }
  return canvas;
}
