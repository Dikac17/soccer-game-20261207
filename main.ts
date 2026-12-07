// main.ts — entry point for the "Make the best soccer game" bounty entry.
//
// In plain terms, running `node main.ts` does three things:
//   1. Copies the playable game (game/) and its renders (screenshots/), which
//      sit next to this file, into the output directory: /output, or the
//      directory named by MAKEFUN_OUTPUT_DIR when that is set.
//   2. Asks the kit library (vendor/makefun-game.ts) to summarise that output
//      directory into a dossier and writes it as dossier.json.
//   3. Double-checks its own work before it calls itself done: the dossier
//      is built twice and the two builds must be byte-identical, and the file
//      written to disk must parse back as JSON with the right schema.
//
// Only the Node 22 standard library is used: no install, no build step, no
// flags. If the dossier builder refuses the entry, this program prints a
// report of every cap violation it can find by inspecting the output itself,
// instead of just passing the library's error along, and exits non-zero.

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_SCHEMA,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

// The caps the bounty's gate hands the scorer (gate.json). They are written
// out here so the audit below can name the same numbers the builder enforces.
const TEXT_MAX_BYTES = 163840;
const SHOT_MAX_COUNT = 4;
const SHOT_MAX_BYTES = 262144;
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 50331648;
const GAME_PATH_MAX = 1000;

const CAPS: DossierCaps = {
  text_max_bytes: TEXT_MAX_BYTES,
  screenshots: { max: SHOT_MAX_COUNT, max_bytes: SHOT_MAX_BYTES },
  game_max_files: GAME_MAX_FILES,
  game_max_bytes: GAME_MAX_BYTES,
  game_path_max_bytes: GAME_PATH_MAX,
};

// The magic bytes that open a PNG and a JPEG, used by the audit below.
const PNG_HEAD = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_HEAD = [0xff, 0xd8, 0xff];
// The name shape the dossier accepts for a screenshot.
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

// Where the entry goes: the environment wins when it names a directory,
// otherwise the grader's fixed /output.
function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv !== undefined && fromEnv !== '' ? resolve(fromEnv) : '/output';
}

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean =>
  Buffer.from(a).equals(Buffer.from(b));

const startsWith = (bytes: Uint8Array, head: readonly number[]): boolean =>
  bytes.length >= head.length && head.every((b, i) => bytes[i] === b);

// ---------------------------------------------------------------- audit
//
// A best-effort inspection of an output directory, naming every cap or rule
// violation it can see on its own: the game tree's entry count, byte total
// and path lengths, index.html's presence and size, and the screenshots'
// count, names, sizes and file types. It mirrors what buildDossier refuses
// on, so a refusal can be explained in the entry's own terms. It cannot see
// the text cap (that lives inside the dossier), so an empty report does not
// mean the entry is fine — it means the refusal came from elsewhere.

function auditGame(outDir: string, problems: string[]): void {
  const gameDir = join(outDir, 'game');
  let root;
  try {
    root = lstatSync(gameDir);
  } catch {
    problems.push('game/: missing from the output directory');
    return;
  }
  if (!root.isDirectory()) {
    problems.push('game/: not a directory');
    return;
  }

  let entries = 0;
  let totalBytes = 0;
  let indexSeen = false;
  const pending: string[] = [''];
  while (pending.length > 0) {
    const rel = pending.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch (err) {
      problems.push(`game/${rel}: cannot be listed (${(err as Error).message})`);
      continue;
    }
    for (const entry of listing) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(relPath, 'utf8') > GAME_PATH_MAX) {
        problems.push(
          `game/${relPath}: path is ${Buffer.byteLength(relPath, 'utf8')} bytes, over the ${GAME_PATH_MAX} allowed`,
        );
      }
      const st = lstatSync(join(gameDir, relPath));
      if (st.isDirectory()) {
        pending.push(relPath);
      } else if (st.isFile()) {
        totalBytes += st.size;
        if (relPath === 'index.html') {
          indexSeen = true;
          if (st.size > INDEX_HTML_MAX_BYTES) {
            problems.push(
              `game/index.html: ${st.size} bytes, over the ${INDEX_HTML_MAX_BYTES} a page may be`,
            );
          }
        }
      } else {
        problems.push(`game/${relPath}: a symbolic link or special file (game/ holds plain files and directories only)`);
      }
    }
  }
  if (entries > GAME_MAX_FILES) {
    problems.push(`game/: holds ${entries} files and directories, over the ${GAME_MAX_FILES} allowed`);
  }
  if (totalBytes > GAME_MAX_BYTES) {
    problems.push(`game/: its files come to ${totalBytes} bytes, over the ${GAME_MAX_BYTES} allowed`);
  }
  if (!indexSeen) {
    problems.push('game/index.html: no such file (a game needs its page at its root)');
  }
}

function auditScreenshots(outDir: string, problems: string[]): void {
  const shotsDir = join(outDir, 'screenshots');
  let root;
  try {
    root = lstatSync(shotsDir);
  } catch {
    problems.push('screenshots/: missing from the output directory');
    return;
  }
  if (!root.isDirectory()) {
    problems.push('screenshots/: not a directory');
    return;
  }
  const names = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) {
    problems.push('screenshots/: holds no image (the first is the cover)');
    return;
  }
  if (names.length > SHOT_MAX_COUNT) {
    problems.push(`screenshots/: holds ${names.length} files, over the ${SHOT_MAX_COUNT} allowed`);
  }
  for (const name of names) {
    if (!SHOT_NAME.test(name)) {
      problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const bytes = new Uint8Array(readFileSync(join(shotsDir, name)));
    if (bytes.length > SHOT_MAX_BYTES) {
      problems.push(`screenshots/${name}: ${bytes.length} bytes, over the ${SHOT_MAX_BYTES} allowed`);
    }
    if (!startsWith(bytes, PNG_HEAD) && !startsWith(bytes, JPEG_HEAD)) {
      problems.push(`screenshots/${name}: neither a PNG nor a JPEG`);
    }
  }
}

function auditOutput(outDir: string): string[] {
  const problems: string[] = [];
  auditGame(outDir, problems);
  auditScreenshots(outDir, problems);
  return problems;
}

// Prints a useful rejection report: the builder's own message, the cap it
// names when it names one, and everything the audit above could find.
function reportRejection(outDir: string, err: DossierError): void {
  console.error('main.ts: the dossier builder refused this entry.');
  console.error(`  ${err.message}`);
  if (err.limit !== null) console.error(`  (cap: ${err.limit})`);
  const problems = auditOutput(outDir);
  if (problems.length === 0) {
    console.error(
      '  My own check of the output found no cap violation in game/ or screenshots/ — ' +
        'the refusal comes from something else (for example the text cap being too small to hold the Game block).',
    );
  } else {
    console.error('  What my own check of the output found:');
    for (const problem of problems) console.error(`  - ${problem}`);
  }
}

// ---------------------------------------------------------------- verify
//
// Reads dossier.json back off disk and checks it is what we meant to write:
// valid JSON, the dossier schema, a text block inside its cap, at least one
// image, and bytes identical to the ones the builder produced.

function verifyDossier(dossierPath: string, expected: Uint8Array): string | null {
  let onDisk: Uint8Array;
  try {
    onDisk = new Uint8Array(readFileSync(dossierPath));
  } catch (err) {
    return `cannot read ${dossierPath} back (${(err as Error).message})`;
  }
  if (!sameBytes(onDisk, expected)) return `${dossierPath} on disk differs from the dossier that was built`;
  if (onDisk.length > DOSSIER_MAX_BYTES) {
    return `dossier.json is ${onDisk.length} bytes, over the ${DOSSIER_MAX_BYTES} a dossier holds`;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder('utf-8').decode(onDisk));
  } catch (err) {
    return `dossier.json is not valid JSON (${(err as Error).message})`;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return 'dossier.json is not a JSON object';
  }
  const doc = parsed as Record<string, unknown>;
  if (doc.schema !== DOSSIER_SCHEMA) {
    return `dossier.json has schema ${JSON.stringify(doc.schema)}, not ${JSON.stringify(DOSSIER_SCHEMA)}`;
  }
  if (typeof doc.text !== 'string') return 'dossier.json holds no text string';
  if (Buffer.byteLength(doc.text, 'utf8') > TEXT_MAX_BYTES) {
    return `dossier text is over the ${TEXT_MAX_BYTES} bytes allowed`;
  }
  if (!Array.isArray(doc.images) || doc.images.length === 0) {
    return 'dossier.json holds no images';
  }
  return null;
}

// ---------------------------------------------------------------- main

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = outputDir();
  const sourceGame = join(here, 'game');
  const sourceShots = join(here, 'screenshots');

  for (const [label, dir] of [
    ['game', sourceGame],
    ['screenshots', sourceShots],
  ] as const) {
    if (!existsSync(dir)) {
      console.error(`main.ts: ${label}/ is missing next to main.ts (${dir}) — nothing to hand in`);
      process.exitCode = 1;
      return;
    }
  }

  mkdirSync(outDir, { recursive: true });

  // Clear the previous run's copies first, so a file deleted from game/ or
  // screenshots/ since then cannot linger in the output and reach the dossier.
  for (const name of ['game', 'screenshots']) {
    rmSync(join(outDir, name), { recursive: true, force: true });
  }
  cpSync(sourceGame, join(outDir, 'game'), { recursive: true });
  cpSync(sourceShots, join(outDir, 'screenshots'), { recursive: true });

  // Build the dossier twice from the same output: the scorer rebuilds it
  // from what we hand in, so the two builds must already agree here.
  let dossier: Uint8Array;
  try {
    const first = buildDossier(outDir, CAPS);
    const second = buildDossier(outDir, CAPS);
    if (!sameBytes(first, second)) {
      console.error('main.ts: buildDossier is not deterministic — two builds of the same output differ');
      process.exitCode = 1;
      return;
    }
    dossier = first;
  } catch (err) {
    if (err instanceof DossierError) {
      reportRejection(outDir, err);
      process.exitCode = 1;
      return;
    }
    throw err;
  }

  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);

  const fault = verifyDossier(dossierPath, dossier);
  if (fault !== null) {
    console.error(`main.ts: dossier.json failed verification: ${fault}`);
    process.exitCode = 1;
    return;
  }

  console.log(`main.ts: wrote ${dossierPath} (${dossier.length} bytes, schema ${DOSSIER_SCHEMA})`);
}

main();
