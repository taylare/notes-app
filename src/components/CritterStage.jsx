import { useLayoutEffect, useRef, useState } from 'react';
import PixelSprite from './PixelSprite.jsx';
import PixelItem from './PixelItem.jsx';
import { CANVAS, PIXEL_SCALE } from './sprites.js';
import useCritterWorld from '../hooks/useCritterWorld.js';

// Sizes come straight from the art, so every critter's pixels are exactly the same size
// Sprites are drawn at 1.5 screen pixels per art pixel (like the Weather app), so they sit below the cats' size
const SPRITE_PIXEL_SCALE = 1.5;
const SIZES = { animal: CANVAS.animal.width * PIXEL_SCALE, sprite: CANVAS.sprite.width * SPRITE_PIXEL_SCALE };
const CANVAS_RATIO = CANVAS.animal.height / CANVAS.animal.width;
const EMPTY_ROW_UNDER_FEET_PX = PIXEL_SCALE; // every drawing leaves one blank row at the bottom
const PLATFORM_INSET_PX = 22; // keeps feet on the flat part of a rounded card edge
const FEET_SINK_PX = 1; // feet press slightly into the card edge so nobody floats

// Little pictures that pop up over a critter's head
const EMOTE_GLYPHS = { heart: '💗', sparkle: '✨' };

const EMPTY_METRICS = { platforms: [], sizes: SIZES };

/** Reads where every card sits, relative to the pane the critters are drawn in. */
function measureWorld(layer) {
  const column = layer.parentElement;
  const columnBox = column.getBoundingClientRect();

  const platforms = [...column.querySelectorAll('[data-platform]')].map((card) => {
    const box = card.getBoundingClientRect();
    return {
      left: box.left - columnBox.left + PLATFORM_INSET_PX,
      top: box.top - columnBox.top,
      width: Math.max(0, box.width - PLATFORM_INSET_PX * 2),
    };
  });

  return { platforms, sizes: SIZES };
}

// Where a critter's box sits, so its feet land on the top edge of its card
function placeCritter(critter, size, platform) {
  const height = size * CANVAS_RATIO;

  // Whole pixels keep the art crisp
  return {
    left: Math.round(platform.left + critter.x * Math.max(0, platform.width - size)),
    top: Math.round(platform.top - height + EMPTY_ROW_UNDER_FEET_PX + FEET_SINK_PX),
    height,
  };
}

/**
 * The critters live in a layer on top of a scrolling pane, so they scroll along with the cards
 * they stand on. They are purely decorative, so the whole layer is hidden from screen
 * readers and ignores taps.
 */
export default function CritterStage({ cast, isCalm = false, cheerSignal = 0 }) {
  const layerRef = useRef(null);
  const metricsRef = useRef(EMPTY_METRICS);
  const [metrics, setMetrics] = useState(EMPTY_METRICS);

  // Measure now, and again whenever the cards move or change size
  useLayoutEffect(() => {
    const layer = layerRef.current;
    let frame = 0;

    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = measureWorld(layer);
        // Only update when something moved, which also avoids needless redraws
        if (JSON.stringify(next) !== JSON.stringify(metricsRef.current)) {
          metricsRef.current = next;
          setMetrics(next);
        }
      });
    };

    const column = layer.parentElement;
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(column);

    // Watching each card too catches one growing while another shrinks, which leaves the
    // column the same size. Cards come and go as notes change, so new ones get picked up here.
    const watchedCards = new WeakSet();
    const watchNewCards = () => {
      column.querySelectorAll('[data-platform]').forEach((card) => {
        if (watchedCards.has(card)) return;
        watchedCards.add(card);
        resizeObserver.observe(card);
      });
    };
    const mutationObserver = new MutationObserver(() => {
      watchNewCards();
      measure();
    });
    mutationObserver.observe(column, { childList: true, subtree: true });

    watchNewCards();
    measure();
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure);

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const { critters } = useCritterWorld({
    cast,
    metricsRef,
    platformCount: metrics.platforms.length,
    isCalm,
    cheerSignal,
  });

  return (
    <div className="critter-layer" ref={layerRef} aria-hidden="true">
      {cast.map((member) => {
        const critter = critters[member.id];
        const platform = critter && metrics.platforms[critter.platform];
        if (!critter || !platform) return null;

        const isSprite = member.creature === 'sprite';
        const size = isSprite ? metrics.sizes.sprite : metrics.sizes.animal;
        const spot = placeCritter(critter, size, platform);
        const isMoving = critter.action === 'walk' || critter.action === 'jump';

        // Sprites lift their arms whenever they carry something
        const accessories = critter.holding ? [...member.accessories, 'raised'] : member.accessories;
        const motionClass = critter.action === 'idle' ? `motion-${member.idleMotion}` : `motion-${critter.action}`;

        return (
          <div
            key={member.id}
            className={`critter critter-${isSprite ? 'sprite' : 'animal'} is-${critter.action}`}
            style={{
              left: spot.left,
              top: spot.top,
              width: size,
              zIndex: critter.platform * 2 + (isSprite ? 1 : 0),
              transitionDuration: isMoving ? `${critter.moveMs}ms` : '0ms',
              '--w': `${size}px`,
              '--move-ms': `${critter.moveMs}ms`,
              '--lift': `${critter.jumpLift}px`,
            }}
          >
            <span className={`critter-body ${motionClass} ${critter.action === 'jump' ? (critter.jumpKey % 2 ? 'jump-odd' : 'jump-even') : ''}`}>
              <span className={`critter-flip ${critter.facing < 0 ? 'is-flipped' : ''}`}>
                <PixelSprite
                  creature={member.creature}
                  colorway={member.colorway}
                  eyes={member.eyes}
                  accessories={accessories}
                  label={member.name}
                />
              </span>

              {critter.holding && (
                <span className="held">
                  <span key={critter.holding} className="held-item">
                    {/* Drawn as pixel art too, so what they hold matches the critters */}
                    <PixelItem item={critter.holding} />
                  </span>
                </span>
              )}

              {member.eyes === 'sleepy' && !isSprite && (
                <span className="zzz">
                  z<span>z</span>
                </span>
              )}
            </span>

            {critter.fx && (
              <span key={critter.fxKey} className="emote">
                {EMOTE_GLYPHS[critter.fx]}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
