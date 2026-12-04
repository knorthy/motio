// Meme-style poses to copy, drawn here so no one else's pictures are used. 4:3, like a photo frame.
const WINE = "#7a1331";
const DARK = "#4a0d1f";
const SKIN = "#ffd9c2";

const line = (d: string, width = 6) => `<path d="${d}" fill="none" stroke="${DARK}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x: number, y: number, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${DARK}"/>`;
const eye = (x: number, look = 0) => `<circle cx="${x}" cy="132" r="14" fill="#fff" stroke="${DARK}" stroke-width="3"/>${dot(x + look, 132)}`;
const palm = (x: number, y: number, r = 26) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${SKIN}" stroke="${WINE}" stroke-width="4"/>`;
// A finger from (x, y) pointing up, leaning by `turn` degrees.
const finger = (x: number, y: number, turn = 0, length = 52) =>
  `<rect x="${x - 9}" y="${y - length}" width="18" height="${length + 6}" rx="9" fill="${SKIN}" stroke="${WINE}" stroke-width="4" transform="rotate(${turn} ${x} ${y})"/>`;

const pose = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="#f6dde3"/>` +
      `<path d="M80 300c8-62 58-84 120-84s112 22 120 84z" fill="${WINE}"/><circle cx="200" cy="130" r="96" fill="${DARK}"/>` +
      `<circle cx="200" cy="144" r="76" fill="${SKIN}"/><path d="M122 130c4-86 152-86 156 0-26-4-52-18-66-40-18 24-52 38-90 40z" fill="${DARK}"/>${body}</svg>`,
  )}`;

export const POSE_COUNT = 4;

// Four different pose numbers, or null. `value` comes from a link or the server.
export function poseIds(value: unknown): number[] | null {
  const ids = typeof value === "string" ? value.split(".").map(Number) : value;
  const ok = Array.isArray(ids) && ids.length === POSE_COUNT && new Set(ids).size === POSE_COUNT && ids.every((i) => Number.isInteger(i) && i >= 0 && i < POSES.length);
  return ok ? (ids as number[]) : null;
}

export const posesAt = (ids: number[]) => ids.map((i) => POSES[i].src);

export const POSES = [
  {
    name: "Shocked",
    src: pose(`${eye(172)}${eye(228)}<ellipse cx="200" cy="184" rx="15" ry="22" fill="${DARK}"/>${finger(128, 176, -8)}${palm(130, 186)}${finger(272, 176, 8)}${palm(270, 186)}`),
  },
  {
    name: "Hmm…",
    src: pose(
      `${line("M158 112q14-14 28-4M214 116h28")}${dot(172, 134)}${dot(228, 134)}${line("M184 186q18-8 34 2")}${palm(214, 232)}${finger(196, 226, -14, 40)}` +
        `<text x="332" y="80" font-family="sans-serif" font-weight="bold" font-size="64" fill="${WINE}">?</text>`,
    ),
  },
  {
    name: "Facepalm",
    src: pose(`${line("M182 190h36")}${finger(168, 142, -10, 66)}${finger(190, 136, -3, 74)}${finger(212, 136, 3, 72)}${finger(232, 142, 10, 60)}${palm(200, 156, 40)}`),
  },
  { name: "Side eye", src: pose(`${line("M156 112l32 6M212 118l32-6")}${eye(172, 7)}${eye(228, 7)}${line("M184 186h32")}`) },
  {
    name: "Peace out",
    src: pose(`${dot(172, 134)}${line("M214 134q14-12 28 0")}${line("M174 176q26 26 52 0")}${finger(262, 150, -12, 62)}${finger(286, 150, 12, 62)}${palm(274, 168)}`),
  },
  {
    name: "Crying, but fine",
    src: pose(
      `${line("M158 130q14-12 28 0M214 130q14-12 28 0")}<path d="M166 142q-10 28 0 52 12-24 0-52zM234 142q-10 28 0 52 12-24 0-52z" fill="#6fa8dc"/>` +
        `${line("M180 186q10-10 20 0t20 0")}${finger(308, 208, 0, 56)}${palm(316, 224, 32)}`,
    ),
  },
  {
    name: "Heart hands",
    src: pose(
      `${line("M158 134q14-16 28 0M214 134q14-16 28 0")}${line("M178 172q22 22 44 0")}` +
        `<path d="M200 286c-52-30-66-62-48-80 14-14 36-10 48 8 12-18 34-22 48-8 18 18 4 50-48 80z" fill="#c0264b" stroke="${SKIN}" stroke-width="14"/>${palm(142, 252, 22)}${palm(258, 252, 22)}`,
    ),
  },
  {
    name: "Mind blown",
    src: pose(
      `${eye(172)}${eye(228)}<circle cx="200" cy="186" r="14" fill="${DARK}"/>` +
        `<path d="M200 4l10 30 28-18-8 32 34 2-30 18M200 4l-10 30-28-18 8 32-34 2 30 18" fill="none" stroke="#c0264b" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/>` +
        `${finger(112, 108, -30)}${palm(104, 118)}${finger(288, 108, 30)}${palm(296, 118)}`,
    ),
  },
];
