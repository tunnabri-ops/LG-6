'use strict';
/*
 * LG-6 — a liquid-glass design-token toolkit for the web.
 * Original implementation. Zero dependencies. Works in Node (>=18)
 * and in the browser (exposes window.LG6).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LG6 = factory();
})(typeof self !== 'undefined' ? self : this, function () {

  var VERSION = '1.0.0';

  /* ------------------------------------------------------------------ */
  /* Presets (original values, authored for LG-6)                        */
  /* ------------------------------------------------------------------ */
  var PRESETS = {
    'aurora-dark': {
      description: 'Deep tinted glass over dark, colourful backdrops.',
      tokens: {
        blur: 22, saturation: 170, opacity: 0.34, tint: '#16202e',
        radius: 26, borderWidth: 1, specularOpacity: 0.42,
        refraction: 26, motionDuration: 240, touchTarget: 48,
        backdrop: '#0b1020', textColor: '#f4f7fb'
      }
    },
    'frost-light': {
      description: 'Bright frosted glass for light interfaces.',
      tokens: {
        blur: 18, saturation: 145, opacity: 0.52, tint: '#ffffff',
        radius: 22, borderWidth: 1, specularOpacity: 0.65,
        refraction: 14, motionDuration: 200, touchTarget: 48,
        backdrop: '#dfe9f5', textColor: '#10202f'
      }
    },
    'tinted': {
      description: 'Colour-washed glass with a teal cast.',
      tokens: {
        blur: 16, saturation: 190, opacity: 0.42, tint: '#0e5f5c',
        radius: 30, borderWidth: 1, specularOpacity: 0.5,
        refraction: 34, motionDuration: 280, touchTarget: 52,
        backdrop: '#123332', textColor: '#ecfffc'
      }
    },
    'clear': {
      description: 'Nearly transparent glass; relies on blur and edge light.',
      tokens: {
        blur: 10, saturation: 130, opacity: 0.14, tint: '#eaf2ff',
        radius: 20, borderWidth: 1, specularOpacity: 0.55,
        refraction: 44, motionDuration: 180, touchTarget: 48,
        backdrop: '#5b7fb8', textColor: '#ffffff'
      }
    }
  };

  var RANGES = {
    blur:            { min: 0,    max: 60,   unit: 'px',  label: 'blur' },
    saturation:      { min: 0,    max: 300,  unit: '%',   label: 'saturation' },
    opacity:         { min: 0,    max: 1,    unit: '',    label: 'opacity' },
    radius:          { min: 0,    max: 64,   unit: 'px',  label: 'radius' },
    borderWidth:     { min: 0,    max: 4,    unit: 'px',  label: 'borderWidth' },
    specularOpacity: { min: 0,    max: 1,    unit: '',    label: 'specularOpacity' },
    refraction:      { min: 0,    max: 80,   unit: '',    label: 'refraction' },
    motionDuration:  { min: 0,    max: 2000, unit: 'ms',  label: 'motionDuration' },
    touchTarget:     { min: 16,   max: 120,  unit: 'px',  label: 'touchTarget' }
  };
  var COLOUR_KEYS = ['tint', 'backdrop', 'textColor'];

  function listPresets() {
    return Object.keys(PRESETS).map(function (name) {
      return { name: name, description: PRESETS[name].description,
               tokens: clone(PRESETS[name].tokens) };
    });
  }
  function getPreset(name) {
    if (!PRESETS[name]) throw new Error(
      'Unknown preset "' + name + '". Available: ' + Object.keys(PRESETS).join(', '));
    return { name: name, description: PRESETS[name].description,
             tokens: clone(PRESETS[name].tokens) };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  /* ------------------------------------------------------------------ */
  /* Colour utilities                                                    */
  /* ------------------------------------------------------------------ */
  function parseHex(input) {
    if (typeof input !== 'string') throw new Error('Colour must be a hex string, got ' + typeof input);
    var s = input.trim().replace(/^#/, '');
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
    if (/^[0-9a-fA-F]{4}$/.test(s)) s = s.split('').map(function (c) { return c + c; }).join('');
    if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(s))
      throw new Error('Invalid hex colour: "' + input + '" (expected #rgb, #rrggbb or #rrggbbaa)');
    return {
      r: parseInt(s.slice(0, 2), 16),
      g: parseInt(s.slice(2, 4), 16),
      b: parseInt(s.slice(4, 6), 16),
      a: s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1
    };
  }
  function toHex(c) {
    function h(v) { return Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'); }
    return '#' + h(c.r) + h(c.g) + h(c.b);
  }
  function rgbaString(colour, alpha) {
    var c = typeof colour === 'string' ? parseHex(colour) : colour;
    var a = alpha === undefined ? (c.a === undefined ? 1 : c.a) : alpha;
    return 'rgba(' + Math.round(c.r) + ', ' + Math.round(c.g) + ', ' +
           Math.round(c.b) + ', ' + round(a, 3) + ')';
  }
  /* Composite a translucent foreground colour over an opaque background. */
  function composite(fg, alpha, bg) {
    var f = typeof fg === 'string' ? parseHex(fg) : fg;
    var b = typeof bg === 'string' ? parseHex(bg) : bg;
    var a = alpha === undefined ? (f.a === undefined ? 1 : f.a) : alpha;
    if (a < 0 || a > 1) throw new Error('alpha must be between 0 and 1, got ' + a);
    return {
      r: f.r * a + b.r * (1 - a),
      g: f.g * a + b.g * (1 - a),
      b: f.b * a + b.b * (1 - a),
      a: 1
    };
  }
  function channelLuminance(v) {
    var s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }
  function relativeLuminance(colour) {
    var c = typeof colour === 'string' ? parseHex(colour) : colour;
    return 0.2126 * channelLuminance(c.r) +
           0.7152 * channelLuminance(c.g) +
           0.0722 * channelLuminance(c.b);
  }
  function contrastRatio(fg, bg) {
    var l1 = relativeLuminance(fg), l2 = relativeLuminance(bg);
    var hi = Math.max(l1, l2), lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }
  /* Pick whichever of the candidates reads best on `background`. */
  function bestTextColour(background, candidates) {
    var list = candidates && candidates.length ? candidates : ['#ffffff', '#10161f'];
    var best = null;
    list.forEach(function (cand) {
      var ratio = contrastRatio(cand, background);
      if (!best || ratio > best.ratio) best = { colour: cand, ratio: ratio };
    });
    return best;
  }
  function round(n, places) {
    var p = Math.pow(10, places || 0);
    return Math.round(n * p) / p;
  }

  /* ------------------------------------------------------------------ */
  /* Geometry                                                            */
  /* ------------------------------------------------------------------ */
  /* Inner radius that stays concentric with an outer rounded corner. */
  function concentricRadius(outerRadius, inset) {
    if (typeof outerRadius !== 'number' || typeof inset !== 'number' ||
        !isFinite(outerRadius) || !isFinite(inset))
      throw new Error('concentricRadius expects finite numbers');
    if (outerRadius < 0 || inset < 0)
      throw new Error('concentricRadius expects non-negative values');
    return Math.max(0, outerRadius - inset);
  }

  /* ------------------------------------------------------------------ */
  /* Token normalisation / validation                                    */
  /* ------------------------------------------------------------------ */
  /*
   * Accepts: a preset name, { preset, tokens }, { tokens }, or a flat
   * token object. Returns { name, tokens } with every token present and
   * validated. Throws an Error listing every problem found.
   */
  function normalizeSpec(input) {
    if (typeof input === 'string') input = { preset: input };
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw new Error('Spec must be a preset name or an object');
    var base = PRESETS['frost-light'].tokens;
    var name = input.name || input.preset || 'custom';
    if (input.preset) { base = getPreset(input.preset).tokens; name = input.name || input.preset; }
    var overrides = input.tokens && typeof input.tokens === 'object' ? input.tokens : input;
    var tokens = {};
    var errors = [];
    Object.keys(RANGES).forEach(function (key) {
      var v = overrides[key] === undefined ? base[key] : overrides[key];
      if (typeof v !== 'number' || !isFinite(v)) {
        errors.push(key + ' must be a number, got ' + JSON.stringify(v));
      } else if (v < RANGES[key].min || v > RANGES[key].max) {
        errors.push(key + ' must be between ' + RANGES[key].min + ' and ' +
                    RANGES[key].max + RANGES[key].unit + ', got ' + v);
      } else tokens[key] = v;
    });
    COLOUR_KEYS.forEach(function (key) {
      var v = overrides[key] === undefined ? base[key] : overrides[key];
      try { tokens[key] = toHex(parseHex(v)); }
      catch (e) { errors.push(key + ': ' + e.message); }
    });
    Object.keys(overrides).forEach(function (key) {
      if (key !== 'preset' && key !== 'name' && key !== 'tokens' &&
          key !== 'components' && !RANGES[key] && COLOUR_KEYS.indexOf(key) === -1 &&
          input.tokens)
        errors.push('unknown token "' + key + '"');
    });
    if (errors.length) throw new Error('Invalid LG-6 spec:\n- ' + errors.join('\n- '));
    return { name: name, tokens: tokens,
             components: Array.isArray(input.components) ? input.components : [] };
  }

  /* ------------------------------------------------------------------ */
  /* CSS generation                                                      */
  /* ------------------------------------------------------------------ */
  function svgRefractionFilter(tokens, id) {
    var t = tokens && tokens.blur !== undefined ? tokens : normalizeSpec(tokens).tokens;
    var scale = t.refraction;
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true">\n' +
      '  <filter id="' + (id || 'lg6-refraction') + '">\n' +
      '    <feTurbulence type="fractalNoise" baseFrequency="0.012 0.016" numOctaves="2" seed="7" result="noise"/>\n' +
      '    <feDisplacementMap in="SourceGraphic" in2="noise" scale="' + scale + '" xChannelSelector="R" yChannelSelector="G"/>\n' +
      '  </filter>\n</svg>';
  }

  function generateCSS(input) {
    var spec = normalizeSpec(input);
    var t = spec.tokens;
    var glassBg = rgbaString(t.tint, t.opacity);
    var solidBg = toHex(composite(t.tint, Math.max(t.opacity, 0.92), t.backdrop));
    var lines = [];
    lines.push('/* LG-6 liquid-glass tokens — preset/spec: ' + spec.name + ' (generated, edit the spec not this file) */');
    lines.push(':root {');
    lines.push('  --lg6-blur: ' + t.blur + 'px;');
    lines.push('  --lg6-saturation: ' + t.saturation + '%;');
    lines.push('  --lg6-opacity: ' + t.opacity + ';');
    lines.push('  --lg6-tint: ' + t.tint + ';');
    lines.push('  --lg6-glass-bg: ' + glassBg + ';');
    lines.push('  --lg6-solid-bg: ' + solidBg + ';');
    lines.push('  --lg6-radius: ' + t.radius + 'px;');
    lines.push('  --lg6-radius-inner: ' + concentricRadius(t.radius, 8) + 'px;');
    lines.push('  --lg6-border-width: ' + t.borderWidth + 'px;');
    lines.push('  --lg6-specular: rgba(255, 255, 255, ' + t.specularOpacity + ');');
    lines.push('  --lg6-refraction: ' + t.refraction + ';');
    lines.push('  --lg6-motion: ' + t.motionDuration + 'ms;');
    lines.push('  --lg6-touch-target: ' + t.touchTarget + 'px;');
    lines.push('  --lg6-text: ' + t.textColor + ';');
    lines.push('}');
    lines.push('');
    lines.push('.lg6-shell, .lg6-card, .lg6-button, .lg6-pill, .lg6-input {');
    lines.push('  background: var(--lg6-glass-bg);');
    lines.push('  color: var(--lg6-text);');
    lines.push('  border: var(--lg6-border-width) solid rgba(255, 255, 255, ' + round(t.specularOpacity * 0.55, 3) + ');');
    lines.push('  -webkit-backdrop-filter: blur(var(--lg6-blur)) saturate(var(--lg6-saturation));');
    lines.push('  backdrop-filter: blur(var(--lg6-blur)) saturate(var(--lg6-saturation));');
    /* Specular edge: bright top inset line, faint bottom bounce. */
    lines.push('  box-shadow: inset 0 1px 0 var(--lg6-specular),');
    lines.push('              inset 0 -1px 0 rgba(255, 255, 255, ' + round(t.specularOpacity * 0.35, 3) + '),');
    lines.push('              inset 1px 0 0 rgba(255, 255, 255, ' + round(t.specularOpacity * 0.22, 3) + '),');
    lines.push('              0 12px 32px rgba(0, 0, 0, 0.22);');
    lines.push('  transition: background var(--lg6-motion) ease, transform var(--lg6-motion) ease;');
    lines.push('}');
    lines.push('.lg6-shell { border-radius: var(--lg6-radius); padding: 16px; }');
    lines.push('.lg6-card { border-radius: var(--lg6-radius-inner); padding: 14px 16px; }');
    lines.push('.lg6-button {');
    lines.push('  border-radius: var(--lg6-radius-inner);');
    lines.push('  min-height: var(--lg6-touch-target);');
    lines.push('  min-width: var(--lg6-touch-target);');
    lines.push('  padding: 0 20px; font: inherit; cursor: pointer;');
    lines.push('}');
    lines.push('.lg6-button:active { transform: scale(0.97); }');
    lines.push('.lg6-pill { border-radius: 999px; padding: 6px 14px; display: inline-flex; align-items: center; min-height: 32px; }');
    lines.push('.lg6-input {');
    lines.push('  border-radius: var(--lg6-radius-inner);');
    lines.push('  min-height: var(--lg6-touch-target);');
    lines.push('  padding: 0 14px; font: inherit; outline: none;');
    lines.push('}');
    lines.push('.lg6-input:focus { box-shadow: inset 0 1px 0 var(--lg6-specular), 0 0 0 3px rgba(120, 180, 255, 0.55); }');
    lines.push('.lg6-divider { height: var(--lg6-border-width); background: rgba(255, 255, 255, ' + round(t.specularOpacity * 0.6, 3) + '); border: 0; }');
    lines.push('');
    lines.push('/* Optional refraction: add the SVG filter def (lg6 svg / LG6.svgRefractionFilter)');
    lines.push('   to your HTML, then put class="lg6-refract" on a decorative glass layer.');
    lines.push('   Browser support for SVG filters on HTML elements varies — treat as enhancement. */');
    lines.push('.lg6-refract { filter: url(#lg6-refraction); }');
    lines.push('');
    lines.push('@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {');
    lines.push('  .lg6-shell, .lg6-card, .lg6-button, .lg6-pill, .lg6-input {');
    lines.push('    background: var(--lg6-solid-bg); /* near-opaque fallback, keeps text readable */');
    lines.push('  }');
    lines.push('}');
    lines.push('');
    lines.push('@media (prefers-reduced-transparency: reduce) {');
    lines.push('  .lg6-shell, .lg6-card, .lg6-button, .lg6-pill, .lg6-input {');
    lines.push('    background: var(--lg6-solid-bg);');
    lines.push('    -webkit-backdrop-filter: none;');
    lines.push('    backdrop-filter: none;');
    lines.push('  }');
    lines.push('}');
    lines.push('');
    lines.push('@media (prefers-reduced-motion: reduce) {');
    lines.push('  .lg6-shell, .lg6-card, .lg6-button, .lg6-pill, .lg6-input {');
    lines.push('    transition: none;');
    lines.push('  }');
    lines.push('  .lg6-button:active { transform: none; }');
    lines.push('}');
    return lines.join('\n') + '\n';
  }

  /* ------------------------------------------------------------------ */
  /* Other export formats                                                */
  /* ------------------------------------------------------------------ */
  function exportTokens(input) {
    var spec = normalizeSpec(input), t = spec.tokens;
    function dim(v, unit) { return { $value: v + unit, $type: 'dimension' }; }
    return {
      $metadata: { generator: 'LG-6 ' + VERSION, spec: spec.name },
      lg6: {
        blur: dim(t.blur, 'px'),
        saturation: { $value: t.saturation + '%', $type: 'other' },
        opacity: { $value: t.opacity, $type: 'number' },
        tint: { $value: t.tint, $type: 'color' },
        glassBackground: { $value: rgbaString(t.tint, t.opacity), $type: 'color' },
        radius: dim(t.radius, 'px'),
        radiusInner: dim(concentricRadius(t.radius, 8), 'px'),
        borderWidth: dim(t.borderWidth, 'px'),
        specularOpacity: { $value: t.specularOpacity, $type: 'number' },
        refraction: { $value: t.refraction, $type: 'number' },
        motionDuration: { $value: t.motionDuration + 'ms', $type: 'duration' },
        touchTarget: dim(t.touchTarget, 'px'),
        backdrop: { $value: t.backdrop, $type: 'color' },
        textColor: { $value: t.textColor, $type: 'color' }
      }
    };
  }

  function exportTailwind(input) {
    var spec = normalizeSpec(input), t = spec.tokens;
    return [
      '// LG-6 tokens for Tailwind (paste into tailwind.config theme.extend). Spec: ' + spec.name,
      'module.exports = {',
      '  theme: { extend: {',
      '    colors: { lg6: { tint: ' + JSON.stringify(t.tint) +
        ', glass: ' + JSON.stringify(rgbaString(t.tint, t.opacity)) +
        ', text: ' + JSON.stringify(t.textColor) + ' } },',
      '    borderRadius: { lg6: "' + t.radius + 'px", "lg6-inner": "' + concentricRadius(t.radius, 8) + 'px" },',
      '    backdropBlur: { lg6: "' + t.blur + 'px" },',
      '    backdropSaturate: { lg6: "' + t.saturation + '" },',
      '    minHeight: { "lg6-touch": "' + t.touchTarget + 'px" },',
      '    transitionDuration: { lg6: "' + t.motionDuration + '" }',
      '  } }',
      '};',
      ''
    ].join('\n');
  }

  function swiftColour(hex, alpha) {
    var c = parseHex(hex);
    return 'Color(red: ' + round(c.r / 255, 3) + ', green: ' + round(c.g / 255, 3) +
           ', blue: ' + round(c.b / 255, 3) + ', opacity: ' + round(alpha, 3) + ')';
  }
  function exportSwiftUI(input) {
    var spec = normalizeSpec(input), t = spec.tokens;
    return [
      '// LG-6 tokens for SwiftUI — APPROXIMATE mapping, spec: ' + spec.name,
      '// Web blur/saturation/refraction do not map 1:1 to native glass;',
      '// tune on device. Values below are starting points only.',
      'import SwiftUI',
      '',
      'enum LG6 {',
      '    static let tint = ' + swiftColour(t.tint, t.opacity),
      '    static let text = ' + swiftColour(t.textColor, 1),
      '    static let radius: CGFloat = ' + t.radius,
      '    static let radiusInner: CGFloat = ' + concentricRadius(t.radius, 8),
      '    static let borderWidth: CGFloat = ' + t.borderWidth,
      '    static let specularOpacity: Double = ' + t.specularOpacity,
      '    static let touchTarget: CGFloat = ' + t.touchTarget,
      '    static let motionDuration: Double = ' + round(t.motionDuration / 1000, 3),
      '    // blur ' + t.blur + 'px, saturation ' + t.saturation +
        '%, refraction scale ' + t.refraction + ' have no exact SwiftUI equivalent.',
      '}',
      ''
    ].join('\n');
  }

  /* ------------------------------------------------------------------ */
  /* Audit                                                               */
  /* ------------------------------------------------------------------ */
  /*
   * Spec shape:
   * { name?, preset?, tokens: {...},
   *   components: [ { name, type: 'glass'|'solid'|'text'|..., parent: <name|null>,
   *                   radius?, inset?, touchTarget?, textColor? } ] }
   * Returns { score, findings: [{severity, rule, message}], summary }.
   */
  function auditSpec(input) {
    var findings = [];
    function add(severity, rule, message) { findings.push({ severity: severity, rule: rule, message: message }); }
    var spec;
    try { spec = normalizeSpec(input); }
    catch (e) {
      add('error', 'validation', e.message);
      return finish(findings);
    }
    var t = spec.tokens;
    var components = spec.components || [];
    var byName = {};
    components.forEach(function (c) { if (c && c.name) byName[c.name] = c; });

    // Glass-on-glass nesting: translucent layers stacked on translucent layers
    // wash out text and double-blur. Flag any glass component whose ancestor
    // chain contains another glass component.
    components.forEach(function (c) {
      if (!c || c.type !== 'glass') return;
      var seen = {}, parent = c.parent ? byName[c.parent] : null;
      while (parent && !seen[parent.name]) {
        seen[parent.name] = true;
        if (parent.type === 'glass') {
          add('error', 'glass-on-glass',
            '"' + c.name + '" is glass nested inside glass "' + parent.name +
            '"; keep one glass layer and make inner surfaces solid or clear.');
          break;
        }
        parent = parent.parent ? byName[parent.parent] : null;
      }
      // Concentric radii: child radius should equal parent radius - inset.
      if (c.parent && byName[c.parent] && typeof c.radius === 'number' &&
          typeof byName[c.parent].radius === 'number' && typeof c.inset === 'number') {
        var expected = concentricRadius(byName[c.parent].radius, c.inset);
        if (Math.abs(c.radius - expected) > 1)
          add('warning', 'concentric-radius',
            '"' + c.name + '" radius ' + c.radius + 'px is not concentric with "' +
            c.parent + '" (expected ' + expected + 'px = ' + byName[c.parent].radius +
            ' - ' + c.inset + ' inset).');
      }
      var target = typeof c.touchTarget === 'number' ? c.touchTarget : null;
      if (target !== null && target < 44)
        add('warning', 'touch-target',
          '"' + c.name + '" touch target ' + target + 'px is below the 44px minimum.');
    });

    // Text contrast against the composited glass colour over the backdrop.
    var composited = composite(t.tint, t.opacity, t.backdrop);
    var ratio = contrastRatio(t.textColor, composited);
    if (ratio < 3)
      add('error', 'contrast',
        'Text ' + t.textColor + ' on composited glass ' + toHex(composited) +
        ' is ' + round(ratio, 2) + ':1 — below even the 3:1 large-text minimum.');
    else if (ratio < 4.5)
      add('warning', 'contrast',
        'Text ' + t.textColor + ' on composited glass ' + toHex(composited) +
        ' is ' + round(ratio, 2) + ':1 — below the 4.5:1 body-text target.');
    else
      add('info', 'contrast',
        'Text contrast ' + round(ratio, 2) + ':1 against composited glass ' + toHex(composited) + '.');

    if (t.blur < 6) add('warning', 'blur-range',
      'Blur ' + t.blur + 'px is very low; backdrop detail will fight the text.');
    if (t.blur > 40) add('warning', 'blur-range',
      'Blur ' + t.blur + 'px is heavy; large areas can cost GPU time on low-end devices.');
    if (t.opacity < 0.08) add('warning', 'opacity-range',
      'Opacity ' + t.opacity + ' is nearly invisible; contrast depends entirely on the backdrop.');
    if (t.opacity > 0.85) add('info', 'opacity-range',
      'Opacity ' + t.opacity + ' is almost solid; the glass effect will barely read.');
    if (t.borderWidth > 1.5) add('warning', 'hairline',
      'Border width ' + t.borderWidth + 'px is thicker than a hairline (<= 1.5px reads as an edge light).');
    if (t.borderWidth === 0) add('info', 'hairline',
      'No border: the specular edge highlight carries the whole glass outline.');
    if (t.touchTarget < 44) add('warning', 'touch-target',
      'Default touch target ' + t.touchTarget + 'px is below the 44px minimum.');
    if (t.motionDuration > 500) add('warning', 'motion',
      'Motion duration ' + t.motionDuration + 'ms feels sluggish for glass morphs; 150-350ms is typical.');
    if (t.motionDuration > 0 && t.motionDuration < 80) add('info', 'motion',
      'Motion duration ' + t.motionDuration + 'ms is abrupt; consider 150ms+ for a liquid feel.');
    if (t.refraction > 60) add('warning', 'refraction',
      'Refraction scale ' + t.refraction + ' strongly distorts edges; check text near borders.');
    return finish(findings);

    function finish(list) {
      var score = 100, errors = 0, warnings = 0;
      list.forEach(function (f) {
        if (f.severity === 'error') { score -= 25; errors++; }
        else if (f.severity === 'warning') { score -= 8; warnings++; }
      });
      return {
        score: Math.max(0, score),
        findings: list,
        summary: { errors: errors, warnings: warnings,
                   infos: list.length - errors - warnings }
      };
    }
  }

  return {
    VERSION: VERSION,
    PRESETS: PRESETS,
    RANGES: RANGES,
    listPresets: listPresets,
    getPreset: getPreset,
    parseHex: parseHex,
    toHex: toHex,
    rgbaString: rgbaString,
    composite: composite,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    bestTextColour: bestTextColour,
    concentricRadius: concentricRadius,
    normalizeSpec: normalizeSpec,
    generateCSS: generateCSS,
    svgRefractionFilter: svgRefractionFilter,
    exportTokens: exportTokens,
    exportTailwind: exportTailwind,
    exportSwiftUI: exportSwiftUI,
    auditSpec: auditSpec
  };
});
