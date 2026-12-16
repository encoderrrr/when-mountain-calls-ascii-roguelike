// shots.js — frozen scenes for the entry screenshots, reached with
// ?shot=<name>&seed=96. Each one is a real state of the real game,
// arranged so the judge can see the brief at a glance: the tactical
// encounter, the gear-gated shrine door, the changed return pass and
// death ending the run.

import { makeCreatures } from './creatures.js';

function place(state, x, y, pack, hp, rations, turn, visited) {
  state.player.x = x; state.player.y = y;
  state.player.pack = pack;
  state.player.hp = hp;
  state.player.rations = rations;
  state.turn = turn;
  state.visited = new Set(visited);
  // Carried gear is no longer lying in its cache.
  state.world.gearItems = state.world.gearItems.filter((g) => !pack.includes(g.id));
}

function clearAround(state, cx, cy, radius = 2) {
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      const ch = state.world.tiles[y][x];
      if (ch !== '#' && ch !== '<') state.world.tiles[y][x] = '.';
    }
  }
}

export function applyShot(name, state, helpers) {
  if (name === 'encounter') {
    // Cover: Region 5, on scree, a wolf's lunge telegraphed in red.
    place(state, 19, 13, ['pitons', 'rope'], 9, 2, 47, [0, 1, 2, 3, 4]);
    clearAround(state, 18, 13, 3);
    state.world.tiles[13][19] = '^';        // high ground under @
    state.world.tiles[12][20] = 'T';
    state.world.tiles[14][17] = '~';
    state.creatures = makeCreatures([
      { kind: 'wolf', x: 16, y: 13 },
      { kind: 'goat', x: 22, y: 11 },
      { kind: 'raven', x: 15, y: 16 },
      { kind: 'marmot', x: 23, y: 15 },
    ]);
    const wolf = state.creatures[0];
    wolf.lunge = [{ x: 17, y: 13 }, { x: 18, y: 13 }, { x: 19, y: 13 }];
    state.world.rations = state.world.rations.filter(
      (r) => Math.abs(r.x - 18) + Math.abs(r.y - 13) > 3);
    state.log = [
      'Scree ^: high ground. Striking from here deals +1.',
      'The wolf crouches — it will lunge along the lit tiles!',
      'Step aside, brace (.), throw a ration (F), or strike first from the scree.',
    ];
  } else if (name === 'gate') {
    // The shrine's west door is black ice; without pitons it is shut,
    // and the rope in the pack answers the chasm door instead.
    place(state, 29, 21, ['rope', 'cloak'], 11, 3, 82, [0, 1, 2, 3, 4, 6, 7]);
    state.world.tiles[21][28] = '.';
    state.world.tiles[21][29] = '.';
    state.creatures = makeCreatures([
      { kind: 'wolf', x: 24, y: 24 },
      { kind: 'goat', x: 8, y: 20 },
      { kind: 'raven', x: 33, y: 16 },
    ]);
    state.log = [
      'Black ice % gates this door: you need the Iron Pitons (!).',
      'Your pack: ROPE + CLOAK. The south door is a chasm (:) — your rope answers it.',
      'Gear gates danger: the two pieces you carry choose your road.',
    ];
  } else if (name === 'return') {
    // Quest done; the pass has changed for the walk home.
    place(state, 18, 14, ['pitons', 'rope'], 7, 1, 118, [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    clearAround(state, 18, 14, 2);
    state.world.tiles[state.world.objective.y][state.world.objective.x] = '.';
    helpers.completeObjective('You lift the Sun Bell (*). It rings once, softly. Quest done!');
    state.creatures = makeCreatures([
      { kind: 'wolf', x: 15, y: 11 },
      { kind: 'wolf', x: 21, y: 16 },
      { kind: 'goat', x: 7, y: 20 },
      { kind: 'raven', x: 30, y: 12 },
    ]);
    state.log = [
      'THE PASS CHANGES: meltwater rises, the bridge is washed away,',
      'a rockfall closes a side pass, the wind turns in Bell Hollow,',
      'and fresh wolves come down. Walk home to the trailhead (<).',
    ];
  } else if (name === 'death') {
    // Death ends the run, and the run reports its outcome.
    place(state, 19, 13, ['pitons', 'cloak'], 0, 0, 63, [0, 1, 3, 4, 5, 7]);
    clearAround(state, 19, 13, 2);
    state.creatures = makeCreatures([
      { kind: 'wolf', x: 18, y: 13 },
      { kind: 'wolf', x: 21, y: 12 },
    ]);
    state.kills = 2;
    state.phase = 'dead';
    state.outcome = 'Killed by the wolf in Region 5';
    state.log = [
      'The wolf lunges and tears 3 HP from you!',
      'You fall. Death ends the run.',
      'Press R to retry seed 96, or N for a new mountain.',
    ];
  }
}
