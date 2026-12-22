import { check, str, id } from './security.js';

const string = { type: 'string', minLength: 1, maxLength: 160 };
const long = { ...string, maxLength: 4000 };
function tool(name, description, properties = {}, required = Object.keys(properties), write = false) {
  return {
    name,
    description,
    inputSchema: { type: 'object', properties, required, additionalProperties: false },
    outputSchema: {
      type: 'object',
      properties: { data: {} },
      required: ['data'],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: !write,
      destructiveHint: false,
      idempotentHint: !write,
      openWorldHint: false,
    },
  };
}
export const tools = [
  tool('get_agents', 'Profile, Rollen und Bereitschaft abrufen.'),
  tool('get_agent_status', 'Ein Profil und seinen aktuellen Zustand abfragen.', { agent: string }),
  tool('get_models', 'Für lokale Anfragen freigegebene Modelle abrufen.'),
  tool('get_project_context', 'Projektstand und angeheftete Notizen des freigegebenen Projekts abrufen.'),
  tool('get_project_rules', 'Projektregeln und Schutzvorgaben anzeigen.'),
  tool('get_next_task', 'Nächsten geplanten Auftrag ansehen, ohne ihn zu reservieren.'),
  tool('get_messages', 'Bis zu 50 direkte Projektnachrichten lesen.'),
  tool('get_migration_status', 'Inventar und Status der registrierten Migrationen abrufen.'),
  tool(
    'create_task',
    'Einen Analyseentwurf anlegen. Eine Person muss ihn vor Ausführung prüfen.',
    { title: string, goal: long, criteria: long },
    ['title', 'goal'],
    true
  ),
];
function validate(def, input) {
  check(def, 'Werkzeug nicht freigegeben');
  check(input && typeof input === 'object' && !Array.isArray(input), 'Objekt erwartet');
  const schema = def.inputSchema;
  for (const key of schema.required) check(Object.hasOwn(input, key), 'Pflichtfeld fehlt: ' + key);
  for (const [k, v] of Object.entries(input)) {
    check(Object.hasOwn(schema.properties, k), 'Unerlaubtes Feld');
    str(v, schema.properties[k].maxLength);
  }
}
function execute(core, p, name, args) {
  const db = core.db;
  const list = (k) => db.list(k).filter((x) => x.project === p.id);
  const profiles = () =>
    core.agents
      .profiles()
      .filter((a) => !p.localOnly || a.adapter === 'ollama')
      .map((a) => ({
        id: a.id,
        name: a.name,
        model: a.model,
        roles: a.roles,
        ready: a.ready,
        busy: !!a.active,
      }));
  switch (name) {
    case 'get_agents':
      return profiles();
    case 'get_agent_status': {
      const a = profiles().find((a) => a.id === args.agent);
      check(a, 'Profil nicht verfügbar');
      return a;
    }
    case 'get_models':
      return core.agents.health.ollama?.models?.filter((m) => m.allowed) || [];
    case 'get_project_context':
      return {
        name: p.name,
        branch: p.branch,
        head: p.head,
        checked: p.checked,
        dirty: p.dirty,
        notes: list('memory').filter((n) => n.pinned),
      };
    case 'get_project_rules':
      return {
        rules: p.rules,
        protected: p.protected,
        readOnly: p.readOnly,
        tests: p.tests || p.nodeTests || [],
      };
    case 'get_next_task': {
      const t = list('tasks')
        .filter((t) => t.status === 'planned')
        .sort((a, b) => b.priority - a.priority)[0];
      return t ? { id: t.id, title: t.title, goal: t.goal, criteria: t.criteria } : null;
    }
    case 'get_messages':
      return list('messages').slice(-50);
    case 'get_migration_status':
      return list('migrations').map((m) => ({
        name: m.name,
        status: m.status,
        counts: m.inventory?.counts,
        time: m.inventory?.created,
      }));
    case 'create_task': {
      check(!core.engine.stopped, 'Not-Aus aktiv');
      const t = core.engine.create({
        project: p.id,
        kind: 'analysis',
        title: 'MCP · ' + args.title.slice(0, 150),
        goal: args.goal,
        criteria: args.criteria,
        autonomy: 1,
      });
      return { id: t.id, status: t.status };
    }
  }
}
export function callTool(core, input) {
  const db = core.db,
    meta = { correlation: id('mcp'), project: str(input.project, 100), sender: 'MCP' };
  db.log('MCP_REQUEST', 'MCP-Anfrage', meta, input);
  try {
    const p = core.engine.project(meta.project);
    const args = input.arguments || {};
    validate(
      tools.find((t) => t.name === input.name),
      args
    );
    const data = execute(core, p, input.name, args);
    db.log('MCP_RESPONSE', 'MCP · ' + input.name, meta, { data });
    return { data };
  } catch (error) {
    db.log('TOOL_ERROR', 'MCP abgewiesen', meta, { error: error.message });
    throw error;
  }
}
