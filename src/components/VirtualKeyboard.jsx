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

  // preventDefault on pointer down keeps focus in the field, so the caret and keyboard stay put
  const keep = (event) => event.preventDefault();

  const keyProps = (onPress) => ({ type: 'button', tabIndex: -1, onPointerDown: keep, onClick: onPress });

  return createPortal(
    <div className="vk" ref={panelRef} role="group" aria-label="Keyboard" onPointerDown={keep} onMouseDown={keep}>
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className={`vk-row vk-row-${rowIndex} ${isEmoji ? 'vk-emoji-row' : ''}`}>
          {rowIndex === 2 && !isEmoji && (
            <button {...keyProps(layer === 'letters' ? () => setIsShifted((on) => !on) : () => setLayer(layer === 'numbers' ? 'symbols' : 'numbers'))} className={`vk-key vk-wide ${layer === 'letters' && isShifted ? 'is-on' : ''}`} aria-label={layer === 'letters' ? 'Shift' : layer === 'numbers' ? 'More symbols' : 'Numbers'} aria-pressed={layer === 'letters' ? isShifted : undefined}>
              {layer === 'letters' ? <Icon name="shift" /> : layer === 'numbers' ? '#+=' : '123'}
            </button>
          )}
          {row.map((character) => (
            <button key={character} {...keyProps(() => typeKey(character))} className="vk-key">
              {shownCharacter(character)}
            </button>
          ))}
          {rowIndex === 2 && !isEmoji && (
            <button
              type="button"
              tabIndex={-1}
              className="vk-key vk-wide"
              aria-label="Delete"
              onPointerDown={(event) => {
                event.preventDefault();
                startBackspace();
              }}
              onPointerUp={stopRepeat}
              onPointerLeave={stopRepeat}
              onPointerCancel={stopRepeat}
            >
              <Icon name="backspace" />
            </button>
          )}
        </div>
      ))}
      <div className="vk-row vk-row-bottom">
        <button {...keyProps(() => setLayer(layer === 'letters' ? 'numbers' : 'letters'))} className="vk-key vk-wide" aria-label={layer === 'letters' ? 'Numbers' : 'Letters'}>
          {layer === 'letters' ? '123' : 'ABC'}
        </button>
        {!isEmoji && (
          <button {...keyProps(() => setLayer('emoji'))} className="vk-key vk-wide vk-emoji-key" aria-label="Emoji">
            😊
          </button>
        )}
        <button {...keyProps(() => typeKey(' '))} className="vk-key vk-space" aria-label="Space">
          space
        </button>
        {isEmoji && (
          <button
            type="button"
            tabIndex={-1}
            className="vk-key vk-wide"
            aria-label="Delete"
            onPointerDown={(event) => {
              event.preventDefault();
              startBackspace();
            }}
            onPointerUp={stopRepeat}
            onPointerLeave={stopRepeat}
            onPointerCancel={stopRepeat}
          >
            <Icon name="backspace" />
          </button>
        )}
        <button {...keyProps(pressEnter)} className="vk-key vk-wide vk-enter">
          {enterLabel}
        </button>
      </div>
    </div>,
    document.body,
  );
}
