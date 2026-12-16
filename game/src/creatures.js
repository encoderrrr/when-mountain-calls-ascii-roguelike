// creatures.js — how the mountain's animals spend their turn. Wolves
// are the tactical heart: a wolf in line with you telegraphs its
// lunge (the tiles it will cross light up), then lunges next turn
// unless you step aside, brace, feed it a ration, or carry the Salt
// Bell, which it will not lunge at at all.

import { CREATURES, COLS, ROWS } from './config.js';
import { isSolid, gateGearFor } from './world.js';

export function makeCreatures(spawns) {
  return spawns.map((spawn) => {
    if (spawn.kind === 'beast') {
      return { kind: 'beast', char: 'B', name: 'Pale Beast', hp: 7, maxHp: 7,
               dmg: 3, lungeDmg: 4, x: spawn.x, y: spawn.y, state: 'prowl', lunge: null };
    }
    const base = CREATURES[spawn.kind];
    return { ...base, kind: spawn.kind, maxHp: base.hp,
             x: spawn.x, y: spawn.y, state: 'prowl', lunge: null };
  });
}

export const creatureAt = (creatures, x, y) =>
  creatures.find((c) => c.hp > 0 && c.x === x && c.y === y);

function creatureCanEnter(state, creature, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return false;
  const ch = state.world.tiles[y][x];
  if (isSolid(ch) || ch === '<') return false;
  if (gateGearFor(ch)) return false;          // ice, chasm, wind: not for paws
  if (ch === '~' && creature.kind === 'wolf') return false;
  if (creatureAt(state.creatures, x, y)) return false;
  return true;
}

// The tiles a lunge would cross, or null if the creature cannot line
// one up: same row or column, 2-3 tiles away, nothing solid between,
// and no Salt Bell in the player's pack.
export function lungeLine(state, creature) {
  if (!creature.lungeDmg) return null;
  if (state.player.pack.includes('saltbell') && creature.kind === 'wolf') return null;
  const p = state.player;
  const dx = Math.sign(p.x - creature.x), dy = Math.sign(p.y - creature.y);
  if (dx !== 0 && dy !== 0) return null;
  const dist = Math.abs(p.x - creature.x) + Math.abs(p.y - creature.y);
  if (dist < 2 || dist > 3) return null;
  const tiles = [];
  for (let i = 1; i < dist; i++) {
    const x = creature.x + dx * i, y = creature.y + dy * i;
    const ch = state.world.tiles[y][x];
    if (isSolid(ch) || gateGearFor(ch)) return null;   // pines break a lunge
    tiles.push({ x, y });
  }
  tiles.push({ x: p.x, y: p.y });
  return tiles;
}

function stepToward(state, creature, tx, ty) {
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dx, dy]) => ({ x: creature.x + dx, y: creature.y + dy }))
    .filter((t) => creatureCanEnter(state, creature, t.x, t.y) &&
                   !(t.x === state.player.x && t.y === state.player.y))
    .sort((a, b) =>
      (Math.abs(a.x - tx) + Math.abs(a.y - ty)) -
      (Math.abs(b.x - tx) + Math.abs(b.y - ty)));
  if (options.length) { creature.x = options[0].x; creature.y = options[0].y; }
}

// One creature's turn. Returns log lines; damage is applied through
// the hooks main.js passes in, so death and sound live in one place.
export function creatureTurn(state, creature, hooks) {
  const p = state.player;
  const dist = Math.abs(p.x - creature.x) + Math.abs(p.y - creature.y);

  if (creature.state === 'eating') {
    creature.state = 'prowl';
    hooks.log(`The ${creature.name} finishes your ration, briefly grateful.`);
    return;
  }
  if (creature.state === 'stunned') {
    creature.state = 'prowl';
    return;
  }

  // A telegraphed lunge resolves first: it hits the tile it aimed at,
  // so stepping off the line is a clean dodge.
  if (creature.lunge) {
    const target = creature.lunge[creature.lunge.length - 1];
    const landing = creature.lunge[creature.lunge.length - 2] || target;
    creature.lunge = null;
    if (p.x === target.x && p.y === target.y) {
      const dmg = p.braced ? 1 : creature.lungeDmg;
      hooks.hurtPlayer(dmg, creature);
      hooks.log(p.braced
        ? `Braced! The ${creature.name}'s lunge glances off for ${dmg}.`
        : `The ${creature.name} lunges and tears ${dmg} HP from you!`);
      if (creatureCanEnter(state, creature, landing.x, landing.y) ||
          (landing.x === p.x && landing.y === p.y)) {
        if (!(landing.x === p.x && landing.y === p.y)) {
          creature.x = landing.x; creature.y = landing.y;
        }
      }
    } else {
      hooks.log(`The ${creature.name} lunges through empty air where you stood.`);
      if (creatureCanEnter(state, creature, target.x, target.y)) {
        creature.x = target.x; creature.y = target.y;
      }
    }
    return;
  }

  if (creature.kind === 'marmot') {
    if (dist <= 2) stepToward(state, creature, creature.x * 2 - p.x, creature.y * 2 - p.y);
    else if (state.rng.chance(0.4)) {
      const [dx, dy] = state.rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
      if (creatureCanEnter(state, creature, creature.x + dx, creature.y + dy) &&
          !(creature.x + dx === p.x && creature.y + dy === p.y)) {
        creature.x += dx; creature.y += dy;
      }
    }
    return;
  }

  if (dist === 1) {
    if (creature.dmg > 0) {
      hooks.hurtPlayer(creature.dmg, creature);
      hooks.log(`The ${creature.name} bites you for ${creature.dmg} HP.`);
    }
    return;
  }

  const line = lungeLine(state, creature);
  if (line && state.rng.chance(0.85)) {
    creature.lunge = line;
    hooks.log(`The ${creature.name} crouches — it will lunge along the lit tiles!`);
    return;
  }

  const scent = creature.kind === 'beast' ? 9 : 7;
  if (dist <= scent) stepToward(state, creature, p.x, p.y);
  else if (state.rng.chance(0.35)) {
    const [dx, dy] = state.rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
    if (creatureCanEnter(state, creature, creature.x + dx, creature.y + dy) &&
        !(creature.x + dx === p.x && creature.y + dy === p.y)) {
      creature.x += dx; creature.y += dy;
    }
  }
}
