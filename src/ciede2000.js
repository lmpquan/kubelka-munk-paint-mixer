/**
 * Exact CIEDE2000 (Sharma, Wu, & Dalal 2005) Perceptual Color Difference
 * and sRGB / CIELAB (D65) / HSL Color Conversion Utilities.
 *
 * Zero external dependencies. Compatible with Node.js (>=18) and modern browsers (ESM).
 */

export const D65_WHITE = Object.freeze({
  Xn: 0.95047,
  Yn: 1.00000,
  Zn: 1.08883,
});

/**
 * Convert a linear sRGB channel value in [0, 1] to an 8-bit sRGB integer in [0, 255].
 * @param {number} u
 * @returns {number}
 */
export function linearToSrgbChannel(u) {
  const c = u <= 0 ? 0 : u >= 1 ? 1 : u;
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, v * 255)));
}

/**
 * Convert an 8-bit sRGB channel value in [0, 255] to linear light in [0, 1].
 * @param {number} c
 * @returns {number}
 */
export function srgbChannelToLinear(c) {
  const v = Math.max(0, Math.min(255, c)) / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/**
 * Format an `{ r, g, b }` color as an uppercase `#RRGGBB` hex string.
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {string}
 */
export function rgbToHex(rgb) {
  const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return ('#' + h(rgb.r) + h(rgb.g) + h(rgb.b)).toUpperCase();
}

/**
 * Parse a `#RGB` or `#RRGGBB` hex string into `{ r, g, b }`.
 * @param {string} hex
 * @returns {{ r: number, g: number, b: number }}
 */
export function hexToRgb(hex) {
  const clean = String(hex || '').replace(/^#/, '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  const n = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(n)) {
    throw new RangeError(`Invalid hex color: "${hex}"`);
  }
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/**
 * Convert 8-bit sRGB `{ r, g, b }` to CIE L*a*b* under Illuminant D65.
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {{ L: number, a: number, b: number }}
 */
export function rgbToLab(rgb) {
  const lr = srgbChannelToLinear(rgb.r);
  const lg = srgbChannelToLinear(rgb.g);
  const lb = srgbChannelToLinear(rgb.b);
  const X = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / D65_WHITE.Xn;
  const Y = (0.2126729 * lr + 0.7151522 * lg + 0.0721750 * lb) / D65_WHITE.Yn;
  const Z = (0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb) / D65_WHITE.Zn;

  const eps = 216 / 24389; // 0.008856...
  const kappa = 24389 / 27; // 903.296...
  const f = (t) => (t > eps ? Math.cbrt(t) : (kappa * t + 16) / 116);
  const fx = f(X);
  const fy = f(Y);
  const fz = f(Z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/**
 * Convert 8-bit sRGB `{ r, g, b }` to HSL (`h` in [0, 360), `s` and `l` in [0, 100]).
 * @param {{ r: number, g: number, b: number }} rgb
 * @returns {{ h: number, s: number, l: number }}
 */
export function rgbToHsl(rgb) {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

/**
 * Convert HSL (`h` in [0, 360), `s` and `l` in [0, 100]) to 8-bit sRGB `{ r, g, b }`.
 * @param {number} h
 * @param {number} s
 * @param {number} l
 * @returns {{ r: number, g: number, b: number }}
 */
export function hslToRgb(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const ss = Math.max(0, Math.min(100, s)) / 100;
  const ll = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hh < 60) { r1 = c; g1 = x; }
  else if (hh < 120) { r1 = x; g1 = c; }
  else if (hh < 180) { g1 = c; b1 = x; }
  else if (hh < 240) { g1 = x; b1 = c; }
  else if (hh < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

/**
 * Exact CIEDE2000 color difference (Sharma, Wu, & Dalal 2005) between two CIELAB colors.
 * Parametric weighting factors kL = kC = kH = 1.
 *
 * @param {{ L: number, a: number, b: number }} lab1
 * @param {{ L: number, a: number, b: number }} lab2
 * @returns {number} ΔE00 distance
 */
export function ciede2000Lab(lab1, lab2) {
  const { L: L1, a: a1, b: b1 } = lab1;
  const { L: L2, a: a2, b: b2 } = lab2;
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const Cbar = (C1 + C2) / 2;
  const Cbar7 = Math.pow(Cbar, 7);
  const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + 6103515625))); // 25^7

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  const hp = (b, ap) => {
    if (Math.abs(b) < 1e-12 && Math.abs(ap) < 1e-12) return 0;
    const h = Math.atan2(b, ap) * deg;
    return h >= 0 ? h : h + 360;
  };
  const h1p = hp(b1, a1p);
  const h2p = hp(b2, a2p);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin((dhp / 2) * rad);

  const Lbarp = (L1 + L2) / 2;
  const Cbarp = (C1p + C2p) / 2;

  let hbarp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
  }

  const T =
    1 -
    0.17 * Math.cos((hbarp - 30) * rad) +
    0.24 * Math.cos(2 * hbarp * rad) +
    0.32 * Math.cos((3 * hbarp + 6) * rad) -
    0.20 * Math.cos((4 * hbarp - 63) * rad);

  const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
  const Cbarp7 = Math.pow(Cbarp, 7);
  const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + 6103515625));
  const L50sq = (Lbarp - 50) * (Lbarp - 50);
  const SL = 1 + (0.015 * L50sq) / Math.sqrt(20 + L50sq);
  const SC = 1 + 0.045 * Cbarp;
  const SH = 1 + 0.015 * Cbarp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;

  const termL = dLp / SL;
  const termC = dCp / SC;
  const termH = dHp / SH;

  return Math.sqrt(
    termL * termL +
      termC * termC +
      termH * termH +
      RT * termC * termH
  );
}

/**
 * Exact CIEDE2000 distance (ΔE00) between two sRGB colors (`{ r, g, b }` or `#RRGGBB`).
 * @param {{ r: number, g: number, b: number } | string} color1
 * @param {{ r: number, g: number, b: number } | string} color2
 * @returns {number}
 */
export function ciede2000(color1, color2) {
  const rgb1 = typeof color1 === 'string' ? hexToRgb(color1) : color1;
  const rgb2 = typeof color2 === 'string' ? hexToRgb(color2) : color2;
  return ciede2000Lab(rgbToLab(rgb1), rgbToLab(rgb2));
}

/**
 * Calibrated perceptual accuracy score (0.0–100.0%) and studio tier from CIEDE2000 ΔE00.
 * ΔE00 <= 0.8 (below typical human Just Noticeable Difference) maps to 100.0%.
 *
 * @param {{ r: number, g: number, b: number } | string} targetColor
 * @param {{ r: number, g: number, b: number } | string} mixColor
 */
export function scoreMatch(targetColor, mixColor) {
  const targetRgb = typeof targetColor === 'string' ? hexToRgb(targetColor) : targetColor;
  const mixRgb = typeof mixColor === 'string' ? hexToRgb(mixColor) : mixColor;
  const labT = rgbToLab(targetRgb);
  const labM = rgbToLab(mixRgb);
  const de00 = ciede2000Lab(labT, labM);
  const eff = Math.max(0, de00 - 0.8);
  const rawPct = eff <= 0.0001 ? 100 : 100 * Math.exp(-Math.pow(eff / 38.5, 1.12));
  const pct = Math.max(0, Math.min(100, Math.round(rawPct * 10) / 10));
  const points = Math.round(pct * 10);

  let tier = 'STUDIO APPRENTICE';
  let tierKey = 'keep';
  if (pct >= 98.0) {
    tier = 'MASTER EYE';
    tierKey = 'master';
  } else if (pct >= 95.0) {
    tier = 'ATELIER PRO';
    tierKey = 'pro';
  } else if (pct >= 90.0) {
    tier = 'SHARP EYE';
    tierKey = 'sharp';
  } else if (pct >= 80.0) {
    tier = 'STUDIO APPRENTICE';
    tierKey = 'studio';
  }

  const cT = Math.sqrt(labT.a * labT.a + labT.b * labT.b);
  const cM = Math.sqrt(labM.a * labM.a + labM.b * labM.b);
  const hT = ((Math.atan2(labT.b, labT.a) * 180) / Math.PI + 360) % 360;
  const hM = ((Math.atan2(labM.b, labM.a) * 180) / Math.PI + 360) % 360;
  let dH = hM - hT;
  if (dH > 180) dH -= 360;
  if (dH < -180) dH += 360;

  return {
    de00: Math.round(de00 * 100) / 100,
    pct,
    points,
    tier,
    tierKey,
    dL: Math.round((labM.L - labT.L) * 10) / 10,
    dC: Math.round((cM - cT) * 10) / 10,
    dH: Math.round(dH),
    labTarget: labT,
    labMix: labM,
  };
}

/**
 * 3-axis perceptual telemetry (lightness, warm-cool axis, chroma).
 * Useful for accessible / colorblind-friendly color matching feedback.
 *
 * @param {{ r: number, g: number, b: number } | string} color
 * @returns {{ lightness: number, warmth: number, chroma: number }}
 */
export function perceptualAxes(color) {
  const rgb = typeof color === 'string' ? hexToRgb(color) : color;
  const lab = rgbToLab(rgb);
  const chroma = Math.sqrt(lab.a * lab.a + lab.b * lab.b);
  const warmRaw = lab.a * 0.72 + lab.b * 0.69;
  const warmth = Math.max(-100, Math.min(100, Math.round(warmRaw * 1.15)));
  return {
    lightness: Math.max(0, Math.min(100, Math.round(lab.L))),
    warmth,
    chroma: Math.max(0, Math.min(100, Math.round(chroma))),
  };
}
