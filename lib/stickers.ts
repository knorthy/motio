// The built-in stickers, drawn as SVG so they stay sharp in print and need no image files.
const svg = (body: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100">${body}</svg>`)}`;

const WINE = "#0b2a8f";
const PINK = "#a9b6dc";
const heart = "M50 85C10 58 8 36 18 24c10-11 26-8 32 6 6-14 22-17 32-6 10 12 8 34-32 61z";

const SHAPES: [string, string][] = [
  ["Heart", `<path d="${heart}" fill="#1e3fb5" stroke="#fff" stroke-width="5"/>`],
  ["Pink heart", `<path d="${heart}" fill="${PINK}" stroke="${WINE}" stroke-width="4"/>`],
  ["Star", `<path d="M50 8l12 27 30 3-22 20 6 30-26-15-26 15 6-30L8 38l30-3z" fill="#c9cfdc" stroke="${WINE}" stroke-width="4" stroke-linejoin="round"/>`],
  ["Sparkles", `<path d="M40 14c4 22 10 28 32 32-22 4-28 10-32 32-4-22-10-28-32-32 22-4 28-10 32-32zM76 58c2 11 5 14 16 16-11 2-14 5-16 16-2-11-5-14-16-16 11-2 14-5 16-16z" fill="#c9cfdc"/>`],
  ["Flower", `<g fill="${PINK}" stroke="${WINE}" stroke-width="3"><circle cx="50" cy="24" r="17"/><circle cx="75" cy="42" r="17"/><circle cx="65" cy="72" r="17"/><circle cx="35" cy="72" r="17"/><circle cx="25" cy="42" r="17"/></g><circle cx="50" cy="51" r="13" fill="#c9cfdc" stroke="${WINE}" stroke-width="3"/>`],
  ["Cherries", `<path d="M30 64C34 38 48 22 64 12c0 22 4 38 10 52" fill="none" stroke="#6b7280" stroke-width="5" stroke-linecap="round"/><path d="M64 12c10-6 22-4 28 4-10 8-20 6-28-4z" fill="#6b7280"/><g fill="#1a3aa8"><circle cx="29" cy="74" r="18"/><circle cx="73" cy="74" r="18"/></g><g fill="#fff"><circle cx="23" cy="68" r="4"/><circle cx="67" cy="68" r="4"/></g>`],
  ["Bow", `<path d="M50 44C30 20 8 20 10 42s24 20 40 8c16 12 38 14 40-8s-20-22-40 2zM46 52L28 86l14-4 8 10 4-38zM54 52l18 34-14-4-8 10-4-38z" fill="#1e3fb5" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="48" r="9" fill="${WINE}"/>`],
  ["Smiley", `<circle cx="50" cy="50" r="42" fill="#c9cfdc" stroke="${WINE}" stroke-width="4"/><g fill="${WINE}"><circle cx="36" cy="42" r="5"/><circle cx="64" cy="42" r="5"/></g><path d="M31 60q19 20 38 0" fill="none" stroke="${WINE}" stroke-width="5" stroke-linecap="round"/>`],
  ["Love note", `<path d="M10 14h80v56H46L26 90V70H10z" fill="#fff" stroke="${WINE}" stroke-width="4" stroke-linejoin="round"/><text x="50" y="52" font-family="sans-serif" font-weight="bold" font-size="28" text-anchor="middle" fill="${WINE}">love</text>`],
  ["Crown", `<path d="M12 76l-4-50 24 20 18-30 18 30 24-20-4 50z" fill="#c9cfdc" stroke="${WINE}" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="60" r="7" fill="#1e3fb5"/>`],
];

const LETTERS: [string, string][] = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => [
  `Letter ${letter}`,
  `<circle cx="50" cy="50" r="44" fill="#fff" stroke="${WINE}" stroke-width="6"/><text x="50" y="69" font-family="sans-serif" font-weight="bold" font-size="54" text-anchor="middle" fill="${WINE}">${letter}</text>`,
]);

export const PALETTE = [...SHAPES, ...LETTERS].map(([name, body]) => ({ name, src: svg(body) }));
