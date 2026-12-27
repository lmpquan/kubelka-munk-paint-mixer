# Kubelka-Munk Paint Mixer

A zero-dependency ES module implementing **36-band two-constant Kubelka-Munk subtractive pigment mixing**, exact **CIEDE2000 ($\Delta E_{00}$)** perceptual color difference scoring, an inverse discrete-drop recipe solver, and **24 verified artist paint recipes** (JSON + CSV).

Try the live interactive version in your browser at **[Color Matching Studio](https://colormatching.me/)**, explore all 24 swatches visually on the **[Interactive 24-Shade Color Mixing Chart](https://colormatching.me/color-mixing-chart)**, or practice matching arbitrary targets in the **[Endless Paint Mixing Studio](https://colormatching.me/color-mixing-game)**.

---

## Why Kubelka-Munk Instead of RGB Blending?

Averaging sRGB channels models *additive light*, not physical paint. Blending Hansa Yellow (`#FFF100`) and Ultramarine Blue (`#0450C3`) in sRGB collapses toward a desaturated olive-gray, whereas real oil or gouache pigments scatter and absorb light across the visible spectrum — reflecting strongly in the 510–555 nm green window to produce rich **Emerald Viridian (`#007D4B`)**.

This engine models each pigment across **36 wavelength bands** (380 nm – 730 nm at 10 nm resolution) using **two-constant Kubelka-Munk theory** (Kubelka & Munk, 1931):

1. **Per-pigment absorption $K(\lambda)$ and scattering $S(\lambda)$** derived from calibrated opaque reflectance $R_\infty(\lambda)$ and relative scattering power $S$:

   $$\frac{K(\lambda)}{S(\lambda)} = \frac{(1 - R_\infty(\lambda))^2}{2\,R_\infty(\lambda)}, \qquad K(\lambda) = S(\lambda)\cdot\frac{K(\lambda)}{S(\lambda)}$$

2. **Linear concentration mixing** for drop weights $w_j = n_j / \sum n_k$:

   $$K_{\text{mix}}(\lambda) = \sum_j w_j K_j(\lambda), \qquad S_{\text{mix}}(\lambda) = \sum_j w_j S_j(\lambda)$$

3. **Inverse Kubelka-Munk reflectance recovery** with $\theta(\lambda) = K_{\text{mix}}(\lambda) / S_{\text{mix}}(\lambda)$:

   $$R_{\text{mix}}(\lambda) = 1 + \theta(\lambda) - \sqrt{\theta(\lambda)^2 + 2\,\theta(\lambda)}$$

4. **Spectral integration to sRGB** using the CIE 1931 2° Standard Observer and CIE Standard Illuminant D65, followed by IEC 61966-2-1 gamma encoding.

Perceptual distance is evaluated with the exact **CIEDE2000 ($\Delta E_{00}$)** formula (Sharma, Wu, & Dalal, 2005), verified against published reference pairs to $< 5 \times 10^{-4}$.

---

## Quick Start

Requires Node.js `>= 18` (or any modern browser with native ES modules). Zero runtime dependencies.

```bash
git clone https://github.com/lmpquan/kubelka-munk-paint-mixer.git
cd kubelka-munk-paint-mixer
npm test
npm run demo
```

### Mixing Pigments, Scoring Matches, and Solving Recipes

```js
import {
  mixPigments,
  ciede2000,
  scoreMatch,
  solveRecipe,
  studioEyeCoach,
} from './src/index.js';

// 1. Subtractive mixing: equal Hansa Yellow + Ultramarine Blue -> Emerald Viridian
const emerald = mixPigments({ Y: 1, B: 1 });
console.log(emerald.hex); // "#007D4B"

// 2. Score a player's or shader's color attempt with exact CIEDE2000
const attemptCounts = { Y: 2, B: 1 };
const attempt = mixPigments(attemptCounts);
const result = scoreMatch(emerald, attempt);
console.log(result.de00, result.pct, result.tier);
// e.g. ΔE00, perceptual accuracy %, tier ("MASTER EYE" / "ATELIER PRO" / "SHARP EYE")

// 3. Get 1-drop directional mixing feedback
console.log(studioEyeCoach(emerald, attempt, attemptCounts));
// "Mix is too bright (+5.1 L*) and too vivid (+10.4 C*) — try +1 drop Ultramarine Blue (B) to tighten by 6.9 ΔE."

// 4. Inverse Kubelka-Munk solver: find a compact drop recipe for any target HEX
const solved = solveRecipe('#408A66', { maxDrops: 8 });
console.log(solved);
// { counts: { Y: 2, B: 3, W: 2 }, recipe: '2Y · 3B · 2W', rgb: { r: 0, g: 145, b: 106 }, hex: '#00916A', de00: 4.49 }
```

---

## Calibrated Studio Pigment Palette

Each pigment ships with a 36-band reflectance curve (380–730 nm) and calibrated scattering strength $S$ so tinting with Titanium White (`PW6`) produces smooth creamy pastels and shading with Mars Black (`PBk11`) lowers value gently without collapsing chroma on the first drop.

| ID | Pigment Name | Color Index | Shelf | Scattering $S$ | Pure sRGB HEX | Pure RGB |
| :-: | :--- | :---: | :---: | :---: | :---: | :--- |
| `R` | Cadmium Red | `PR108` | Core | `0.66` | `#EE3C35` | `rgb(238, 60, 53)` |
| `Y` | Hansa Yellow | `PY74` | Core | `0.82` | `#FFF100` | `rgb(255, 241, 0)` |
| `B` | Ultramarine Blue | `PB29` | Core | `0.56` | `#0450C3` | `rgb(4, 80, 195)` |
| `W` | Titanium White | `PW6` | Core | `1.95` | `#FBFBF9` | `rgb(251, 251, 249)` |
| `K` | Mars Black | `PBk11` | Core | `0.24` | `#231F1C` | `rgb(35, 31, 28)` |
| `M` | Quinacridone Magenta | `PR122` | Pro | `0.56` | `#F9347D` | `rgb(249, 52, 125)` |
| `C` | Phthalo Cyan | `PB15:3` | Pro | `0.56` | `#0084E9` | `rgb(0, 132, 233)` |

---

## 24 Verified Artist Paint Recipes

All 24 studio shades below use only the 5 core pigments (`R`, `Y`, `B`, `W`, `K`) and are exported as machine-readable datasets in [`data/artist-shades-24.json`](data/artist-shades-24.json) and [`data/artist-shades-24.csv`](data/artist-shades-24.csv). Every recipe is unit-tested to reproduce its exact documented HEX at $\Delta E_{00} = 0.00$.

You can inspect these swatches interactively and click straight into a guided mixing challenge on the **[Color Matching Studio 24-Shade Chart](https://colormatching.me/color-mixing-chart)**.

| Shade | Family | Difficulty | Drop Ratio | HEX | RGB | Mixing Note |
| :--- | :--- | :---: | :---: | :---: | :--- | :--- |
| **Emerald Viridian** | Botanical Greens | Beginner | `2Y · 2B` | `#007D4B` | `rgb(0, 125, 75)` | Equal Hansa Yellow and Ultramarine Blue yield vivid subtractive green — never muddy gray. |
| **Vermilion Stamp** | Reds & Corals | Beginner | `3R · 1Y` | `#F34B26` | `rgb(243, 75, 38)` | Warm Cadmium Red with one drop of Hansa Yellow for classic studio seal vibrancy. |
| **Chartreuse Leaf** | Botanical Greens | Beginner | `4Y · 1B` | `#409D3B` | `rgb(64, 157, 59)` | Let Hansa Yellow dominate 4:1 over Ultramarine Blue for sunlit spring foliage. |
| **Burnt Sienna** | Warm Earths | Beginner | `2R · 1Y · 1K` | `#6B412E` | `rgb(107, 65, 46)` | Deepen warm orange-red with 1 drop Mars Black to pull it into roasted clay territory. |
| **Cypress Pine** | Botanical Greens | Beginner | `1Y · 2B · 1K` | `#29493F` | `rgb(41, 73, 63)` | Blue-leaning green deepened with Mars Black for evergreen shadow richness. |
| **Sicilian Apricot** | Reds & Corals | Beginner | `1R · 2Y · 2W` | `#FF9242` | `rgb(255, 146, 66)` | Start with a 1:2 red-yellow orange base, then lift softly with Titanium White. |
| **Coral Blush** | Reds & Corals | Studio | `2R · 1Y · 2W` | `#FF764A` | `rgb(255, 118, 74)` | Equal tinting of warm coral-red creates a luminous daylight blush. |
| **Celadon Glaze** | Botanical Greens | Studio | `1Y · 1B · 4W` | `#66BA8B` | `rgb(102, 186, 139)` | A delicate 1:1 green wash suspended in four parts Titanium White. |
| **Aegean Teal** | Coastal Blues | Studio | `2Y · 3B · 1W` | `#008660` | `rgb(0, 134, 96)` | Slightly more Blue than Yellow, opened up with 1 drop White for Mediterranean depth. |
| **Cerulean Mist** | Coastal Blues | Studio | `1Y · 2B · 3W` | `#2FA186` | `rgb(47, 161, 134)` | Add just 1 drop Yellow to tinted Ultramarine Blue to warm it toward atmospheric sky. |
| **Prussian Dusk** | Coastal Blues | Studio | `1Y · 3B · 1K` | `#224C46` | `rgb(34, 76, 70)` | Deep coastal blue anchored by Mars Black and a subtle green undertone. |
| **Imperial Plum** | Studio Violets | Studio | `2R · 2B · 1K` | `#413741` | `rgb(65, 55, 65)` | Equal Red and Blue form authentic painter violet; Mars Black adds velvet depth. |
| **Burgundy Mulberry** | Studio Violets | Studio | `3R · 1B · 1K` | `#53363A` | `rgb(83, 54, 58)` | Red-dominant wine shade grounded with Ultramarine and Mars Black. |
| **Venetian Rose** | Reds & Corals | Studio | `2R · 1B · 3W` | `#94697C` | `rgb(148, 105, 124)` | A single drop of Ultramarine Blue cools Titanium White and Red into muted gallery rose. |
| **Periwinkle Wash** | Studio Violets | Studio | `1R · 3B · 3W` | `#5E6C98` | `rgb(94, 108, 152)` | Cool blue-violet lifted halfway with Titanium White. |
| **Dusty Lavender** | Studio Violets | Studio | `1R · 2B · 4W` | `#767A9E` | `rgb(118, 122, 158)` | Heavy Titanium White over a cool 1:2 red-blue violet gives chalky floral lilac. |
| **Terracotta Clay** | Warm Earths | Master | `2R · 2Y · 1W · 1K` | `#8A5B39` | `rgb(138, 91, 57)` | Balance Cadmium Red and Hansa Yellow evenly, then ground with 1 drop Mars Black and White. |
| **Raw Ochre** | Warm Earths | Master | `1R · 4Y · 1W · 1K` | `#8F6E35` | `rgb(143, 110, 53)` | Yellow-dominant earth tone: keep Red and Black restrained so the ochre stays golden. |
| **Botanical Sage** | Botanical Greens | Master | `2Y · 2B · 3W · 1K` | `#537C5F` | `rgb(83, 124, 95)` | Soften a balanced green with Titanium White and a touch of Mars Black for dry herbarium sage. |
| **Moss Olive** | Botanical Greens | Master | `1R · 3Y · 1B · 1K` | `#585333` | `rgb(88, 83, 51)` | Warm yellow-green neutralized slightly toward earth with a drop of its red complement and black. |
| **Slate Harbor** | Coastal Blues | Master | `1R · 2B · 2W · 1K` | `#565967` | `rgb(86, 89, 103)` | Neutralize blue with its warm complement and white for stormy stone-slate. |
| **Warm Taupe** | Archival Neutrals | Master | `1R · 1Y · 3W · 1K` | `#977558` | `rgb(151, 117, 88)` | Classic neutral triad warmed subtly away from cool graphite gray. |
| **Warm Sand** | Archival Neutrals | Master | `1R · 2Y · 5W · 1K` | `#A8885C` | `rgb(168, 136, 92)` | Build a generous Titanium White base before adding tiny ochre warmth drops. |
| **Parchment Ivory** | Archival Neutrals | Master | `1R · 2Y · 8W · 1K` | `#B5966B` | `rgb(181, 150, 107)` | Eight parts Titanium White tinted with subtle warm earth for archival cotton paper. |

---

## Repository Structure

```text
kubelka-munk-paint-mixer/
├── src/
│   ├── index.js              # Public ESM barrel export
│   ├── kubelka-munk.js       # 36-band K(λ)/S(λ) engine, inverse solver & Eye Coach
│   └── ciede2000.js          # Exact Sharma 2005 CIEDE2000, sRGB/CIELAB/HSL utilities
├── data/
│   ├── artist-shades-24.json # 24 verified artist paint recipes (structured JSON)
│   └── artist-shades-24.csv  # 24 verified artist paint recipes (spreadsheet CSV)
├── examples/
│   └── mix-demo.mjs          # Runnable CLI demonstration
├── test/
│   └── physics.test.mjs      # Node built-in test suite (node --test)
├── package.json
├── LICENSE
└── README.md
```

---

## API Overview

### `src/kubelka-munk.js`
- `PIGMENTS`, `PIGMENT_LIST`, `CORE_IDS`, `ALL_IDS`, `BANDS`, `WAVELENGTHS_NM`
- `mixPigments(counts)` → `{ r, g, b, hex, spectrum, totalDrops }`
- `spectrumToRgb(reflectance36)` → `{ r, g, b }`
- `solveRecipe(targetColor, { maxDrops = 8, proShelf = false })` → `{ counts, recipe, rgb, hex, de00 }`
- `studioEyeCoach(targetColor, mixColor, currentCounts, useProShelf)` → directional mixing guidance string
- `dropsArrayToCounts(drops)` / `formatRecipe(counts, includeNames)`

### `src/ciede2000.js`
- `ciede2000(color1, color2)` / `ciede2000Lab(lab1, lab2)` → exact $\Delta E_{00}$
- `scoreMatch(targetColor, mixColor)` → `{ de00, pct, points, tier, tierKey, dL, dC, dH, labTarget, labMix }`
- `perceptualAxes(color)` → `{ lightness, warmth, chroma }` (accessible 3-axis feedback)
- `rgbToLab`, `rgbToHsl`, `hslToRgb`, `rgbToHex`, `hexToRgb`, `linearToSrgbChannel`, `srgbChannelToLinear`

---

## Running Tests

The unit suite uses Node's built-in test runner (`node:test`) with zero external packages:

```bash
node --test
```

Checks include:
- Published Sharma, Wu, & Dalal (2005) CIEDE2000 reference test pairs ($\pm 0.0005$)
- Subtractive mixing proofs (`1Y + 1B` emerald green, `1R + 1Y` vermilion orange, `1R + 1B` studio violet, White tinting, Black shading, ratio invariance)
- 24/24 exact HEX & RGB consistency across both `artist-shades-24.json` and `artist-shades-24.csv`
- Inverse Kubelka-Munk beam-search solver and Studio Eye Coach sensitivity assertions

---

## Live Interactive Studio

This library powers the physics core of **[Color Matching Studio](https://colormatching.me/)**:
- **Daily 3-Swatch Studio & Paint Mixer:** [https://colormatching.me/](https://colormatching.me/)
- **Interactive 24-Shade Reference Chart:** [https://colormatching.me/color-mixing-chart](https://colormatching.me/color-mixing-chart)
- **Endless Paint Mixing Game:** [https://colormatching.me/color-mixing-game](https://colormatching.me/color-mixing-game)

---

## References

- P. Kubelka and F. Munk (1931), *"Ein Beitrag zur Optik der Farbanstriche"*, Zeitschrift für technische Physik, 12, 593–601.
- G. Sharma, W. Wu, and E. N. Dalal (2005), *"The CIEDE2000 Color-Difference Formula: Implementation Notes, Supplementary Test Data, and Mathematical Observations"*, Color Research & Application, 30(1), 21–30.
- CIE 1931 2° Standard Observer and CIE Standard Illuminant D65.

## License

[MIT](LICENSE) © 2026 lmpquan
