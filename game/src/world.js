// world.js — builds the seeded pass: nine named regions in a 3x3
// grid, rock walls between them with pass gaps, one quest, four gear
// caches, the gated shrine, and the change that waits for the return.

import { COLS, ROWS, REGION_W, REGION_H, REGIONS, QUESTS, GEAR, GEAR_HOMES } from './config.js';
import { makeRng } from './random.js';

export const regionIndex = (x, y) =>
  Math.floor(y / REGION_H) * 3 + Math.floor(x / REGION_W);
export const regionName = (x, y) => REGIONS[regionIndex(x, y)];

const SOLID = new Set(['#', 'T', 'S']);
export const isSolid = (ch) => SOLID.has(ch);

// Which gear piece answers a danger tile, if any.
export function gateGearFor(ch) {
  for (const [id, gear] of Object.entries(GEAR)) {
    if (gear.gate === ch) return id;
  }
  return null;
}

function blankTiles(rng) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    const row = [];
    for (let x = 0; x < COLS; x++) row.push(rng.chance(0.72) ? '.' : ',');
    tiles.push(row);
  }
  return tiles;
}

// Rock walls on the region borders, each segment pierced by two pass
// gaps: a main pass near the middle and a seeded side pass, so every
// region pair has a loop and a rockfall can close one without sealing
// the mountain.
function raiseBorders(tiles, rng, gaps) {
  const carve = (x, y, kind) => { tiles[y][x] = '.'; gaps.push({ x, y, kind }); };
  for (const bx of [REGION_W, REGION_W * 2]) {
    for (let y = 0; y < ROWS; y++) tiles[y][bx] = '#';
    for (let r = 0; r < 3; r++) {
      const mid = r * REGION_H + 4;
      carve(bx, mid, 'main');
      let side = r * REGION_H + rng.int(1, REGION_H - 2);
      if (Math.abs(side - mid) < 3) side = r * REGION_H + (side < mid ? 1 : REGION_H - 2);
      carve(bx, side, 'side');
    }
  }
  for (const by of [REGION_H, REGION_H * 2]) {
    for (let x = 0; x < COLS; x++) tiles[by][x] = '#';
    for (let c = 0; c < 3; c++) {
      const mid = c * REGION_W + 6;
      carve(mid, by, 'main');
      let side = c * REGION_W + rng.int(1, REGION_W - 2);
      if (Math.abs(side - mid) < 4) side = c * REGION_W + (side < mid ? 1 : REGION_W - 2);
      carve(side, by, 'side');
    }
  }
  // The crossing points where walls meet stay rock.
  for (const bx of [REGION_W, REGION_W * 2]) {
    for (const by of [REGION_H, REGION_H * 2]) tiles[by][bx] = '#';
  }
}

// Per-region flavour: pines low down, scree and ice high up, a
// meltwater river with one bridge, wind-scoured ridges, chasm cuts.
function dressRegions(tiles, rng) {
  const scatter = (region, ch, count) => {
    const ox = (region % 3) * REGION_W, oy = Math.floor(region / 3) * REGION_H;
    for (let i = 0; i < count; i++) {
      const x = ox + rng.int(1, REGION_W - 2), y = oy + rng.int(1, REGION_H - 2);
      if (tiles[y][x] === '.' || tiles[y][x] === ',') tiles[y][x] = ch;
    }
  };
  scatter(0, 'T', 16); scatter(0, '^', 3);
  scatter(1, 'T', 8); scatter(1, '^', 6); scatter(1, '~', 7);
  scatter(2, '^', 10); scatter(2, '"', 9); scatter(2, 'T', 4);
  scatter(3, 'T', 20); scatter(3, '^', 4);
  scatter(4, '#', 10); scatter(4, '^', 8); scatter(4, 'T', 5);
  scatter(5, '%', 16); scatter(5, '^', 6); scatter(5, '#', 5);
  scatter(6, '^', 12); scatter(6, ':', 7); scatter(6, 'T', 5);
  scatter(7, 'T', 9); scatter(7, '"', 7); scatter(7, '^', 7);
  scatter(8, '^', 8); scatter(8, '#', 6); scatter(8, '%', 5);

  // The meltwater river: a crooked line down region 2, one bridge.
  let riverX = 19;
  const bridges = [];
  for (let y = 1; y < REGION_H - 1; y++) {
    tiles[y][riverX] = '~';
    if (rng.chance(0.5)) riverX += rng.pick([-1, 1]);
    riverX = Math.max(16, Math.min(23, riverX));
  }
  tiles[4][19] = '='; tiles[4][18] = '.'; tiles[4][20] = '.';
  bridges.push({ x: 19, y: 4 });

  // A chasm cut across the Goat Ledges with a scree lip either side.
  for (let x = 3; x <= 9; x++) if (tiles[22][x] !== '#') tiles[22][x] = ':';
  tiles[22][6] = '^'; // the brave can hop the lip at a stamina cost
  return bridges;
}

// The Summit Shrine: a walled court in region 9 with exactly two
// doors — black ice to the west (pitons) and a chasm to the south
// (rope). Whichever you did not pack, the other door is your way in.
function raiseShrine(tiles, quest) {
  for (let x = 30; x <= 37; x++) { tiles[19][x] = '#'; tiles[24][x] = '#'; }
  for (let y = 19; y <= 24; y++) { tiles[y][30] = '#'; tiles[y][37] = '#'; }
  for (let y = 20; y <= 23; y++) {
    for (let x = 31; x <= 36; x++) tiles[y][x] = '.';
  }
  tiles[20][31] = 'S'; tiles[20][36] = 'S';
  tiles[23][31] = 'S'; tiles[23][36] = 'S';
  tiles[21][30] = '%';           // west door: black ice
  tiles[24][34] = ':';           // south door: chasm
  const objective = { x: 34, y: 21 };
  tiles[objective.y][objective.x] = quest.objectiveChar === 'B' ? '.' : quest.objectiveChar;
  return objective;
}

function openTileIn(tiles, rng, region, avoid) {
  const ox = (region % 3) * REGION_W, oy = Math.floor(region / 3) * REGION_H;
  for (let tries = 0; tries < 200; tries++) {
    const x = ox + rng.int(1, REGION_W - 2), y = oy + rng.int(1, REGION_H - 2);
    if ((tiles[y][x] === '.' || tiles[y][x] === ',') &&
        !avoid.some((a) => Math.abs(a.x - x) + Math.abs(a.y - y) < 3)) {
      return { x, y };
    }
  }
  return { x: ox + 2, y: oy + 2 };
}

export function buildWorld(seed) {
  const rng = makeRng(seed * 2654435761 >>> 0);
  const quest = QUESTS[Math.abs(seed) % QUESTS.length];
  const tiles = blankTiles(rng);
  const gaps = [];
  raiseBorders(tiles, rng, gaps);
  const bridges = dressRegions(tiles, rng);
  const objective = raiseShrine(tiles, quest);

  const trailhead = { x: 2, y: 4 };
  const playerStart = { x: 3, y: 4 };
  tiles[trailhead.y][trailhead.x] = '<';
  tiles[playerStart.y][playerStart.x] = '.';
  tiles[4][1] = '.'; tiles[3][2] = '.'; tiles[5][2] = '.';

  // Gear caches, each in its home region, clear of the start.
  const placed = [playerStart, trailhead, objective];
  const gearItems = Object.entries(GEAR_HOMES).map(([id, home]) => {
    const spot = openTileIn(tiles, rng, home.region, placed);
    placed.push(spot);
    return { id, x: spot.x, y: spot.y };
  });

  // Rations tucked along the way reward a detour.
  const rations = [1, 4, 6].map((region) => {
    const spot = openTileIn(tiles, rng, region, placed);
    placed.push(spot);
    return { x: spot.x, y: spot.y };
  });

  // Creatures: wolves own the middle, goats the ledges, marmots and
  // ravens everywhere. None starts near the trailhead.
  const spawns = [];
  const add = (kind, region) => {
    const spot = openTileIn(tiles, rng, region, [...placed, ...spawns]);
    spawns.push({ kind, x: spot.x, y: spot.y });
  };
  add('wolf', 4); add('wolf', 5); add('wolf', 7);
  if (rng.chance(0.7)) add('wolf', 1);
  add('goat', 6); add('goat', 2);
  add('marmot', 3); add('marmot', 6);
  add('raven', 2); add('raven', 5);
  if (quest.id === 'beast') {
    spawns.push({ kind: 'beast', x: objective.x - 1, y: objective.y });
  }

  const keyHome = GEAR_HOMES[quest.keyGear];
  const clue =
    `True clue: ${quest.objectiveName} ${quest.clueVerb} in Region 9. ` +
    `The ${GEAR[quest.keyGear].name} lie at ${keyHome.spot} (Region ${keyHome.region + 1}).`;

  return {
    tiles, quest, clue, gearItems, rations, spawns, gaps, bridges,
    trailhead, playerStart, objective, changed: false,
  };
}

// Backtracking shows the pass changed: once the quest is done the
// mountain answers — meltwater rises and takes the bridge, a rockfall
// closes a side pass in the Narrows, the wind turns across Bell
// Hollow, and fresh wolves come down toward the trailhead. Every
// change keeps at least one honest route home.
export function changePassOnReturn(world, rng) {
  if (world.changed) return [];
  world.changed = true;
  const tiles = world.tiles;
  const notes = [];

  for (const bridge of world.bridges) tiles[bridge.y][bridge.x] = '~';
  notes.push('meltwater rises — the bridge is washed away');
  let flooded = 0;
  for (let y = 1; y < ROWS - 1 && flooded < 14; y++) {
    for (let x = 1; x < COLS - 1 && flooded < 14; x++) {
      if (tiles[y][x] === '~' && rng.chance(0.4)) {
        const [nx, ny] = [x + rng.pick([-1, 1]), y + rng.pick([-1, 1])];
        if (tiles[ny][nx] === '.' || tiles[ny][nx] === ',') {
          tiles[ny][nx] = '~'; flooded++;
        }
      }
    }
  }

  const sideGaps = world.gaps.filter((g) => g.kind === 'side' &&
    regionIndex(g.x, g.y) >= 3 && regionIndex(g.x, g.y) <= 5);
  if (sideGaps.length) {
    const fall = rng.pick(sideGaps);
    tiles[fall.y][fall.x] = '#';
    notes.push('a rockfall closes a side pass by the Narrows');
  }

  let wind = 0;
  for (let y = 18; y < ROWS - 1 && wind < 8; y++) {
    for (let x = REGION_W; x < REGION_W * 2 - 1 && wind < 8; x++) {
      if ((tiles[y][x] === '.' || tiles[y][x] === ',') && rng.chance(0.25)) {
        tiles[y][x] = '"'; wind++;
      }
    }
  }
  notes.push('the wind turns across Bell Hollow');
  return notes;
}
