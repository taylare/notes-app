// The pixel art. Everything is painted onto a grid from rounded shapes, then given a clean
// outline and soft shading, so the critters read as chunky little characters instead of noise.
//
// Each drawing has separate layers (the upper body and each foot), so animation can move
// them by whole pixels like real sprite frames while the feet stay planted.

export const PIXEL_SCALE = 2; // screen pixels per art pixel. Whole numbers keep every pixel the same size.

// Both have the same proportions, so the stage can place them the same way
export const CANVAS = {
  animal: { width: 32, height: 44 },
  sprite: { width: 24, height: 33 },
};

const INK = '#4a3b5c';
const WHITE = '#ffffff';

// ------------------------------------------------------------------ colours --
function hexToChannels(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

/** Blends two colours. amount 0 is all the first, 1 is all the second. */
export function mix(first, second, amount) {
  const target = hexToChannels(second);
  const channels = hexToChannels(first).map((channel, index) =>
    Math.round(channel + (target[index] - channel) * amount),
  );
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/** A base colour with a highlight, a shadow and a dark outline in the same family. */
function shadesOf(base, outline = mix(base, INK, 0.72)) {
  return { base, light: mix(base, WHITE, 0.42), shadow: mix(base, INK, 0.2), outline };
}

const CATS = {
  // Sylvie: grey tabby with a peach blaze, a peach cheek patch, a white chin and white socks
  sylvie: {
    fur: shadesOf('#b4b9ca'),
    stripe: '#868ba4',
    belly: '#fbf8ff',
    muzzle: '#ffffff',
    socks: '#fbf8ff',
    earInner: '#ffc4d4',
    cheek: '#ffa9c0',
    blaze: '#ffcfae',
  },
  // China: warm ginger tabby with an "M" on the forehead, a white muzzle and chest
  china: {
    fur: shadesOf('#ffb676', '#8f5636'),
    stripe: '#ec8a4a',
    belly: '#fff6ea',
    muzzle: '#fff6ea',
    socks: null,
    earInner: '#ffd2b8',
    cheek: '#ff9f9f',
    blaze: null,
  },
};

export const SPRITES = {
  spriteSun: { body: '#ffd84d', cheek: '#ff9ec1' },
  spriteMint: { body: '#8fe3b8', cheek: '#ff9ec1' },
  spriteBlue: { body: '#7cc4ff', cheek: '#ff9ec1' },
  spriteCoral: { body: '#ff9d8a', cheek: '#ff6f8f' },
  spritePink: { body: '#ffa9cf', cheek: '#ff6f9f' },
  spritePeach: { body: '#ffc093', cheek: '#ff8f9f' },
  spriteAqua: { body: '#8fe8e6', cheek: '#ff9ec1' },
  // Added for Reminders only: the Weather app does not use lilac, but lists use it
  spriteLilac: { body: '#c4a7ff', cheek: '#ff9ec1' },
};

export const UMBRELLA_TINTS = {
  sky: '#a9d8ff',
  pink: '#ffb7d5',
  mint: '#b5ead7',
  lilac: '#d4c1ff',
};

const EYE_DARK = '#2c5f48';
const EYE_LIGHT = '#57b386';
const NOSE = '#ff8fa8';
const STEM = '#9b7b6b';
const SCARF = ['#ff9ec1', '#fff3a8'];
const BOOT = shadesOf('#ffe27a', '#a8843a');
const SWEAT = '#8fd0ff';

// Cat outfits: every hat has its own colours and a darker outline of its own
const HAT_OUTLINE = '#6b5578';
const HATS = ['beanie', 'sunhat', 'flowers', 'bow', 'nightcap', 'earmuffs'];
const RAINCOAT = shadesOf('#ffe27a', '#a8843a');


// The propeller hat from Jelly Jump: a rainbow beanie with a white brim, a post and two blades
const RAINBOW_STRIPES = ['#ff6f91', '#ffb547', '#ffe36b', '#7fd98f', '#6fb7ff', '#b98cff'];
const BRIM = '#ffffff';
const BRIM_SHADE = '#e6dcf0';
const HAT_POST = '#7d6283';
const HUB = '#ffd25e';
const BLADE_LEFT = '#ff7a9c';
const BLADE_RIGHT = '#6fb7ff';

// ---------------------------------------------------------------- painting --
function createLayer({ width, height }) {
  return Array.from({ length: height }, () => Array(width).fill(null));
}

function plot(layer, x, y, color) {
  if (layer[y] && x >= 0 && x < layer[y].length) layer[y][x] = color;
}

function points(layer, color, ...pairs) {
  pairs.forEach(([x, y]) => plot(layer, x, y, color));
}

function fillRect(layer, left, top, width, height, color) {
  for (let y = top; y < top + height; y += 1) {
    for (let x = left; x < left + width; x += 1) plot(layer, x, y, color);
  }
}

/**
 * Fills a rounded shape. Coordinates are grid lines, so x 16 on a 32 wide grid is dead centre.
 * A higher roundness squares it off. paint is a colour, or a function that picks one per pixel.
 */
function fillBlob(layer, centerX, centerY, radiusX, radiusY, paint, roundness = 2) {
  layer.forEach((row, y) => {
    row.forEach((_, x) => {
      const offsetX = (x + 0.5 - centerX) / radiusX;
      const offsetY = (y + 0.5 - centerY) / radiusY;
      if (Math.abs(offsetX) ** roundness + Math.abs(offsetY) ** roundness > 1) return;
      const color = typeof paint === 'function' ? paint(offsetX, offsetY) : paint;
      if (color) row[x] = color;
    });
  });
}

/** Light from the upper left: a highlight near the top, shadow along the bottom and right. */
function shaded({ base, light, shadow }) {
  return (offsetX, offsetY) => {
    if (offsetY > 0.62 || (offsetX > 0.72 && offsetY > -0.1)) return shadow;
    if (offsetY < -0.62 && offsetX < 0.1 && offsetX > -0.62) return light;
    return base;
  };
}

/** Adds a one pixel outline around everything painted on a layer. */
function outlined(layer, color) {
  const isPainted = (x, y) => Boolean(layer[y]?.[x]);
  const result = layer.map((row) => [...row]);
  layer.forEach((row, y) => {
    row.forEach((pixel, x) => {
      if (pixel) return;
      if (isPainted(x - 1, y) || isPainted(x + 1, y) || isPainted(x, y - 1) || isPainted(x, y + 1)) {
        result[y][x] = color;
      }
    });
  });
  return result;
}

/** Paints one layer over another. */
function stacked(...layers) {
  const result = layers[0].map((row) => [...row]);
  layers.slice(1).forEach((layer) => {
    layer.forEach((row, y) => {
      row.forEach((pixel, x) => {
        if (pixel) result[y][x] = pixel;
      });
    });
  });
  return result;
}

/** Moves a whole layer down by some rows. */
function shiftedDown(layer, rows) {
  const blankRow = () => Array(layer[0].length).fill(null);
  return [...Array.from({ length: rows }, blankRow), ...layer.slice(0, layer.length - rows)];
}

// ---------------------------------------------------------------- umbrella --
function drawUmbrella(size, { centerX, top, radiusX, radiusY, stemX, stemBottom, tint }) {
  const canopyColor = UMBRELLA_TINTS[tint] ?? UMBRELLA_TINTS.sky;
  const light = mix(canopyColor, WHITE, 0.55);
  const shadow = mix(canopyColor, INK, 0.16);
  const baseline = top + radiusY;

  const canopy = createLayer(size);
  fillBlob(canopy, centerX, baseline, radiusX, radiusY, (offsetX, offsetY) => {
    if (offsetY >= 0) return null; // only the top half of the blob is a dome
    if (offsetY > -0.22) return shadow;
    // Six panels in two alternating shades, like a real umbrella
    return Math.floor((offsetX + 1) * 3) % 2 === 1 ? light : canopyColor;
  });

  // Scallops along the bottom edge
  const scallopWidth = Math.round(radiusX * 0.62);
  canopy.forEach((row, y) => {
    if (y !== baseline - 1) return;
    row.forEach((_, x) => {
      const distance = Math.abs(x + 0.5 - centerX);
      if (Math.floor(distance / (scallopWidth / 2)) % 2 === 1) row[x] = null;
    });
  });
  plot(canopy, Math.floor(centerX) - 1, top - 1, shadow);
  plot(canopy, Math.floor(centerX), top - 1, shadow);

  const stem = createLayer(size);
  fillRect(stem, stemX, baseline - 2, 2, stemBottom - baseline + 2, STEM);
  points(stem, mix(STEM, WHITE, 0.3), [stemX, baseline], [stemX, baseline + 3], [stemX, baseline + 6]);
  // A little hook at the bottom of the handle
  points(stem, STEM, [stemX - 1, stemBottom - 1], [stemX - 2, stemBottom - 1], [stemX - 2, stemBottom - 2]);

  return stacked(outlined(stem, mix(STEM, INK, 0.6)), outlined(canopy, mix(canopyColor, INK, 0.65)));
}

// ---------------------------------------------------------------- cats --
const CAT_CENTER = 16;
const mirrorX = (x) => CAT_CENTER * 2 - 1 - x;

function bothSides(layer, color, ...pairs) {
  pairs.forEach(([x, y]) => {
    plot(layer, x, y, color);
    plot(layer, mirrorX(x), y, color);
  });
}

function drawCatEyes(layer, eyes, furColors) {
  if (eyes === 'sleepy') {
    bothSides(layer, INK, [9, 23], [10, 24], [11, 24], [12, 24], [13, 23]);
    return;
  }
  if (eyes === 'happy') {
    bothSides(layer, INK, [9, 24], [10, 23], [11, 22], [12, 22], [13, 23], [14, 24]);
    return;
  }

  // Big round eyes, with a sparkle on the upper left of each one
  [10, 19].forEach((left) => {
    fillRect(layer, left, 21, 3, 4, EYE_DARK);
    points(layer, EYE_LIGHT, [left + 1, 24], [left + 2, 23]);
    points(layer, WHITE, [left, 21]);
    // Trimming the corners back to fur makes them round instead of square
    points(layer, furColors.base, [left + 2, 21], [left, 24]);
  });

  if (eyes === 'worried') {
    bothSides(layer, INK, [9, 20], [10, 19], [11, 19], [12, 18]);
  }
}

function drawCatHead(colors, eyes, accessories) {
  const { fur, stripe, muzzle, earInner, cheek, blaze } = colors;
  const layer = createLayer(CANVAS.animal);

  // Pointy ears: each row is a little wider than the one above
  for (let row = 0; row < 8; row += 1) {
    const y = 10 + row;
    const width = 1 + Math.floor(row * 1.1);
    for (let x = 6; x < 6 + width; x += 1) {
      plot(layer, x, y, fur.base);
      plot(layer, mirrorX(x), y, fur.base);
    }
  }
  bothSides(layer, earInner, [7, 13], [7, 14], [8, 14], [7, 15], [8, 15], [9, 15], [7, 16], [8, 16], [9, 16]);

  fillBlob(layer, CAT_CENTER, 23, 11.5, 9.5, shaded(fur));

  if (blaze) {
    // Sylvie's forehead blaze and her one peach cheek patch
    fillRect(layer, 15, 14, 2, 6, blaze);
    fillRect(layer, 14, 18, 4, 3, blaze);
    fillBlob(layer, 8, 24, 3.2, 3, blaze);
    points(layer, stripe, [12, 15], [12, 16], [12, 17], [19, 15], [19, 16], [19, 17]);
    points(layer, stripe, [24, 21], [25, 21], [24, 24], [25, 24]);
  } else {
    // China's "M" and the stripes on the sides of the face
    points(layer, stripe, [12, 18], [12, 17], [12, 16], [13, 16], [14, 17], [15, 18], [16, 18], [17, 17], [18, 16], [19, 16], [19, 17], [19, 18]);
    bothSides(layer, stripe, [5, 22], [6, 22], [5, 25], [6, 25]);
  }

  fillBlob(layer, CAT_CENTER, 27.5, 5, 3.2, muzzle);
  bothSides(layer, cheek, [6, 26], [7, 26], [8, 26], [7, 27]);
  if (blaze) points(layer, blaze, [6, 25], [7, 25]);

  points(layer, NOSE, [15, 26], [16, 26]);
  bothSides(layer, fur.outline, [15, 27], [14, 28], [13, 27]);

  drawCatEyes(layer, eyes, fur);

  if (accessories.includes('scarf')) {
    for (let x = 9; x < 23; x += 1) {
      fillRect(layer, x, 31, 1, 3, SCARF[Math.floor(x / 2) % 2]);
    }
    // A sleeping cat's head sits low, so its scarf has no room for a hanging end
    if (eyes !== 'sleepy') {
      fillRect(layer, 9, 34, 3, 3, SCARF[0]);
      fillRect(layer, 9, 36, 3, 1, SCARF[1]);
    }
  }

  const head = outlined(layer, fur.outline);

  // These sit on top of the outline, so they keep their own edges
  if (accessories.includes('sunglasses')) {
    fillRect(head, 8, 21, 16, 1, INK);
    [9, 18].forEach((left) => {
      fillRect(head, left, 21, 5, 4, INK);
      points(head, '#8d7fa8', [left + 1, 22], [left + 2, 22], [left + 1, 23]);
    });
  }
  if (eyes === 'worried' || accessories.includes('sweat')) {
    points(head, SWEAT, [27, 17], [26, 18], [27, 18], [26, 19], [27, 19]);
    points(head, WHITE, [26, 18]);
  }

  // Hats go on last so they sit over the ears and the top of the head
  const hat = HATS.find((kind) => accessories.includes(kind));
  return hat ? stacked(head, drawCatHat(hat)) : head;
}

function drawCatBody(colors, hasTail) {
  const { fur, stripe, belly, blaze } = colors;
  const layer = createLayer(CANVAS.animal);

  if (hasTail) {
    const tailDots = [[24, 36], [26, 35], [27, 33], [28, 31], [28, 29]];
    tailDots.forEach(([x, y]) => fillBlob(layer, x, y, 2, 2, fur.base));
    fillBlob(layer, 28, 29, 2, 1.5, stripe);
    fillBlob(layer, 27.5, 33, 2, 0.8, stripe);
  }

  fillBlob(layer, CAT_CENTER, 33, 9, 6.5, shaded(fur));
  fillBlob(layer, CAT_CENTER, 35, 4.8, 4.2, belly);

  if (blaze) {
    points(layer, blaze, [21, 34], [22, 34], [21, 35], [22, 35]);
    points(layer, stripe, [9, 33], [9, 35], [10, 33], [10, 35]);
  } else {
    bothSides(layer, stripe, [8, 33], [9, 33], [8, 35], [9, 35]);
  }

  return outlined(layer, fur.outline);
}


// ------------------------------------------------------------ cat outfits --
// Hats and coats are drawn on their own layers, then painted over the head or body.

/** Paints a pixel at the same spot on both sides of the face. */
function drawCatHat(kind) {
  const layer = createLayer(CANVAS.animal);

  if (kind === 'beanie') {
    fillBlob(layer, 16, 13.5, 7.5, 4.6, '#ff9ec1', 2.2);
    fillRect(layer, 9, 14, 14, 2, '#fff3a8');
    for (let x = 10; x < 22; x += 3) plot(layer, x, 15, '#f2d36b');
    fillBlob(layer, 16, 8.2, 2.4, 2.4, WHITE);
  } else if (kind === 'sunhat') {
    fillBlob(layer, 16, 14.2, 13.5, 2.3, '#ffe27a', 2.4);
    fillBlob(layer, 16, 11.4, 6, 3.6, '#ffe27a', 2.4);
    fillRect(layer, 10, 13, 12, 1, '#ff9ec1');
    // A bow on the ribbon, a lighter crown top and a darker underside to the brim
    points(layer, '#ff6f9f', [21, 12], [22, 12], [23, 12], [22, 13], [23, 13], [24, 13], [22, 11]);
    fillRect(layer, 13, 8, 5, 1, '#fff3b0');
    points(layer, '#f2c94a', [6, 15], [7, 15], [8, 15], [9, 15], [10, 15], [11, 16], [12, 16], [13, 16], [18, 16], [19, 16], [20, 16], [21, 15], [22, 15], [23, 15], [24, 15], [25, 15], [26, 15]);
  } else if (kind === 'flowers') {
    // A ring of leaves with little blossoms along the top of the head
    fillRect(layer, 9, 14, 14, 1, '#8fe3b8');
    [[10, 13, '#ff9ec1'], [14, 12, '#ffffff'], [18, 12, '#d9cbff'], [22, 13, '#ffd84d']].forEach(([x, y, petal]) => {
      points(layer, petal, [x, y], [x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]);
      plot(layer, x, y, '#ffb347');
    });
  } else if (kind === 'bow') {
    // A ribbon bow tied at the base of the right ear
    fillBlob(layer, 22, 12, 2.4, 2.2, '#ff9ec1');
    fillBlob(layer, 26.5, 12, 2.4, 2.2, '#ff9ec1');
    fillRect(layer, 23, 11, 2, 3, '#ff6f9f');
  } else if (kind === 'nightcap') {
    // A floppy striped cone that leans to the right, with a pompom at the tip
    for (let row = 0; row < 8; row += 1) {
      const width = Math.round(13 - row * 1.4);
      const left = Math.round(16 - width / 2 + row * 0.9);
      fillRect(layer, left, 14 - row, width, 1, row % 3 === 1 ? '#e9e2ff' : '#b9a7f0');
    }
    fillBlob(layer, 23, 6.5, 2.2, 2.2, WHITE);
  } else if (kind === 'earmuffs') {
    // A band over the head with a fluffy muff on each side
    for (let x = 7; x < 25; x += 1) {
      const y = Math.round(13 + (((x - 15.5) / 10) ** 2) * 9);
      fillRect(layer, x, y, 1, 2, '#9a8bb8');
    }
    fillBlob(layer, 5, 22.5, 3, 3.6, '#ff9ec1');
    fillBlob(layer, 27, 22.5, 3, 3.6, '#ff9ec1');
  }

  return outlined(layer, HAT_OUTLINE);
}

/** A little yellow raincoat over the body, with buttons down the front. */
function drawRaincoat() {
  const layer = createLayer(CANVAS.animal);
  fillBlob(layer, CAT_CENTER, 34, 9.5, 6.5, shaded(RAINCOAT));

  // Worn open: a gap down the front shows the belly, wider towards the bottom like a real open coat
  layer.forEach((row, y) => {
    if (y < 30) return;
    const halfGap = y < 32 ? 1 : 2;
    for (let x = CAT_CENTER - halfGap; x < CAT_CENTER + halfGap; x += 1) row[x] = null;
  });

  // A darker collar across the shoulders, a pocket on the right, and a button on each front edge
  fillRect(layer, 10, 29, 12, 1, RAINCOAT.shadow);
  fillRect(layer, 19, 35, 3, 1, RAINCOAT.shadow);
  points(layer, RAINCOAT.light, [11, 30], [12, 30]);
  points(layer, '#ffffff', [13, 34], [18, 34]);
  return outlined(layer, RAINCOAT.outline);
}

function drawCatFoot(centerX, colors, hasBoots) {
  const shades = hasBoots ? BOOT : { ...colors.fur, base: colors.socks ?? colors.fur.base };
  const layer = createLayer(CANVAS.animal);
  fillBlob(layer, centerX, 40, 3.6, 2, shades.base);
  return outlined(layer, shades.outline);
}

// Curled up into a loaf with the tail wrapped round the front
function drawSleepingCat(colors, eyes, accessories) {
  const { fur, stripe } = colors;
  const loaf = createLayer(CANVAS.animal);
  fillBlob(loaf, CAT_CENTER, 34.5, 14, 7.5, shaded(fur));
  fillBlob(loaf, 20, 40, 8, 1.8, fur.light);
  points(loaf, stripe, [4, 34], [5, 34], [4, 37], [5, 37], [27, 34], [26, 34]);

  return {
    upper: shiftedDown(drawCatHead(colors, eyes, accessories), 6),
    footLeft: outlined(loaf, fur.outline),
    footRight: createLayer(CANVAS.animal),
  };
}

function buildCat({ colorway, eyes, accessories, tint }) {
  const colors = CATS[colorway];
  if (eyes === 'sleepy') return drawSleepingCat(colors, eyes, accessories);

  const hasUmbrella = accessories.includes('umbrella');
  const parts = [];

  if (hasUmbrella) {
    parts.push(
      drawUmbrella(CANVAS.animal, { centerX: 16, top: 2, radiusX: 15, radiusY: 8, stemX: 28, stemBottom: 38, tint }),
    );
  }

  parts.push(drawCatBody(colors, !hasUmbrella));
  if (accessories.includes('raincoat')) parts.push(drawRaincoat());
  parts.push(drawCatHead(colors, eyes, accessories));

  if (hasUmbrella) {
    // A little arm reaching out to hold the handle
    const arm = createLayer(CANVAS.animal);
    fillBlob(arm, 26, 35, 4, 2, colors.fur.base);
    parts.push(outlined(arm, colors.fur.outline));
  }

  const hasBoots = accessories.includes('boots');
  return {
    upper: stacked(...parts),
    footLeft: drawCatFoot(11, colors, hasBoots),
    footRight: drawCatFoot(21, colors, hasBoots),
  };
}

// ---------------------------------------------------------------- sprites --
const SPRITE_CENTER = 12;

// Same as Jelly Jump's sprite: a chubby body wider than tall, big shiny dot eyes, rosy cheeks and
// no mouth, stubby outline-coloured arms with mitten hands and little round feet.
const mirrorSpriteX = (x) => SPRITE_CENTER * 2 - 1 - x;

/** Plots a pixel and its mirror image across the sprite's middle. */
function spriteBothSides(layer, color, ...pairs) {
  pairs.forEach(([x, y]) => {
    plot(layer, x, y, color);
    plot(layer, mirrorSpriteX(x), y, color);
  });
}

function drawSpriteArm(size, color, side, isRaised) {
  const layer = createLayer(size);
  const draw = (...pairs) => pairs.forEach(([x, y]) => plot(layer, side === 'left' ? x : mirrorSpriteX(x), y, color));
  if (isRaised) {
    // Up beside the head, steadying what is balanced on it
    draw([4, 19], [3, 18], [3, 17], [2, 16], [1, 14], [2, 14], [1, 15], [2, 15]);
  } else {
    // Down by the side with a round mitten
    draw([4, 19], [3, 20], [2, 21], [1, 22], [2, 22], [1, 23], [2, 23]);
  }
  return layer;
}

const HAT_BRIM_TOP = 14; // the brim rests on the head, so it overlaps the top of the body

/** The hat leans a little to the left, like in the game: the higher a row, the further it shifts. */
const hatTilt = (y) => -Math.floor((HAT_BRIM_TOP - y) / 3.5);

/** The rainbow beanie, its white brim and the post the blades spin on. It sits down on the head. */
function drawPropellerHat(layer) {
  const centerX = 12;
  for (let y = 7; y < HAT_BRIM_TOP; y += 1) {
    for (let x = 4; x <= 19; x += 1) {
      const offsetX = (x + 0.5 - centerX) / 7.8;
      const offsetY = (y + 0.5 - HAT_BRIM_TOP) / 7;
      if (offsetX ** 2 + offsetY ** 2 > 1) continue;
      // Wedges fan out from the middle of the brim, like the stripes on the shop hat
      const angle = Math.atan2(-offsetY, offsetX);
      const stripe = Math.min(5, Math.floor(((Math.PI - angle) / Math.PI) * 6));
      plot(layer, x + hatTilt(y), y, RAINBOW_STRIPES[stripe]);
    }
  }
  fillRect(layer, 4, HAT_BRIM_TOP, 16, 1, BRIM);
  fillRect(layer, 4, HAT_BRIM_TOP + 1, 16, 1, BRIM_SHADE);
  fillRect(layer, 11 + hatTilt(5), 5, 2, 2, HAT_POST);
}

function buildSprite2({ colorway, accessories, tint }) {
  const size = CANVAS.sprite;
  const { body, cheek } = SPRITES[colorway] ?? SPRITES.spriteSun;
  const colors = shadesOf(body);
  const hasUmbrella = accessories.includes('umbrella');
  const isCarrying = accessories.includes('raised');
  const hasHat = !hasUmbrella && !isCarrying;
  const parts = [];

  if (hasUmbrella) {
    parts.push(drawUmbrella(size, { centerX: 12, top: 3, radiusX: 11.5, radiusY: 7, stemX: 21, stemBottom: 23, tint }));
  }

  // Arms are drawn in the outline colour, so they read as thin dark limbs like in the game
  parts.push(drawSpriteArm(size, colors.outline, 'left', isCarrying));
  if (!hasUmbrella) parts.push(drawSpriteArm(size, colors.outline, 'right', isCarrying));

  const layer = createLayer(size);
  fillBlob(layer, SPRITE_CENTER, 20.5, 9, 7.5, shaded(colors), 2.2);
  if (hasHat) drawPropellerHat(layer);

  // The game's soft white shine on the lower left of the body
  points(layer, mix(body, WHITE, 0.65), [6, 25], [7, 25], [6, 26]);

  // Jelly Jump eyes: dark ovals, a little taller than wide, each with one shiny sparkle
  // that sits inside the dark so it keeps a black rim all round
  [8, 13].forEach((left) => {
    fillRect(layer, left, 19, 3, 4, INK);
    [[0, 0], [2, 0], [0, 3], [2, 3]].forEach(([cornerX, cornerY]) => plot(layer, left + cornerX, 19 + cornerY, null));
    plot(layer, left + 1, 20, WHITE);
  });
  points(layer, cheek, [4, 23], [5, 23], [4, 24], [5, 24], [18, 23], [19, 23], [18, 24], [19, 24]);
  parts.push(outlined(layer, colors.outline));

  if (hasUmbrella) {
    // The right hand reaches out to hold the handle
    const hand = createLayer(size);
    fillRect(hand, 20, 21, 3, 3, colors.outline);
    parts.push(hand);
  }

  // Round little feet in the outline colour, on their own layers so they can paddle
  const drawFoot = (centerX) => {
    const foot = createLayer(size);
    plot(foot, Math.floor(centerX), 28, colors.outline);
    plot(foot, Math.floor(centerX), 29, colors.outline);
    fillBlob(foot, centerX, 30.4, 2.2, 1.2, colors.outline);
    return foot;
  };

  // Blades: wide when they face us, narrow when they turn edge-on, pink on the left and blue on the right
  const drawBlades = (halfWidth) => {
    const blades = createLayer(size);
    for (let offset = 0; offset < halfWidth; offset += 1) {
      fillRect(blades, SPRITE_CENTER - 1 - offset + hatTilt(3), 3, 1, 2, BLADE_LEFT);
      fillRect(blades, SPRITE_CENTER + offset + hatTilt(3), 3, 1, 2, BLADE_RIGHT);
    }
    fillRect(blades, 11 + hatTilt(3), 3, 2, 2, HUB);
    const outlinedBlades = outlined(blades, colors.outline);
    // The row under the blades is left clear so the hat's post shows through
    outlinedBlades[5].fill(null);
    return outlinedBlades;
  };
  const emptyLayer = createLayer(size);

  return {
    upper: stacked(...parts),
    footLeft: drawFoot(8.5),
    footRight: drawFoot(15.5),
    propellerWide: hasHat ? drawBlades(6) : emptyLayer,
    propellerNarrow: hasHat ? drawBlades(2) : emptyLayer,
  };
}

// ---------------------------------------------------------------- builder --
/**
 * Returns the layers of one critter, each a 2D array of CSS colours (or null for transparent).
 */
export function buildCritter({ creature, colorway, eyes = 'normal', accessories = [], tint = 'sky' }) {
  return creature === 'sprite'
    ? buildSprite2({ colorway, accessories, tint })
    : buildCat({ colorway, eyes, accessories, tint });
}
