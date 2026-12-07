// The built in lists, the smart lists, and the colours a list's little sprite can have.

import { ICON_NAMES } from './pixelIcons.js';

export const DEFAULT_LIST = 'reminders';

export const SMART_IDS = ['today', 'all', 'flagged', 'completed'];

// Each list wears one of the weather app's sprites
export const LIST_COLORS = [
  { key: 'spritePink', label: 'Pink', swatch: '#ffa9cf' },
  { key: 'spritePeach', label: 'Peach', swatch: '#ffc093' },
  { key: 'spriteCoral', label: 'Coral', swatch: '#ff9d8a' },
  { key: 'spriteSun', label: 'Sunshine', swatch: '#ffd84d' },
  { key: 'spriteMint', label: 'Mint', swatch: '#8fe3b8' },
  { key: 'spriteAqua', label: 'Aqua', swatch: '#8fe8e6' },
  { key: 'spriteBlue', label: 'Sky', swatch: '#7cc4ff' },
  { key: 'spriteLilac', label: 'Lilac', swatch: '#c4a7ff' },
];

export const SMART_LISTS = {
  today: { id: 'today', name: 'Today', color: 'spriteBlue', isSmart: true },
  all: { id: 'all', name: 'All', color: 'spriteLilac', isSmart: true },
  flagged: { id: 'flagged', name: 'Flagged', color: 'spritePeach', isSmart: true },
  completed: { id: 'completed', name: 'Completed', color: 'spriteMint', isSmart: true },
};

// The list every reminder lands in when nothing else is chosen. It cannot be deleted.
/** The original pixel-art pictures a list can wear (drawn in pixelIcons.js). */
export const LIST_ICONS = ICON_NAMES;
export const DEFAULT_ICON = 'blossom';

export const BUILT_IN_LIST = { id: DEFAULT_LIST, name: 'Reminders', color: 'spritePink', icon: DEFAULT_ICON, isSystem: true };

/** The soft tint behind a list's icon, taken from the list's colour. */
export function swatchOf(colorKey) {
  return LIST_COLORS.find((choice) => choice.key === colorKey)?.swatch ?? LIST_COLORS[0].swatch;
}

export const isSmartScope = (scope) => SMART_IDS.includes(scope);
export const isTagScope = (scope) => typeof scope === 'string' && scope.startsWith('tag:');
export const tagOf = (scope) => scope.slice(4);

/** A bright accent for a list, used for its title and its reminders' circles. */
export function accentOf(colorKey) {
  return LIST_COLORS.find((color) => color.key === colorKey)?.swatch ?? LIST_COLORS[0].swatch;
}
