# LG-6 — liquid-glass design tokens for the web

LG-6 turns a small, validated set of liquid-glass design tokens (blur,
saturation, tint, opacity, corner radius, specular edge light, refraction,
motion, touch target) into production CSS, design-token JSON, a Tailwind
theme snippet, or an approximate SwiftUI snippet. It also audits a glass spec
for the mistakes that make glass UIs unreadable: glass nested on glass,
non-concentric corner radii, weak text contrast, oversized borders, small
touch targets, and sluggish motion.

Zero dependencies. Node ≥ 18 for the CLI/MCP server; the core library also
runs in the browser as `window.LG6`.

Inspired by [Duoasa/Liquid-Glass-Design-Spec](https://github.com/Duoasa/Liquid-Glass-Design-Spec); LG-6 is an original implementation with its own code and token values.

## Quick start

```sh
git clone https://github.com/tunnabri-ops/LG-6.git
cd LG-6
node src/cli.js presets
node src/cli.js generate aurora-dark --out glass.css
node src/cli.js audit examples/good.json
node src/cli.js serve          # studio at http://localhost:4188/
```

Real output:

```text
$ node src/cli.js presets
aurora-dark    blur 22px  opacity 0.34  radius 26px  — Deep tinted glass over dark, colourful backdrops.
frost-light    blur 18px  opacity 0.52  radius 22px  — Bright frosted glass for light interfaces.
tinted         blur 16px  opacity 0.42  radius 30px  — Colour-washed glass with a teal cast.
clear          blur 10px  opacity 0.14  radius 20px  — Nearly transparent glass; relies on blur and edge light.

$ node src/cli.js contrast '#ffffff' '#16202e'
#ffffff on #16202e: 16.40:1 (AA body pass, AA large pass)

$ node src/cli.js audit examples/good.json
INFO    [contrast] Text contrast 16.89:1 against composited glass #0f1525.
Score: 100/100 (0 errors, 0 warnings)
```

Auditing a deliberately flawed spec (`examples/flawed.json`) exits non-zero
and explains each problem, e.g. glass-on-glass nesting, a 1.44:1 text
contrast, and radii that are not concentric with their parent.

## What you get

- **4 original presets** — `aurora-dark`, `frost-light`, `tinted`, `clear`.
- **Generated CSS** — `--lg6-*` variables plus `.lg6-shell`, `.lg6-card`,
  `.lg6-button`, `.lg6-pill`, `.lg6-input`, `.lg6-divider` classes using
  `backdrop-filter: blur() saturate()`, a specular edge highlight via inset
  box-shadows, and concentric inner radii (`inner = max(0, outer − inset)`).
- **Accessibility built into the output** — an `@supports` near-opaque
  fallback when `backdrop-filter` is unavailable, plus
  `prefers-reduced-transparency` and `prefers-reduced-motion` media queries.
- **Optional refraction** — an SVG `feTurbulence` + `feDisplacementMap`
  filter def with a configurable scale (`LG6.svgRefractionFilter(tokens)`),
  applied via the `.lg6-refract` class.
- **Exports** — W3C-style design-token JSON (`--format tokens`), a Tailwind
  theme snippet (`--format tailwind`), and a SwiftUI snippet
  (`--format swiftui`, labelled approximate).
- **Spec audit** — `lg6 audit spec.json` returns findings with severities and
  a 0–100 score, and exits non-zero on errors, so it can gate CI.
- **Colour maths** — hex parsing, alpha compositing over a backdrop, relative
  luminance, WCAG contrast ratio, and a best-text-colour picker.
- **Web studio** — `web/index.html` (served by `lg6 serve`): preset picker,
  sliders for blur/opacity/radius/saturation/refraction, live preview over a
  gradient scene, live contrast readout, copy-CSS button. No external
  resources.
- **MCP server** — `node src/mcp.js` (JSON-RPC over stdio) with tools
  `list_presets`, `generate_css`, `audit_spec`, `contrast`, so AI agents can
  generate and check glass tokens directly.

## Using the library

```js
const lg6 = require('./src/lg6.js');

const css = lg6.generateCSS({ preset: 'aurora-dark', tokens: { blur: 28 } });
const tokens = lg6.exportTokens('frost-light');
const report = lg6.auditSpec(require('./examples/good.json')); // { score, findings, summary }
lg6.contrastRatio('#ffffff', '#16202e');      // 16.4
lg6.concentricRadius(26, 8);                  // 18
lg6.bestTextColour('#101820');                // { colour: '#ffffff', ratio: … }
```

In the browser, load `src/lg6.js` with a `<script>` tag and use `window.LG6`
the same way. Invalid tokens throw one error listing every problem (range
checks for blur 0–60px, opacity 0–1, radius 0–64px, and so on).

## Spec format

```json
{
  "name": "my-glass",
  "preset": "aurora-dark",
  "tokens": { "blur": 24, "opacity": 0.4 },
  "components": [
    { "name": "shell", "type": "glass", "parent": null, "radius": 26 },
    { "name": "card", "type": "solid", "parent": "shell", "radius": 18, "inset": 8 }
  ]
}
```

`components` is optional and only used by the audit (nesting, concentric
radii, per-component touch targets). See `examples/good.json` and
`examples/flawed.json`.

## Honest limits

- Web `backdrop-filter` blur + saturation is an **approximation** of native
  refractive glass, not the real thing: there is no true lensing of the
  backdrop, and the specular edge is a painted highlight.
- The SVG displacement refraction is an enhancement only. Support for SVG
  filters applied to HTML elements varies by browser, and heavy displacement
  can distort text near edges — keep it on decorative layers.
- Contrast is computed against **one chosen backdrop colour**. Real photos
  and gradients vary pixel by pixel, so a passing ratio here does not
  guarantee readability everywhere; check over your busiest backdrop.
- The SwiftUI export is approximate: blur, saturation and refraction have no
  exact SwiftUI equivalents, so those values are comments, not code.
- Large blurred areas cost GPU time, especially on low-end phones. The audit
  warns above 40px blur, but only on-device profiling tells the truth.

## Tests

```sh
node --test   # 22 tests: presets, validation, colour maths, CSS output,
              # exports, audit rules, CLI, and the MCP server over stdio
```

## Licence

MIT — see [LICENSE](LICENSE).
