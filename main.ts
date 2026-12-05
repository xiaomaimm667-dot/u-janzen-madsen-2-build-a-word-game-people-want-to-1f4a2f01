// BACKWORDS! — the program that hands this entry in to make.fun.
//
// Everything the grader needs is produced here, in order:
//   1. locate this file's folder, and the output folder the grader
//      expects (MAKEFUN_OUTPUT_DIR when run locally, /output otherwise);
//   2. mirror game/ and screenshots/ from beside this file into that
//      output folder, untouched;
//   3. summarise the staged copy into dossier.json with the vendored
//      make.fun library, under the same limits the scorer enforces;
//   4. when the library refuses, walk the staged copy a second time,
//      collect every refusal the audit below can find, print them all
//      to stderr and leave a non-zero exit code — the library itself
//      only ever reports the first refusal it runs into, which makes
//      for slow fixing.
//
// Node 22 or newer, standard library only. A local dry run:
//   MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game itself with `node serve.ts` and a browser.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const entryDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the two payload folders next to this file into the output folder.
// The screenshots folder is created even when the entry has none yet, so
// the staged layout always matches what buildDossier goes looking for.
function stagePayload(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(entryDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  const localShots = join(entryDir, 'screenshots');
  if (existsSync(localShots)) {
    cpSync(localShots, join(outputDir, 'screenshots'), { recursive: true });
  }
}

// The scorer's limits, restated: the text budget is the one that shapes
// the dossier's bytes; every other figure is a tripwire that stops this
// program handing in an entry the scorer would refuse on sight (too many
// screenshots or one too heavy, too many game files or too many bytes
// in total, a game path that runs too long).
function scorerCaps(): DossierCaps {
  return {
    text_max_bytes: 160 * 1024,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  };
}

stagePayload();
const caps = scorerCaps();
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(explainRefusal(outputDir, caps, err));
  process.exitCode = 1;
}

// ---- refusal audit --------------------------------------------------------
// The audit re-checks a staged output folder against the same limits and
// gathers every problem it can find, one plain-language line per problem.
// It only ever reads directory listings, file sizes and the first bytes
// of each screenshot; it writes nothing.

type TreeKind = 'game' | 'app';

function grouped(value: number): string {
  return value.toLocaleString('en-US');
}

function statOrNull(path: string) {
  try {
    return lstatSync(path);
  } catch {
    return null;
  }
}

function listEntries(path: string, shown: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: ${shown} cannot be read`);
    return [];
  }
}

// The caps object carries its per-tree limits under keys such as
// game_max_files; read one back for the tree being audited.
function treeLimit(
  caps: DossierCaps,
  kind: TreeKind,
  field: 'max_files' | 'max_bytes' | 'path_max_bytes',
): number | undefined {
  const bag = caps as unknown as Record<string, unknown>;
  const value = bag[`${kind}_${field}`];
  return typeof value === 'number' ? value : undefined;
}

interface TreeFacts {
  entries: number;
  files: { path: string; bytes: number }[];
  directories: string[];
  perTopFolder: Map<string, number>;
  overlongPaths: string[];
}

// Recursive walk of one staged tree. Problems that can be named on the
// spot (links, unreadable folders) go straight onto `problems`; facts the
// caller summarises afterwards (counts, sizes, long paths) come back in
// the returned record, in the order the walk met them.
function walkTree(rootPath: string, kind: TreeKind, pathLimit: number, problems: string[]): TreeFacts {
  const facts: TreeFacts = {
    entries: 0,
    files: [],
    directories: [],
    perTopFolder: new Map(),
    overlongPaths: [],
  };
  const visit = (relDir: string): void => {
    const absDir = relDir === '' ? rootPath : join(rootPath, relDir);
    const shown = relDir === '' ? `${kind}/` : `${kind}/${relDir}/`;
    for (const entry of listEntries(absDir, shown, problems)) {
      const rel = relDir === '' ? entry.name : `${relDir}/${entry.name}`;
      facts.entries += 1;
      const pathBytes = Buffer.byteLength(rel);
      if (pathBytes > pathLimit) {
        facts.overlongPaths.push(
          `dossier cap: ${kind}/${rel} is a path of ${grouped(pathBytes)} bytes (max ${grouped(pathLimit)})`,
        );
      }
      if (relDir !== '') {
        const top = rel.split('/')[0]!;
        facts.perTopFolder.set(top, (facts.perTopFolder.get(top) ?? 0) + 1);
      }
      const st = lstatSync(join(rootPath, rel));
      if (st.isDirectory()) {
        facts.directories.push(rel);
        visit(rel);
      } else if (st.isFile()) {
        facts.files.push({ path: rel, bytes: st.size });
      } else {
        problems.push(
          `dossier: ${kind}/${rel} is a symbolic link or special file (${kind}/ holds plain files and directories only)`,
        );
      }
    }
  };
  visit('');
  return facts;
}

function auditTree(dir: string, kind: TreeKind, caps: DossierCaps, problems: string[]): void {
  const rootPath = join(dir, kind);
  const rootStat = statOrNull(rootPath);
  if (rootStat === null || !rootStat.isDirectory()) {
    problems.push(
      `dossier: ${kind}/ is missing or not a directory (it is a directory of static files, its index.html at its root)`,
    );
    return;
  }
  const fileLimit = treeLimit(caps, kind, 'max_files') ?? Infinity;
  const byteLimit = treeLimit(caps, kind, 'max_bytes') ?? Infinity;
  const pathLimit = treeLimit(caps, kind, 'path_max_bytes') ?? GAME_PATH_MAX_BYTES;
  const facts = walkTree(rootPath, kind, pathLimit, problems);

  problems.push(...facts.overlongPaths.slice(0, 5));
  if (facts.overlongPaths.length > 5) {
    problems.push(
      `dossier cap: ... and ${grouped(facts.overlongPaths.length - 5)} more paths under ${kind}/ over ${grouped(pathLimit)} bytes`,
    );
  }
  if (facts.entries > fileLimit) {
    const busiest = [...facts.perTopFolder]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([top, count]) => `${kind}/${top}/ (${grouped(count)})`);
    const where = busiest.length > 0 ? `; the most in ${busiest.join(', ')}` : '';
    problems.push(
      `dossier cap: ${kind}/ has ${grouped(facts.entries)} files and directories (max ${grouped(fileLimit)})${where}`,
    );
  }
  const totalBytes = facts.files.reduce((sum, f) => sum + f.bytes, 0);
  if (totalBytes > byteLimit) {
    const largest = [...facts.files]
      .sort((a, b) => b.bytes - a.bytes)
      .slice(0, 3)
      .map((f) => `${kind}/${f.path} (${grouped(f.bytes)} bytes)`);
    problems.push(
      `dossier cap: ${kind}/'s files come to ${grouped(totalBytes)} bytes (max ${grouped(byteLimit)}); the largest: ${largest.join(', ')}`,
    );
  }
  const indexFile = facts.files.find((f) => f.path === 'index.html');
  if (facts.directories.includes('index.html')) {
    problems.push(`dossier: ${kind}/index.html is a directory, not the page`);
  } else if (indexFile === undefined) {
    problems.push(`dossier: ${kind}/index.html is missing (the page a browser opens, at ${kind}/'s root)`);
  } else if (indexFile.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(
      `dossier cap: ${kind}/index.html is ${grouped(indexFile.bytes)} bytes (max ${grouped(INDEX_HTML_MAX_BYTES)})`,
    );
  }
}

// screenshots/: the plain files whose names do not start with a dot, in
// name order — the first of them is the cover the judges see.
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const SHOT_NAME_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function hasImageSignature(path: string): boolean {
  const head = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, head, 0, head.length, 0);
  } finally {
    closeSync(fd);
  }
  const isPng = PNG_SIGNATURE.every((byte, i) => head[i] === byte);
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  return isPng || isJpeg;
}

function auditScreenshots(dir: string, caps: DossierCaps, problems: string[]): void {
  const shotsPath = join(dir, 'screenshots');
  const shotsStat = statOrNull(shotsPath);
  if (shotsStat === null || !shotsStat.isDirectory()) {
    problems.push(
      'dossier: screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)',
    );
    return;
  }
  const countLimit = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const sizeLimit = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const names = listEntries(shotsPath, 'screenshots/', problems)
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0) {
    problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  }
  if (names.length > countLimit) {
    problems.push(
      `dossier cap: screenshots/ has ${grouped(names.length)} files (max ${grouped(countLimit)}): ${names.join(', ')}`,
    );
  }
  for (const name of names) {
    const path = join(shotsPath, name);
    if (!SHOT_NAME_PATTERN.test(name)) {
      problems.push(
        `dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`,
      );
    }
    const size = lstatSync(path).size;
    if (size > sizeLimit) {
      problems.push(`dossier cap: screenshots/${name} is ${grouped(size)} bytes (max ${grouped(sizeLimit)})`);
    }
    if (!hasImageSignature(path)) {
      problems.push(
        `dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`,
      );
    }
  }
}

// The stderr text for a refused hand-in: every problem the audit found,
// then the library's own first refusal for reference. If the audit itself
// trips over a file that vanished mid-walk, fall back to the library's
// words alone rather than a half-finished list.
function explainRefusal(dir: string, caps: DossierCaps, err: Error): string {
  let problems: string[] = [];
  try {
    auditTree(dir, 'game', caps, problems);
    auditScreenshots(dir, caps, problems);
  } catch {
    problems = [];
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  const reasonWord = problems.length === 1 ? '1 reason' : `${problems.length} reasons`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${reasonWord}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
