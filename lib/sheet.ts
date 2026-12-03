// A photo strip is 2x6 inches at 300 dpi; two side by side make an uncut 4x6 print.
export const STRIP_W = 600;
export const STRIP_H = 1800;
export const SHOTS = 4;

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
export async function composeSheet(columns: string[][]) {
  const canvas = document.createElement("canvas");
  canvas.width = columns.length * STRIP_W;
  canvas.height = STRIP_H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#7a1331";
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  for (const [column, photos] of columns.entries()) {
    const images = await Promise.all(photos.map(loadImage));
    frameSlots(column).forEach(({ x, y, w, h }, i) => ctx.drawImage(images[i], x, y, w, h));
    ctx.fillText("motio", column * STRIP_W + STRIP_W / 2, STRIP_H - 55);
  }
  // A faint guide where to cut the strips apart.
  ctx.strokeStyle = "#ccc";
  ctx.setLineDash([12, 12]);
  for (let column = 1; column < columns.length; column++) {
    ctx.beginPath();
    ctx.moveTo(column * STRIP_W, 0);
    ctx.lineTo(column * STRIP_W, STRIP_H);
    ctx.stroke();
  }
  return canvas;
}
