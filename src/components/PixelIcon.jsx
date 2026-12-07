import { useMemo } from 'react';
import { iconPixels } from '../utils/pixelIcons.js';

/**
 * One of the original pixel-art icons. It is drawn as an SVG made of solid squares with hard edges,
 * so it stays crisp at any size (whole multiples of 16 pixels look best).
 */
export default function PixelIcon({ name }) {
  const rects = useMemo(() => {
    const pixels = iconPixels(name);
    const found = [];
    pixels.forEach((row, y) => {
      // Neighbouring pixels of one colour join into a single bar, which keeps the drawing light
      let x = 0;
      while (x < row.length) {
        const colour = row[x];
        if (!colour) {
          x += 1;
          continue;
        }
        let end = x;
        while (end + 1 < row.length && row[end + 1] === colour) end += 1;
        found.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x + 1} height={1} fill={colour} />);
        x = end + 1;
      }
    });
    return found;
  }, [name]);

  return (
    <svg className="pixel-icon" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {rects}
    </svg>
  );
}
