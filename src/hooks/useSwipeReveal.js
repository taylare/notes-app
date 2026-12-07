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

  // Shared by the pointer (mouse) and touch paths: begin tracking a finger or cursor
  const startTracking = (x, y) => {
    touch.current = { startX: x, startY: y, startOffset: offset, isSwiping: false, didSwipe: false };
  };

  // Shared: follow the finger or cursor. Returns true once the movement counts as a sideways swipe.
  const trackMove = (x, y) => {
    const state = touch.current;
    const moveX = x - state.startX;
    const moveY = y - state.startY;
    if (!state.isSwiping) {
      if (Math.abs(moveX) < SWIPE_START_PX || Math.abs(moveX) < Math.abs(moveY)) return false;
      state.isSwiping = true;
      setIsDragging(true);
    }
    state.didSwipe = true;
    setOffset(Math.max(-openPx, Math.min(0, state.startOffset + moveX)));
    return true;
  };

  // iOS Safari can cancel pointer events part way through a drag, so fingers use the touch events
  // below and the pointer events only handle a mouse or pen.
  const onPointerDown = (event) => {
    if (!isEnabled || event.pointerType === 'touch') return;
    startTracking(event.clientX, event.clientY);
  };

  const onPointerMove = (event) => {
    // A mouse only swipes while its button is held down
    if (!isEnabled || event.pointerType === 'touch' || (event.pointerType === 'mouse' && event.buttons === 0)) return;
    if (trackMove(event.clientX, event.clientY)) event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onTouchStart = (event) => {
    if (!isEnabled) return;
    const finger = event.touches[0];
    startTracking(finger.clientX, finger.clientY);
  };

  const onTouchMove = (event) => {
    if (!isEnabled) return;
    const finger = event.touches[0];
    trackMove(finger.clientX, finger.clientY);
  };

  const onPointerEnd = (event) => {
    if (event?.pointerType === 'touch') return;
    finishSwipe();
  };

  const finishSwipe = () => {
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
    bind: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onTouchStart,
      onTouchMove,
      onTouchEnd: finishSwipe,
      onTouchCancel: finishSwipe,
    },
  };
}
