#!/usr/bin/env node
// jev-verify.mjs: check a review against claims with the Jev MCP server.
// Usage: node jev-verify.mjs <evidence-file> <claims-file>   (claims one per line)
// Spawns env JEV_MCP_CMD (default: npx -y @brainwires/jevwire@0.7.3), sends
// initialize, notifications/initialized, then one tools/call jev_verify with
// {claims, evidence_path}. Prints "<verdict> <confidence> <gate>: <claim>"
// per claim, then "summary: ...". Exit 0 all_supported; 6 not; 7 key
// missing (prints "jev: skipped, TYPESAFE_API_KEY not set"); 8 any other
// failure (no start, 60 s timeout (env JEV_TIMEOUT_MS), bad JSON).
// Probed against the real server 0.7.3 with no key: it logs to stderr, then
// answers the tool call with {"result":{"content":[{"type":"text","text":
// "TYPESAFE_API_KEY is not set, so this server cannot reach the Jev API..."}],
// "isError":true}}. The flag is camelCase isError.
// Tests: jev-verify.test.sh (stub server: jev-stub-server.mjs).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';

const fail = (msg) => { console.error(`jev: ${msg}`); process.exit(8); };
const [evPath, claimsPath] = process.argv.slice(2);
if (!evPath || !claimsPath) fail('usage: jev-verify.mjs <evidence-file> <claims-file>');
let claims;
try { claims = readFileSync(claimsPath, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean); }
catch (e) { fail(`cannot read claims: ${e.message}`); }
if (claims.length === 0) fail('no claims');

const cmd = process.env.JEV_MCP_CMD ?? 'npx -y @brainwires/jevwire@0.7.3';
const child = spawn('sh', ['-c', cmd], { stdio: ['pipe', 'pipe', 'inherit'] });
const timer = setTimeout(() => { child.kill(); fail('timeout'); }, Number(process.env.JEV_TIMEOUT_MS ?? 60000));
child.on('error', (e) => fail(`server did not start: ${e.message}`));
child.on('exit', (code) => { if (!done) fail(`server exited (${code}) before replying`); });
child.stdin.on('error', () => {});
const send = (o) => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
let done = false;

createInterface({ input: child.stdout }).on('line', (line) => {
  let m;
  try { m = JSON.parse(line); } catch { return; }
  if (m.id === 1) {
    send({ method: 'notifications/initialized' });
    send({ id: 2, method: 'tools/call', params: { name: 'jev_verify', arguments: { claims, evidence_path: resolve(evPath) } } });
  } else if (m.id === 2) {
    done = true; clearTimeout(timer); child.kill();
    finish(m);
  }
});
send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'jev-verify', version: '1' } } });

function finish(m) {
  const text = m.result?.content?.[0]?.text;
  if (m.error || typeof text !== 'string') fail(`bad reply: ${JSON.stringify(m.error ?? m).slice(0, 300)}`);
  if (m.result.isError) {
    if (text.includes('TYPESAFE_API_KEY')) { console.log('jev: skipped, TYPESAFE_API_KEY not set'); process.exit(7); }
    fail(`tool error: ${text.slice(0, 300)}`);
  }
  let body;
  try { body = JSON.parse(text); } catch { fail('tool reply is not JSON'); }
  if (!Array.isArray(body.claims) || typeof body.all_supported !== 'boolean') fail('tool reply has no claims or all_supported');
  for (const c of body.claims) console.log(`${c.verdict} ${c.confidence} ${c.gate}: ${c.claim}`);
  console.log(`summary: ${body.summary ?? ''}`);
  process.exit(body.all_supported ? 0 : 6);
}
