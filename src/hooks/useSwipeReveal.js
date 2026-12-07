import { useRef, useState } from 'react';

const SWIPE_START_PX = 8; // how far a finger must move sideways before it counts as a swipe

/**
 * Lets a row slide to the left to reveal a button behind it (Delete), like the rows in Apple's apps.
 * It slides at most openPx, stays open if let go past halfway and snaps back otherwise.
 * Spread `bind` onto the sliding element. Call wasSwipe() in a click handler to ignore the tap
 * that ends a swipe. Mostly vertical movement is left alone so the page still scrolls.
 */
export default function useSwipeReveal({ isEnabled, openPx }) {
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touch = useRef({ startX: 0, startY: 0, startOffset: 0, isSwiping: false, didSwipe: false });

  const onPointerDown = (event) => {
    if (!isEnabled) return;
    touch.current = { startX: event.clientX, startY: event.clientY, startOffset: offset, isSwiping: false, didSwipe: false };
  };

  const onPointerMove = (event) => {
    // A mouse only swipes while its button is held down
    if (!isEnabled || (event.pointerType === 'mouse' && event.buttons === 0)) return;
    const state = touch.current;
    const moveX = event.clientX - state.startX;
    const moveY = event.clientY - state.startY;
    if (!state.isSwiping) {
      if (Math.abs(moveX) < SWIPE_START_PX || Math.abs(moveX) < Math.abs(moveY)) return;
      state.isSwiping = true;
      setIsDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    state.didSwipe = true;
    setOffset(Math.max(-openPx, Math.min(0, state.startOffset + moveX)));
  };

  const onPointerEnd = () => {
    const state = touch.current;
    if (!state.isSwiping) return;
    state.isSwiping = false;
    setIsDragging(false);
    setOffset((current) => (current < -openPx / 2 ? -openPx : 0));
  };

  /** True once, right after a swipe finished, so the tap that ends it does not also open the row. */
  const wasSwipe = () => {
    const didSwipe = touch.current.didSwipe;
    touch.current.didSwipe = false;
    return didSwipe;
  };

  return {
    offset,
    isDragging,
    close: () => setOffset(0),
    wasSwipe,
    bind: { onPointerDown, onPointerMove, onPointerUp: onPointerEnd, onPointerCancel: onPointerEnd },
  };
}
