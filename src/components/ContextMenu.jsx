import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon.jsx';

const EDGE_GAP_PX = 10;

/**
 * A small floating menu opened at a point on screen (right click, long press or a button).
 * items: [{ label, icon, onSelect, isDanger, isHidden }, ...] and a { divider: true } between groups.
 */
export default function ContextMenu({ x, y, items, onClose }) {
  const menuRef = useRef(null);
  const [position, setPosition] = useState({ left: x, top: y });

  // Keep the menu fully on screen, flipping above or left of the point if it would overflow
  useLayoutEffect(() => {
    const box = menuRef.current.getBoundingClientRect();
    const left = Math.max(EDGE_GAP_PX, Math.min(x, window.innerWidth - box.width - EDGE_GAP_PX));
    const top = Math.max(EDGE_GAP_PX, Math.min(y, window.innerHeight - box.height - EDGE_GAP_PX));
    setPosition({ left, top });
  }, [x, y]);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  const visibleItems = items.filter((item) => !item.isHidden);

  return createPortal(
    <div className="menu-backdrop" onMouseDown={onClose} onContextMenu={(event) => { event.preventDefault(); onClose(); }}>
      <ul
        className="context-menu"
        ref={menuRef}
        role="menu"
        style={{ left: position.left, top: position.top }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {visibleItems.map((item, index) =>
          item.divider ? (
            <li key={`divider-${index}`} className="menu-divider" role="separator" />
          ) : (
            <li key={item.label} role="none">
              <button
                type="button"
                role="menuitem"
                className={`menu-item ${item.isDanger ? 'is-danger' : ''}`}
                onClick={() => {
                  onClose();
                  item.onSelect();
                }}
              >
                <span>{item.label}</span>
                {item.icon && <Icon name={item.icon} />}
              </button>
            </li>
          ),
        )}
      </ul>
    </div>,
    document.body,
  );
}
