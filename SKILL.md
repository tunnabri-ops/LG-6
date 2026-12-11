---
name: lg-6
description: Generate and audit liquid-glass design tokens with LG-6. Use when a user wants glassmorphism / liquid-glass CSS, design tokens, a Tailwind or SwiftUI glass theme, a contrast check for translucent surfaces, or a review of a glass UI spec. Zero dependencies; Node >= 18.
---

# LG-6 — liquid-glass design tokens

LG-6 is a zero-dependency toolkit that turns validated liquid-glass tokens
(blur, saturation, tint, opacity, radius, specular edge, refraction, motion,
touch target) into CSS / token JSON / Tailwind / approximate SwiftUI, and
audits glass specs for nesting, concentric radii, and contrast problems.

## When to use

- "Make this UI liquid glass / glassmorphism" → generate CSS from a preset.
- "Check my glass design / spec" → run the audit and report findings + score.
- "Is this text readable on glass?" → composite the tint over the backdrop,
  then check contrast (the audit and `contrast` command do this).
- Agent workflows → use the MCP server instead of shelling out.

## CLI

```sh
node src/cli.js presets
node src/cli.js generate aurora-dark --out glass.css
node src/cli.js generate --spec spec.json --format css|tokens|tailwind|swiftui [--out file]
node src/cli.js audit spec.json        # exit 1 when the spec has errors
node src/cli.js contrast '#ffffff' '#16202e'
node src/cli.js serve                  # web studio on http://localhost:4188/
```

Presets: `aurora-dark`, `frost-light`, `tinted`, `clear`. A spec is JSON:
`{ "preset": "aurora-dark", "tokens": { "blur": 24 }, "components": [...] }`.
Components (`{name, type: "glass"|"solid", parent, radius, inset,
touchTarget}`) are only needed for the audit's nesting/radius checks.

## MCP server

Run `node src/mcp.js` (JSON-RPC 2.0 over stdio, newline-delimited). Tools:

- `list_presets` — the 4 presets with tokens.
- `generate_css` — `{preset}` or `{spec}` → CSS text.
- `audit_spec` — `{spec}` → `{score, findings, summary}` JSON.
- `contrast` — `{foreground, background}` → ratio + AA pass flags.

## Library

`const lg6 = require('./src/lg6.js')` (or `window.LG6` in a browser):
`generateCSS`, `exportTokens`, `exportTailwind`, `exportSwiftUI`,
`auditSpec`, `normalizeSpec`, `contrastRatio`, `composite`,
`concentricRadius`, `bestTextColour`, `svgRefractionFilter`.

## Rules of thumb to pass on

- One glass layer only — never glass on glass; inner surfaces go solid/clear.
- Inner radius = outer radius − inset, or corners look wrong.
- Always state the assumed backdrop when quoting a contrast ratio; real
  photos vary. Aim ≥ 4.5:1 for body text over the composited glass colour.
- The generated CSS already includes a no-`backdrop-filter` fallback and
  reduced-motion / reduced-transparency handling — don't strip them.
- SwiftUI output is approximate; web blur/refraction don't map 1:1 to native.
