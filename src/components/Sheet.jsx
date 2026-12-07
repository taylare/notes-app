import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

/**
 * A pastel pop up. It slides up from the bottom on a phone and sits in the middle on a
 * wide screen. Tapping outside it, pressing Escape or the close button all close it.
 */
export default function Sheet({ title, onClose, children, size = 'normal', focusFirstField = true }) {
  const titleId = useId();
  const panelRef = useRef(null);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);

    // Put focus inside so keyboards and screen readers land in the pop up
    // (a sheet for editing something existing skips the field, so the phone keyboard stays down)
    const firstField = focusFirstField ? panelRef.current?.querySelector('input, textarea') : null;
    (firstField ?? panelRef.current)?.focus();
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose, focusFirstField]);

  return createPortal(
    <div className="sheet-backdrop" onMouseDown={onClose}>
      <div
        className={`sheet sheet-${size}`}
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="sheet-header">
          <h2 id={titleId} className="sheet-title">
            {title}
          </h2>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** A yes or no question, with the risky answer in rose. */
export function ConfirmSheet({ title, message, confirmLabel, onConfirm, onClose }) {
  return (
    <Sheet title={title} onClose={onClose} size="small">
      <p className="sheet-message">{message}</p>
      <div className="sheet-actions">
        <button type="button" className="pill-button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="pill-button is-danger"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
