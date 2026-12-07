import { useCallback, useRef, useState } from 'react';
import PixelSprite from './PixelSprite.jsx';

const BIT_COLORS = ['#ff9ec1', '#ffd84d', '#8fe3b8', '#7cc4ff', '#c4a7ff', '#ffc093'];
const BIT_COUNT = 10;
const CONFETTI_COUNT = 34;

// Deterministic pseudo random numbers, so the confetti looks scattered but never re-rolls on re-render
function seededRandom(index, salt) {
  const raw = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

/**
 * The little celebration at a checkbox: a ring, a spray of hearts, stars and petals, and a
 * sprite who pops out of the box for a happy hop. It sits on a zero size anchor at the middle of
 * the checkbox, so everything is positioned from there.
 */
export function CheckBurst({ x, y, colorway }) {
  return (
    <span className="check-fx" style={{ left: x, top: y }} aria-hidden="true">
      <span className="check-ring" />

      {Array.from({ length: BIT_COUNT }, (_, index) => (
        <span
          key={index}
          className={`check-bit bit-${index % 3}`}
          style={{
            '--angle': `${(360 / BIT_COUNT) * index + (index % 2 ? 9 : -9)}deg`,
            '--distance': `${36 + (index % 3) * 11}px`,
            '--bit-color': BIT_COLORS[index % BIT_COLORS.length],
            '--bit-delay': `${(index % 4) * 25}ms`,
          }}
        />
      ))}

      <span className="check-buddy">
        <span className="check-buddy-hop">
          <PixelSprite creature="sprite" colorway={colorway} eyes="happy" accessories={['raised']} />
        </span>
        <span className="check-heart">💗</span>
      </span>
    </span>
  );
}

/** Petals and stars falling over the whole note when a checklist is finished. */
export function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: CONFETTI_COUNT }, (_, index) => (
        <span
          key={index}
          className={`confetti-piece piece-${index % 3}`}
          style={{
            '--left': `${seededRandom(index, 1) * 100}%`,
            '--delay': `${seededRandom(index, 2) * 0.8}s`,
            '--duration': `${2 + seededRandom(index, 3) * 1.4}s`,
            '--drift': `${(seededRandom(index, 4) - 0.5) * 120}px`,
            '--spin': `${(seededRandom(index, 5) - 0.5) * 720}deg`,
            '--piece-color': BIT_COLORS[index % BIT_COLORS.length],
          }}
        />
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ hook --
const BUDDY_COLORWAYS = ['spritePink', 'spriteMint', 'spriteSun', 'spriteBlue', 'spriteLilac', 'spritePeach', 'spriteAqua'];
const FX_LIFETIME_MS = 1700;

/**
 * Lets a pane play the check off show at any checkbox. Put columnRef on the pane's column (the
 * positioned box the cards and critters live in), draw {layer} inside it, and call fire() with
 * the checkbox that was ticked.
 */
export function useCheckBursts() {
  const columnRef = useRef(null);
  const counterRef = useRef(0);
  const [bursts, setBursts] = useState([]);

  const fire = useCallback((checkboxElement) => {
    const column = columnRef.current;
    if (!column || !checkboxElement) return;
    const columnBox = column.getBoundingClientRect();
    const boxBounds = checkboxElement.getBoundingClientRect();

    counterRef.current += 1;
    const id = counterRef.current;
    setBursts((current) => [
      ...current,
      {
        id,
        x: boxBounds.left - columnBox.left + boxBounds.width / 2,
        y: boxBounds.top - columnBox.top + boxBounds.height / 2,
        colorway: BUDDY_COLORWAYS[id % BUDDY_COLORWAYS.length],
      },
    ]);
    setTimeout(() => setBursts((current) => current.filter((burst) => burst.id !== id)), FX_LIFETIME_MS);
  }, []);

  const layer = bursts.map((burst) => <CheckBurst key={burst.id} x={burst.x} y={burst.y} colorway={burst.colorway} />);
  return { columnRef, fire, layer };
}
