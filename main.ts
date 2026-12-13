// HEXBOUND — Keeper of the Honey Maze: dossier entrypoint.
// Run by the grader with Node 22 from an unrelated working directory, so the
// repository root is derived from this file's own location, never from cwd.
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

const dossier = buildDossier(root, {
  text_max_bytes: 262144,
  screenshots: { max: 4, max_bytes: 262144 },
});

// The bounty's dossier gate refuses anything over 1,572,864 bytes after the
// entry counts, so fail loudly here instead of shipping an over-cap dossier.
const DOSSIER_GATE_BYTES = 1572864;
if (dossier.length > DOSSIER_GATE_BYTES) {
  throw new Error(`dossier ${dossier.length} bytes exceeds gate ${DOSSIER_GATE_BYTES}`);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'dossier.json'), dossier);
const shots = readdirSync(join(root, 'screenshots')).filter((f) => /\.(jpe?g|png)$/i.test(f));
console.log(`HEXBOUND dossier: ${dossier.length} bytes, ${shots.length} screenshots`);
