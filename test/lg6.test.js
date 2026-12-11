'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const lg6 = require('../src/lg6.js');

const readExample = (name) =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'examples', name), 'utf8'));

test('four original presets exist with complete tokens', () => {
  const presets = lg6.listPresets();
  assert.equal(presets.length, 4);
  assert.deepEqual(presets.map(p => p.name).sort(),
    ['aurora-dark', 'clear', 'frost-light', 'tinted']);
  for (const p of presets) {
    assert.ok(p.description.length > 10);
    assert.doesNotThrow(() => lg6.normalizeSpec(p.name));
  }
});

test('unknown preset throws a helpful error', () => {
  assert.throws(() => lg6.getPreset('nope'), /Unknown preset "nope".*aurora-dark/);
});

test('validation rejects out-of-range blur and opacity together', () => {
  assert.throws(
    () => lg6.normalizeSpec({ tokens: { blur: 999, opacity: 2 } }),
    /blur must be between 0 and 60px[\s\S]*opacity must be between 0 and 1/);
});

test('validation rejects bad colours and unknown tokens', () => {
  assert.throws(() => lg6.normalizeSpec({ tokens: { tint: 'blue-ish' } }), /Invalid hex colour/);
  assert.throws(() => lg6.normalizeSpec({ tokens: { sparkle: 3 } }), /unknown token "sparkle"/);
});

test('normalizeSpec merges overrides over a preset', () => {
  const spec = lg6.normalizeSpec({ preset: 'clear', tokens: { blur: 30 } });
  assert.equal(spec.tokens.blur, 30);
  assert.equal(spec.tokens.radius, lg6.getPreset('clear').tokens.radius);
  assert.equal(spec.name, 'clear');
});

test('concentric radius: inner = outer - inset, floored at 0', () => {
  assert.equal(lg6.concentricRadius(26, 8), 18);
  assert.equal(lg6.concentricRadius(10, 10), 0);
  assert.equal(lg6.concentricRadius(10, 25), 0);
  assert.throws(() => lg6.concentricRadius(-1, 4), /non-negative/);
});

test('hex parsing handles short, long and alpha forms', () => {
  assert.deepEqual(lg6.parseHex('#fff'), { r: 255, g: 255, b: 255, a: 1 });
  assert.deepEqual(lg6.parseHex('#16202e'), { r: 22, g: 32, b: 46, a: 1 });
  assert.equal(lg6.parseHex('#00000080').a, 128 / 255);
  assert.throws(() => lg6.parseHex('#12'), /Invalid hex colour/);
});

test('compositing: 50% black over white is mid grey; opaque fg wins', () => {
  const grey = lg6.composite('#000000', 0.5, '#ffffff');
  assert.equal(Math.round(grey.r), 128);
  assert.equal(lg6.toHex(lg6.composite('#ff0000', 1, '#00ff00')), '#ff0000');
  assert.equal(lg6.toHex(lg6.composite('#ff0000', 0, '#00ff00')), '#00ff00');
  assert.throws(() => lg6.composite('#fff', 1.5, '#000'), /alpha/);
});

test('contrast: black on white is 21:1, same colour is 1:1', () => {
  assert.ok(Math.abs(lg6.contrastRatio('#000000', '#ffffff') - 21) < 0.01);
  assert.ok(Math.abs(lg6.contrastRatio('#336699', '#336699') - 1) < 0.001);
  // Symmetry
  assert.ok(Math.abs(lg6.contrastRatio('#ffffff', '#000000') - 21) < 0.01);
});

test('relative luminance endpoints and best text colour', () => {
  assert.equal(lg6.relativeLuminance('#000000'), 0);
  assert.ok(Math.abs(lg6.relativeLuminance('#ffffff') - 1) < 0.001);
  assert.equal(lg6.bestTextColour('#101820').colour, '#ffffff');
  assert.equal(lg6.bestTextColour('#f2f5f9').colour, '#10161f');
});

test('CSS contains backdrop-filter, specular edge and component classes', () => {
  const css = lg6.generateCSS('aurora-dark');
  assert.match(css, /backdrop-filter: blur\(var\(--lg6-blur\)\) saturate\(var\(--lg6-saturation\)\)/);
  assert.match(css, /-webkit-backdrop-filter/);
  assert.match(css, /inset 0 1px 0 var\(--lg6-specular\)/);
  for (const cls of ['.lg6-shell', '.lg6-card', '.lg6-button', '.lg6-pill', '.lg6-input', '.lg6-divider'])
    assert.ok(css.includes(cls), 'missing ' + cls);
  assert.match(css, /--lg6-radius-inner: 18px/); // 26 - 8 inset
});

test('CSS has @supports fallback and reduced-motion/transparency queries', () => {
  const css = lg6.generateCSS('frost-light');
  assert.match(css, /@supports not \(\(backdrop-filter: blur\(1px\)\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(prefers-reduced-transparency: reduce\)/);
  assert.match(css, /--lg6-solid-bg: #[0-9a-f]{6}/);
});

test('SVG refraction filter uses turbulence + displacement with the scale', () => {
  const svg = lg6.svgRefractionFilter(lg6.getPreset('tinted').tokens);
  assert.match(svg, /feTurbulence/);
  assert.match(svg, /feDisplacementMap[^>]*scale="34"/);
  assert.match(svg, /id="lg6-refraction"/);
});

test('design-token JSON export is W3C-shaped', () => {
  const tokens = lg6.exportTokens('clear');
  assert.equal(tokens.lg6.blur.$value, '10px');
  assert.equal(tokens.lg6.blur.$type, 'dimension');
  assert.equal(tokens.lg6.tint.$type, 'color');
  assert.match(tokens.lg6.glassBackground.$value, /^rgba\(/);
});

test('Tailwind snippet carries the token values', () => {
  const out = lg6.exportTailwind('aurora-dark');
  assert.match(out, /backdropBlur: \{ lg6: "22px" \}/);
  assert.match(out, /borderRadius: \{ lg6: "26px", "lg6-inner": "18px" \}/);
  assert.match(out, /theme: \{ extend:/);
});

test('SwiftUI snippet is labelled approximate and converts colours', () => {
  const out = lg6.exportSwiftUI('frost-light');
  assert.match(out, /APPROXIMATE/);
  assert.match(out, /import SwiftUI/);
  assert.match(out, /static let radius: CGFloat = 22/);
  assert.match(out, /Color\(red: 1, green: 1, blue: 1, opacity: 0\.52\)/);
});

test('audit passes the good example with a high score', () => {
  const result = lg6.auditSpec(readExample('good.json'));
  assert.equal(result.summary.errors, 0);
  assert.ok(result.score >= 90, 'score was ' + result.score);
});

test('audit catches glass-on-glass, bad contrast and non-concentric radius', () => {
  const result = lg6.auditSpec(readExample('flawed.json'));
  const rules = result.findings.map(f => f.rule);
  assert.ok(rules.includes('glass-on-glass'));
  assert.ok(result.findings.some(f => f.rule === 'contrast' && f.severity === 'error'));
  assert.ok(rules.includes('concentric-radius'));
  assert.ok(rules.includes('hairline'));
  assert.ok(rules.includes('touch-target'));
  assert.ok(rules.includes('motion'));
  assert.ok(result.score < 50, 'score was ' + result.score);
});

test('audit reports invalid specs as an error instead of throwing', () => {
  const result = lg6.auditSpec({ tokens: { blur: -5 } });
  assert.equal(result.summary.errors, 1);
  assert.match(result.findings[0].message, /blur/);
});

test('CLI presets and contrast commands work', () => {
  const cli = path.join(__dirname, '..', 'src', 'cli.js');
  const presets = execFileSync(process.execPath, [cli, 'presets'], { encoding: 'utf8' });
  assert.match(presets, /aurora-dark/);
  assert.match(presets, /frost-light/);
  const contrast = execFileSync(process.execPath, [cli, 'contrast', '#000000', '#ffffff'], { encoding: 'utf8' });
  assert.match(contrast, /21\.00:1/);
  const help = execFileSync(process.execPath, [cli, '--help'], { encoding: 'utf8' });
  assert.match(help, /lg6 generate/);
});

test('CLI audit exits non-zero on the flawed example, zero on the good one', () => {
  const cli = path.join(__dirname, '..', 'src', 'cli.js');
  const ex = (n) => path.join(__dirname, '..', 'examples', n);
  const good = execFileSync(process.execPath, [cli, 'audit', ex('good.json')], { encoding: 'utf8' });
  assert.match(good, /Score: \d+\/100 \(0 errors/);
  assert.throws(
    () => execFileSync(process.execPath, [cli, 'audit', ex('flawed.json')], { encoding: 'utf8' }),
    (err) => /glass-on-glass/.test(err.stdout) && err.status === 1);
});

test('MCP server answers initialize, tools/list, tools/call and ping', async () => {
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'mcp.js')],
    { stdio: ['pipe', 'pipe', 'pipe'] });
  const responses = [];
  let buffer = '';
  child.stdout.setEncoding('utf8');
  const done = new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx); buffer = buffer.slice(idx + 1);
        if (line.trim()) responses.push(JSON.parse(line));
      }
      if (responses.length >= 4) resolve();
    });
    child.on('error', reject);
    setTimeout(() => reject(new Error('MCP timeout, got ' + responses.length)), 8000);
  });
  const send = (obj) => child.stdin.write(JSON.stringify(obj) + '\n');
  send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  send({ jsonrpc: '2.0', method: 'notifications/initialized' });
  send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  send({ jsonrpc: '2.0', id: 3, method: 'tools/call',
         params: { name: 'contrast', arguments: { foreground: '#000000', background: '#ffffff' } } });
  send({ jsonrpc: '2.0', id: 4, method: 'ping' });
  await done;
  child.stdin.end(); child.kill();
  const byId = Object.fromEntries(responses.map(r => [r.id, r]));
  assert.equal(byId[1].result.serverInfo.name, 'lg-6');
  assert.deepEqual(byId[2].result.tools.map(t => t.name),
    ['list_presets', 'generate_css', 'audit_spec', 'contrast']);
  assert.match(byId[3].result.content[0].text, /"ratio": 21/);
  assert.deepEqual(byId[4].result, {});
});
