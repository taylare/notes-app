import { useEffect, useState } from 'react';

// The sky options in settings. "scene" is the matching theme from base.css.
export const SKIES = [
  { key: 'auto', label: 'Follow the clock' },
  { key: 'meadow', label: 'Meadow', scene: 'sunny' },
  { key: 'blossom', label: 'Blossom', scene: 'sunrise' },
  { key: 'cloud', label: 'Cloudy', scene: 'cloudy' },
  { key: 'snow', label: 'Snowy', scene: 'snow' },
  { key: 'dusk', label: 'Dusk', scene: 'sunset' },
  { key: 'night', label: 'Night', scene: 'night' },
  // Gingham picnic cloths: a checked cloth with its own accent colour
  { key: 'gingham', label: 'Gingham', scene: 'gingham' },
  { key: 'strawberry', label: 'Strawberry', scene: 'strawberry' },
  { key: 'mint', label: 'Mint', scene: 'mint' },
];

// The browser toolbar colour on Android, matched to each sky
const THEME_COLORS = {
  sunny: '#cfeaff',
  sunrise: '#f4c6e0',
  cloudy: '#dde2f3',
  snow: '#dcecff',
  sunset: '#e8a0b8',
  night: '#4a4290',
  gingham: '#d6ebff',
  strawberry: '#ffdce6',
  mint: '#d8f5e8',
};

const CLOCK_CHECK_MS = 10 * 60 * 1000;

function sceneForNow() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 8) return 'sunrise';
  if (hour >= 8 && hour < 17) return 'sunny';
  if (hour >= 17 && hour < 19) return 'sunset';
  return 'night';
}

/**
 * Sets the theme on the page, so every colour in the stylesheet follows the sky.
 * Returns the scene name for the backdrop.
 */
export default function useSky(skyKey) {
  const [clockScene, setClockScene] = useState(sceneForNow);

  // Auto mode re-checks the time now and then, so the sky changes while the app stays open
  useEffect(() => {
    const timerId = setInterval(() => setClockScene(sceneForNow()), CLOCK_CHECK_MS);
    return () => clearInterval(timerId);
  }, []);

  const chosen = SKIES.find((sky) => sky.key === skyKey);
  const scene = chosen?.scene ?? clockScene;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.scene = scene;
    // Cards switch to their starry lavender look after dark
    root.dataset.daylight = scene === 'night' ? 'night' : 'day';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[scene]);
  }, [scene]);

  return scene;
}
