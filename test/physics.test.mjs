import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  BANDS,
  WAVELENGTHS_NM,
  PIGMENTS,
  PIGMENT_LIST,
  mixPigments,
  dropsArrayToCounts,
  formatRecipe,
  solveRecipe,
  studioEyeCoach,
  ciede2000,
  ciede2000Lab,
  scoreMatch,
  perceptualAxes,
  rgbToLab,
  rgbToHsl,
  hslToRgb,
  rgbToHex,
  hexToRgb,
} from '../src/index.js';

describe('CIEDE2000 (Sharma, Wu, & Dalal 2005) reference verification', () => {
  const sharmaPairs = [
    [{ L: 50, a: 2.6772, b: -79.7751 }, { L: 50, a: 0, b: -82.7485 }, 2.0425],
    [{ L: 50, a: 3.1571, b: -77.2803 }, { L: 50, a: 0, b: -82.7485 }, 2.8615],
    [{ L: 50, a: 2.8361, b: -74.0200 }, { L: 50, a: 0, b: -82.7485 }, 3.4412],
    [{ L: 50, a: -1.3802, b: -84.2814 }, { L: 50, a: 0, b: -82.7485 }, 1.0000],
    [{ L: 50, a: 0, b: 0 }, { L: 50, a: 0, b: 0 }, 0.0000],
  ];

  it('matches published Sharma 2005 test pairs within 0.0005', () => {
    for (const [lab1, lab2, expected] of sharmaPairs) {
      const got = ciede2000Lab(lab1, lab2);
      assert.ok(
        Math.abs(got - expected) < 0.0005,
        `CIEDE2000 mismatch: got ${got}, expected ${expected}`
      );
    }
  });

  it('round-trips hex and HSL conversions cleanly', () => {
    const rgb = hexToRgb('#007D4B');
    assert.deepEqual(rgb, { r: 0, g: 125, b: 75 });
    assert.equal(rgbToHex(rgb), '#007D4B');
    assert.deepEqual(hexToRgb('#0f8'), { r: 0, g: 255, b: 136 });
    const hsl = rgbToHsl(rgb);
    const back = hslToRgb(hsl.h, hsl.s, hsl.l);
    assert.ok(ciede2000(rgb, back) < 0.5);
  });
});

describe('36-band two-constant Kubelka-Munk physics', () => {
  it('exposes 36 spectral bands from 380 nm to 730 nm and 7 calibrated pigments', () => {
    assert.equal(BANDS, 36);
    assert.equal(WAVELENGTHS_NM[0], 380);
    assert.equal(WAVELENGTHS_NM[35], 730);
    assert.equal(PIGMENT_LIST.length, 7);
    for (const p of PIGMENT_LIST) {
      assert.equal(p.R.length, 36);
      assert.equal(p.K.length, 36);
      assert.equal(p.S.length, 36);
      assert.match(p.hex, /^#[0-9A-F]{6}$/);
    }
  });

  it('mixes 1Y + 1B into vivid subtractive emerald/viridian green (never muddy gray)', () => {
    const yb = mixPigments({ Y: 1, B: 1 });
    const hsl = rgbToHsl(yb);
    assert.equal(yb.hex, '#007D4B');
    assert.ok(hsl.h >= 115 && hsl.h <= 160, `Expected green hue in [115, 160], got ${hsl.h}`);
    assert.ok(hsl.s >= 40, `Expected vivid saturation >= 40%, got ${hsl.s}`);
  });

  it('mixes 2Y + 1B (yellow-green), 1R + 1Y (warm orange), and 1R + 1B (studio violet)', () => {
    const yb21 = rgbToHsl(mixPigments({ Y: 2, B: 1 }));
    assert.ok(yb21.h >= 85 && yb21.h <= 145, `2Y+1B hue out of range: ${yb21.h}`);

    const ry11 = rgbToHsl(mixPigments({ R: 1, Y: 1 }));
    assert.ok(ry11.h >= 12 && ry11.h <= 42, `1R+1Y hue out of range: ${ry11.h}`);

    const rb11 = rgbToHsl(mixPigments({ R: 1, B: 1 }));
    assert.ok(rb11.h >= 250 || rb11.h <= 15, `1R+1B hue out of range: ${rb11.h}`);
  });

  it('handles Titanium White tinting and Mars Black shading realistically', () => {
    const rPure = mixPigments({ R: 1 });
    const rTint = mixPigments({ R: 1, W: 2 });
    const rShade = mixPigments({ R: 2, K: 1 });
    assert.ok(rgbToLab(rTint).L > rgbToLab(rPure).L + 8, 'White should lift lightness smoothly');
    assert.ok(rgbToLab(rShade).L < rgbToLab(rPure).L - 5, 'Black should deepen lightness');
    assert.ok(rgbToLab(rShade).L > 14, '1 drop Black into 2R should not collapse to black');
  });

  it('is ratio-invariant (2Y+2B === 1Y+1B) and handles empty mixes safely', () => {
    const a = mixPigments({ Y: 1, B: 1 });
    const b = mixPigments({ Y: 2, B: 2 });
    assert.equal(a.hex, b.hex);
    assert.equal(mixPigments({}).hex, '#FFFFFF');
    assert.deepEqual(dropsArrayToCounts(['Y', 'B', 'Y']), { Y: 2, B: 1 });
    assert.equal(formatRecipe({ Y: 2, B: 1 }), '2Y · 1B');
    assert.equal(formatRecipe({ Y: 2, B: 1 }, true), '2 Yellow · 1 Blue');
  });
});

describe('24 verified artist paint recipes (JSON & CSV datasets)', () => {
  it('reproduces all 24 JSON shades at ΔE00 = 0.00 with unique slugs and hexes', async () => {
    const jsonUrl = new URL('../data/artist-shades-24.json', import.meta.url);
    const shades = JSON.parse(await readFile(jsonUrl, 'utf8'));
    assert.equal(shades.length, 24);

    const slugSet = new Set();
    const hexSet = new Set();
    for (const shade of shades) {
      assert.ok(!slugSet.has(shade.slug), `Duplicate slug: ${shade.slug}`);
      assert.ok(!hexSet.has(shade.hex), `Duplicate hex: ${shade.hex}`);
      slugSet.add(shade.slug);
      hexSet.add(shade.hex);

      const mix = mixPigments(shade.counts);
      const result = scoreMatch(shade.rgb, mix);
      assert.equal(mix.hex, shade.hex, `Hex mismatch on ${shade.slug}`);
      assert.equal(result.de00, 0, `Expected ΔE00 = 0 on ${shade.slug}, got ${result.de00}`);
      assert.equal(result.pct, 100, `Expected 100% match on ${shade.slug}`);
    }
  });

  it('keeps CSV dataset completely aligned with JSON dataset', async () => {
    const jsonUrl = new URL('../data/artist-shades-24.json', import.meta.url);
    const csvUrl = new URL('../data/artist-shades-24.csv', import.meta.url);
    const shades = JSON.parse(await readFile(jsonUrl, 'utf8'));
    const csvLines = (await readFile(csvUrl, 'utf8')).trim().split(/\r?\n/);

    assert.equal(csvLines.length, 25, 'CSV should have 1 header + 24 shade rows');
    for (let i = 0; i < shades.length; i++) {
      const cols = csvLines[i + 1].split(',');
      assert.equal(cols[0], shades[i].slug);
      assert.equal(cols[11], shades[i].hex);
    }
  });
});

describe('Inverse recipe solver, perceptual axes, and Studio Eye Coach', () => {
  it('solves #408A66 within ΔE00 < 4.5 and simplifies drop counts', () => {
    const solved = solveRecipe('#408A66', { maxDrops: 8 });
    assert.ok(solved.de00 < 4.5, `Expected ΔE00 < 4.5, got ${solved.de00}`);
    assert.equal(mixPigments(solved.counts).hex, solved.hex);

    const exact = solveRecipe(PIGMENTS.Y.hex, { maxDrops: 4 });
    assert.deepEqual(exact.counts, { Y: 1 });
    assert.equal(exact.de00, 0);
  });

  it('gives accurate directional advice and perceptual telemetry', () => {
    const target = mixPigments({ Y: 1, B: 1 });
    const current = mixPigments({ Y: 2, B: 1 });
    const advice = studioEyeCoach(target, current, { Y: 2, B: 1 }, false);
    assert.ok(
      advice.includes('Ultramarine Blue') || advice.includes('(B)'),
      `Unexpected coach advice: ${advice}`
    );

    const warmAxes = perceptualAxes(PIGMENTS.R.rgb);
    const coolAxes = perceptualAxes(PIGMENTS.B.rgb);
    assert.ok(warmAxes.warmth > coolAxes.warmth, 'Red should read warmer than Blue');
  });
});
