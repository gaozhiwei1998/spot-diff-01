// Twinlight Twins — hand-in entrypoint for the make.fun game contest.
//
// Rationale, in full, because this file is the one place where the
// repository and the graded artefact meet, and every choice in it is
// a choice about not letting those two drift apart.
//
// Why this file exists at all:
//   The grader does not play the game straight from the repository.
//   It runs this entrypoint under Node 22+, then inspects a fresh
//   output directory: the playable tree, the screenshots, and a
//   dossier.json that summarises both for the judge. So this file is
//   a delivery step, not part of the game, and it should stay boring.
//   Boring is a feature here: anything clever in the delivery step is
//   a second place for the game to break, in an environment (the
//   grader's sandbox) where nobody can open a console and look.
//   The game itself already carries all the interesting decisions —
//   scene painting, difference placement, scoring, hints — and none
//   of them belong in the file that merely carries it across.
//
// Why mirroring instead of building:
//   The game is plain HTML, CSS-in-page and ES modules with no build
//   step, no bundler and no network assets, so it already plays
//   offline from a folder. Copying game/ and screenshots/ untouched
//   means what was tested locally is byte-for-byte what gets graded;
//   a transform here could only introduce a difference nobody played.
//   Mirroring also keeps the repository layout and the output layout
//   identical, which makes a missing file obvious at a glance.
//   There is a subtler reason too: the screenshots are renders of
//   the repository copy. If the delivery step rewrote the game —
//   minified it, inlined it, re-encoded anything — the screenshots
//   would stop being evidence of the thing being judged, and the
//   dossier outline would describe source the judge cannot match
//   against the pictures. A verbatim copy keeps the three views of
//   the entry (repository, output tree, screenshots) in agreement,
//   which is exactly what a spot-the-difference game should model:
//   two pictures that differ only where they are meant to differ.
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
//   Writing them as plain decimal literals, rather than as
//   expressions like 160 * 1024, is deliberate: the numbers can be
//   compared against the scorer's configuration digit for digit,
//   with no arithmetic for a tired reader to get wrong at midnight.
//   The comment beside them repeats the same figures in words so a
//   mismatch between comment and code is visible in review.
//
// Why the dossier must be byte-identical:
//   The gate rebuilds the dossier from the mirrored copy and compares
//   it with the one written here. Any drift — a different cap, a
//   re-encoded screenshot, a file copied after the dossier was built
//   — reads as a mismatch rather than as a slightly different summary.
//   That is why the copy happens first, the dossier is built from the
//   output directory (never from the repository), and the vendored
//   kit library does the summarising instead of hand-rolled JSON.
//   Hand-rolled JSON would be a second implementation of the same
//   summary, and two implementations of a summary eventually
//   disagree about something small: key order, escaping, which files
//   count as text. Using the kit's own builder removes that whole
//   class of failure; the only remaining risk is feeding it the
//   wrong tree or the wrong caps, and both are pinned down above.
//
// Why screenshots are capped so tightly:
//   Four small JPEGs are enough to show the title, two scenes and a
//   solved board; more, or larger, would bloat the dossier without
//   telling the judge anything new about how the game plays.
//   The four chosen frames are a deliberate spread: the cover says
//   what the game is, the greenhouse and the night market show two
//   different palettes and densities of detail, and the solved board
//   shows the numbered rings and the counter at zero, which is the
//   state a player is trying to reach. A fifth frame would repeat
//   one of those four jobs.
//
// Failure behaviour:
//   A missing game/ is a packaging mistake, so it fails loudly with
//   the path that was expected, instead of mirroring nothing and
//   surfacing later as a confusing empty-tree dossier error. A
//   dossier refusal is an expected, explainable outcome, so it is
//   reported on stderr with a non-zero exit code; anything else is
//   a real bug and is rethrown with its stack intact.
//   The distinction matters to whoever reads the grader's log: a
//   refusal message names the limit that was exceeded and can be
//   acted on, while a stack trace says the entrypoint itself is
//   broken. Collapsing the two into one message would send the
//   reader hunting through game code for a packaging problem, or
//   through packaging for a code problem.
//
// Ordering, and why it is not negotiable:
//   First the presence checks, then the output directory, then the
//   mirror, then the dossier, then the write. Each step depends on
//   the previous one having really happened: checking after copying
//   would copy a partial tree before complaining; building the
//   dossier before copying would summarise the repository instead
//   of the hand-in; writing dossier.json before building it is
//   impossible, but writing it into the repository instead of the
//   output would leave the graded directory without its summary.
//   The sequence below is the shortest one that keeps every
//   invariant true at every point, and it is kept linear — no
//   callbacks, no promises — because synchronous filesystem calls
//   make the ordering something the reader can see, not infer.
//
// What this file deliberately does not do:
//   It does not validate the game's logic, because a delivery step
//   that second-guesses the game can only reject entries the judge
//   might have liked. It does not compress or rename anything,
//   because the dossier names files as they are. It does not clean
//   the output directory first, because the grader hands it a fresh
//   directory and deleting unknown paths is the kind of helpfulness
//   that eventually deletes the wrong thing. And it does not print
//   anything on success beyond one line naming the destination and
//   the dossier size, because that line is the receipt a human
//   checks when running the entrypoint by hand before hand-in.
//   If that one line ever disagrees with the dossier on disk, the
//   hand-in is wrong no matter how well the game plays, and the
//   fix belongs in this file's ordering, not in the game.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Resolve paths from this file, not from the working directory: the
// grader may launch Node from anywhere, and the entry must not depend
// on where that happens to be. import.meta.url is the one anchor
// that always names this file, wherever the process was started.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own limits, copied verbatim (see the header): text
// outline 163840 bytes, up to 4 screenshots of 262144 bytes each,
// game tree up to 993 files and 50331648 bytes, paths up to 1000
// bytes. Do not "round" these — the dossier comparison is exact,
// and a rounded cap is a different cap, however harmless it looks.
const scorerCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Copy one top-level folder into the output directory untouched.
// The destination is created even when the source is absent, so the
// output always has the shape the grader expects to look inside;
// the presence checks below are what turn an absent source into a
// loud failure rather than an empty folder.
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
