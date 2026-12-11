#!/usr/bin/env node
'use strict';
/* LG-6 MCP server: JSON-RPC 2.0 over stdio, newline-delimited, no deps. */
const readline = require('node:readline');
const lg6 = require('./lg6.js');

const TOOLS = [
  { name: 'list_presets', description: 'List the 4 LG-6 liquid-glass presets with their tokens.',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'generate_css', description: 'Generate liquid-glass CSS from a preset name or a spec object.',
    inputSchema: { type: 'object', properties: {
      preset: { type: 'string', description: 'aurora-dark | frost-light | tinted | clear' },
      spec: { type: 'object', description: 'Spec object with tokens overrides (wins over preset)' } } } },
  { name: 'audit_spec', description: 'Audit a liquid-glass spec object; returns score 0-100 and findings.',
    inputSchema: { type: 'object', properties: { spec: { type: 'object' } }, required: ['spec'] } },
  { name: 'contrast', description: 'WCAG contrast ratio between two hex colours.',
    inputSchema: { type: 'object', properties: {
      foreground: { type: 'string' }, background: { type: 'string' } },
      required: ['foreground', 'background'] } }
];

function callTool(name, args) {
  args = args || {};
  if (name === 'list_presets') return JSON.stringify(lg6.listPresets(), null, 2);
  if (name === 'generate_css') return lg6.generateCSS(args.spec || args.preset || 'frost-light');
  if (name === 'audit_spec') {
    if (!args.spec) throw new Error('audit_spec requires a "spec" object');
    return JSON.stringify(lg6.auditSpec(args.spec), null, 2);
  }
  if (name === 'contrast') {
    const ratio = lg6.contrastRatio(args.foreground, args.background);
    return JSON.stringify({ foreground: args.foreground, background: args.background,
      ratio: Math.round(ratio * 100) / 100, aaBody: ratio >= 4.5, aaLarge: ratio >= 3 }, null, 2);
  }
  throw new Error('Unknown tool: ' + name);
}

function handle(msg) {
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const error = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
  switch (msg.method) {
    case 'initialize':
      return reply({ protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'lg-6', version: lg6.VERSION } });
    case 'notifications/initialized': return null;
    case 'ping': return reply({});
    case 'tools/list': return reply({ tools: TOOLS });
    case 'tools/call': {
      const params = msg.params || {};
      try {
        return reply({ content: [{ type: 'text', text: callTool(params.name, params.arguments) }] });
      } catch (e) {
        return reply({ content: [{ type: 'text', text: 'Error: ' + e.message }], isError: true });
      }
    }
    default:
      return msg.id === undefined ? null : error(-32601, 'Method not found: ' + msg.method);
  }
}

if (require.main === module) {
  const rl = readline.createInterface({ input: process.stdin });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); }
    catch { process.stdout.write(JSON.stringify(
      { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); return; }
    const out = handle(msg);
    if (out) process.stdout.write(JSON.stringify(out) + '\n');
  });
}
module.exports = { TOOLS, callTool, handle };
