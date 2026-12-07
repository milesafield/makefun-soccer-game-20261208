// Street Kickoff — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into the output
// directory and writes /output/dossier.json, the summary the judge reads,
// with the kit's vendored library. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Grader safety, learned the hard way: /output is a mount point owned by
// root and this program runs as uid 65534, so it must never delete, rename
// or chmod /output itself — only the entries inside it. A previous run may
// have left read-only files and directories behind, so directories inside
// /output are made writable before they are removed, and everything copied
// in is set to 0644 for files and 0755 for directories, so a second run
// over the same output still succeeds and writes identical bytes.

import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier bytes; the
// rest refuse an entry the scorer would refuse anyway (more than 4
// screenshots or one over 256 KiB; more than 993 files in game/ or 48 MiB
// of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Make a directory and every directory under it writable, so a stale
 * tree can be removed. `dir` itself comes first: a read-only top-level
 * directory would otherwise block removing the files inside it. */
function makeWritableTree(dir: string): void {
  try {
    chmodSync(dir, 0o755);
  } catch {
    // A directory we cannot chmod we also cannot empty; the remove below
    // reports it instead of crashing here.
  }
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isDirectory()) makeWritableTree(join(dir, entry.name));
  }
}

/** Remove every entry inside `dir`, never `dir` itself. */
function clearInside(dir: string): void {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) makeWritableTree(path);
    rmSync(path, { recursive: true, force: true });
  }
}

/** Copy a tree of plain files, setting 0755 on directories, 0644 on files. */
function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  chmodSync(dst, 0o755);
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    const from = join(src, entry.name);
    const to = join(dst, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
    } else {
      throw new Error(`main.ts: ${from} is not a plain file or directory`);
    }
  }
}

mkdirSync(out, { recursive: true });
clearInside(out);

const gameSrc = join(here, 'game');
if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
  console.error('main.ts: game/ is missing (the static game files, index.html at its root)');
  process.exitCode = 1;
} else {
  copyTree(gameSrc, join(out, 'game'));
  const shotsSrc = join(here, 'screenshots');
  if (existsSync(shotsSrc)) copyTree(shotsSrc, join(out, 'screenshots'));
  try {
    const dossier = buildDossier(out, caps);
    const dossierPath = join(out, 'dossier.json');
    writeFileSync(dossierPath, dossier);
    chmodSync(dossierPath, 0o644);
    console.log(`main.ts: wrote ${dossier.length} bytes of dossier.json to ${out}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error(listDossierProblems(out));
    process.exitCode = 1;
  }
}

// ---- dossier problems: a short report of what buildDossier would refuse ----

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Every cap or shape problem in game/ and screenshots/, one line each. */
function listDossierProblems(dir: string): string {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('dossier: game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes: number | undefined;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        found.push(`dossier: game/${rel === '' ? '' : `${rel}/`} cannot be read`);
        continue;
      }
      for (const e of listing) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`dossier cap: game/${path} is over ${n(caps.game_path_max_bytes ?? 1000)} path bytes`);
        }
        entries++;
        const full = join(gameDir, path);
        if (e.isDirectory()) stack.push(path);
        else if (e.isFile()) {
          const size = lstatSync(full).size;
          bytes += size;
          if (path === 'index.html') indexBytes = size;
        } else {
          found.push(`dossier: game/${path} is a symbolic link or special file`);
        }
      }
    }
    if (entries > (caps.game_max_files ?? 993)) found.push(`dossier cap: game/ has ${n(entries)} entries (max ${n(caps.game_max_files ?? 993)})`);
    if (bytes > (caps.game_max_bytes ?? 50331648)) found.push(`dossier cap: game/ is ${n(bytes)} bytes (max ${n(caps.game_max_bytes ?? 50331648)})`);
    if (indexBytes === undefined) found.push('dossier: game/index.html is missing');
    else if (indexBytes > 1024 * 1024) found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max 1 MiB)`);
  }
  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('dossier: screenshots/ is missing or not a directory');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > (caps.screenshots?.max ?? 4)) found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(caps.screenshots?.max ?? 4)})`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name} has an invalid name`);
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > (caps.screenshots?.max_bytes ?? 262144)) found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(caps.screenshots?.max_bytes ?? 262144)})`);
    }
  }
  if (found.length === 0) return 'main.ts: no problems found by the local listing (see buildDossier above)';
  return [`main.ts: buildDossier refuses this entry (${found.length} reason${found.length === 1 ? '' : 's'}):`, ...found.map((line) => `  ${line}`)].join('\n');
}
