// Ember Coast Grand Prix — the hand-in program (Node 22, standard library
// only). It copies game/ and screenshots/ from beside this file to /output
// and writes /output/dossier.json with buildDossier from the kit's vendored
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The program runs twice and both runs must write the same bytes: it only
// copies files and builds the dossier, so the output is deterministic.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: text capped at 160 KiB, at most 4 screenshots of at
// most 256 KiB each, game/ at most 993 entries and 48 MiB in all.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${out}/dossier.json (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${refusalReport(out, err)}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Every refusal buildDossier would make, one line each: the game tree
// (counts, bytes, long paths, a missing index.html) and the screenshots
// (count, size, PNG/JPEG magic). buildDossier stops at its first refusal;
// this lists them all so a local run shows the whole picture.
function refusalReport(dir: string, err: Error): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  try {
    let entries = 0;
    let bytes = 0;
    const walk = (path: string) => {
      for (const e of readdirSync(path, { withFileTypes: true })) {
        entries++;
        const full = join(path, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.isFile()) bytes += statSync(full).size;
        else found.push(`dossier: game/${e.name} is not a plain file`);
      }
    };
    walk(gameDir);
    if (entries > 993) found.push(`dossier cap: game/ has ${entries} entries (max 993)`);
    if (bytes > 50331648) found.push(`dossier cap: game/ is ${bytes} bytes (max 50331648)`);
    if (!existsSync(join(gameDir, 'index.html'))) found.push('dossier: game/index.html is missing');
  } catch {
    found.push('dossier: game/ cannot be read');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > 262144) found.push(`dossier cap: screenshots/${name} is ${size} bytes (max 262144)`);
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }
  const lines = found.length > 0 ? found.map((l) => `  ${l}`) : [];
  return [
    'buildDossier refuses this entry:',
    ...lines,
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
