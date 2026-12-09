/**
 * Dotted block logo on a 3px grid, the way K10k drew its own mark: a field of dim dots with
 * the letters picked out in bright ones. Themes decide whether it is visible.
 */
const ROWS = [
  ".............",
  ".#####.#####.",
  "...#.......#.",
  "...#.......#.",
  "...#.......#.",
  "...#...#...#.",
  "...#...#...#.",
  "...#....###..",
  ".............",
];

export function HeadstockMark() {
  const w = ROWS[0].length * 3;
  const h = ROWS.length * 3;
  return (
    <svg className="tj-mark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" shapeRendering="crispEdges">
      {ROWS.flatMap((row, y) =>
        [...row].map((cell, x) => (
          <rect key={`${x}-${y}`} x={x * 3} y={y * 3} width="2" height="2" className={cell === "#" ? "tj-mark-on" : "tj-mark-off"} />
        )),
      )}
    </svg>
  );
}
