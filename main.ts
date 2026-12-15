// Twinlight Twins — hand-in entrypoint for the make.fun game contest.
//
// Why this file exists at all:
//   The grader does not play the game straight from the repository.
//   It runs this entrypoint under Node 22+, then inspects a fresh
//   output directory: the playable tree, the screenshots, and a
//   dossier.json that summarises both for the judge. So this file is
//   a delivery step, not part of the game, and it should stay boring.
//
// Why mirroring instead of building:
//   The game is plain HTML, CSS-in-page and ES modules with no build
//   step, no bundler and no network assets, so it already plays
//   offline from a folder. Copying game/ and screenshots/ untouched
//   means what was tested locally is byte-for-byte what gets graded;
//   a transform here could only introduce a difference nobody played.
//   Mirroring also keeps the repository layout and the output layout
//   identical, which makes a missing file obvious at a glance.
//
// Why the caps mirror the scorer exactly:
//   buildDossier refuses trees the scorer would refuse, but only if
//   it is handed the scorer's own limits. Guessing looser numbers
//   would let an oversized entry pass at home and fail after hand-in,
//   when it is too late to trim it. Guessing tighter numbers would
//   reject a legal entry for no reason. So the values below are
//   copied, not chosen: 160 KiB of text outline, at most four
//   screenshots of 256 KiB each, and a game tree of at most 993
//   files, 48 MiB in total, with paths up to 1000 bytes.
//   Of these, only the text cap changes the dossier's bytes, because
//   it bounds how much source text the outline may carry; the rest
//   are early refusals of entries the gate would refuse anyway.
//
// Why the dossier must be byte-identical:
//   The gate rebuilds the dossier from the mirrored copy and compares
//   it with the one written here. Any drift — a different cap, a
//   re-encoded screenshot, a file copied after the dossier was built
//   — reads as a mismatch rather than as a slightly different summary.
//   That is why the copy happens first, the dossier is built from the
//   output directory (never from the repository), and the vendored
//   kit library does the summarising instead of hand-rolled JSON.
//
// Why screenshots are capped so tightly:
//   Four small JPEGs are enough to show the title, two scenes and a
//   solved board; more, or larger, would bloat the dossier without
//   telling the judge anything new about how the game plays.
//
// Failure behaviour:
//   A missing game/ is a packaging mistake, so it fails loudly with
//   the path that was expected, instead of mirroring nothing and
//   surfacing later as a confusing empty-tree dossier error. A
//   dossier refusal is an expected, explainable outcome, so it is
//   reported on stderr with a non-zero exit code; anything else is
//   a real bug and is rethrown with its stack intact.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Resolve paths from this file, not from the working directory: the
// grader may launch Node from anywhere, and the entry must not depend
// on where that happens to be.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own limits, copied verbatim (see the header): text
// outline 163840 bytes, up to 4 screenshots of 262144 bytes each,
// game tree up to 993 files and 50331648 bytes, paths up to 1000
// bytes. Do not "round" these — the dossier comparison is exact.
const scorerCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy one top-level folder into the output directory untouched.
// The destination is created even when the source is absent, so the
// output always has the shape the grader expects to look inside.
function mirrorIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

if (!existsSync(join(repoRoot, 'game'))) {
  throw new Error(`game/ directory missing next to main.ts: ${repoRoot}`);
}
if (!existsSync(join(repoRoot, 'screenshots'))) {
  // Same reasoning as game/: name the missing folder now rather than
  // handing in a dossier with no screenshots for the judge to see.
  throw new Error(`screenshots/ directory missing next to main.ts: ${repoRoot}`);
}

mkdirSync(outputDir, { recursive: true });
mirrorIntoOutput('game');
mirrorIntoOutput('screenshots');

try {
  // Build from the mirrored copy, not the repository, so the dossier
  // describes exactly the bytes that were handed over.
  const dossier = buildDossier(outputDir, scorerCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`mirrored game/ and screenshots/ to ${outputDir}; dossier.json ${Buffer.byteLength(dossier)} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
