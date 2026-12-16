// main.ts — hands The Cartographer's Atlas in.
//
// The game itself is plain static files under game/ (open game/index.html in
// a desktop browser; it plays offline with no build step). This program is
// the courier: it copies game/ and screenshots/ beside it into the output
// directory and writes dossier.json there with the vendored make.fun
// library, exactly as the grader will rebuild it.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: the dossier text budget, at most four
// screenshots of 256 KiB each, and room for game/ inside the output cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
}

try {
  handIn();
  console.log(`The Cartographer's Atlas handed in: game/, screenshots/ and dossier.json are in ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Fix the named file (screenshot count/size, or a game/ path) and run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// A last courtesy check for the maker running this by hand: warn (never
// fail) when the screenshots folder is not yet holding its 3 or 4 plates,
// since the dossier library would refuse the hand-in without them.
import { readdirSync } from 'node:fs';

function warnAboutScreenshots(): void {
  const dir = join(here, 'screenshots');
  if (!existsSync(dir)) {
    console.warn('note: screenshots/ is missing — add 3 or 4 PNG/JPEG shots of the game.');
    return;
  }
  const shots = readdirSync(dir).filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shots.length < 3 || shots.length > 4) {
    console.warn(`note: screenshots/ holds ${shots.length} image(s); the atlas wants 3 or 4.`);
  }
}

warnAboutScreenshots();
