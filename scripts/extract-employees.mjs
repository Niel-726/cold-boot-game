// Extracts square 1:1 employee portraits from the personnel contact sheet
// (assets/Employees.jpg) and overwrites the matching public/assets/portrait_*.jpg
// files that the intranet directory already renders.
import { loadImage, createCanvas } from 'canvas';
import { writeFileSync } from 'node:fs';

const SHEET = 'assets/Employees.jpg';
const OUT_DIR = 'public/assets';
const GRID = { x0: 105, y0: 109, w: 193, h: 186, pitchX: 237, pitchY: 233 };
const SIZE = 256; // matches the existing portrait files
// shortcut: grid geometry + tile->employee table are hard-coded; update both if the sheet is regenerated at another size or order.

// [row, col, slug] for the first occurrence of each employee on the sheet.
// Duplicate and unreadable name tiles are intentionally skipped.
const TILES = [
  [0, 0, 'imani_okafor'], [0, 1, 'jun_park'], [0, 2, 'mara_chen'], [0, 3, 'sofia_alvarez'],
  [0, 4, 'niko_petrov'], [0, 5, 'priya_raman'], [0, 6, 'luca_moretti'], [0, 7, 'hana_sato'],
  [0, 8, 'omar_haddad'], [0, 10, 'greta_lind'],
  [1, 2, 'isaac_bell'], [1, 3, 'noor_rahman'], [1, 4, 'elias_romero'], [1, 5, 'tess_morgan'],
  [2, 2, 'wei_lin'], [2, 3, 'anika_bose'], [2, 4, 'mateo_silva'], [2, 5, 'ruth_okoye'],
  [2, 7, 'caleb_wright'], [2, 8, 'yara_haddad'], [2, 9, 'milan_kovac'],
  [3, 4, 'zoe_fischer'], [3, 5, 'darius_cole'], [3, 7, 'linh_tran'], [3, 8, 'asha_ndlovu'],
  [3, 9, 'pavel_novak'], [3, 10, 'mina_park'],
  [4, 1, 'gabriel_costa'], [4, 3, 'eve_sinclair'], [4, 5, 'samira_yusuf'], [4, 6, 'theo_anders'],
  [4, 7, 'yuki_tanaka'], [4, 8, 'amara_mensah'],
  [5, 3, 'rafael_costa'], [5, 4, 'nell_brooks'], [5, 6, 'kofi_owusu'], [5, 7, 'mira_jovanovic'],
  [5, 8, 'ben_adler'], [5, 9, 'leila_farouk'],
];

if (TILES.length !== 39) throw new Error(`Expected 39 employee tiles, got ${TILES.length}`);

const sheet = await loadImage(SHEET);
const canvas = createCanvas(SIZE, SIZE);
const ctx = canvas.getContext('2d');
const side = Math.min(GRID.w, GRID.h);

for (const [row, col, slug] of TILES) {
  const x = GRID.x0 + col * GRID.pitchX + (GRID.w - side) / 2;
  const y = GRID.y0 + row * GRID.pitchY + (GRID.h - side) / 2;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.drawImage(sheet, x, y, side, side, 0, 0, SIZE, SIZE);
  writeFileSync(`${OUT_DIR}/portrait_${slug}.jpg`, canvas.toBuffer('image/jpeg', { quality: 0.9 }));
}

console.log(`Extracted ${TILES.length} 1:1 portraits into ${OUT_DIR}/portrait_*.jpg`);
