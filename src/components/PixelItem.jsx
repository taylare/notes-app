import { useEffect, useRef } from 'react';

// What a sprite holds (an emoji, or the stolen weather icon) redrawn as chunky pixel art, so it matches
// the pixelated critters instead of looking smooth. The picture is drawn small, every pixel is made
// fully solid or fully clear, and the canvas is shown with hard edges.
const GRID = 14; // art pixels across and down
const SOLID_ALPHA = 110; // anything fainter than this becomes clear, anything stronger becomes solid

/** Turns soft edges into hard ones, and nudges colours so each pixel reads as a flat block. */
function hardenPixels(ctx) {
  const image = ctx.getImageData(0, 0, GRID, GRID);
  for (let index = 0; index < image.data.length; index += 4) {
    image.data[index + 3] = image.data[index + 3] >= SOLID_ALPHA ? 255 : 0;
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * item is an emoji string. isWeatherIcon means it is the stolen weather icon, copied from the card.
 * Sized in em, so the surrounding font-size sets the size, like the emoji it replaces.
 */
export default function PixelItem({ item, isWeatherIcon = false }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    let isCancelled = false;
    ctx.clearRect(0, 0, GRID, GRID);

    if (isWeatherIcon) {
      // The weather icon is already drawn on the weather card, so copy that SVG into the canvas.
      // Loading it as an image first keeps this free of any extra libraries.
      const source = document.querySelector('[data-weather-icon] svg');
      if (!source) return undefined;
      const copy = source.cloneNode(true);
      copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      copy.setAttribute('width', GRID * 4);
      copy.setAttribute('height', GRID * 4);
      const markup = new XMLSerializer().serializeToString(copy);
      const image = new Image();
      image.onload = () => {
        if (isCancelled) return;
        ctx.drawImage(image, 0, 0, GRID, GRID);
        hardenPixels(ctx);
      };
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    } else {
      ctx.font = `${GRID * 0.85}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item, GRID / 2, GRID / 2 + 0.5);
      hardenPixels(ctx);
    }

    return () => {
      isCancelled = true;
    };
  }, [item, isWeatherIcon]);

  return (
    <canvas
      ref={canvasRef}
      className="pixel-item"
      width={GRID}
      height={GRID}
      style={{ width: '1em', height: '1em', imageRendering: 'pixelated' }}
    />
  );
}
