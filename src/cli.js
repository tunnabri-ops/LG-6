#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const lg6 = require('./lg6.js');

const HELP = `LG-6 ${lg6.VERSION} — liquid-glass design-token toolkit

Usage:
  lg6 presets
  lg6 generate [preset] [--spec file.json] [--format css|tokens|tailwind|swiftui] [--out file]
  lg6 audit <spec.json>
  lg6 contrast <fg-hex> <bg-hex>
  lg6 serve [--port 4188]
  lg6 --help

Examples:
  lg6 generate aurora-dark --out glass.css
  lg6 generate --spec examples/good.json --format tokens
  lg6 audit examples/flawed.json
  lg6 contrast '#ffffff' '#16202e'
`;

function fail(msg) { console.error('Error: ' + msg); process.exit(1); }
function opt(args, name, fallback) {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
}
function loadSpec(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (e) { fail('cannot read spec "' + file + '": ' + e.message); }
}

function main(argv) {
  const [cmd, ...args] = argv;
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(HELP); return;
  }
  if (cmd === '--version' || cmd === '-v') { console.log(lg6.VERSION); return; }

  if (cmd === 'presets') {
    for (const p of lg6.listPresets())
      console.log(`${p.name.padEnd(14)} blur ${p.tokens.blur}px  opacity ${p.tokens.opacity}  radius ${p.tokens.radius}px  — ${p.description}`);
    return;
  }

  if (cmd === 'generate') {
    const format = opt(args, '--format', 'css');
    const specFile = opt(args, '--spec', null);
    const positional = args.filter(a => !a.startsWith('--') &&
      a !== format && a !== specFile && a !== opt(args, '--out', null));
    const input = specFile ? loadSpec(specFile) : (positional[0] || 'frost-light');
    let out;
    try {
      if (format === 'css') out = lg6.generateCSS(input);
      else if (format === 'tokens') out = JSON.stringify(lg6.exportTokens(input), null, 2) + '\n';
      else if (format === 'tailwind') out = lg6.exportTailwind(input);
      else if (format === 'swiftui') out = lg6.exportSwiftUI(input);
      else fail('unknown --format "' + format + '" (css|tokens|tailwind|swiftui)');
    } catch (e) { fail(e.message); }
    const outFile = opt(args, '--out', null);
    if (outFile) { fs.writeFileSync(outFile, out); console.log('Wrote ' + outFile + ' (' + out.length + ' bytes)'); }
    else process.stdout.write(out);
    return;
  }

  if (cmd === 'audit') {
    if (!args[0]) fail('audit needs a spec file: lg6 audit <spec.json>');
    const result = lg6.auditSpec(loadSpec(args[0]));
    for (const f of result.findings)
      console.log(`${f.severity.toUpperCase().padEnd(7)} [${f.rule}] ${f.message}`);
    console.log(`Score: ${result.score}/100 (${result.summary.errors} errors, ${result.summary.warnings} warnings)`);
    if (result.summary.errors > 0) process.exit(1);
    return;
  }

  if (cmd === 'contrast') {
    if (!args[0] || !args[1]) fail('contrast needs two hex colours: lg6 contrast <fg> <bg>');
    try {
      const ratio = lg6.contrastRatio(args[0], args[1]);
      console.log(`${args[0]} on ${args[1]}: ${ratio.toFixed(2)}:1` +
        ` (AA body ${ratio >= 4.5 ? 'pass' : 'fail'}, AA large ${ratio >= 3 ? 'pass' : 'fail'})`);
    } catch (e) { fail(e.message); }
    return;
  }

  if (cmd === 'serve') {
    const port = Number(opt(args, '--port', '4188'));
    if (!Number.isInteger(port) || port < 1 || port > 65535) fail('invalid --port');
    const root = path.resolve(__dirname, '..');
    const types = { '.html': 'text/html', '.js': 'text/javascript',
                    '.css': 'text/css', '.json': 'application/json', '.md': 'text/markdown' };
    const server = http.createServer((req, res) => {
      let urlPath;
      try { urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
      catch { res.writeHead(400); return res.end('Bad request'); }
      if (urlPath === '/') urlPath = '/web/index.html';
      // Only web/ and src/ are public; resolve and confine to the repo root.
      const file = path.resolve(root, '.' + urlPath);
      const allowed = file.startsWith(path.join(root, 'web') + path.sep) ||
                      file.startsWith(path.join(root, 'src') + path.sep);
      if (!allowed || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(port, () => console.log(`LG-6 studio at http://localhost:${port}/  (Ctrl+C to stop)`));
    return;
  }

  fail('unknown command "' + cmd + '"\n\n' + HELP);
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { main };
