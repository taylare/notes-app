// Who appears on which screen. Sylvie and China (the two cats) and the sprites are the same
// critters as the weather app. On a wide screen all three panes show at once, so each pane
// gets its own group to keep the same cat from appearing twice.

function animal(id, name, colorway, eyes = 'happy') {
  return { id, name, creature: 'cat', colorway, eyes, accessories: [], idleMotion: eyes === 'sleepy' ? 'sleep' : 'breathe' };
}

function sprite(id, colorway) {
  return { id, name: 'Sprite', creature: 'sprite', colorway, eyes: 'normal', accessories: [], idleMotion: 'breathe' };
}

export const CASTS = {
  folders: [animal('folders-china', 'China', 'china'), sprite('folders-lilac', 'spriteLilac'), sprite('folders-mint', 'spriteMint')],
  list: [animal('list-sylvie', 'Sylvie', 'sylvie'), sprite('list-pink', 'spritePink'), sprite('list-peach', 'spritePeach')],
  editor: [animal('editor-china', 'China', 'china'), sprite('editor-sun', 'spriteSun'), sprite('editor-blue', 'spriteBlue')],
};

// The same pane on a small screen, where only one pane shows at a time and the cats can pick
export const SOLO_CASTS = {
  folders: CASTS.folders,
  list: CASTS.list,
  editor: [animal('solo-sylvie', 'Sylvie', 'sylvie'), sprite('solo-sun', 'spriteSun'), sprite('solo-pink', 'spritePink')],
};

// Dancers on the loading screen
export const DANCER_COLORWAYS = ['spritePink', 'spriteMint', 'spriteSun', 'spriteBlue', 'spriteLilac'];
