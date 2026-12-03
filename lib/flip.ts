import { drawMotif, loadImage, type Design } from "./sheet";

export const FLIP_FRAMES = 24;
export const FLIP_MS = 125;
// A4 at 300 dpi, two columns by six rows of flipbook pages.
export const SHEET_W = 2480;
export const SHEET_H = 3508;
export const CARD_W = 1180;
export const CARD_H = 564;

// Draws one flipbook page without its photo and returns where the photo goes.
export function drawCard(ctx: CanvasRenderingContext2D, design: Design, x: number, y: number, number: number) {
  ctx.fillStyle = design.paper;
  ctx.fillRect(x, y, CARD_W, CARD_H);
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, CARD_W, CARD_H);
  ctx.fillStyle = design.ink;
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("motio", x + 234, y + 80);
  ctx.fillText(String(number), x + 234, y + CARD_H - 40);
  for (const [dx, dy] of [[110, 190], [330, 290], [150, 400]]) drawMotif(ctx, design, x + dx, y + dy, 70);
  // The picture sits at the right edge (the edge you flip); the blank left side is for the staple.
  return { x: x + CARD_W - 712, y: y + 15, w: 712, h: 534 };
}

export async function flipSheets(frames: string[], design: Design) {
  const images = await Promise.all(frames.map(loadImage));
  const sheets: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;
  images.forEach((img, i) => {
    if (i % 12 === 0) {
      const canvas = document.createElement("canvas");
      canvas.width = SHEET_W;
      canvas.height = SHEET_H;
      sheets.push(canvas);
      ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, SHEET_W, SHEET_H);
    }
    const photo = drawCard(ctx, design, 60 + (i % 2) * CARD_W, 62 + Math.floor((i % 12) / 2) * CARD_H, i + 1);
    ctx.drawImage(img, photo.x, photo.y, photo.w, photo.h);
  });
  return sheets;
}
