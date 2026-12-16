// main.ts — hand-in program for When the Mountain Calls.
// It copies the playable static game and its screenshots into the
// output folder, then asks the kit library to summarise them as the
// dossier the judge reads. Running it twice writes identical bytes.

import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the competition gate enforces, passed through unchanged so
// the dossier built here matches the one the gate rebuilds.
const gateCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name: string): void {
  // Clear any earlier copy first, so a re-run into the same output
  // folder cannot leave stale files behind for the gate to count.
  rmSync(join(outputDir, name), { recursive: true, force: true });
  cpSync(join(repoRoot, name), join(outputDir, name), { recursive: true });
}

mkdirSync(outputDir, { recursive: true });
copyIntoOutput('game');
copyIntoOutput('screenshots');

const dossier = buildDossier(repoRoot, gateCaps);
writeFileSync(join(outputDir, 'dossier.json'), dossier);
console.log(`mountain: game, screenshots and dossier (${dossier.length} bytes) written to ${outputDir}`);
