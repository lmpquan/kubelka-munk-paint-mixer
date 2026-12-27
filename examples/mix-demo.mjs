#!/usr/bin/env node
/**
 * Demonstration of 36-band Kubelka-Munk subtractive paint mixing,
 * CIEDE2000 (ΔE00) scoring, inverse recipe solving, and the 24 artist paint recipes.
 */

import { readFile } from 'node:fs/promises';
import {
  PIGMENT_LIST,
  mixPigments,
  formatRecipe,
  ciede2000,
  scoreMatch,
  solveRecipe,
  studioEyeCoach,
  rgbToHsl,
} from '../src/index.js';

console.log('=== 1. Calibrated Studio Pigments (36-band, 380–730 nm) ===');
for (const p of PIGMENT_LIST) {
  const shelf = p.pro ? 'Pro' : 'Core';
  console.log(
    `  [${p.id}] ${p.name.padEnd(20)} (${p.code.padEnd(6)})  ${p.hex}  S=${p.s.toFixed(2)}  [${shelf}]`
  );
}

console.log('\n=== 2. Subtractive Kubelka-Munk Mixing Proofs ===');
const mixes = [
  ['Yellow + Blue  (1Y · 1B)', { Y: 1, B: 1 }],
  ['Warm Green     (2Y · 1B)', { Y: 2, B: 1 }],
  ['Red + Yellow   (1R · 1Y)', { R: 1, Y: 1 }],
  ['Red + Blue     (1R · 1B)', { R: 1, B: 1 }],
  ['Red Tint       (1R · 2W)', { R: 1, W: 2 }],
  ['Red Shade      (2R · 1K)', { R: 2, K: 1 }],
];
for (const [label, counts] of mixes) {
  const res = mixPigments(counts);
  const hsl = rgbToHsl(res);
  console.log(
    `  ${label} -> ${res.hex}  RGB(${res.r},${res.g},${res.b})  H=${hsl.h.toFixed(1)}° S=${hsl.s.toFixed(1)}% L=${hsl.l.toFixed(1)}%`
  );
}

console.log('\n=== 3. Perceptual Scoring & Studio Eye Coach ===');
const targetEmerald = mixPigments({ Y: 1, B: 1 });
const attempt = { Y: 2, B: 1 };
const attemptMix = mixPigments(attempt);
const match = scoreMatch(targetEmerald, attemptMix);
console.log(
  `  Target: ${targetEmerald.hex} (1Y · 1B) vs Attempt: ${attemptMix.hex} (${formatRecipe(attempt)})`
);
console.log(
  `  CIEDE2000 ΔE00 = ${match.de00.toFixed(2)}  |  Accuracy = ${match.pct.toFixed(1)}% (${match.tier})`
);
console.log(`  Coach: ${studioEyeCoach(targetEmerald, attemptMix, attempt)}`);

console.log('\n=== 4. Inverse Kubelka-Munk Recipe Solver ===');
for (const hex of ['#408A66', '#C86D46', '#7A6C94']) {
  const solved = solveRecipe(hex, { maxDrops: 8 });
  console.log(
    `  Target ${hex} -> Best recipe: ${solved.recipe.padEnd(18)} -> ${solved.hex} (ΔE00 = ${solved.de00.toFixed(2)})`
  );
}

console.log('\n=== 5. Verified 24 Artist Paint Recipes ===');
const shadesUrl = new URL('../data/artist-shades-24.json', import.meta.url);
const shades = JSON.parse(await readFile(shadesUrl, 'utf8'));
let exactCount = 0;
for (const shade of shades) {
  const mixed = mixPigments(shade.counts);
  const de00 = ciede2000(shade.hex, mixed);
  if (mixed.hex === shade.hex && de00 === 0) exactCount++;
}
console.log(
  `  Verified ${exactCount}/${shades.length} artist recipes reproduce their documented HEX at ΔE00 = 0.00.`
);
console.log('  Interactive studio & chart: https://colormatching.me/color-mixing-chart');
