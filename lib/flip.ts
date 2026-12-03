import { loadImage } from "./sheet";

export const FLIP_FRAMES = 24;
export const FLIP_MS = 125;
// A4 at 300 dpi, two columns by six rows of flipbook pages.
export const SHEET_W = 2480;
export const SHEET_H = 3508;
const CARD_W = 1180;
const CARD_H = 564;

export async function flipSheets(frames: string[]) {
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
      ctx.strokeStyle = "#999";
      ctx.font = "bold 44px sans-serif";
    }
    const x = 60 + (i % 2) * CARD_W;
    const y = 62 + Math.floor((i % 12) / 2) * CARD_H;
    ctx.strokeRect(x, y, CARD_W, CARD_H);
    // Picture at the right edge (the edge you flip); the blank left side is for the staple.
    ctx.drawImage(img, x + CARD_W - 712, y + 15, 712, 534);
    ctx.fillStyle = "#7a1331";
    ctx.fillText("motio", x + 220, y + 80);
    ctx.fillText(String(i + 1), x + 220, y + CARD_H - 40);
  });
  return sheets;
}
