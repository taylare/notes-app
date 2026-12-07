// Original pixel-art icons for lists, drawn in code on a 16 by 16 grid in the same chunky, outlined
// style as the critters. Each icon is built from a few simple shapes, then given an automatic outline.
const SIZE = 16;
const OUTLINE = '#6b5a80';
const INK = '#5a4a6a'; // eyes and small dark details

const PINK = '#ffb3cc';
const DEEP_PINK = '#ff8fb1';
const CHEEK = '#ff9ec1';
const YELLOW = '#ffd95e';
const SOFT_YELLOW = '#ffe27a';
const GREEN = '#9be3a1';
const DEEP_GREEN = '#5cbf7a';
const BLUE = '#8fd0ff';
const DEEP_BLUE = '#7aa8ff';
const RED = '#ff8a9a';
const CREAM = '#fff4e0';
const ORANGE = '#ffb36b';
const LILAC = '#c9b2ff';
const BROWN = '#c99a6e';
const WHITE = '#ffffff';

// ------------------------------------------------------------ drawing tools --
function makeGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
}

function plot(grid, x, y, colour) {
  if (x >= 0 && x < SIZE && y >= 0 && y < SIZE) grid[y][x] = colour;
}

/** Fills every pixel whose centre passes the test. Passing colour null erases. */
function fillWhere(grid, test, colour) {
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (test(x + 0.5, y + 0.5)) grid[y][x] = colour;
    }
  }
}

function blob(grid, centerX, centerY, radiusX, radiusY, colour) {
  fillWhere(grid, (x, y) => ((x - centerX) / radiusX) ** 2 + ((y - centerY) / radiusY) ** 2 <= 1, colour);
}

/** A rectangle from its top-left to its bottom-right pixel, both included. */
function rect(grid, left, top, right, bottom, colour) {
  fillWhere(grid, (x, y) => x >= left && x <= right + 1 && y >= top && y <= bottom + 1 && x < right + 1 && y < bottom + 1, colour);
}

function polygon(grid, points, colour) {
  fillWhere(grid, (x, y) => {
    let isInside = false;
    for (let index = 0, previous = points.length - 1; index < points.length; previous = index, index += 1) {
      const [x1, y1] = points[index];
      const [x2, y2] = points[previous];
      if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) isInside = !isInside;
    }
    return isInside;
  }, colour);
}

/** Every empty pixel touching a filled one becomes outline, which is what makes it read as sticker-like. */
function addOutline(grid) {
  const result = grid.map((row) => [...row]);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (grid[y][x]) continue;
      const touches = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => grid[y + dy]?.[x + dx]);
      if (touches) result[y][x] = OUTLINE;
    }
  }
  return result;
}

// -------------------------------------------------------------------- icons --
const DRAWINGS = {
  blossom(grid) {
    // Five round petals around a yellow middle
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = ((-90 + petal * 72) * Math.PI) / 180;
      blob(grid, 8 + Math.cos(angle) * 3.4, 8 + Math.sin(angle) * 3.4, 2.8, 2.8, PINK);
    }
    blob(grid, 8, 8, 1.7, 1.7, YELLOW);
    plot(grid, 7, 3, DEEP_PINK);
    plot(grid, 12, 6, DEEP_PINK);
    plot(grid, 3, 6, DEEP_PINK);
    plot(grid, 5, 12, DEEP_PINK);
    plot(grid, 10, 12, DEEP_PINK);
  },
  frog(grid) {
    blob(grid, 3.5, 13.2, 2, 1.2, GREEN);
    blob(grid, 12.5, 13.2, 2, 1.2, GREEN);
    blob(grid, 8, 10, 5.8, 4.2, GREEN);
    blob(grid, 4.7, 5.6, 2.6, 2.6, GREEN);
    blob(grid, 11.3, 5.6, 2.6, 2.6, GREEN);
    blob(grid, 8, 11.6, 3.3, 1.9, '#e6ffd9');
    blob(grid, 4.7, 5.6, 1.7, 1.7, WHITE);
    blob(grid, 11.3, 5.6, 1.7, 1.7, WHITE);
    plot(grid, 4, 6, INK);
    plot(grid, 11, 6, INK);
    plot(grid, 4, 5, INK);
    plot(grid, 11, 5, INK);
    [[6, 9], [7, 10], [8, 10], [9, 10], [10, 9]].forEach(([x, y]) => plot(grid, x, y, INK));
    plot(grid, 3, 9, CHEEK);
    plot(grid, 12, 9, CHEEK);
  },
  bee(grid) {
    blob(grid, 7, 4.2, 2.2, 2.6, '#d6edff');
    blob(grid, 11, 4.2, 2.2, 2.6, '#d6edff');
    plot(grid, 3, 4, INK);
    plot(grid, 4, 5, INK);
    blob(grid, 8, 9.5, 5.6, 4, YELLOW);
    // Dark stripes, only where the body is
    [7, 8, 11, 12].forEach((x) => {
      for (let y = 5; y < 15; y += 1) if (grid[y][x] === YELLOW) grid[y][x] = INK;
    });
    plot(grid, 14, 10, INK);
    plot(grid, 4, 9, INK);
    plot(grid, 3, 11, CHEEK);
  },
  mushroom(grid) {
    blob(grid, 8, 9, 6.4, 6.4, RED);
    fillWhere(grid, (x, y) => y >= 9, null);
    rect(grid, 6, 9, 9, 13, CREAM);
    plot(grid, 6, 13, null);
    plot(grid, 9, 13, null);
    blob(grid, 5, 6, 1.5, 1.3, WHITE);
    blob(grid, 10.6, 5, 1.7, 1.5, WHITE);
    blob(grid, 8.5, 8, 1, 0.8, WHITE);
    plot(grid, 6, 11, INK);
    plot(grid, 9, 11, INK);
  },
  heart(grid) {
    blob(grid, 5.4, 5.8, 3.5, 3.3, DEEP_PINK);
    blob(grid, 10.6, 5.8, 3.5, 3.3, DEEP_PINK);
    polygon(grid, [[2.1, 7], [13.9, 7], [8, 14]], DEEP_PINK);
    plot(grid, 4, 4, '#ffd0dc');
    plot(grid, 4, 5, '#ffd0dc');
    plot(grid, 5, 4, '#ffd0dc');
  },
  star(grid) {
    const points = [];
    for (let index = 0; index < 10; index += 1) {
      const radius = index % 2 === 0 ? 6.6 : 3;
      const angle = ((-90 + index * 36) * Math.PI) / 180;
      points.push([8 + Math.cos(angle) * radius, 8.6 + Math.sin(angle) * radius]);
    }
    polygon(grid, points, YELLOW);
    plot(grid, 6, 8, INK);
    plot(grid, 9, 8, INK);
    plot(grid, 5, 9, CHEEK);
    plot(grid, 10, 9, CHEEK);
  },
  house(grid) {
    rect(grid, 10, 2, 11, 5, BROWN);
    rect(grid, 3, 8, 12, 13, CREAM);
    polygon(grid, [[1.2, 8.4], [8, 2], [14.8, 8.4]], RED);
    rect(grid, 7, 10, 8, 13, BROWN);
    rect(grid, 4, 9, 5, 10, BLUE);
    rect(grid, 10, 9, 11, 10, BLUE);
  },
  cart(grid) {
    polygon(grid, [[3, 5], [14, 5], [12.6, 10.2], [5, 10.2]], BLUE);
    [7, 10].forEach((x) => {
      for (let y = 6; y < 10; y += 1) plot(grid, x, y, '#d6eeff');
    });
    [[1, 2], [2, 2], [2, 3], [3, 4]].forEach(([x, y]) => plot(grid, x, y, '#b79ccf'));
    blob(grid, 6.2, 12.6, 1.4, 1.4, INK);
    blob(grid, 11.6, 12.6, 1.4, 1.4, INK);
  },
  gift(grid) {
    rect(grid, 2, 7, 13, 13, CHEEK);
    rect(grid, 1, 5, 14, 7, DEEP_PINK);
    rect(grid, 7, 5, 8, 13, SOFT_YELLOW);
    blob(grid, 5.2, 3.6, 2.3, 1.8, SOFT_YELLOW);
    blob(grid, 10.8, 3.6, 2.3, 1.8, SOFT_YELLOW);
    rect(grid, 7, 3, 8, 4, ORANGE);
  },
  cake(grid) {
    rect(grid, 2, 9, 13, 13, CREAM);
    rect(grid, 2, 7, 13, 9, CHEEK);
    [3, 6, 9, 12].forEach((x) => plot(grid, x, 10, CHEEK));
    rect(grid, 7, 4, 8, 6, BLUE);
    blob(grid, 8, 2.6, 1, 1.3, '#ffc24d');
    plot(grid, 4, 8, WHITE);
    plot(grid, 10, 8, WHITE);
  },
  book(grid) {
    rect(grid, 5, 12, 13, 13, CREAM);
    rect(grid, 3, 2, 12, 12, LILAC);
    rect(grid, 3, 2, 4, 12, '#a68cf0');
    rect(grid, 6, 5, 10, 5, WHITE);
    rect(grid, 6, 7, 9, 7, WHITE);
    rect(grid, 10, 9, 11, 12, RED);
  },
  music(grid) {
    blob(grid, 5, 11.6, 2.7, 2.2, DEEP_BLUE);
    blob(grid, 11, 10.4, 2.7, 2.2, DEEP_BLUE);
    rect(grid, 6, 3, 7, 11, DEEP_BLUE);
    rect(grid, 12, 2, 13, 10, DEEP_BLUE);
    polygon(grid, [[6, 3], [14, 1.6], [14, 4.4], [6, 5.8]], DEEP_BLUE);
    plot(grid, 4, 11, WHITE);
    plot(grid, 10, 10, WHITE);
  },
  bulb(grid) {
    blob(grid, 8, 6.6, 4.8, 4.8, SOFT_YELLOW);
    polygon(grid, [[5.4, 9.6], [10.6, 9.6], [9.6, 12], [6.4, 12]], SOFT_YELLOW);
    rect(grid, 6, 12, 9, 13, '#c4b5d6');
    rect(grid, 7, 14, 8, 14, '#c4b5d6');
    plot(grid, 6, 5, WHITE);
    plot(grid, 6, 6, WHITE);
    plot(grid, 6, 8, INK);
    plot(grid, 9, 8, INK);
  },
  rainbow(grid) {
    const distance = (x, y) => Math.hypot(x - 8, y - 12);
    fillWhere(grid, (x, y) => y <= 12 && distance(x, y) <= 6.9, RED);
    fillWhere(grid, (x, y) => y <= 12 && distance(x, y) <= 5.5, YELLOW);
    fillWhere(grid, (x, y) => y <= 12 && distance(x, y) <= 4.1, BLUE);
    fillWhere(grid, (x, y) => distance(x, y) <= 2.7, null);
    blob(grid, 3.4, 12.2, 2.6, 1.8, WHITE);
    blob(grid, 12.6, 12.2, 2.6, 1.8, WHITE);
  },
  china(grid) {
    polygon(grid, [[2.5, 7.5], [3, 2], [7, 5]], ORANGE);
    polygon(grid, [[13.5, 7.5], [13, 2], [9, 5]], ORANGE);
    blob(grid, 8, 9, 6, 5, ORANGE);
    blob(grid, 8, 11.6, 2.4, 1.5, CREAM);
    plot(grid, 8, 5, '#e07a2c');
    plot(grid, 7, 6, '#e07a2c');
    plot(grid, 9, 6, '#e07a2c');
    plot(grid, 5, 8, INK);
    plot(grid, 5, 9, INK);
    plot(grid, 10, 8, INK);
    plot(grid, 10, 9, INK);
    plot(grid, 7, 11, '#ff7a9c');
    plot(grid, 8, 11, '#ff7a9c');
  },
  sylvie(grid) {
    // Grey tabby with a peach blaze, one peach cheek patch and a white chin
    polygon(grid, [[2.5, 7.5], [3, 2], [7, 5]], '#b4b8c8');
    polygon(grid, [[13.5, 7.5], [13, 2], [9, 5]], '#b4b8c8');
    blob(grid, 8, 9, 6, 5, '#b4b8c8');
    blob(grid, 8, 11.8, 2.6, 1.6, WHITE);
    blob(grid, 4.8, 10, 1.9, 1.7, '#ffcfa8');
    rect(grid, 7, 4, 8, 7, '#ffcfa8');
    plot(grid, 4, 4, PINK);
    plot(grid, 12, 4, PINK);
    plot(grid, 6, 5, '#8a8fa3');
    plot(grid, 10, 5, '#8a8fa3');
    [[5, 8], [5, 9], [10, 8], [10, 9]].forEach(([x, y]) => plot(grid, x, y, '#3f8f6a'));
    plot(grid, 7, 11, '#ff7a9c');
    plot(grid, 8, 11, '#ff7a9c');
  },
  paw(grid) {
    blob(grid, 8, 10.6, 4.2, 3.4, PINK);
    blob(grid, 3.4, 7, 1.6, 2, PINK);
    blob(grid, 6.2, 4.2, 1.7, 2.1, PINK);
    blob(grid, 9.8, 4.2, 1.7, 2.1, PINK);
    blob(grid, 12.6, 7, 1.6, 2, PINK);
    plot(grid, 6, 9, WHITE);
    plot(grid, 6, 10, WHITE);
  },
  coin(grid) {
    blob(grid, 8, 8, 6.2, 6.2, YELLOW);
    blob(grid, 8, 8, 4, 4, SOFT_YELLOW);
    rect(grid, 7, 5, 8, 10, '#e89a1c');
    plot(grid, 4, 5, WHITE);
    plot(grid, 5, 4, WHITE);
  },
  moon(grid) {
    blob(grid, 8, 8, 6.2, 6.2, SOFT_YELLOW);
    blob(grid, 11.8, 6, 5.4, 5.4, null);
    plot(grid, 4, 9, INK);
    plot(grid, 5, 10, INK);
    [[12, 10], [11, 10], [13, 10], [12, 9], [12, 11]].forEach(([x, y]) => plot(grid, x, y, SOFT_YELLOW));
  },
  leaf(grid) {
    const angle = (-45 * Math.PI) / 180;
    fillWhere(grid, (x, y) => {
      const across = (x - 8) * Math.cos(angle) + (y - 8) * Math.sin(angle);
      const along = -(x - 8) * Math.sin(angle) + (y - 8) * Math.cos(angle);
      return (across / 6.8) ** 2 + (along / 3.6) ** 2 <= 1;
    }, GREEN);
    for (let step = 0; step < 9; step += 1) plot(grid, 3 + step, 12 - step, DEEP_GREEN);
    plot(grid, 2, 13, DEEP_GREEN);
    plot(grid, 1, 14, OUTLINE);
  },
};

/** The names a list can pick from, in the order shown in the picker. */
export const ICON_NAMES = Object.keys(DRAWINGS);

const cache = new Map();

/** The finished icon as rows of colours (null where clear), drawn once and remembered. */
export function iconPixels(name) {
  if (!cache.has(name)) {
    const grid = makeGrid();
    (DRAWINGS[name] ?? DRAWINGS.blossom)(grid);
    cache.set(name, addOutline(grid));
  }
  return cache.get(name);
}
