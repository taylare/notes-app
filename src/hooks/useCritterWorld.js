import { useEffect, useRef, useState } from 'react';

// ---------------------------------------------------------------------------
// The critters' little world. Each critter lives on one "platform" (the top
// edge of a card) at a spot along it (x, from 0 on the left to 1 on the right).
// They wander, hop between cards, say hello and swap their treasures.
// Checking something off in a note makes everyone cheer.
//
// This hook only decides WHAT happens. CritterStage draws it, and the CSS
// transitions on left/top do the actual walking and hopping.
// ---------------------------------------------------------------------------

// Walking speeds in pixels per second
const WALK_SPEED = { animal: 28, sprite: 58 };

// Hopping between cards
const HOP_BASE_MS = 650;
const HOP_EXTRA_MS_PER_PX = 0.8; // longer jumps take longer
const HOP_MAX_MS = 1300;
const HOP_MIN_LIFT_PX = 36;
const HOP_MAX_LIFT_PX = 110;

// Timing of everyday life (milliseconds)
const IDLE_PAUSE_RANGE = [1800, 5200];
const FIRST_MOVE_DELAY_RANGE = [300, 2600];
const CHEER_MS = 850;
const EMOTE_CLEAR_MS = 1500; // how long a floating heart stays up
const MEETING_GAP_FACTOR = 0.9; // how close two critters stand when they meet

// Sprites only sometimes carry something
const START_HOLDING_CHANCE = 0.35;
const PUT_DOWN_CHANCE = 0.45;
const PICK_UP_CHANCE = 0.2;

// What the sprites like to carry around
const TREASURES = ['🌸', '🍓', '✏️', '⭐', '🍡', '💌', '🌷'];

// What each critter might do next, as running totals out of 1
const ACTION_ODDS = {
  sprite: { wander: 0.3, hop: 0.65 }, // the rest is "say hello"
  animal: { wander: 0.35, hop: 0.72 },
};

const randomBetween = (min, max) => min + Math.random() * (max - min);
const randomFrom = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * @param cast            the critters on this screen (see critterCasts.js)
 * @param metricsRef      ref holding { platforms: [{ left, top, width }], sizes: { animal, sprite } }
 * @param platformCount   how many cards the critters can stand on right now
 * @param isCalm          true while you are typing: critters stay put instead of wandering about
 * @param cheerSignal     a number that goes up every time something is checked off
 */
export default function useCritterWorld({ cast, metricsRef, platformCount, isCalm, cheerSignal }) {
  const [critters, setCritters] = useState({});

  // Scripts read the newest values without having to restart
  const castRef = useRef(cast);
  const calmRef = useRef(isCalm);
  const cheerRef = useRef(null);
  castRef.current = cast;
  calmRef.current = isCalm;

  // A restart is only needed when the critters themselves change
  const castKey = cast.map((member) => member.id).join('|');

  useEffect(() => {
    if (platformCount < 1) return undefined;

    let isStopped = false;
    const timers = new Set();
    const busy = new Set(); // critters in the middle of an activity
    const memberById = Object.fromEntries(castRef.current.map((member) => [member.id, member]));
    const ids = castRef.current.map((member) => member.id);

    const metrics = () => metricsRef.current;
    const isSprite = (id) => memberById[id].creature === 'sprite';
    const sizeOf = (id) => metrics().sizes[isSprite(id) ? 'sprite' : 'animal'];
    const isAsleep = (id) => memberById[id].eyes === 'sleepy' && !isSprite(id);
    const trackLength = (platform, id) => Math.max(1, metrics().platforms[platform].width - sizeOf(id));

    // ---------------------------------------------------------- state --
    const live = {};
    ids.forEach((id, index) => {
      // Spread everyone out over the cards to start with
      const holdsSomething = isSprite(id) && Math.random() < START_HOLDING_CHANCE;
      live[id] = {
        platform: index % platformCount,
        x: randomBetween(0.1, 0.9),
        facing: Math.random() < 0.5 ? 1 : -1,
        action: 'idle', // idle | walk | jump | cheer
        moveMs: 0,
        jumpKey: 0,
        jumpLift: HOP_MIN_LIFT_PX,
        holding: holdsSomething ? randomFrom(TREASURES) : null,
        fx: null, // a floating heart over the head
        fxKey: 0,
      };
    });
    setCritters({ ...live });

    const patch = (id, changes) => {
      if (isStopped) return;
      live[id] = { ...live[id], ...changes };
      setCritters({ ...live });
    };

    const sleep = (ms) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => {
          timers.delete(timer);
          resolve();
        }, ms);
        timers.add(timer);
      });

    const later = (ms, task) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        task();
      }, ms);
      timers.add(timer);
    };

    // ----------------------------------------------------- primitives --
    async function walkTo(id, x, speed = WALK_SPEED[isSprite(id) ? 'sprite' : 'animal']) {
      const current = live[id];
      const distance = Math.abs(x - current.x) * trackLength(current.platform, id);
      if (distance < 2) return;

      const duration = (distance / speed) * 1000;
      patch(id, { x, facing: x > current.x ? 1 : -1, action: 'walk', moveMs: duration });
      await sleep(duration);
      patch(id, { action: 'idle' });
    }

    async function hopTo(id, platform, x) {
      const current = live[id];
      const { platforms } = metrics();
      const verticalGap = Math.abs(platforms[platform].top - platforms[current.platform].top);
      const duration = clamp(HOP_BASE_MS + verticalGap * HOP_EXTRA_MS_PER_PX, HOP_BASE_MS, HOP_MAX_MS);

      patch(id, {
        platform,
        x,
        action: 'jump',
        moveMs: duration,
        jumpKey: current.jumpKey + 1,
        jumpLift: clamp(HOP_MIN_LIFT_PX + verticalGap * 0.25, HOP_MIN_LIFT_PX, HOP_MAX_LIFT_PX),
      });
      await sleep(duration);
      patch(id, { action: 'idle' });
    }

    // Walks (and hops one card at a time) until the critter reaches a spot on a card
    async function goTo(id, platform, x, speed) {
      while (live[id].platform !== platform) {
        const step = Math.sign(platform - live[id].platform);
        await hopTo(id, live[id].platform + step, live[id].x);
      }
      await walkTo(id, x, speed);
    }

    function showEmote(id, emote) {
      patch(id, { fx: emote, fxKey: live[id].fxKey + 1 });
      later(EMOTE_CLEAR_MS, () => patch(id, { fx: null }));
    }

    async function cheer(cheeringIds, emote) {
      cheeringIds.forEach((id) => {
        patch(id, { action: 'cheer' });
        if (emote) showEmote(id, emote);
      });
      await sleep(CHEER_MS);
      cheeringIds.forEach((id) => patch(id, { action: 'idle' }));
    }

    // Anyone awake and not mid walk joins in when something is checked off
    cheerRef.current = () => {
      const cheerers = ids.filter((id) => !busy.has(id) && !isAsleep(id));
      if (cheerers.length === 0) return;
      cheerers.forEach((id) => busy.add(id));
      cheer(cheerers, 'heart').finally(() => cheerers.forEach((id) => busy.delete(id)));
    };

    // -------------------------------------------------- interactions --
    // Two critters on the same card walk up to each other and celebrate.
    // If both are sprites, they may also swap what they are carrying.
    async function greet(firstId, secondId) {
      const [leftId, rightId] = live[firstId].x <= live[secondId].x ? [firstId, secondId] : [secondId, firstId];
      const platform = live[firstId].platform;
      const gap = ((sizeOf(leftId) + sizeOf(rightId)) / 2) * MEETING_GAP_FACTOR;
      const gapFraction = gap / trackLength(platform, leftId);
      const meetingPoint = clamp((live[leftId].x + live[rightId].x) / 2, gapFraction / 2, 1 - gapFraction / 2);

      await Promise.all([
        walkTo(leftId, meetingPoint - gapFraction / 2),
        walkTo(rightId, meetingPoint + gapFraction / 2),
      ]);
      patch(leftId, { facing: 1 });
      patch(rightId, { facing: -1 });
      await cheer([leftId, rightId], 'heart');

      if (isSprite(leftId) && isSprite(rightId)) {
        const leftItem = live[leftId].holding;
        patch(leftId, { holding: live[rightId].holding });
        patch(rightId, { holding: leftItem });
      }
    }

    // Sprites now and then put their treasure down, or find a new one
    function tidyHands(id) {
      if (!isSprite(id)) return;
      const current = live[id].holding;
      if (current && Math.random() < PUT_DOWN_CHANCE) {
        patch(id, { holding: null });
      } else if (!current && Math.random() < PICK_UP_CHANCE) {
        patch(id, { holding: randomFrom(TREASURES) });
      }
    }

    // Something for each critter to do whenever it gets bored
    async function doSomething(id) {
      const odds = ACTION_ODDS[isSprite(id) ? 'sprite' : 'animal'];
      const roll = Math.random();
      const current = live[id];

      if (roll < odds.wander) {
        await walkTo(id, randomBetween(0.05, 0.95));
        tidyHands(id);
      } else if (roll < odds.hop && platformCount > 1) {
        const otherCards = Array.from({ length: platformCount }, (_, platform) => platform).filter(
          (platform) => platform !== current.platform,
        );
        await goTo(id, randomFrom(otherCards), randomBetween(0.1, 0.9));
      } else {
        const friends = ids.filter(
          (other) =>
            other !== id && !busy.has(other) && !isAsleep(other) && live[other].platform === current.platform,
        );
        if (friends.length === 0) {
          await walkTo(id, randomBetween(0.05, 0.95));
          return;
        }
        const friendId = randomFrom(friends);
        busy.add(friendId);
        try {
          await greet(id, friendId);
        } finally {
          busy.delete(friendId);
        }
      }
    }

    async function lifeOf(id) {
      await sleep(randomBetween(...FIRST_MOVE_DELAY_RANGE));
      // Loops until the effect is cleaned up, which clears every pending timer
      while (!isStopped) {
        await sleep(randomBetween(...IDLE_PAUSE_RANGE));
        // While you type, everyone sits quietly instead of pacing about
        if (busy.has(id) || isAsleep(id) || calmRef.current) continue;

        busy.add(id);
        try {
          await doSomething(id);
        } finally {
          busy.delete(id);
        }
      }
    }

    // --------------------------------------------------------- start --
    // People who prefer calmer screens get critters that simply stand there
    if (!prefersReducedMotion()) ids.forEach((id) => lifeOf(id));

    return () => {
      isStopped = true;
      cheerRef.current = null;
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, [castKey, platformCount, metricsRef]);

  // Every new signal is a cheer, but the first value is just the starting point
  const lastSignalRef = useRef(cheerSignal);
  useEffect(() => {
    if (cheerSignal === lastSignalRef.current) return;
    lastSignalRef.current = cheerSignal;
    if (!prefersReducedMotion()) cheerRef.current?.();
  }, [cheerSignal]);

  return { critters };
}
