/**
 * Public entry point for kubelka-munk-paint-mixer.
 * Re-exports the 36-band Kubelka-Munk mixing engine and exact CIEDE2000 utilities.
 */

export {
  BANDS,
  WAVELENGTHS_NM,
  CIE_X,
  CIE_Y,
  CIE_Z,
  D65,
  CORE_IDS,
  ALL_IDS,
  PIGMENTS,
  PIGMENT_LIST,
  spectrumToRgb,
  mixPigments,
  dropsArrayToCounts,
  formatRecipe,
  studioEyeCoach,
  solveRecipe,
} from './kubelka-munk.js';

export {
  D65_WHITE,
  linearToSrgbChannel,
  srgbChannelToLinear,
  rgbToHex,
  hexToRgb,
  rgbToLab,
  rgbToHsl,
  hslToRgb,
  ciede2000Lab,
  ciede2000,
  scoreMatch,
  perceptualAxes,
} from './ciede2000.js';
