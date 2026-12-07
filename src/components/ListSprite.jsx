import PixelIcon from './PixelIcon.jsx';
import PixelSprite from './PixelSprite.jsx';
import { swatchOf } from '../utils/lists.js';

/**
 * A list's picture. A list with an icon wears it as an original pixel icon on a soft tile in the list's colour.
 * The smart lists (Today, All...) and tags have no icon, so they keep their little sprite.
 */
export default function ListSprite({ color, icon }) {
  if (icon) {
    return (
      <span className="list-sprite list-badge" style={{ '--badge-tint': swatchOf(color) }} aria-hidden="true">
        <PixelIcon name={icon} />
      </span>
    );
  }
  return (
    <span className="list-sprite" aria-hidden="true">
      <PixelSprite creature="sprite" colorway={color} eyes="normal" />
    </span>
  );
}
