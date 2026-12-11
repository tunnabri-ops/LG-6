# Changelog

## 1.0.0 — 2026-12-11

- Initial release.
- Core library (`src/lg6.js`, Node + browser, zero dependencies): 4 original
  presets (`aurora-dark`, `frost-light`, `tinted`, `clear`), token validation
  with range checks, concentric corner radius, colour utilities (hex parsing,
  alpha compositing, relative luminance, WCAG contrast, best text colour).
- CSS generation: variables plus shell/card/button/pill/input/divider classes,
  backdrop blur + saturation, specular edge highlight, optional SVG
  refraction filter, `@supports` fallback, reduced-motion and
  reduced-transparency media queries.
- Exports: W3C-style design-token JSON, Tailwind theme snippet, approximate
  SwiftUI snippet.
- Spec audit with 0–100 score: glass-on-glass nesting, concentric radii,
  composited contrast, blur/opacity ranges, hairline width, touch target,
  motion duration.
- CLI (`presets`, `generate`, `audit`, `contrast`, `serve`) and an MCP stdio
  server with 4 tools.
- Self-contained web studio with live preview and contrast readout.
