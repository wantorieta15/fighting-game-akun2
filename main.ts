// Duel Dapur Panas — program entri (Node 22, standard library saja).
//
// Tugasnya satu: menyalin game/ dan screenshots/ repo ini ke
// MAKEFUN_OUTPUT_DIR (default /output) lalu menulis dossier.json di sana
// dengan library make.fun yang di-vendor di vendor/makefun-game.ts.
//
// Cara jalan lokal, sama seperti yang dijalankan grader:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Output-nya deterministik: repo yang sama selalu menulis byte yang sama.
// (Gamenya sendiri juga deterministik: simulasi fixed timestep 1/60 dtk
// dengan RNG ber-seed tetap, lihat game/src/rng.js dan game/src/sim.js.)
//
// Alurnya sengaja dibuat gagal-cepat dan berisik:
//   1. validasi repo dulu (semua masalah dilaporkan sekaligus, bukan satu),
//   2. bersihkan output lama, salin ulang secara terurut,
//   3. tulis dossier.json, lalu verifikasi dengan membangun ulang dossier
//      dari output dan membandingkan byte-nya — kalau berbeda, gagal.

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve, sep } from 'node:path';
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

// Cap yang dipakai scorer: hanya text_max_bytes yang membentuk byte
// dossier; sisanya menolak entri yang scorer juga akan tolak (lebih dari
// 4 screenshot atau satu di atas 256 KiB; lebih dari 993 entri di game/
// atau 48 MiB file game; satu path di bawah game/ di atas 1000 byte).
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const fmt = (n: number): string => n.toLocaleString('en-US');

function fail(problems: string[]): never {
  console.error(`main.ts: entri ditolak (${problems.length} masalah):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

// ---- 1. validasi repo (sebelum menyentuh output) ----

function walkTree(dir: string): { rel: string; size: number; dir: boolean }[] {
  const found: { rel: string; size: number; dir: boolean }[] = [];
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    const abs = rel === '' ? dir : join(dir, rel);
    let entries;
    try {
      entries = readdirSync(abs, { withFileTypes: true });
    } catch {
      throw new Error(`tidak bisa dibaca: ${abs}`);
    }
    entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      const path = rel === '' ? e.name : `${rel}/${e.name}`;
      const st = statSync(join(dir, path));
      if (e.isSymbolicLink() || (!e.isFile() && !e.isDirectory())) {
        throw new Error(`bukan file biasa: ${path}`);
      }
      found.push({ rel: path, size: e.isDirectory() ? 0 : st.size, dir: e.isDirectory() });
      if (e.isDirectory()) stack.push(path);
    }
  }
  return found;
}

const problems: string[] = [];

if (!isAbsolute(OUT)) problems.push(`MAKEFUN_OUTPUT_DIR harus path absolut: ${OUT}`);
if (OUT === ROOT || OUT.startsWith(ROOT + sep)) {
  problems.push('MAKEFUN_OUTPUT_DIR tidak boleh di dalam repo (akan menyalin dirinya sendiri)');
}
if (!existsSync(join(ROOT, 'vendor', 'makefun-game.ts'))) {
  problems.push('vendor/makefun-game.ts hilang (salin dari kit, tanpa perubahan)');
}

let gameFiles: { rel: string; size: number; dir: boolean }[] = [];
try {
  gameFiles = walkTree(join(ROOT, 'game'));
} catch (err) {
  problems.push(`game/: ${(err as Error).message}`);
}
if (gameFiles.length > (CAPS.game_max_files ?? Infinity)) {
  problems.push(`game/ berisi ${fmt(gameFiles.length)} entri (maks ${fmt(CAPS.game_max_files!)})`);
}
const gameBytes = gameFiles.reduce((s, f) => s + f.size, 0);
if (gameBytes > (CAPS.game_max_bytes ?? Infinity)) {
  problems.push(`game/ berukuran ${fmt(gameBytes)} byte (maks ${fmt(CAPS.game_max_bytes!)})`);
}
for (const f of gameFiles) {
  if (Buffer.byteLength(f.rel) > GAME_PATH_MAX_BYTES) {
    problems.push(`game/${f.rel}: path ${fmt(Buffer.byteLength(f.rel))} byte (maks ${fmt(GAME_PATH_MAX_BYTES)})`);
  }
}
const indexEntry = gameFiles.find((f) => f.rel === 'index.html');
if (!indexEntry) problems.push('game/index.html hilang (halaman yang dibuka browser, di root game/)');
else if (indexEntry.size > INDEX_HTML_MAX_BYTES) {
  problems.push(`game/index.html ${fmt(indexEntry.size)} byte (maks ${fmt(INDEX_HTML_MAX_BYTES)})`);
}

let shotFiles: { rel: string; size: number; dir: boolean }[] = [];
try {
  shotFiles = walkTree(join(ROOT, 'screenshots')).filter((f) => !f.dir && !f.rel.startsWith('.'));
} catch (err) {
  problems.push(`screenshots/: ${(err as Error).message}`);
}
const maxShots = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
const maxShotBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
if (shotFiles.length === 0) problems.push('screenshots/ kosong (screenshot pertama menurut nama jadi cover)');
if (shotFiles.length > maxShots) {
  problems.push(`screenshots/ berisi ${shotFiles.length} file (maks ${maxShots})`);
}
for (const f of shotFiles) {
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(f.rel)) {
    problems.push(`screenshots/${f.rel}: nama harus huruf/angka dan . _ -, 1-128 karakter`);
  }
  if (f.size > maxShotBytes) {
    problems.push(`screenshots/${f.rel} ${fmt(f.size)} byte (maks ${fmt(maxShotBytes)})`);
  }
  const head = readFileSync(join(ROOT, 'screenshots', f.rel)).subarray(0, 8);
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (!isPng && !isJpeg) problems.push(`screenshots/${f.rel} bukan PNG atau JPEG`);
}

if (problems.length > 0) fail(problems);

// ---- 2. salin ulang output (bersih, terurut, deterministik) ----

mkdirSync(OUT, { recursive: true });
for (const name of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(OUT, name), { recursive: true, force: true });
}
cpSync(join(ROOT, 'game'), join(OUT, 'game'), { recursive: true });
cpSync(join(ROOT, 'screenshots'), join(OUT, 'screenshots'), { recursive: true });

// ---- 3. tulis dossier.json, lalu verifikasi byte-nya ----

let dossier: string;
try {
  // buildDossier mengembalikan Uint8Array (bukan string): normalisasi ke
  // string dulu supaya perbandingan di bawah membandingkan isi, bukan tipe.
  dossier = Buffer.from(buildDossier(OUT, CAPS)).toString('utf8');
} catch (err) {
  if (err instanceof DossierError) {
    fail([`buildDossier menolak entri ini: ${err.message}`]);
  }
  throw err;
}
const dossierPath = join(OUT, 'dossier.json');
writeFileSync(dossierPath, dossier);

// Verifikasi round-trip: bangun ulang dossier dari output yang baru saja
// ditulis; isinya harus byte-identik dengan yang sudah ditulis.
const rebuilt = Buffer.from(buildDossier(OUT, CAPS)).toString('utf8');
const written = readFileSync(dossierPath, 'utf8');
if (rebuilt !== written) {
  fail(['dossier.json yang ditulis tidak sama dengan dossier yang dibangun ulang dari output']);
}

console.log(
  `main.ts: OK — ${gameFiles.length} entri game (${fmt(gameBytes)} byte), ` +
    `${shotFiles.length} screenshot, dossier.json ${fmt(Buffer.byteLength(written))} byte -> ${OUT}`,
);
