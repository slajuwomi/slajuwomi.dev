/**
 * Masonry placement for the slow and steady wall.
 *
 * CSS columns can't let one image span two columns, so the layout is
 * computed here from each image's aspect ratio. Every length is kept as
 * `a * columnWidth + k * gap`, so the page can turn it into a CSS calc()
 * against the real column width at any viewport, with no measuring.
 */

export type Length = { a: number; k: number };

export type Placement = { col: number; span: number; top: Length };

export type WallLayout = { items: Placement[]; height: Length };

export function layoutWall(
  items: readonly { ratio: number; wide: boolean }[],
  columns: number,
  /** Gap as a fraction of one column width, only used to compare heights. */
  gapRatio: number,
): WallLayout {
  const heights: Length[] = Array.from({ length: columns }, () => ({
    a: 0,
    k: 0,
  }));
  const value = (l: Length) => l.a + l.k * gapRatio;
  const max = (ls: Length[]) =>
    ls.reduce((best, l) => (value(l) > value(best) ? l : best));

  const placed = items.map(({ ratio, wide }) => {
    const span = wide ? Math.min(2, columns) : 1;
    let col = 0;
    let best = Infinity;
    for (let c = 0; c + span <= columns; c++) {
      const v = value(max(heights.slice(c, c + span)));
      if (v < best - 1e-9) {
        best = v;
        col = c;
      }
    }
    const floor = max(heights.slice(col, col + span));
    const empty = floor.a === 0 && floor.k === 0;
    const top = { a: floor.a, k: floor.k + (empty ? 0 : 1) };
    // Height of an image `span` columns wide: (span*w + (span-1)*gap) * ratio.
    const bottom = {
      a: top.a + span * ratio,
      k: top.k + (span - 1) * ratio,
    };
    for (let c = col; c < col + span; c++) heights[c] = bottom;
    return { col, span, top };
  });

  return { items: placed, height: max(heights) };
}
