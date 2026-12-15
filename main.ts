// Hand-in entrypoint for Twinlight Twins, the spot-the-difference game.
//
// The grader runs this file under Node 22 and then reads the output
// directory: the playable game, its screenshots, and dossier.json. So
// the work here is deliberately plain — copy game/ and screenshots/
// across untouched, then let the official kit library summarise that
// copy into the dossier the judge reads. The caps are the scorer's own
// numbers, because the dossier bytes have to match the copy the gate
// rebuilds on its side; an entry that is too fat should fail here, at
// home, rather than after it has been handed in.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Text outline capped at 160 KiB; at most four screenshots of 256 KiB;
// the game tree held to 993 entries, 48 MiB and 1000-byte paths. Only
// the text cap changes the dossier's bytes — the rest simply refuse
// early whatever the scorer would refuse anyway.
const scorerCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function mirrorIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

if (!existsSync(join(repoRoot, 'game'))) {
  // Fail loudly here rather than mirroring nothing and letting the
  // dossier builder report a confusing empty-tree error downstream.
  throw new Error(`game/ directory missing next to main.ts: ${repoRoot}`);
}
mkdirSync(outputDir, { recursive: true });
mirrorIntoOutput('game');
mirrorIntoOutput('screenshots');

try {
  const dossier = buildDossier(outputDir, scorerCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
