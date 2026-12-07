import { useEffect, useRef } from 'react';
import { SPRITES, UMBRELLA_TINTS, mix } from './sprites.js';

// The weather sprite, drawn with the same canvas code as the propeller sprite in Jelly Jump:
// a chubby body with a soft gradient and shine, dot eyes with sparkles, rosy cheeks (no mouth),
// stubby outline coloured arms and legs, and the tilted rainbow propeller beanie whose blades really spin.

// The drawing is laid out in these units, then scaled to fit the canvas
const VIEW_WIDTH = 28;
const VIEW_HEIGHT = 38.5; // same proportions as the cats' canvas, so the stage places both the same way
const ORIGIN_X = 14;
const ORIGIN_Y = 24; // where the middle of Jelly Jump's sprite sits

const EYE_COLOR = '#1f1426';
const HAT_STRIPES = ['#ff6f91', '#ffb547', '#ffe36b', '#7fd98f', '#6fb7ff', '#b98cff'];
const HAT_OUTLINE_FALLBACK = '#5b3a9e';
const HAT_SHRINK = 0.4; // how much smaller than the shop version of the hat (same as the game)
const SHOP_BRIM_CENTRE_Y = 5.25;
const OUTLINE_WIDTH = 0.8; // about one drawn pixel, since the sprite is small and a little pixelated here

function fillEllipse(ctx, x, y, radiusX, radiusY, color, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, radiusX), Math.max(0.1, radiusY), rotation, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function roundedRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** The colours of one sprite: a gradient from light to dark, and a darker outline of the same hue. */
function paletteFor(colorway) {
  const { body, cheek } = SPRITES[colorway] ?? SPRITES.spriteSun;
  return {
    light: mix(body, '#ffffff', 0.6),
    mid: body,
    dark: mix(body, '#5b3a9e', 0.28),
    outline: mix(body, '#3b2a55', 0.62),
    cheek,
  };
}

function drawHat(ctx, outline, seconds) {
  ctx.save();
  ctx.translate(0, -1.6);
  ctx.rotate(-0.12);
  ctx.scale(HAT_SHRINK, HAT_SHRINK);
  ctx.translate(0, -SHOP_BRIM_CENTRE_Y);

  // Rainbow dome, clipped to a half circle
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 6, 19, 19, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  HAT_STRIPES.forEach((color, stripe) => {
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.arc(0, 8, 24, Math.PI + (stripe * Math.PI) / 6, Math.PI + ((stripe + 1) * Math.PI) / 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  });
  ctx.restore();

  // Thin outline kept at the sprite's line weight despite the shrink, then the white brim
  ctx.strokeStyle = outline;
  ctx.lineWidth = OUTLINE_WIDTH / HAT_SHRINK;
  ctx.beginPath();
  ctx.ellipse(0, 6, 19, 19, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
  roundedRectPath(ctx, -19.5, 3, 39, 4.5, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.stroke();

  // Post, then two blades that blur as they spin, with a yellow hub
  ctx.fillStyle = '#7d6283';
  ctx.fillRect(-1, -19, 2, 7);
  const spin = Math.cos(seconds * 26);
  [-1, 1].forEach((side) => {
    fillEllipse(ctx, side * 9 * spin, -19, Math.max(1.2, 9 * Math.abs(spin)), 2.6, side < 0 ? '#ff7a9c' : '#6fb7ff');
  });
  fillEllipse(ctx, 0, -19, 2.2, 2.2, '#ffd25e');
  ctx.restore();
}

function drawUmbrella(ctx, tint, outline, outlineWidth = OUTLINE_WIDTH) {
  const canopyColor = UMBRELLA_TINTS[tint] ?? UMBRELLA_TINTS.sky;
  const panelColor = mix(canopyColor, '#ffffff', 0.6);
  const PANEL_COUNT = 6;
  const RADIUS_X = 12;
  const RADIUS_Y = 8;

  ctx.save();
  ctx.translate(0, -6);

  // Handle: a wooden stick ending in a little hook, held in the right hand
  ctx.strokeStyle = '#9b7b6b';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(8.5, 3);
  ctx.lineTo(8.5, 14.5);
  ctx.arc(7.1, 14.5, 1.4, 0, Math.PI);
  ctx.stroke();

  // Canopy: alternating pastel panels, clipped to the dome shape
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 3, RADIUS_X, RADIUS_Y, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  for (let panel = 0; panel < PANEL_COUNT; panel += 1) {
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.arc(0, 3, 20, Math.PI + (panel * Math.PI) / PANEL_COUNT, Math.PI + ((panel + 1) * Math.PI) / PANEL_COUNT);
    ctx.closePath();
    ctx.fillStyle = panel % 2 === 0 ? canopyColor : panelColor;
    ctx.fill();
  }
  ctx.restore();

  // Scalloped rim: a small bump under each panel
  const panelWidth = (RADIUS_X * 2) / PANEL_COUNT;
  for (let panel = 0; panel < PANEL_COUNT; panel += 1) {
    const centerX = -RADIUS_X + panelWidth * (panel + 0.5);
    ctx.beginPath();
    ctx.arc(centerX, 3, panelWidth / 2, 0, Math.PI);
    ctx.fillStyle = panel % 2 === 0 ? canopyColor : panelColor;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = outlineWidth;
    ctx.stroke();
  }

  // Dome outline and the little tip on top
  ctx.beginPath();
  ctx.ellipse(0, 3, RADIUS_X, RADIUS_Y, 0, Math.PI, Math.PI * 2);
  ctx.strokeStyle = outline;
  ctx.lineWidth = outlineWidth;
  ctx.stroke();
  fillEllipse(ctx, 0, -5.2, 1, 1, outline);
  ctx.restore();
}

const SMALL_SPRITE_CSS_PX = 40; // below this a sprite is drawn at full device resolution

/** Reminders only: makes every pixel fully solid or fully clear, so edges stay sharp and never blur. */
function hardenEdges(ctx, width, height) {
  const image = ctx.getImageData(0, 0, width, height);
  for (let index = 3; index < image.data.length; index += 4) {
    image.data[index] = image.data[index] >= 110 ? 255 : 0;
  }
  ctx.putImageData(image, 0, 0);
}

const ITEM_PIXEL_CSS_PX = 2; // one art pixel of an item is 2 screen pixels, the same as the cats' pixels
const SOLID_ALPHA = 110;

/**
 * Draws the umbrella once on a small canvas, with hard edges, so it looks as pixelated as the cats'
 * umbrellas. The result is stamped onto the sprite each frame.
 */
function bakeUmbrella(cssWidth, tint, outline) {
  const width = Math.max(8, Math.round(cssWidth / ITEM_PIXEL_CSS_PX));
  const height = Math.round((width * VIEW_HEIGHT) / VIEW_WIDTH);
  const baked = document.createElement('canvas');
  baked.width = width;
  baked.height = height;
  const bakedCtx = baked.getContext('2d', { willReadFrequently: true });
  const scale = width / VIEW_WIDTH;
  bakedCtx.setTransform(scale, 0, 0, scale, ORIGIN_X * scale, ORIGIN_Y * scale);
  // The outline is one art pixel wide here, in drawing units
  drawUmbrella(bakedCtx, tint, outline, 1 / scale);
  const image = bakedCtx.getImageData(0, 0, width, height);
  for (let index = 3; index < image.data.length; index += 4) {
    image.data[index] = image.data[index] >= SOLID_ALPHA ? 255 : 0;
  }
  bakedCtx.putImageData(image, 0, 0);
  return baked;
}

function drawSprite(ctx, { palette, seconds, eyes, isCarrying, hasUmbrella, umbrellaLayer }) {
  const hover = Math.sin(seconds * 8);
  ctx.save();
  ctx.translate(0, hover * 0.5); // little hover bob
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // A gentle squish in time with the bob makes it feel soft and alive
  const squish = 1 + hover * 0.03;
  ctx.save();
  ctx.translate(0, 9);
  ctx.scale(1 / squish, squish);
  ctx.translate(0, -9);

  // Stubby legs with round little feet that paddle
  // Kept small and slow so the legs only shuffle a touch
  const paddle = Math.sin(seconds * 5) * 0.2;
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = 1.6;
  [-1, 1].forEach((side) => {
    const footX = side * 2.8;
    const footY = 12.2 + side * paddle;
    ctx.beginPath();
    ctx.moveTo(side * 2.8, 9.4);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    fillEllipse(ctx, footX + side * 0.4, footY + 0.3, 1.5, 1, palette.outline);
  });

  // Stubby arms with round mitten hands: down by the sides, or raised to steady what is on its head
  [-1, 1].forEach((side) => {
    const handX = isCarrying ? 8.2 : 8.6;
    const handY = isCarrying ? -3.2 : 7.6;
    ctx.beginPath();
    ctx.moveTo(side * 7.6, isCarrying ? 1.5 : 4.2);
    ctx.quadraticCurveTo(side * (isCarrying ? 10 : 9.4), isCarrying ? -1 : 7.5, side * handX, handY);
    ctx.stroke();
    fillEllipse(ctx, side * handX, handY, 1.5, 1.5, palette.outline);
  });

  // Chubby body, a little wider than tall, with a soft pastel gradient and a shine
  ctx.beginPath();
  ctx.ellipse(0, 3, 8.6, 7.4, 0, 0, Math.PI * 2);
  const gradient = ctx.createLinearGradient(0, -4.5, 0, 10.5);
  gradient.addColorStop(0, palette.light);
  gradient.addColorStop(0.5, palette.mid);
  gradient.addColorStop(1, palette.dark);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = OUTLINE_WIDTH;
  ctx.stroke();
  fillEllipse(ctx, -5, 5.4, 1.5, 0.9, 'rgba(255, 255, 255, 0.6)', -0.5);

  // Big shiny dot eyes and soft rosy cheeks (no mouth)
  const blink = Math.sin(seconds * 0.9) > 0.985 ? 0.2 : 1;
  [-1, 1].forEach((side) => {
    const eyeX = side * 2.6;
    const eyeY = 4.4;
    if (eyes === 'happy') {
      // Happy closed eyes, little upside down u shapes
      ctx.strokeStyle = EYE_COLOR;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(eyeX, eyeY + 0.6, 1.4, Math.PI, Math.PI * 2);
      ctx.stroke();
    } else {
      fillEllipse(ctx, eyeX, eyeY, 1.55, 1.75 * blink, EYE_COLOR);
      if (blink === 1) {
        fillEllipse(ctx, eyeX - 0.5, eyeY - 0.6, 0.6, 0.6, '#ffffff');
        fillEllipse(ctx, eyeX + 0.55, eyeY + 0.6, 0.28, 0.28, '#ffffff');
      }
    }
    fillEllipse(ctx, side * 5.1, 6.6, 1.9, 1.1, palette.cheek + '8c');
  });
  ctx.restore();

  if (hasUmbrella && umbrellaLayer) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(umbrellaLayer, -ORIGIN_X, -ORIGIN_Y, VIEW_WIDTH, VIEW_HEIGHT);
  }
  else if (!isCarrying) drawHat(ctx, palette.outline || HAT_OUTLINE_FALLBACK, seconds);

  ctx.restore();
}

/**
 * One weather sprite on a canvas. It animates itself (bobbing, spinning blades, blinking),
 * and stands still if the person prefers reduced motion.
 */
export default function JellySprite({ colorway, eyes, accessories = [], tint, label }) {
  const canvasRef = useRef(null);
  const isCarrying = accessories.includes('raised');
  const hasUmbrella = accessories.includes('umbrella');

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const palette = paletteFor(colorway);
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const startedAt = performance.now() - Math.random() * 3000; // so a group of sprites never bob in step
    let frame = 0;
    let lastSize = 0;
    let umbrellaLayer = null;

    const render = (now) => {
      const seconds = prefersReducedMotion ? 0 : (now - startedAt) / 1000;
      const cssWidth = canvas.clientWidth || VIEW_WIDTH;
      // Big sprites use one canvas pixel per CSS pixel, drawn blocky on purpose, so they look pixelated.
      // Tiny ones (list icons) use every device pixel instead, otherwise they turn to mush.
      const pixelWidth = Math.round(cssWidth < SMALL_SPRITE_CSS_PX ? cssWidth * (window.devicePixelRatio || 1) : cssWidth);
      if (pixelWidth !== lastSize) {
        lastSize = pixelWidth;
        canvas.width = pixelWidth;
        canvas.height = Math.round((pixelWidth * VIEW_HEIGHT) / VIEW_WIDTH);
        umbrellaLayer = hasUmbrella ? bakeUmbrella(cssWidth, tint, palette.outline) : null;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = canvas.width / VIEW_WIDTH;
      ctx.setTransform(scale, 0, 0, scale, ORIGIN_X * scale, ORIGIN_Y * scale);
      drawSprite(ctx, { palette, seconds, eyes, isCarrying, hasUmbrella, umbrellaLayer });
      hardenEdges(ctx, canvas.width, canvas.height); // Reminders only: no fuzzy half-see-through edges
      if (!prefersReducedMotion) frame = requestAnimationFrame(render);
    };

    render(performance.now()); // first frame now, so the sprite (and its hat) is never blank
    return () => cancelAnimationFrame(frame);
  }, [colorway, eyes, isCarrying, hasUmbrella, tint]);

  return (
    <canvas
      ref={canvasRef}
      className="pixel-sprite jelly-sprite"
      style={{ aspectRatio: `${VIEW_WIDTH} / ${VIEW_HEIGHT}`, imageRendering: 'pixelated' }}
      role="img"
      aria-label={label}
    />
  );
}
