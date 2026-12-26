// Stub Jev MCP server for tests: newline delimited JSON-RPC on stdio.
// STUB_JEV_LOG, when set, receives the claims and evidence_path.
// STUB_JEV picks the behaviour: ok | notsup | nokey | exit | junk | hang.
import { appendFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
const mode = process.env.STUB_JEV ?? 'ok';
if (mode === 'exit') process.exit(1);
const send = (o) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
const claimsOut = (claims, verdict, gate) => claims.map((c) => ({ claim: c, verdict, confidence: 0.9, gate }));
createInterface({ input: process.stdin }).on('line', (line) => {
  const m = JSON.parse(line);
  if (m.method === 'initialize') {
    send({ id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'jevwire' } } });
  } else if (m.method === 'tools/call') {
    if (mode === 'hang') return;
    if (mode === 'junk') return send({ id: m.id, result: { content: [{ type: 'text', text: 'not json' }] } });
    if (mode === 'nokey') return send({ id: m.id, result: { isError: true, content: [{ type: 'text', text: 'TYPESAFE_API_KEY is not set, so this server cannot reach the Jev API.' }] } });
    const claims = m.params.arguments.claims;
    if (process.env.STUB_JEV_LOG) appendFileSync(process.env.STUB_JEV_LOG, claims.join('\n') + '\n' + m.params.arguments.evidence_path + '\n');
    const ok = mode === 'ok';
    const body = { claims: claimsOut(claims, ok ? 'supported' : 'contradicted', ok ? 'auto' : 'escalate'), summary: ok ? 'all good' : 'one bad', all_supported: ok };
    send({ id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(body) }] } });
  }
});
