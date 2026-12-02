export const SHOTS = 4;
export const WIDTH = 600;
const PAD = 24;
const FOOTER = 72;

// Where each shot goes on the strip, keeping the camera's own aspect ratio.
export function stripLayout(videoWidth: number, videoHeight: number) {
  const w = WIDTH - PAD * 2;
  const h = Math.round((w * videoHeight) / videoWidth);
  return {
    height: PAD + SHOTS * (h + PAD) + FOOTER,
    slots: Array.from({ length: SHOTS }, (_, i) => ({ x: PAD, y: PAD + i * (h + PAD), w, h })),
  };
}
