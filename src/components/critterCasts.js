// Who appears on which screen. Sylvie and China (the two cats) and the sprites are the same
// critters as the weather app. On a wide screen both panes show at once, so each pane gets
// its own group to keep the same cat from appearing twice.

function animal(id, name, colorway, eyes = 'happy') {
  return { id, name, creature: 'cat', colorway, eyes, accessories: [], idleMotion: eyes === 'sleepy' ? 'sleep' : 'breathe' };
}

function sprite(id, colorway) {
  return { id, name: 'Sprite', creature: 'sprite', colorway, eyes: 'normal', accessories: [], idleMotion: 'breathe' };
}

export const CASTS = {
  home: [animal('home-china', 'China', 'china'), sprite('home-lilac', 'spriteLilac'), sprite('home-mint', 'spriteMint')],
  list: [animal('list-sylvie', 'Sylvie', 'sylvie'), sprite('list-pink', 'spritePink'), sprite('list-peach', 'spritePeach')],
};

// Dancers on the loading screen
export const DANCER_COLORWAYS = ['spritePink', 'spriteMint', 'spriteSun', 'spriteBlue', 'spriteLilac'];
