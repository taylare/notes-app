import { useMemo } from 'react';
import { buildCritter, CANVAS } from './sprites.js';
import JellySprite from './JellySprite.jsx';

/**
 * Turns one layer into crisp SVG rectangles. Horizontal runs of the same colour
 * are merged into one rect to keep the DOM small.
 */
function layerToRects(layer) {
  const rects = [];

  layer.forEach((row, rowIndex) => {
    let column = 0;
    while (column < row.length) {
      const color = row[column];
      if (!color) {
        column += 1;
        continue;
      }

      let runEnd = column;
      while (runEnd + 1 < row.length && row[runEnd + 1] === color) {
        runEnd += 1;
      }

      rects.push(
        <rect key={`${rowIndex}-${column}`} x={column} y={rowIndex} width={runEnd - column + 1} height={1} fill={color} />,
      );
      column = runEnd + 1;
    }
  });

  return rects;
}

/**
 * Draws a critter. The feet and upper body are separate groups, so the stylesheet
 * can animate them by whole pixels like sprite frames.
 */
export default function PixelSprite({ creature, colorway, eyes, accessories = [], tint, label }) {
  // Sprites are drawn like the one in Jelly Jump. Hooks must run in the same order every render, so the
  // pixel drawing below lives in its own component and only cats use it.
  if (creature === 'sprite') {
    return <JellySprite colorway={colorway} eyes={eyes} accessories={accessories} tint={tint} label={label} />;
  }
  return <PixelCritter creature={creature} colorway={colorway} eyes={eyes} accessories={accessories} tint={tint} label={label} />;
}

function PixelCritter({ creature, colorway, eyes, accessories = [], tint, label }) {
  const accessoriesKey = accessories.join(',');

  const groups = useMemo(() => {
    const { upper, footLeft, footRight, propellerWide, propellerNarrow } = buildCritter({ creature, colorway, eyes, accessories, tint });
    return {
      upper: layerToRects(upper),
      footLeft: layerToRects(footLeft),
      footRight: layerToRects(footRight),
      // Only sprites wearing a propeller hat have blades
      propellerWide: propellerWide ? layerToRects(propellerWide) : [],
      propellerNarrow: propellerNarrow ? layerToRects(propellerNarrow) : [],
    };
    // accessoriesKey stands in for the accessories array so identity changes do not rebuild
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creature, colorway, eyes, accessoriesKey, tint]);

  const { width, height } = CANVAS[creature === 'sprite' ? 'sprite' : 'animal'];

  return (
    <svg className="pixel-sprite" viewBox={`0 0 ${width} ${height}`} shapeRendering="crispEdges" role="img" aria-label={label}>
      <g className="art-foot-left">{groups.footLeft}</g>
      <g className="art-foot-right">{groups.footRight}</g>
      <g className="art-upper">
        {groups.upper}
        <g className="art-prop-wide">{groups.propellerWide}</g>
        <g className="art-prop-narrow">{groups.propellerNarrow}</g>
      </g>
    </svg>
  );
}
