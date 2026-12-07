import { useEffect, useState } from 'react';

const WIDE_QUERY = '(min-width: 900px)';

/** True once the screen is wide enough to show folders, notes and the editor side by side. */
export function useIsWide() {
  const [isWide, setIsWide] = useState(() => window.matchMedia(WIDE_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(WIDE_QUERY);
    const update = () => setIsWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return isWide;
}

/**
 * Keeps --app-height equal to the part of the screen you can actually see.
 * When the phone keyboard opens it shrinks, so the toolbar rides above the keyboard
 * instead of hiding behind it. Returns true while the keyboard is open.
 */
export function useVisibleHeight() {
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    const viewport = window.visualViewport;
    const update = () => {
      const height = viewport ? viewport.height : window.innerHeight;
      document.documentElement.style.setProperty('--app-height', `${Math.round(height)}px`); // the in-app keyboard is subtracted in CSS via --vk-offset
      // The keyboard is open when a lot of the screen has gone missing
      const keyboardIsOpen = window.innerHeight - height > 140;
      setIsKeyboardOpen(keyboardIsOpen);
      // Lets the CSS tighten pop up forms while the keyboard takes half the screen
      document.documentElement.dataset.keyboard = keyboardIsOpen || document.documentElement.dataset.vk === 'open' ? 'open' : 'closed';
      // iOS scrolls the whole page up to show the caret, which would drag the app off screen
      if (viewport && viewport.offsetTop !== 0) window.scrollTo(0, 0);
    };
    update();
    viewport?.addEventListener('resize', update);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      viewport?.removeEventListener('resize', update);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return isKeyboardOpen;
}
