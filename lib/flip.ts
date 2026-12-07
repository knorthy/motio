import { drawCover, drawMotif, loadImage, picture, type Design } from "./sheet";
import { TEMPLATES } from "./templates";

export const FLIP_FRAMES = 24;
export const FLIP_MS = 125;
// A4 at 300 dpi, two columns by six rows of flipbook pages.
export const SHEET_W = 2480;
export const SHEET_H = 3508;
export const CARD_W = 1180;
export const CARD_H = 564;

// The picture template for a design's flipbook pages, if it has one.
export const flipTemplate = (design: Design) => (design.template ? TEMPLATES[design.template]?.flip : undefined);

// The shape flipbook photos are taken in, width / height: the template's hole, or 4:3.
export const flipRatio = (design: Design) => {
  const photo = flipTemplate(design)?.photo;
  return photo ? photo.w / photo.h : 4 / 3;
};

// Draws one flipbook page without its photo and returns where the photo goes.
// A template page is only paper here; drawCardTop adds the picture and page number once the photo is in.
export function drawCard(ctx: CanvasRenderingContext2D, design: Design, x: number, y: number, number: number) {
  ctx.fillStyle = design.paper;
  ctx.fillRect(x, y, CARD_W, CARD_H);
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, CARD_W, CARD_H);
  const template = flipTemplate(design);
  if (template) return { x: x + template.photo.x, y: y + template.photo.y, w: template.photo.w, h: template.photo.h };
  ctx.fillStyle = design.ink;
  ctx.font = "bold 44px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("motio", x + 234, y + 80);
  ctx.fillText(String(number), x + 234, y + CARD_H - 40);
  for (const [dx, dy] of [[110, 190], [330, 290], [150, 400]]) drawMotif(ctx, design, x + dx, y + dy, 70);
  // The picture sits at the right edge (the edge you flip); the blank left side is for the staple.
  return { x: x + CARD_W - 712, y: y + 15, w: 712, h: 534 };
}

// The template picture over a page whose photo is in place, then the page number. Nothing for drawn designs.
export async function drawCardTop(ctx: CanvasRenderingContext2D, design: Design, x: number, y: number, number: number) {
  const template = flipTemplate(design);
  if (!template) return;
  ctx.drawImage(await picture(template.src), x, y, CARD_W, CARD_H);
  ctx.strokeStyle = "#999";
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, CARD_W, CARD_H); // the cutting line
  if (number > 0) {
    ctx.fillStyle = template.number.color;
    ctx.font = template.number.font;
    ctx.textAlign = "center";
    ctx.fillText(String(number), x + template.number.x, y + template.number.y);
  }
}

export async function flipSheets(frames: string[], design: Design) {
  const images = await Promise.all(frames.map(loadImage));
  const sheets: HTMLCanvasElement[] = [];
  let ctx!: CanvasRenderingContext2D;
  for (const [i, img] of images.entries()) {
    if (i % 12 === 0) {
      const canvas = document.createElement("canvas");
      canvas.width = SHEET_W;
      canvas.height = SHEET_H;
      sheets.push(canvas);
      ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, SHEET_W, SHEET_H);
    }
    const [x, y] = [60 + (i % 2) * CARD_W, 62 + Math.floor((i % 12) / 2) * CARD_H];
    const photo = drawCard(ctx, design, x, y, i + 1);
    drawCover(ctx, img, photo.x, photo.y, photo.w, photo.h);
    await drawCardTop(ctx, design, x, y, i + 1);
  }
  return sheets;
}
