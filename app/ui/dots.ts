const LEVELS = 6;

// Fills a grid of round halftone dots. `size(col, row)` is each dot's size from 0 (none) to 1 (touching its neighbours).
// Dots are sorted into a few sizes and filled one size at a time, which is far cheaper than a fill per dot.
export function paintDots(ctx: CanvasRenderingContext2D, cols: number, rows: number, cell: number, size: (col: number, row: number) => number) {
  const paths = Array.from({ length: LEVELS }, () => new Path2D());
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const level = Math.round(Math.min(1, size(col, row)) * LEVELS);
      if (level < 1) continue;
      const radius = (level / LEVELS) * cell * 0.62;
      const x = (col + 0.5) * cell;
      const y = (row + 0.5) * cell;
      paths[level - 1].moveTo(x + radius, y);
      paths[level - 1].arc(x, y, radius, 0, 2 * Math.PI);
    }
  }
  for (const path of paths) ctx.fill(path);
}
