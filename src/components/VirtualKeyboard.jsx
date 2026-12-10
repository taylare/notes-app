import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';
import { isVkField } from '../utils/virtualKeyboard.js';

// The four layers of the keyboard: letters, numbers, extra symbols and a small set of popular emoji
const LETTER_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((row) => Array.from(row));
const NUMBER_ROWS = ['1234567890', '-/:;()$&@"', ".,?!'#%+="].map((row) => Array.from(row));
const SYMBOL_ROWS = ['[]{}#%^*+=', '_\\|~<>€£¥•', ".,?!'\":;/"].map((row) => Array.from(row));

// Thirty favourites, kept as whole strings because some (like the heart) are more than one character
const EMOJI_ROWS = [
  ['😊', '😂', '🥰', '😍', '😭', '😅', '🤣', '😘', '🥹', '😎'],
  ['🤗', '😴', '🙏', '👍', '👏', '🎉', '❤️', '💖', '✨', '🌸'],
  ['🐸', '🐝', '🍄', '🌈', '⭐', '🔥', '🎂', '🛒', '🏠', '🎁'],
];

const REPEAT_DELAY_MS = 380; // how long backspace is held before it starts repeating
const REPEAT_RATE_MS = 55; // how fast it repeats once going

/** The field the keyboard is typing into, or null when none is focused. */
const focusedField = () => (isVkField(document.activeElement) ? document.activeElement : null);

/** Inserts text where the caret is, and tells React the field changed. */
function insertText(field, text) {
  const maxLength = field.maxLength > 0 ? field.maxLength : Infinity;
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  if (field.value.length - (end - start) + text.length > maxLength) return;
  field.setRangeText(text, start, end, 'end');
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
}

/** Deletes the selection, or the character before the caret. */
function deleteBackwards(field) {
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  if (start === end && start === 0) return;
  if (start === end) {
    // An emoji is two code units, so step back over both
    const before = field.value.slice(0, start);
    const lastCharacter = Array.from(before).pop() ?? '';
    field.setRangeText('', start - lastCharacter.length, start, 'end');
  } else {
    field.setRangeText('', start, end, 'end');
  }
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContentBackward' }));
}

/** A new sentence starts with a capital, so shift switches itself on at the start and after ". " */
function wantsCapital(field) {
  if (!field || field.dataset.vk === 'lower') return false;
  const before = field.value.slice(0, field.selectionStart ?? field.value.length);
  return before.length === 0 || /(^|[.!?]\s+|\n)$/.test(before);
}

/**
 * The in-app pastel keyboard. It sits at the bottom of the screen whenever a field marked with
 * vkField is focused, and types straight into that field. Mounted once, in App.
 */
export default function VirtualKeyboard() {
  const [isOpen, setIsOpen] = useState(false);
  const [layer, setLayer] = useState('letters'); // letters | numbers | symbols
  const [isShifted, setIsShifted] = useState(true);
  const [enterLabel, setEnterLabel] = useState('done');
  const panelRef = useRef(null);
  const repeatRef = useRef({ delay: null, rate: null });
  const actionsRef = useRef({}); // key id -> what it does, refreshed every render so it never goes stale
  const activeKeyRef = useRef(null); // the key button the finger is on right now
  const isDownRef = useRef(false);
  const [downKey, setDownKey] = useState(null); // drives the pressed look and the preview bubble

  /** Syncs the shift key with where the caret is */
  const refreshShift = useCallback(() => setIsShifted(wantsCapital(focusedField())), []);

  // Show the keyboard when a keyboard-friendly field gains focus, hide it when focus leaves
  useEffect(() => {
    const onFocusIn = (event) => {
      if (!isVkField(event.target)) return;
      setIsOpen(true);
      setLayer(event.target.dataset.vkLayer === 'numbers' ? 'numbers' : 'letters');
      setEnterLabel(event.target.tagName === 'TEXTAREA' ? 'return' : event.target.dataset.vkEnter === 'submit' ? 'add' : 'done');
      refreshShift();
      // Keep the field in view above the keyboard
      requestAnimationFrame(() => event.target.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }));
    };
    const onFocusOut = () => {
      // Focus moves between fields in one go, so wait a tick before deciding the keyboard is not needed
      setTimeout(() => {
        if (!isVkField(document.activeElement)) setIsOpen(false);
      }, 0);
    };
    // iOS does not blur a field when you tap blank space, so do it ourselves
    const onPointerDown = (event) => {
      if (panelRef.current?.contains(event.target) || isVkField(event.target)) return;
      if (isVkField(document.activeElement)) document.activeElement.blur();
    };
    // Moving the caret by tapping inside the text changes whether a capital is wanted
    const onSelectionChange = () => {
      if (isVkField(document.activeElement)) refreshShift();
    };
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('selectionchange', onSelectionChange);
    return () => {
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('selectionchange', onSelectionChange);
    };
  }, [refreshShift]);

  // Tell the page how much room the keyboard takes, so panes and pop ups sit above it
  useEffect(() => {
    const root = document.documentElement;
    if (!isOpen) {
      root.style.setProperty('--vk-offset', '0px');
      root.dataset.vk = 'closed';
      root.dataset.keyboard = 'closed';
      return undefined;
    }
    const height = panelRef.current?.offsetHeight ?? 0;
    root.style.setProperty('--vk-offset', `${height}px`);
    root.dataset.vk = 'open';
    root.dataset.keyboard = 'open'; // reuses the tighter form layout built for the phone keyboard
    const field = focusedField();
    requestAnimationFrame(() => field?.scrollIntoView?.({ block: 'nearest' }));
    return undefined;
  }, [isOpen, layer]);

  const press = (action) => {
    const field = focusedField();
    if (!field) return;
    action(field);
    refreshShift();
  };

  const typeKey = (character) =>
    press((field) => {
      insertText(field, isShifted && layer === 'letters' ? character.toUpperCase() : character);
      // Shift is a one tap capital, so it switches off after a letter
      if (isShifted) setIsShifted(false);
    });

  const pressEnter = () =>
    press((field) => {
      if (field.tagName === 'TEXTAREA') insertText(field, '\n');
      else if (field.dataset.vkEnter === 'submit' && field.form) field.form.requestSubmit();
      else field.blur();
    });

  const stopRepeat = () => {
    clearTimeout(repeatRef.current.delay);
    clearInterval(repeatRef.current.rate);
  };

  /** Backspace deletes once on press, then keeps going while held */
  const startBackspace = () => {
    press(deleteBackwards);
    stopRepeat();
    repeatRef.current.delay = setTimeout(() => {
      repeatRef.current.rate = setInterval(() => press(deleteBackwards), REPEAT_RATE_MS);
    }, REPEAT_DELAY_MS);
  };

  useEffect(() => stopRepeat, []);

  if (!isOpen) return null;

  const isEmoji = layer === 'emoji';
  const rows = layer === 'letters' ? LETTER_ROWS : layer === 'numbers' ? NUMBER_ROWS : layer === 'symbols' ? SYMBOL_ROWS : EMOJI_ROWS;
  const shownCharacter = (character) => (isShifted && layer === 'letters' ? character.toUpperCase() : character);

  // The key under a screen point, so the key you let go on is the one that types
  const keyAt = (x, y) => {
    const element = document.elementFromPoint(x, y)?.closest?.('[data-key]');
    return element && panelRef.current?.contains(element) ? element : null;
  };

  /** Moves the "finger is on this key" state, starting or stopping backspace repeat as it goes */
  const setActiveKey = (element) => {
    if (element === activeKeyRef.current) return;
    activeKeyRef.current = element;
    stopRepeat();
    if (!element) {
      setDownKey(null);
      return;
    }
    const id = element.dataset.key;
    if (id === 'backspace') startBackspace();
    // Measured from the panel, because its blur makes it the anchor for anything positioned inside it
    const box = element.getBoundingClientRect();
    const panel = panelRef.current.getBoundingClientRect();
    setDownKey({ id, preview: element.dataset.preview ?? '', left: box.left - panel.left + box.width / 2, top: box.top - panel.top });
  };

  // One set of handlers on the whole panel. Keys type when the finger lifts, on whichever key it is
  // over, so a slightly wrong touch can be slid onto the right key before letting go.
  const onPanelDown = (event) => {
    event.preventDefault(); // keeps focus (and the caret) in the field
    isDownRef.current = true;
    panelRef.current?.setPointerCapture?.(event.pointerId);
    setActiveKey(keyAt(event.clientX, event.clientY));
  };
  const onPanelMove = (event) => {
    if (isDownRef.current) setActiveKey(keyAt(event.clientX, event.clientY));
  };
  const onPanelUp = () => {
    const element = activeKeyRef.current;
    isDownRef.current = false;
    if (element && element.dataset.key !== 'backspace') actionsRef.current[element.dataset.key]?.();
    setActiveKey(null);
  };
  const onPanelCancel = () => {
    isDownRef.current = false;
    setActiveKey(null);
  };

  /** Props for one key. The action is registered by id and run from the panel handlers above. */
  const keyProps = (id, onPress, preview = '') => {
    actionsRef.current[id] = onPress;
    return {
      type: 'button',
      tabIndex: -1,
      'data-key': id,
      'data-preview': preview,
      // Real keyboard or assistive tech activation (a pointer press has detail > 0 and is handled above)
      onClick: (event) => {
        if (event.detail === 0) onPress();
      },
    };
  };
  const isDown = (id) => (downKey?.id === id ? 'is-down' : '');

  const backspaceKey = (
    <button type="button" tabIndex={-1} data-key="backspace" className={`vk-key vk-wide ${isDown('backspace')}`} aria-label="Delete">
      <Icon name="backspace" />
    </button>
  );

  const popLeft = downKey ? Math.min(Math.max(downKey.left, 34), window.innerWidth - 34) : 0;

  return createPortal(
    <div
      className="vk"
      ref={panelRef}
      role="group"
      aria-label="Keyboard"
      onPointerDown={onPanelDown}
      onPointerMove={onPanelMove}
      onPointerUp={onPanelUp}
      onPointerCancel={onPanelCancel}
      onMouseDown={(event) => event.preventDefault()}
    >
      {downKey?.preview && (
        <div className="vk-pop" style={{ left: popLeft, top: downKey.top }} aria-hidden="true">
          {downKey.preview}
        </div>
      )}
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className={`vk-row vk-row-${rowIndex} ${isEmoji ? 'vk-emoji-row' : ''}`}>
          {rowIndex === 2 && !isEmoji && (
            <button
              {...keyProps('shift', layer === 'letters' ? () => setIsShifted((on) => !on) : () => setLayer(layer === 'numbers' ? 'symbols' : 'numbers'))}
              className={`vk-key vk-wide ${layer === 'letters' && isShifted ? 'is-on' : ''} ${isDown('shift')}`}
              aria-label={layer === 'letters' ? 'Shift' : layer === 'numbers' ? 'More symbols' : 'Numbers'}
              aria-pressed={layer === 'letters' ? isShifted : undefined}
            >
              {layer === 'letters' ? <Icon name="shift" /> : layer === 'numbers' ? '#+=' : '123'}
            </button>
          )}
          {row.map((character) => (
            <button key={character} {...keyProps(`char:${character}`, () => typeKey(character), shownCharacter(character))} className={`vk-key ${isDown(`char:${character}`)}`}>
              {shownCharacter(character)}
            </button>
          ))}
          {rowIndex === 2 && !isEmoji && backspaceKey}
        </div>
      ))}
      <div className="vk-row vk-row-bottom">
        <button {...keyProps('layer', () => setLayer(layer === 'letters' ? 'numbers' : 'letters'))} className={`vk-key vk-wide ${isDown('layer')}`} aria-label={layer === 'letters' ? 'Numbers' : 'Letters'}>
          {layer === 'letters' ? '123' : 'ABC'}
        </button>
        {!isEmoji && (
          <button {...keyProps('emoji', () => setLayer('emoji'))} className={`vk-key vk-wide vk-emoji-key ${isDown('emoji')}`} aria-label="Emoji">
            😊
          </button>
        )}
        <button {...keyProps('space', () => typeKey(' '))} className={`vk-key vk-space ${isDown('space')}`} aria-label="Space">
          space
        </button>
        {isEmoji && backspaceKey}
        <button {...keyProps('enter', pressEnter)} className={`vk-key vk-wide vk-enter ${isDown('enter')}`}>
          {enterLabel}
        </button>
      </div>
    </div>,
    document.body,
  );
}
