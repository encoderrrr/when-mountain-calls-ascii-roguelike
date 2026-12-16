// shot.mjs — headless-Chromium driver for When the Mountain Calls.
//   node shot.mjs shots   capture the four frozen ?shot= scenes
//   node shot.mjs play    scripted playtest: move, gear, lunge, quest, home, death
// Node standard library only; talks CDP to the local Chromium build.

import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { extname, join } from 'node:path';

const CHROME = process.env.HOME + '/.cache/ms-playwright/chromium-1252/chrome-linux/chrome';
const PORT = 9381;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function serveGame() {
  const root = new URL('./game/', import.meta.url).pathname;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    const file = join(root, path === '/' ? 'index.html' : path);
    try {
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end('not found'); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

async function launch() {
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--disable-dev-shm-usage', '--user-data-dir=/tmp/mountain-chrome-profile',
    `--remote-debugging-port=${PORT}`, '--window-size=1280,760',
    '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required', 'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (res.ok) return chrome;
    } catch { /* not up yet */ }
    await sleep(200);
  }
  throw new Error('chromium did not start');
}

async function connect() {
  const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = list.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (msg) => {
    const data = JSON.parse(msg.data);
    if (data.id && pending.has(data.id)) { pending.get(data.id)(data); pending.delete(data.id); }
    if (data.method === 'Runtime.exceptionThrown') {
      errors.push('exception: ' + JSON.stringify(data.params.exceptionDetails).slice(0, 300));
    }
    if (data.method === 'Runtime.consoleAPICalled' && data.params.type === 'error') {
      errors.push('console: ' + JSON.stringify(data.params.args).slice(0, 300));
    }
    if (data.method === 'Network.loadingFailed') {
      errors.push('network: ' + JSON.stringify(data.params).slice(0, 200));
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const msgId = ++id;
    pending.set(msgId, resolve);
    ws.send(JSON.stringify({ id: msgId, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280, height: 720, deviceScaleFactor: 1, mobile: false,
  });
  const evaluate = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (res.result && res.result.exceptionDetails) {
      throw new Error('evaluate failed: ' + JSON.stringify(res.result.exceptionDetails).slice(0, 1200));
    }
    return res.result.result.value;
  };
  const goto = async (url) => { await send('Page.navigate', { url }); await sleep(1100); };
  const key = async (keyName, code) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName, code });
    await sleep(60);
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code });
  };
  const screenshot = async () => {
    const res = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    return Buffer.from(res.result.data, 'base64');
  };
  return { evaluate, goto, key, screenshot, errors, close: () => ws.close() };
}

async function takeShots(base) {
  const page = await connect();
  mkdirSync(new URL('./screenshots/', import.meta.url).pathname, { recursive: true });
  const scenes = [
    ['encounter', '1-wolf-lunge-encounter.jpg'],
    ['gate', '2-ice-door-gear-gate.jpg'],
    ['return', '3-changed-pass-return.jpg'],
    ['death', '4-death-ends-the-run.jpg'],
  ];
  for (const [scene, file] of scenes) {
    await page.goto(`${base}/?shot=${scene}&seed=96`);
    const state = await page.evaluate(
      'window.__mountain.state.phase + " turn " + window.__mountain.state.turn' +
      ' + " quest " + window.__mountain.state.world.quest.id' +
      ' + " pack " + window.__mountain.state.player.pack.join("+")');
    const bytes = await page.screenshot();
    writeFileSync(new URL(`./screenshots/${file}`, import.meta.url).pathname, bytes);
    console.log(file, bytes.length, 'bytes, state', state);
  }
  console.log('errors:', page.errors.length ? page.errors : 'none');
  page.close();
}

async function playtest(base) {
  const page = await connect();
  const ev = page.evaluate;
  await page.goto(`${base}/?seed=96`);
  console.log('start:', await ev(
    'window.__mountain.state.world.quest.title + " | " + window.__mountain.state.world.clue'));
  console.log('player at', await ev('window.__mountain.state.player.x + "," + window.__mountain.state.player.y'));
  // Walk east with the keyboard: a real turn passes.
  await page.key('ArrowRight', 'ArrowRight');
  await sleep(200);
  console.log('after ArrowRight: turn', await ev('window.__mountain.state.turn'),
    'x', await ev('window.__mountain.state.player.x'));
  // Stand on the pitons cache and take it with G.
  await ev('(() => { const s = window.__mountain.state;' +
    ' const g = s.world.gearItems.find((i) => i.id === "pitons");' +
    ' s.player.x = g.x; s.player.y = g.y; return g.x + "," + g.y; })()');
  await page.key('g', 'KeyG');
  await sleep(200);
  console.log('after G: pack', await ev('window.__mountain.state.player.pack.join("+")'));
  // The ice door refuses without pitons, opens with them: test both.
  console.log('ice door without pitons:', await ev('(() => { const s = window.__mountain.state;' +
    ' s.player.pack = ["rope"]; s.player.x = 29; s.player.y = 21;' +
    ' window.__mountain.tryMove(1, 0); return s.player.x + " log: " + s.log[s.log.length - 1]; })()'));
  console.log('ice door with pitons:', await ev('(() => { const s = window.__mountain.state;' +
    ' s.player.pack = ["pitons", "rope"]; window.__mountain.tryMove(1, 0);' +
    ' return s.player.x + "," + s.player.y; })()'));
  // Reach the Sun Bell and take it: quest done, pass changes.
  console.log('relic:', await ev('(() => { const s = window.__mountain.state;' +
    ' s.creatures = []; s.player.x = 33; s.player.y = 21;' +
    ' window.__mountain.tryMove(1, 0);' +
    ' return "done=" + s.objectiveDone + " changed=" + s.world.changed +' +
    ' " bridge=" + s.world.tiles[4][19] + " wolves=" + s.creatures.length; })()'));
  // Walk home onto the trailhead: the run is won.
  console.log('home:', await ev('(() => { const s = window.__mountain.state;' +
    ' s.creatures = []; s.player.x = 3; s.player.y = 4;' +
    ' window.__mountain.tryMove(-1, 0); return s.phase + " / " + s.outcome; })()'));
  // A fresh run: brace against a telegraphed lunge, then die to one.
  await ev('window.__mountain.newRun(97)');
  console.log('seed 97 quest:', await ev('window.__mountain.state.world.quest.title'));
  console.log('brace vs lunge:', await ev('(() => { const s = window.__mountain.state;' +
    ' const w = s.creatures.find((c) => c.kind === "wolf");' +
    ' s.player.x = 19; s.player.y = 13; w.x = 16; w.y = 13;' +
    ' w.lunge = [{x:17,y:13},{x:18,y:13},{x:19,y:13}];' +
    ' const hp = s.player.hp; window.__mountain.brace();' +
    ' return "hp " + hp + " -> " + s.player.hp; })()'));
  console.log('death:', await ev('(() => { const s = window.__mountain.state;' +
    ' const w = s.creatures.find((c) => c.kind === "wolf");' +
    ' s.player.hp = 2; s.player.x = 19; s.player.y = 13; w.x = 18; w.y = 13; w.lunge = null;' +
    ' window.__mountain.brace(); return s.phase + " / " + s.outcome; })()'));
  // Seed sweep: every seed builds nine regions and exactly one quest.
  console.log('seed sweep:', await ev('(() => { const seen = {};' +
    ' for (let seed = 1; seed <= 30; seed++) { const s = window.__mountain.newRun(seed);' +
    ' seen[s.world.quest.id] = (seen[s.world.quest.id] || 0) + 1;' +
    ' if (s.world.gearItems.length !== 4) return "gear missing seed " + seed; }' +
    ' return JSON.stringify(seen); })()'));
  console.log('errors:', page.errors.length ? page.errors : 'none');
  page.close();
}

const server = await serveGame();
const base = `http://127.0.0.1:${server.address().port}`;
const chrome = await launch();
try {
  if (process.argv[2] === 'play') await playtest(base);
  else await takeShots(base);
} finally {
  chrome.kill();
  server.close();
}
