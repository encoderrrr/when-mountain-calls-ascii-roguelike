// render.js — draws the whole run on one canvas: the nine-region
// ASCII pass on the left, the quest / clue / gear panel on the right,
// the log and keys underneath. Everything the brief asks for is on
// screen at once, readable at a glance and when shrunk.

import { COLS, ROWS, REGION_W, REGION_H, REGIONS, GEAR, PACK_LIMIT, TILE_NAMES, HELP_LINES } from './config.js';
import { regionIndex } from './world.js';

const TILE = 19;
const MAP_X = 14, MAP_Y = 64;
const PANEL_X = 772, PANEL_W = 494;
const MONO = 'ui-monospace, "DejaVu Sans Mono", Menlo, Consolas, monospace';

const TILE_STYLE = {
  '#': ['#5b6b82', null], '.': ['#46536a', null], ',': ['#3f5a44', null],
  'T': ['#4caf7d', null], '^': ['#d8b36a', null], '~': ['#4db8e8', '#123a52'],
  '%': ['#bdf3ff', '#1d5a73'], ':': ['#c9a7ff', '#2a1a4a'],
  '"': ['#e8f4ff', '#33506e'], '=': ['#e0a458', '#4a3418'],
  '<': ['#ffd75e', '#57430c'], '*': ['#ffe45e', '#6b5200'],
  '&': ['#ff7ad9', '#57123f'], 'S': ['#9aa7bd', null],
};
const REGION_TINT = ['#101a14', '#0f1a20', '#141a26', '#101a14', '#181410',
                     '#0e1c26', '#161a12', '#141420', '#1a1410'];

function text(ctx, str, x, y, size, color, bold = false, align = 'left') {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${MONO}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, color, lineH, bold = false) {
  ctx.font = `${bold ? 'bold ' : ''}${size}px ${MONO}`;
  const words = str.split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      text(ctx, line.trim(), x, y + lines * lineH, size, color, bold);
      line = ''; lines++;
    }
    line += word + ' ';
  }
  if (line.trim()) { text(ctx, line.trim(), x, y + lines * lineH, size, color, bold); lines++; }
  return y + lines * lineH;
}

function drawMap(ctx, state) {
  const { world, player } = state;
  // Region tints and borders: nine connected regions at a glance.
  for (let r = 0; r < 9; r++) {
    const rx = MAP_X + (r % 3) * REGION_W * TILE;
    const ry = MAP_Y + Math.floor(r / 3) * REGION_H * TILE;
    ctx.fillStyle = REGION_TINT[r];
    ctx.fillRect(rx, ry, REGION_W * TILE, REGION_H * TILE);
  }
  const lungeTiles = new Set();
  for (const c of state.creatures) {
    if (c.hp > 0 && c.lunge) for (const t of c.lunge) lungeTiles.add(t.x + ',' + t.y);
  }

  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
      const ch = world.tiles[y][x];
      const [fg, bg] = TILE_STYLE[ch] || ['#aab', null];
      if (lungeTiles.has(x + ',' + y)) {
        ctx.fillStyle = '#7a1622'; ctx.fillRect(px, py, TILE, TILE);
      } else if (bg) {
        ctx.fillStyle = bg; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
      }
      ctx.font = `bold 16px ${MONO}`;
      ctx.fillStyle = lungeTiles.has(x + ',' + y) ? '#ffd7d7' : fg;
      ctx.fillText(ch, px + TILE / 2, py + TILE / 2 + 1);
    }
  }

  // Rations and gear caches sit on the ground, bright and labelled
  // by the panel when you stand on them.
  for (const ration of world.rations) {
    ctx.font = `bold 16px ${MONO}`; ctx.fillStyle = '#ffb35e';
    ctx.fillText('o', MAP_X + ration.x * TILE + TILE / 2, MAP_Y + ration.y * TILE + TILE / 2 + 1);
  }
  for (const item of world.gearItems) {
    const px = MAP_X + item.x * TILE, py = MAP_Y + item.y * TILE;
    ctx.fillStyle = '#6b5200'; ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
    ctx.font = `bold 17px ${MONO}`; ctx.fillStyle = '#ffe45e';
    ctx.fillText(GEAR[item.id].char, px + TILE / 2, py + TILE / 2 + 1);
  }

  for (const c of state.creatures) {
    if (c.hp <= 0) continue;
    const px = MAP_X + c.x * TILE, py = MAP_Y + c.y * TILE;
    if (c.lunge) { ctx.fillStyle = '#a11c2c'; ctx.fillRect(px, py, TILE, TILE); }
    ctx.font = `bold ${c.kind === 'beast' ? 19 : 17}px ${MONO}`;
    ctx.fillStyle = c.kind === 'beast' ? '#ff7ad9' : c.kind === 'wolf' ? '#ff8a5e' : '#e8d28a';
    ctx.fillText(c.char, px + TILE / 2, py + TILE / 2 + 1);
    if (c.hp < c.maxHp) {
      ctx.fillStyle = '#3a0d14'; ctx.fillRect(px + 1, py + TILE - 4, TILE - 2, 3);
      ctx.fillStyle = '#ff5e5e';
      ctx.fillRect(px + 1, py + TILE - 4, (TILE - 2) * c.hp / c.maxHp, 3);
    }
  }

  // The adventurer: one @, impossible to lose.
  const px = MAP_X + player.x * TILE, py = MAP_Y + player.y * TILE;
  ctx.fillStyle = '#ffd75e'; ctx.fillRect(px, py, TILE, TILE);
  ctx.font = `bold 18px ${MONO}`; ctx.fillStyle = '#14100a';
  ctx.fillText('@', px + TILE / 2, py + TILE / 2 + 1);

  if (state.look) {
    const lx = MAP_X + state.look.x * TILE, ly = MAP_Y + state.look.y * TILE;
    ctx.strokeStyle = '#ffe45e'; ctx.lineWidth = 2;
    ctx.strokeRect(lx + 1, ly + 1, TILE - 2, TILE - 2);
  }

  // Region frames, numbers and the current region lit.
  const here = regionIndex(player.x, player.y);
  for (let r = 0; r < 9; r++) {
    const rx = MAP_X + (r % 3) * REGION_W * TILE;
    const ry = MAP_Y + Math.floor(r / 3) * REGION_H * TILE;
    ctx.strokeStyle = r === here ? '#ffd75e' : '#2c3a52';
    ctx.lineWidth = r === here ? 3 : 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, REGION_W * TILE - 1, REGION_H * TILE - 1);
    ctx.fillStyle = r === here ? '#ffd75e' : '#22304a';
    ctx.fillRect(rx + 2, ry + 2, 20, 18);
    text(ctx, String(r + 1), rx + 12, ry + 12, 14, r === here ? '#14100a' : '#c8d4ea', true, 'center');
  }

  // The tactical choice, named while it is still a choice.
  const lunging = state.creatures.find((c) => c.hp > 0 && c.lunge);
  if (lunging && state.phase === 'play') {
    const bw = REGION_W * 3 * TILE - 24, bx = MAP_X + 12, by = MAP_Y + ROWS * TILE - 74;
    ctx.fillStyle = 'rgba(58,10,18,0.94)'; ctx.fillRect(bx, by, bw, 62);
    ctx.strokeStyle = '#ff5e5e'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, 62);
    text(ctx, `⚠ THE ${lunging.name.toUpperCase()} LUNGES NEXT TURN along the red tiles`,
      bx + 14, by + 18, 17, '#ffd7d7', true);
    text(ctx, 'STEP ASIDE (move) · BRACE (. = 1 dmg) · THROW RATION (F) · STRIKE (bump)',
      bx + 14, by + 43, 15, '#ffb3b3', true);
  }
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = '#1c2739'; ctx.fillRect(x, y - 7, w, 14);
  ctx.fillStyle = color; ctx.fillRect(x, y - 7, Math.max(0, w * frac), 14);
  ctx.strokeStyle = '#33455f'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y - 6.5, w - 1, 13);
}

function drawPanel(ctx, state) {
  const { world, player } = state;
  const x = PANEL_X + 16, w = PANEL_W - 32;
  ctx.fillStyle = '#101827'; ctx.fillRect(PANEL_X, MAP_Y, PANEL_W, 648);
  ctx.strokeStyle = '#2c3a52'; ctx.strokeRect(PANEL_X + 0.5, MAP_Y + 0.5, PANEL_W - 1, 647);
  let y = MAP_Y + 24;

  text(ctx, `SEED ${state.seed}`, x, y, 16, '#8fb8e8', true);
  text(ctx, `TURN ${state.turn}`, PANEL_X + PANEL_W - 16, y, 16, '#8fb8e8', true, 'right');
  y += 30;
  const here = regionIndex(player.x, player.y);
  text(ctx, `REGION ${here + 1} OF 9 — ${REGIONS[here].toUpperCase()}`, x, y, 17, '#ffd75e', true);
  y += 34;

  text(ctx, 'QUEST', x, y, 14, '#7d8aa5', true); y += 22;
  text(ctx, world.quest.title, x, y, 20, '#ffffff', true); y += 26;
  y = wrap(ctx, state.objectiveDone
    ? 'Quest done — now walk home to the trailhead (<) in Region 1. The pass has changed.'
    : world.quest.goal, x, y, w, 15, '#c8d4ea', 20);
  y += 8;
  y = wrap(ctx, world.clue, x, y, w, 15, '#ffe45e', 20);
  y += 14;

  text(ctx, `HP ${player.hp}/${player.maxHp}`, x, y, 16, '#ff8a8a', true);
  bar(ctx, x + 92, y, 190, player.hp / player.maxHp, '#e84a4a');
  text(ctx, `RATIONS o×${player.rations}`, x + 300, y, 16, '#ffb35e', true);
  y += 28;
  text(ctx, `STAMINA ${player.stamina}/${player.maxStamina}`, x, y, 15, '#8ae8a8', true);
  bar(ctx, x + 128, y, 154, player.stamina / player.maxStamina, '#3fae6a');
  text(ctx, player.braced ? 'BRACED' : '', x + 300, y, 15, '#ffe45e', true);
  y += 36;

  text(ctx, `YOUR PACK — carry ${PACK_LIMIT} of 4; gear gates danger`, x, y, 14, '#7d8aa5', true);
  y += 24;
  for (let i = 0; i < PACK_LIMIT; i++) {
    const id = player.pack[i];
    ctx.fillStyle = id ? '#2a2110' : '#141d2c';
    ctx.fillRect(x, y - 13, w, 27);
    ctx.strokeStyle = id ? '#8a6d1f' : '#2c3a52'; ctx.strokeRect(x + 0.5, y - 12.5, w - 1, 26);
    text(ctx, id ? `${GEAR[id].char} ${GEAR[id].name} — ${GEAR[id].use}` : '· empty slot ·',
      x + 10, y + 1, 15, id ? '#ffe45e' : '#5a6a85', !!id);
    y += 34;
  }
  const ground = world.gearItems.find((g) => g.x === player.x && g.y === player.y);
  if (ground) {
    text(ctx, `Underfoot: ${GEAR[ground.id].char} ${GEAR[ground.id].name} — press G to take/swap`,
      x, y, 15, '#ffffff', true);
    y += 26;
  }
  y += 6;

  // The nine regions as a pocket map: visited, current, quest home.
  text(ctx, 'THE PASS — nine connected regions', x, y, 14, '#7d8aa5', true); y += 18;
  const cellW = Math.floor(w / 3), cellH = 34;
  for (let r = 0; r < 9; r++) {
    const cx = x + (r % 3) * cellW, cy = y + Math.floor(r / 3) * cellH;
    ctx.fillStyle = r === here ? '#57430c' : state.visited.has(r) ? '#1c2a3f' : '#121a29';
    ctx.fillRect(cx + 1, cy + 1, cellW - 2, cellH - 2);
    ctx.strokeStyle = r === here ? '#ffd75e' : '#2c3a52';
    ctx.strokeRect(cx + 1.5, cy + 1.5, cellW - 3, cellH - 3);
    text(ctx, `${r + 1} ${REGIONS[r]}${r === 8 ? ' ' + world.quest.objectiveChar : ''}${r === 0 ? ' <' : ''}`,
      cx + cellW / 2, cy + cellH / 2, 12.5, r === here ? '#ffe45e' : '#a9bcd8', r === here, 'center');
  }
  y += cellH * 3 + 22;

  text(ctx, '@ you  w wolf  g goat  m marmot  r raven  B beast', x, y, 14, '#c8d4ea'); y += 20;
  text(ctx, '# rock  T pine  ^ scree/high  ~ meltwater  = bridge', x, y, 14, '#c8d4ea'); y += 20;
  text(ctx, '% ice (pitons)  : chasm (rope)  " wind (cloak)  o ration', x, y, 14, '#c8d4ea'); y += 24;
  text(ctx, 'Credits: original ASCII art & code; no external assets.', x, y, 13, '#7d8aa5');
}

function drawLog(ctx, state) {
  const x = MAP_X + 2;
  let y = MAP_Y + ROWS * TILE + 24;
  for (const line of state.log.slice(-3)) {
    text(ctx, line, x, y, 15, '#d7e2f2');
    y += 21;
  }
  text(ctx, 'Arrows/WASD move & bump · . brace · E eat · F throw · G gear · ? help',
    x, 706, 14, '#7d8aa5', true);
}

function drawEnd(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,18,0.82)'; ctx.fillRect(0, 0, 1280, 720);
  const bx = 290, by = 110, bw = 700, bh = 500;
  ctx.fillStyle = '#101827'; ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = state.phase === 'won' ? '#ffd75e' : '#ff5e5e';
  ctx.lineWidth = 3; ctx.strokeRect(bx, by, bw, bh);
  const cx = bx + bw / 2;
  text(ctx, state.phase === 'won' ? '🏔 THE MOUNTAIN LETS YOU GO' : '✝ THE MOUNTAIN KEEPS YOU',
    cx, by + 58, 34, state.phase === 'won' ? '#ffe45e' : '#ff8a8a', true, 'center');
  text(ctx, state.phase === 'won'
    ? 'You came home down the changed pass. The quest is done.'
    : 'Death ends the run. The pass keeps its secret this time.',
    cx, by + 102, 17, '#c8d4ea', false, 'center');
  let y = by + 152;
  const rows = [
    ['Seed', String(state.seed)],
    ['Quest', state.world.quest.title],
    ['Outcome', state.outcome],
    ['Turns', String(state.turn)],
    ['Regions visited', `${state.visited.size} of 9`],
    ['Gear carried', state.player.pack.map((id) => GEAR[id].name).join(' + ') || 'none'],
    ['Creatures driven off', String(state.kills)],
    ['HP left', `${Math.max(0, state.player.hp)}/${state.player.maxHp}`],
  ];
  for (const [label, value] of rows) {
    text(ctx, label, bx + 90, y, 17, '#7d8aa5', true);
    text(ctx, value, bx + bw - 90, y, 17, '#ffffff', true, 'right');
    y += 36;
  }
  text(ctx, 'Press R to retry this seed · N for a new mountain',
    cx, by + bh - 42, 17, '#ffd75e', true, 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6,10,18,0.86)'; ctx.fillRect(0, 0, 1280, 720);
  const bx = 330, by = 120, bw = 620, bh = 460;
  ctx.fillStyle = '#101827'; ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = '#ffd75e'; ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
  text(ctx, 'WHEN THE MOUNTAIN CALLS — HOW TO CLIMB', bx + bw / 2, by + 44, 21, '#ffe45e', true, 'center');
  let y = by + 96;
  for (const line of HELP_LINES) {
    text(ctx, line, bx + 48, y, 16, '#d7e2f2');
    y += 27;
  }
  text(ctx, 'Press ? or Esc to return to the pass', bx + bw / 2, by + bh - 36, 15, '#7d8aa5', true, 'center');
}

export function draw(ctx, state) {
  ctx.fillStyle = '#0d1420'; ctx.fillRect(0, 0, 1280, 720);
  text(ctx, 'WHEN THE MOUNTAIN CALLS', MAP_X + 2, 30, 27, '#ffffff', true);
  text(ctx, 'the ASCII roguelike · nine regions · one @ · one quest per seed',
    MAP_X + 430, 32, 15, '#8fb8e8');
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawLog(ctx, state);
  if (state.look) {
    const ch = state.world.tiles[state.look.y][state.look.x];
    const creature = state.creatures.find((c) => c.hp > 0 && c.x === state.look.x && c.y === state.look.y);
    const item = state.world.gearItems.find((g) => g.x === state.look.x && g.y === state.look.y);
    const label = creature ? `${creature.char} ${creature.name} — HP ${creature.hp}/${creature.maxHp}`
      : item ? `${GEAR[item.id].char} ${GEAR[item.id].name} — ${GEAR[item.id].use}`
      : `${ch} ${TILE_NAMES[ch] || 'open ground'}`;
    ctx.fillStyle = 'rgba(16,24,39,0.95)'; ctx.fillRect(MAP_X + 12, MAP_Y + 10, 430, 34);
    ctx.strokeStyle = '#ffe45e'; ctx.strokeRect(MAP_X + 12, MAP_Y + 10, 430, 34);
    text(ctx, 'LOOK: ' + label, MAP_X + 24, MAP_Y + 28, 15, '#ffe45e', true);
  }
  if (state.help) drawHelp(ctx);
  if (state.phase === 'won' || state.phase === 'dead') drawEnd(ctx, state);
}
