import { useEffect, useState } from 'react';
import PixelSprite from './PixelSprite.jsx';
import { DANCER_COLORWAYS } from './critterCasts.js';

const FADE_OUT_MS = 450; // must match the opacity transition in stage.css

/**
 * Full screen loading page: a row of sprites hopping and dancing above the words "opening reminders".
 * Each sprite is drawn twice, arms down and arms up, and the CSS flips between the two to make it dance.
 * When isVisible turns false the screen fades out and then removes itself.
 */
export default function LoadingScreen({ isVisible }) {
  const [isMounted, setIsMounted] = useState(true);

  useEffect(() => {
    if (isVisible) {
      setIsMounted(true);
      return undefined;
    }
    const timerId = setTimeout(() => setIsMounted(false), FADE_OUT_MS);
    return () => clearTimeout(timerId);
  }, [isVisible]);

  if (!isMounted) return null;

  return (
    <div className={`loading-screen ${isVisible ? '' : 'is-leaving'}`} role="status" aria-live="polite">
      <div className="loading-dancers" aria-hidden="true">
        {DANCER_COLORWAYS.map((colorway, index) => (
          <div key={colorway} className="loading-dancer" style={{ '--index': index }}>
            <span className="loading-sprite">
              <span className="loading-pose loading-pose-down">
                <PixelSprite creature="sprite" colorway={colorway} eyes="happy" />
              </span>
              <span className="loading-pose loading-pose-up">
                <PixelSprite creature="sprite" colorway={colorway} eyes="happy" accessories={['raised']} />
              </span>
            </span>
            <span className="loading-shadow" />
          </div>
        ))}
      </div>

      <p className="loading-text">opening reminders</p>
    </div>
  );
}
