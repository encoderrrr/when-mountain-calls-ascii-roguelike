// main.js — the run itself: one adventurer (@), one keyboard turn at
// a time. Moving, bumping, bracing, eating, throwing a ration and
// swapping gear each spend a turn, and then the mountain moves.

import { COLS, ROWS, GEAR, PACK_LIMIT } from './config.js';
import { buildWorld, changePassOnReturn, gateGearFor, isSolid, regionIndex, regionName } from './world.js';
import { makeCreatures, creatureAt, creatureTurn } from './creatures.js';
import { turnRng } from './random.js';
import { draw } from './render.js';
import { sfx, toggleMute } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

let state;

function log(line) {
  state.log.push(line);
  if (state.log.length > 30) state.log.shift();
}

export function newRun(seed) {
  const world = buildWorld(seed);
  state = {
    seed, world, rng: turnRng(seed),
    creatures: makeCreatures(world.spawns),
    player: {
      x: world.playerStart.x, y: world.playerStart.y,
      hp: 12, maxHp: 12, stamina: 10, maxStamina: 10,
      rations: 3, pack: [], braced: false,
    },
    turn: 0, phase: 'play', objectiveDone: false, outcome: '',
    visited: new Set([0]), log: [], help: false, look: null,
    swapChoice: null, kills: 0,
  };
  log(`Seed ${seed}: ${world.quest.title}. Nine regions lie between you and home.`);
  log(world.clue);
  log('Your pack holds 2 of 4 gear pieces. Choose what the mountain demands.');
  return state;
}

function render() { draw(ctx, state); }

function hurtPlayer(dmg, source) {
  state.player.hp -= dmg;
  sfx.hurt();
  if (state.player.hp <= 0 && state.phase === 'play') {
    state.phase = 'dead';
    state.outcome = `Killed by the ${source.name} in Region ${regionIndex(state.player.x, state.player.y) + 1}`;
    log('You fall. Death ends the run.');
    sfx.death();
  }
}

function completeObjective(how) {
  state.objectiveDone = true;
  sfx.bell();
  log(how);
  const notes = changePassOnReturn(state.world, state.rng);
  log('THE PASS CHANGES on the way back: ' + notes.join('; ') + '.');
  // Fresh wolves come down toward the trailhead for the walk home.
  for (const region of [4, 7]) {
    const ox = (region % 3) * 13, oy = Math.floor(region / 3) * 9;
    for (let tries = 0; tries < 60; tries++) {
      const x = ox + state.rng.int(1, 11), y = oy + state.rng.int(1, 7);
      const ch = state.world.tiles[y][x];
      if ((ch === '.' || ch === ',') && !creatureAt(state.creatures, x, y) &&
          Math.abs(x - state.player.x) + Math.abs(y - state.player.y) > 6) {
        state.creatures.push(...makeCreatures([{ kind: 'wolf', x, y }]));
        break;
      }
    }
  }
  log('Now walk home to the trailhead (<) in Region 1.');
}

function attack(creature) {
  const p = state.player;
  const onScree = state.world.tiles[p.y][p.x] === '^';
  let dmg = 2 + (onScree ? 1 : 0);
  if (creature.kind === 'beast' && p.pack.includes('saltbell')) dmg += 1;
  creature.hp -= dmg;
  creature.lunge = null;
  sfx.hit();
  log(`You strike the ${creature.name} for ${dmg}${onScree ? ' (high ground ^)' : ''}.` +
      (creature.hp > 0 ? ` It has ${creature.hp} HP left.` : ''));
  if (creature.hp <= 0) {
    state.kills++;
    log(`The ${creature.name} is driven off.`);
    if (creature.kind === 'beast' && !state.objectiveDone) {
      completeObjective('The Pale Beast flees the shrine, howling. Quest done!');
    }
  }
}

function interactObjective() {
  const quest = state.world.quest;
  if (state.objectiveDone) return false;
  if (quest.id === 'relic') {
    state.world.tiles[state.world.objective.y][state.world.objective.x] = '.';
    completeObjective('You lift the Sun Bell (*). It rings once, softly. Quest done!');
    return true;
  }
  if (quest.id === 'curse') {
    if (!state.player.pack.includes('saltbell')) {
      log('The curse stone (&) drinks your strength. The clue was true: you need the Salt Bell.');
      sfx.bump();
      return false;
    }
    state.world.tiles[state.world.objective.y][state.world.objective.x] = 'S';
    completeObjective('You ring the Salt Bell at the curse stone — the hollow voice stops. Quest done!');
    return true;
  }
  return false;
}

function enterTile(x, y) {
  const p = state.player;
  const ch = state.world.tiles[y][x];
  p.x = x; p.y = y;
  state.visited.add(regionIndex(x, y));
  if (ch === '~') {
    p.stamina -= 2;
    log('Meltwater soaks your boots (-2 stamina). Wolves will not follow you in.');
  } else if (ch === '^') {
    p.stamina -= 1;
    log('Scree ^: high ground. Striking from here deals +1.');
  } else if (ch === '%') log('Iron Pitons bite: you cross the black ice %.');
  else if (ch === ':') log('Rope & Hook: you swing across the chasm :.');
  else if (ch === '"') log('Your Storm Cloak sheds the wind ridge ".');
  if (p.stamina < 0) {
    p.stamina = 0;
    hurtPlayer(1, { name: 'exhaustion' });
    log('Exhausted, you stumble and lose 1 HP. Brace (.) to rest.');
  }
  const rationAt = state.world.rations.findIndex((r) => r.x === x && r.y === y);
  if (rationAt >= 0) {
    state.world.rations.splice(rationAt, 1);
    p.rations++;
    log('You pick up a ration (o). E eats, F throws.');
    sfx.pickup();
  }
  const gear = state.world.gearItems.find((g) => g.x === x && g.y === y);
  if (gear) log(`Here lies the ${GEAR[gear.id].name} (${GEAR[gear.id].char}) — ${GEAR[gear.id].use}. Press G.`);
  if (ch === '<' && state.objectiveDone && state.phase === 'play') {
    state.phase = 'won';
    state.outcome = 'Quest done and home safe';
    log('Home. The mountain called; you answered and returned.');
    sfx.win();
  }
  sfx.step();
}

export function tryMove(dx, dy) {
  if (state.phase !== 'play') return;
  const p = state.player;
  const x = p.x + dx, y = p.y + dy;
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
  const creature = creatureAt(state.creatures, x, y);
  if (creature) { attack(creature); spendTurn(); return; }
  const ch = state.world.tiles[y][x];
  if ((ch === '*' || ch === '&') && !state.objectiveDone) {
    if (interactObjective()) spendTurn();
    return;
  }
  if (isSolid(ch)) {
    log(ch === 'T' ? 'Pines block you — and would block a wolf lunge too.' : 'Rock. The pass goes another way.');
    sfx.bump();
    return;
  }
  const needed = gateGearFor(ch);
  if (needed && !p.pack.includes(needed)) {
    log(`${GEAR[needed].gateName[0].toUpperCase() + GEAR[needed].gateName.slice(1)} ${ch} gates this way: ` +
        `you need the ${GEAR[needed].name} (${GEAR[needed].char}). Your pack: ` +
        (p.pack.map((id) => GEAR[id].short).join(' + ') || 'empty') + '.');
    sfx.bump();
    return;
  }
  enterTile(x, y);
  spendTurn();
}

function spendTurn() {
  if (state.phase !== 'play') { render(); return; }
  state.turn++;
  state.swapChoice = null;
  for (const creature of state.creatures) {
    if (creature.hp > 0 && state.phase === 'play') {
      creatureTurn(state, creature, { log, hurtPlayer });
    }
  }
  state.player.braced = false;
  render();
}

function brace() {
  if (state.phase !== 'play') return;
  state.player.braced = true;
  state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + 3);
  log('You brace and breathe (+3 stamina). A lunge now deals only 1.');
  spendTurn();
}

function eat() {
  const p = state.player;
  if (state.phase !== 'play' || p.rations <= 0) { log('No rations left.'); return; }
  p.rations--;
  p.hp = Math.min(p.maxHp, p.hp + 4);
  log(`You eat a ration (+4 HP, now ${p.hp}). The mountain still moves.`);
  sfx.pickup();
  spendTurn();
}

function throwRation() {
  const p = state.player;
  if (state.phase !== 'play') return;
  const target = state.creatures
    .filter((c) => c.hp > 0 && c.kind === 'wolf' &&
      Math.abs(c.x - p.x) + Math.abs(c.y - p.y) <= 4)
    .sort((a, b) => (b.lunge ? 1 : 0) - (a.lunge ? 1 : 0))[0];
  if (!target) { log('No wolf near enough to tempt with a ration.'); return; }
  if (p.rations <= 0) { log('No rations left to throw.'); return; }
  p.rations--;
  target.lunge = null;
  target.state = 'eating';
  log('You throw a ration. The wolf stops to eat instead of lunging.');
  sfx.pickup();
  spendTurn();
}

function takeGear() {
  const p = state.player;
  if (state.phase !== 'play') return;
  const index = state.world.gearItems.findIndex((g) => g.x === p.x && g.y === p.y);
  if (index < 0) { log('No gear here. Caches are marked ! ( ] + on the map.'); return; }
  const item = state.world.gearItems[index];
  if (p.pack.length < PACK_LIMIT) {
    state.world.gearItems.splice(index, 1);
    p.pack.push(item.id);
    log(`Packed the ${GEAR[item.id].name}: ${GEAR[item.id].use}. (${p.pack.length}/${PACK_LIMIT})`);
    sfx.pickup();
    spendTurn();
  } else {
    state.swapChoice = item.id;
    log(`Pack full (${p.pack.map((id) => GEAR[id].short).join(' + ')}). ` +
        `Press 1 or 2 to swap out that piece for the ${GEAR[item.id].name}, or walk away.`);
    render();
  }
}

function swapGear(slot) {
  const p = state.player;
  if (!state.swapChoice || !p.pack[slot]) return;
  const index = state.world.gearItems.findIndex((g) => g.x === p.x && g.y === p.y);
  const dropped = p.pack[slot];
  p.pack[slot] = state.swapChoice;
  state.world.gearItems[index] = { id: dropped, x: p.x, y: p.y };
  log(`Swapped: left the ${GEAR[dropped].name}, packed the ${GEAR[state.swapChoice].name}. ` +
      'The mountain will test that choice.');
  state.swapChoice = null;
  sfx.pickup();
  spendTurn();
}

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(key)) event.preventDefault();
  if (state.help) {
    if (key === '?' || key === 'Escape') { state.help = false; render(); }
    return;
  }
  if (key === '?') { state.help = true; render(); return; }
  if (key === 'm' || key === 'M') { log(toggleMute() ? 'Sound off.' : 'Sound on.'); render(); return; }
  if (key === 'r' || key === 'R') { newRun(state.seed); render(); return; }
  if (key === 'N') {
    const answer = window.prompt('Seed for a new mountain (a number):', String(state.seed + 1));
    const seed = Number.parseInt(answer, 10);
    if (Number.isFinite(seed)) { newRun(seed); render(); }
    return;
  }
  if (state.look) {
    const move = MOVES[key];
    if (move) {
      state.look.x = Math.max(0, Math.min(COLS - 1, state.look.x + move[0]));
      state.look.y = Math.max(0, Math.min(ROWS - 1, state.look.y + move[1]));
      render();
    } else if (key === 'x' || key === 'X' || key === 'Escape') {
      state.look = null; render();
    }
    return;
  }
  if (key === 'x' || key === 'X') {
    state.look = { x: state.player.x, y: state.player.y };
    render();
    return;
  }
  if (state.swapChoice && (key === '1' || key === '2')) { swapGear(Number(key) - 1); return; }
  if (key === '.' || key === ' ') { brace(); return; }
  if (key === 'e' || key === 'E') { eat(); return; }
  if (key === 'f' || key === 'F') { throwRation(); return; }
  if (key === 'g' || key === 'G') { takeGear(); return; }
  const move = MOVES[key] || MOVES[key.toLowerCase()];
  if (move) tryMove(move[0], move[1]);
});

const seedParam = Number.parseInt(params.get('seed'), 10);
newRun(Number.isFinite(seedParam) ? seedParam : 96);
if (params.get('shot')) {
  applyShot(params.get('shot'), state, { log, completeObjective, hurtPlayer, newRun: () => state });
  state = window.__mountainState || state;
}
render();

// A small handle for the headless playtest; harmless in the browser.
window.__mountain = {
  get state() { return state; },
  newRun: (seed) => { newRun(seed); render(); return state; },
  tryMove, brace, eat, throwRation, takeGear, completeObjective,
  regionName,
};
