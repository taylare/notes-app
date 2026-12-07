import PixelSprite from './PixelSprite.jsx';

/** A list's little sprite, in the list's own colour. */
export default function ListSprite({ color }) {
  return (
    <span className="list-sprite" aria-hidden="true">
      <PixelSprite creature="sprite" colorway={color} eyes="normal" />
    </span>
  );
}
