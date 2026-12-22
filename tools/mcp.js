import { createInterface } from 'node:readline';
import { readJSON, configuration } from '../src/config.js';
import { link } from '../src/control.js';
import { tools } from '../src/mcp.js';
import { check, clean } from '../src/security.js';

export function bridge(run, project) {
  link(run);
  check(/^[A-Za-z0-9_-]{1,100}$/.test(project || ''), 'Eine Projekt-ID ist erforderlich');
  let phase = 0;
  return async (request) => {
    const { id, method, params = {} } = request || {};
    const error = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
    if (request?.jsonrpc !== '2.0' || typeof method !== 'string') return error(-32600, 'Ungültige Anfrage');
    if (method === 'notifications/initialized' && phase === 1 && id === undefined) phase = 2;
    if (id === undefined) return;
    const result = (data) => ({ jsonrpc: '2.0', id, result: data });
    if (method === 'initialize' && !phase) {
      phase = 1;
      return result({
        protocolVersion: '2025-11-25',
        serverInfo: { name: 'nexus-local', version: '0.1.0' },
        capabilities: { tools: { listChanged: false } },
      });
    }
    if (method === 'ping') return result({});
    if (phase !== 2) return error(-32002, 'Initialisierung erforderlich');
    if (method === 'tools/list') return result({ tools });
    if (method !== 'tools/call') return error(-32601, 'Methode nicht verfügbar');
    if (typeof params?.name !== 'string') return error(-32602, 'Werkzeugname fehlt');
    try {
      const r = await fetch(run.origin + '/api/mcp', {
        method: 'POST',
        headers: { 'X-Nexus-Key': run.key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: params.name, arguments: params.arguments, project }),
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      const data = await r.json();
      if (!r.ok) throw Error(data.error);
      return result({ structuredContent: data, content: [{ type: 'text', text: JSON.stringify(data) }] });
    } catch (e) {
      return result({ isError: true, content: [{ type: 'text', text: clean(e.message) }] });
    }
  };
}
if (process.argv[1] === import.meta.filename) {
  const handle = bridge(readJSON(configuration().run), process.argv[2]);
  for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
    let response;
    try {
      check(line.length < 65536);
      response = await handle(JSON.parse(line));
    } catch {
      response = { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Ungültiges JSON' } };
    }
    if (response) process.stdout.write(JSON.stringify(response) + '\n');
  }
}
