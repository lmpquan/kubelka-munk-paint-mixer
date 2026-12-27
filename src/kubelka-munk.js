/**
 * 36-Band Two-Constant Kubelka-Munk Subtractive Spectral Paint Mixing Engine.
 *
 * Models real-world opaque artist pigments across 380 nm – 730 nm (10 nm bands),
 * integrating mixed reflectance under CIE Standard Illuminant D65 with the
 * CIE 1931 2-degree Standard Observer to sRGB.
 *
 * Zero external dependencies. Compatible with Node.js (>=18) and modern browsers (ESM).
 */

import {
  D65_WHITE,
  linearToSrgbChannel,
  rgbToHex,
  hexToRgb,
  rgbToLab,
  ciede2000,
  ciede2000Lab,
  scoreMatch,
  perceptualAxes,
} from './ciede2000.js';

/** Number of spectral wavelength bands (380 nm to 730 nm in 10 nm steps). */
export const BANDS = 36;

/** Center wavelengths in nanometers for each spectral band. */
export const WAVELENGTHS_NM = Object.freeze(
  Array.from({ length: BANDS }, (_, i) => 380 + i * 10)
);

/** CIE 1931 2-degree Standard Observer Color Matching Functions (380–730 nm, 10 nm). */
export const CIE_X = Object.freeze([
  0.0014, 0.0042, 0.0143, 0.0435, 0.1344, 0.2839, 0.3483, 0.3362, 0.2908, 0.1954,
  0.0956, 0.0320, 0.0049, 0.0093, 0.0633, 0.1655, 0.2904, 0.4334, 0.5945, 0.7621,
  0.9163, 1.0263, 1.0622, 1.0026, 0.8544, 0.6424, 0.4479, 0.2835, 0.1649, 0.0874,
  0.0468, 0.0227, 0.0114, 0.0058, 0.0029, 0.0014,
]);

export const CIE_Y = Object.freeze([
  0.0000, 0.0001, 0.0004, 0.0012, 0.0040, 0.0116, 0.0230, 0.0380, 0.0600, 0.0910,
  0.1390, 0.2080, 0.3230, 0.5030, 0.7100, 0.8620, 0.9540, 0.9950, 0.9950, 0.9520,
  0.8700, 0.7570, 0.6310, 0.5030, 0.3810, 0.2650, 0.1750, 0.1070, 0.0610, 0.0320,
  0.0170, 0.0082, 0.0041, 0.0021, 0.0010, 0.0005,
]);

export const CIE_Z = Object.freeze([
  0.0065, 0.0201, 0.0679, 0.2074, 0.6456, 1.3856, 1.7471, 1.7721, 1.6692, 1.2876,
  0.8130, 0.4652, 0.2720, 0.1582, 0.0782, 0.0422, 0.0203, 0.0087, 0.0039, 0.0021,
  0.0017, 0.0011, 0.0008, 0.0003, 0.0002, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000,
  0.0000, 0.0000, 0.0000, 0.0000, 0.0000, 0.0000,
]);

/** CIE Standard Illuminant D65 relative spectral power distribution (380–730 nm, 10 nm). */
export const D65 = Object.freeze([
  49.98, 54.65, 82.75, 91.49, 93.43, 86.68, 104.86, 117.01, 117.81, 114.86,
  115.92, 108.81, 109.35, 107.80, 104.79, 107.69, 104.41, 104.05, 100.00, 96.33,
  95.79, 88.69, 90.01, 89.60, 87.70, 83.29, 83.70, 80.03, 80.21, 82.28,
  78.28, 69.72, 71.61, 74.35, 61.60, 69.89,
]);

// Normalized integration weights so R(λ) = 1.0 maps to exact D65 reference white
const WX = new Float64Array(BANDS);
const WY = new Float64Array(BANDS);
const WZ = new Float64Array(BANDS);
{
  let sx = 0;
  let sy = 0;
  let sz = 0;
  for (let i = 0; i < BANDS; i++) {
    sx += D65[i] * CIE_X[i];
    sy += D65[i] * CIE_Y[i];
    sz += D65[i] * CIE_Z[i];
  }
  for (let i = 0; i < BANDS; i++) {
    WX[i] = ((D65[i] * CIE_X[i]) / sx) * D65_WHITE.Xn;
    WY[i] = ((D65[i] * CIE_Y[i]) / sy) * D65_WHITE.Yn;
    WZ[i] = ((D65[i] * CIE_Z[i]) / sz) * D65_WHITE.Zn;
  }
}

/**
 * Calibrated studio pigment reflectance curves (380–730 nm, 10 nm steps) and scattering S.
 */
const PIGMENT_DEFS = [
  {
    id: 'R',
    name: 'Cadmium Red',
    short: 'Red',
    code: 'PR108',
    pro: false,
    s: 0.66,
    R: [
      0.135, 0.140, 0.145, 0.135, 0.115, 0.088, 0.062, 0.044, 0.034, 0.029,
      0.028, 0.028, 0.029, 0.030, 0.032, 0.035, 0.040, 0.048, 0.068, 0.118,
      0.235, 0.425, 0.625, 0.755, 0.822, 0.852, 0.866, 0.874, 0.878, 0.880,
      0.882, 0.884, 0.884, 0.884, 0.884, 0.884,
    ],
  },
  {
    id: 'Y',
    name: 'Hansa Yellow',
    short: 'Yellow',
    code: 'PY74',
    pro: false,
    s: 0.82,
    R: [
      0.024, 0.023, 0.022, 0.022, 0.023, 0.024, 0.026, 0.030, 0.038, 0.058,
      0.105, 0.235, 0.485, 0.710, 0.830, 0.880, 0.902, 0.916, 0.924, 0.928,
      0.932, 0.934, 0.935, 0.935, 0.935, 0.935, 0.935, 0.935, 0.935, 0.935,
      0.935, 0.935, 0.935, 0.935, 0.935, 0.935,
    ],
  },
  {
    id: 'B',
    name: 'Ultramarine Blue',
    short: 'Blue',
    code: 'PB29',
    pro: false,
    s: 0.56,
    R: [
      0.380, 0.465, 0.565, 0.640, 0.680, 0.675, 0.620, 0.535, 0.440, 0.355,
      0.295, 0.260, 0.240, 0.215, 0.180, 0.140, 0.098, 0.064, 0.040, 0.028,
      0.022, 0.020, 0.020, 0.022, 0.028, 0.038, 0.055, 0.082, 0.125, 0.180,
      0.245, 0.310, 0.365, 0.415, 0.455, 0.485,
    ],
  },
  {
    id: 'W',
    name: 'Titanium White',
    short: 'White',
    code: 'PW6',
    pro: false,
    s: 1.95,
    R: [
      0.740, 0.810, 0.875, 0.915, 0.935, 0.945, 0.950, 0.953, 0.955, 0.957,
      0.958, 0.959, 0.960, 0.960, 0.961, 0.961, 0.962, 0.962, 0.962, 0.962,
      0.962, 0.962, 0.962, 0.962, 0.962, 0.962, 0.962, 0.962, 0.962, 0.962,
      0.962, 0.962, 0.962, 0.962, 0.962, 0.962,
    ],
  },
  {
    id: 'K',
    name: 'Mars Black',
    short: 'Black',
    code: 'PBk11',
    pro: false,
    s: 0.24,
    R: [
      0.011, 0.011, 0.011, 0.011, 0.011, 0.011, 0.012, 0.012, 0.012, 0.012,
      0.012, 0.013, 0.013, 0.013, 0.013, 0.014, 0.014, 0.014, 0.014, 0.015,
      0.015, 0.015, 0.015, 0.016, 0.016, 0.016, 0.016, 0.017, 0.017, 0.017,
      0.018, 0.018, 0.018, 0.018, 0.019, 0.019,
    ],
  },
  {
    id: 'M',
    name: 'Quinacridone Magenta',
    short: 'Magenta',
    code: 'PR122',
    pro: true,
    s: 0.56,
    R: [
      0.440, 0.485, 0.515, 0.505, 0.455, 0.375, 0.290, 0.210, 0.140, 0.088,
      0.052, 0.032, 0.024, 0.022, 0.023, 0.026, 0.032, 0.044, 0.070, 0.140,
      0.305, 0.545, 0.720, 0.805, 0.840, 0.855, 0.865, 0.870, 0.875, 0.878,
      0.880, 0.880, 0.880, 0.880, 0.880, 0.880,
    ],
  },
  {
    id: 'C',
    name: 'Phthalo Cyan',
    short: 'Cyan',
    code: 'PB15:3',
    pro: true,
    s: 0.56,
    R: [
      0.220, 0.290, 0.380, 0.475, 0.570, 0.655, 0.725, 0.775, 0.805, 0.805,
      0.785, 0.735, 0.655, 0.545, 0.415, 0.285, 0.175, 0.098, 0.055, 0.036,
      0.026, 0.022, 0.022, 0.022, 0.023, 0.025, 0.028, 0.032, 0.038, 0.045,
      0.055, 0.068, 0.085, 0.105, 0.125, 0.145,
    ],
  },
];

/**
 * Integrate a 36-band reflectance spectrum (380–730 nm, 10 nm) to 8-bit sRGB (D65).
 * @param {ArrayLike<number>} reflectance
 * @returns {{ r: number, g: number, b: number }}
 */
export function spectrumToRgb(reflectance) {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (let i = 0; i < BANDS; i++) {
    const r = reflectance[i];
    X += r * WX[i];
    Y += r * WY[i];
    Z += r * WZ[i];
  }
  const lr = 3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z;
  const lg = -0.9692660 * X + 1.8760108 * Y + 0.0415560 * Z;
  const lb = 0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z;
  return {
    r: linearToSrgbChannel(lr),
    g: linearToSrgbChannel(lg),
    b: linearToSrgbChannel(lb),
  };
}

export const CORE_IDS = Object.freeze(['R', 'Y', 'B', 'W', 'K']);
export const ALL_IDS = Object.freeze(['R', 'Y', 'B', 'W', 'K', 'M', 'C']);

/** @type {Record<string, { id: string, name: string, short: string, code: string, pro: boolean, s: number, R: readonly number[], K: Float64Array, S: Float64Array, rgb: { r: number, g: number, b: number }, hex: string }>} */
export const PIGMENTS = {};
export const PIGMENT_LIST = [];

for (const def of PIGMENT_DEFS) {
  const K = new Float64Array(BANDS);
  const S = new Float64Array(BANDS);
  for (let i = 0; i < BANDS; i++) {
    const r = Math.max(0.004, Math.min(0.996, def.R[i]));
    const ks = ((1 - r) * (1 - r)) / (2 * r);
    S[i] = def.s;
    K[i] = def.s * ks;
  }
  const rgb = spectrumToRgb(def.R);
  const entry = Object.freeze({
    id: def.id,
    name: def.name,
    short: def.short,
    code: def.code,
    pro: def.pro,
    s: def.s,
    R: Object.freeze([...def.R]),
    K,
    S,
    rgb: Object.freeze(rgb),
    hex: rgbToHex(rgb),
  });
  PIGMENTS[def.id] = entry;
  PIGMENT_LIST.push(entry);
}

Object.freeze(PIGMENTS);
Object.freeze(PIGMENT_LIST);

/**
 * Mix pigment drops using 36-band two-constant Kubelka-Munk theory.
 *
 * K_mix(λ) = Σ w_j * K_j(λ),  S_mix(λ) = Σ w_j * S_j(λ)
 * θ(λ) = K_mix(λ) / S_mix(λ)
 * R_mix(λ) = 1 + θ(λ) - sqrt(θ(λ)^2 + 2θ(λ))
 *
 * @param {Record<string, number>} counts Pigment drop counts, e.g. `{ Y: 1, B: 1 }`
 * @returns {{ r: number, g: number, b: number, hex: string, spectrum: Float64Array, totalDrops: number }}
 */
export function mixPigments(counts) {
  let total = 0;
  const keys = Object.keys(counts || {});
  for (let k = 0; k < keys.length; k++) {
    const id = keys[k];
    const n = counts[id] || 0;
    if (n > 0 && PIGMENTS[id]) total += n;
  }
  if (total <= 0) {
    return {
      r: 255,
      g: 255,
      b: 255,
      hex: '#FFFFFF',
      spectrum: new Float64Array(BANDS).fill(0.96),
      totalDrops: 0,
    };
  }

  const spectrum = new Float64Array(BANDS);
  for (let i = 0; i < BANDS; i++) {
    let kMix = 0;
    let sMix = 0;
    for (let k = 0; k < keys.length; k++) {
      const id = keys[k];
      const n = counts[id] || 0;
      if (n > 0 && PIGMENTS[id]) {
        const w = n / total;
        kMix += w * PIGMENTS[id].K[i];
        sMix += w * PIGMENTS[id].S[i];
      }
    }
    const theta = sMix > 1e-9 ? kMix / sMix : 100;
    const rVal = 1 + theta - Math.sqrt(theta * theta + 2 * theta);
    spectrum[i] = Math.max(0.002, Math.min(0.998, rVal));
  }

  const rgb = spectrumToRgb(spectrum);
  return {
    r: rgb.r,
    g: rgb.g,
    b: rgb.b,
    hex: rgbToHex(rgb),
    spectrum,
    totalDrops: total,
  };
}

/**
 * Convert an array of drop IDs (e.g. `['Y', 'Y', 'B']`) into a count map `{ Y: 2, B: 1 }`.
 * @param {string[]} drops
 * @returns {Record<string, number>}
 */
export function dropsArrayToCounts(drops) {
  const counts = {};
  for (let i = 0; i < drops.length; i++) {
    const id = drops[i];
    if (PIGMENTS[id]) counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

/**
 * Format a drop count map as a readable recipe string (`"2Y · 2B"` or `"2 Yellow · 2 Blue"`).
 * @param {Record<string, number>} counts
 * @param {boolean} [includeNames=false]
 * @returns {string}
 */
export function formatRecipe(counts, includeNames = false) {
  const parts = [];
  for (let i = 0; i < ALL_IDS.length; i++) {
    const id = ALL_IDS[i];
    const n = counts?.[id] || 0;
    if (n > 0) {
      parts.push(includeNames ? `${n} ${PIGMENTS[id].short}` : `${n}${id}`);
    }
  }
  return parts.join(' · ') || 'Empty';
}

/**
 * Directional 1-drop Kubelka-Munk sensitivity coach.
 * Analyzes ΔL*, ΔC*, warmth shift, and tests +1 drop of each pigment to recommend
 * the single drop that tightens CIEDE2000 ΔE00 the most.
 *
 * @param {{ r: number, g: number, b: number } | string} targetColor
 * @param {{ r: number, g: number, b: number } | string} mixColor
 * @param {Record<string, number>} [currentCounts]
 * @param {boolean} [useProShelf=false]
 * @returns {string}
 */
export function studioEyeCoach(targetColor, mixColor, currentCounts, useProShelf = false) {
  const targetRgb = typeof targetColor === 'string' ? hexToRgb(targetColor) : targetColor;
  const mixRgb = typeof mixColor === 'string' ? hexToRgb(mixColor) : mixColor;
  const res = scoreMatch(targetRgb, mixRgb);
  if (res.de00 <= 1.2) {
    return `Master Eye match (ΔE ${res.de00.toFixed(1)}) — virtually indistinguishable side-by-side.`;
  }

  const parts = [];
  if (res.dL > 4.0) parts.push(`too bright (+${res.dL.toFixed(1)} L*)`);
  else if (res.dL < -4.0) parts.push(`too dark (${res.dL.toFixed(1)} L*)`);

  if (res.dC > 6.0) parts.push(`too vivid (+${res.dC.toFixed(1)} C*)`);
  else if (res.dC < -6.0) parts.push(`too muted (${res.dC.toFixed(1)} C*)`);

  const axesT = perceptualAxes(targetRgb);
  const axesM = perceptualAxes(mixRgb);
  const dWarm = axesM.warmth - axesT.warmth;
  if (dWarm > 10) parts.push('leaning too warm');
  else if (dWarm < -10) parts.push('leaning too cool');

  let bestDropId = null;
  let bestGain = 0;
  if (currentCounts && Object.keys(currentCounts).length > 0) {
    const palette = useProShelf ? ALL_IDS : CORE_IDS;
    for (let i = 0; i < palette.length; i++) {
      const pid = palette[i];
      const trial = { ...currentCounts, [pid]: (currentCounts[pid] || 0) + 1 };
      const nextMix = mixPigments(trial);
      const nextDe = ciede2000(targetRgb, nextMix);
      const gain = res.de00 - nextDe;
      if (gain > bestGain) {
        bestGain = gain;
        bestDropId = pid;
      }
    }
  }

  const diagnosis = parts.length
    ? `Mix is ${parts.slice(0, 2).join(' and ')}`
    : 'Hue balance is close';

  if (bestDropId && bestGain >= 0.4) {
    const pig = PIGMENTS[bestDropId];
    return `${diagnosis} — try +1 drop ${pig.name} (${pig.id}) to tighten by ${bestGain.toFixed(1)} ΔE.`;
  }
  if (res.dL > 3) return `${diagnosis} — deepen with a touch of Mars Black (K) or a darker hue.`;
  if (res.dL < -3) return `${diagnosis} — lift the value with 1 drop Titanium White (W).`;
  return `${diagnosis} — refine hue ratio with fewer drops next round.`;
}

/**
 * Inverse Kubelka-Munk recipe solver via beam search over discrete drop ratios.
 *
 * @param {{ r: number, g: number, b: number } | string} targetColor
 * @param {{ maxDrops?: number, proShelf?: boolean }} [options]
 * @returns {{ counts: Record<string, number>, recipe: string, rgb: { r: number, g: number, b: number }, hex: string, de00: number }}
 */
export function solveRecipe(targetColor, options = {}) {
  const targetRgb = typeof targetColor === 'string' ? hexToRgb(targetColor) : targetColor;
  const maxDrops = options.maxDrops || 8;
  const palette = options.proShelf ? ALL_IDS : CORE_IDS;
  const targetLab = rgbToLab(targetRgb);

  let bestCounts = {};
  let bestDe = Infinity;

  const seeds = [];
  for (let i = 0; i < palette.length; i++) {
    const c1 = { [palette[i]]: 1 };
    const d1 = ciede2000Lab(targetLab, rgbToLab(mixPigments(c1)));
    if (d1 < bestDe) {
      bestDe = d1;
      bestCounts = c1;
    }
    for (let j = i; j < palette.length; j++) {
      const c2 = {};
      c2[palette[i]] = (c2[palette[i]] || 0) + 1;
      c2[palette[j]] = (c2[palette[j]] || 0) + 1;
      const d2 = ciede2000Lab(targetLab, rgbToLab(mixPigments(c2)));
      seeds.push({ counts: c2, de: d2 });
      if (d2 < bestDe) {
        bestDe = d2;
        bestCounts = c2;
      }
    }
  }

  seeds.sort((a, b) => a.de - b.de);
  let beam = seeds.slice(0, 10);

  for (let step = 3; step <= maxDrops; step++) {
    const nextMap = new Map();
    for (let b = 0; b < beam.length; b++) {
      const base = beam[b].counts;
      for (let p = 0; p < palette.length; p++) {
        const pid = palette[p];
        const cand = { ...base, [pid]: (base[pid] || 0) + 1 };
        const key = palette.map((id) => cand[id] || 0).join(',');
        if (nextMap.has(key)) continue;
        const de = ciede2000Lab(targetLab, rgbToLab(mixPigments(cand)));
        nextMap.set(key, { counts: cand, de });
        if (de < bestDe) {
          bestDe = de;
          bestCounts = cand;
        }
      }
    }
    const arr = Array.from(nextMap.values()).sort((a, b) => a.de - b.de);
    beam = arr.slice(0, 12);
    if (bestDe < 0.35) break;
  }

  // Reduce drop counts by their greatest common divisor (e.g. 2Y + 2B -> 1Y + 1B)
  const vals = Object.values(bestCounts).filter((v) => v > 0);
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  let g = vals.length ? vals[0] : 1;
  for (let i = 1; i < vals.length; i++) g = gcd(g, vals[i]);
  if (g > 1) {
    const simplified = {};
    for (const k of Object.keys(bestCounts)) {
      if (bestCounts[k] > 0) simplified[k] = bestCounts[k] / g;
    }
    bestCounts = simplified;
  }

  const mix = mixPigments(bestCounts);
  return {
    counts: bestCounts,
    recipe: formatRecipe(bestCounts, false),
    rgb: { r: mix.r, g: mix.g, b: mix.b },
    hex: mix.hex,
    de00: Math.round(bestDe * 100) / 100,
  };
}
