// The built in folders, plus the colours a folder's little sprite can have.

export const ALL_NOTES = 'all';
export const DEFAULT_FOLDER = 'notes';
export const RECENTLY_DELETED = 'trash';

// Deleted notes stay recoverable for this long, like Apple Notes
export const TRASH_RETENTION_DAYS = 30;

// Each custom folder wears one of the weather app's sprites
export const FOLDER_COLORS = [
  { key: 'spritePink', label: 'Pink', swatch: '#ffa9cf' },
  { key: 'spritePeach', label: 'Peach', swatch: '#ffc093' },
  { key: 'spriteSun', label: 'Sunshine', swatch: '#ffd84d' },
  { key: 'spriteMint', label: 'Mint', swatch: '#8fe3b8' },
  { key: 'spriteAqua', label: 'Aqua', swatch: '#8fe8e6' },
  { key: 'spriteBlue', label: 'Sky', swatch: '#7cc4ff' },
  { key: 'spriteLilac', label: 'Lilac', swatch: '#c4a7ff' },
];

export const SYSTEM_FOLDERS = {
  [ALL_NOTES]: { id: ALL_NOTES, name: 'All Notes', color: 'spriteSun', isSystem: true },
  [DEFAULT_FOLDER]: { id: DEFAULT_FOLDER, name: 'Notes', color: 'spritePink', isSystem: true },
  [RECENTLY_DELETED]: { id: RECENTLY_DELETED, name: 'Recently Deleted', color: 'spriteLilac', isSystem: true },
};

export const isTagScope = (scope) => typeof scope === 'string' && scope.startsWith('tag:');
export const tagOf = (scope) => scope.slice(4);
