import os from 'node:os';
import { check, str, bounded, id } from './security.js';
import { initialAgents } from './adapters.js';

export function profile(input, registry, old) {
  const agent = {
    ...old,
    id: old?.id || id('agent'),
    name: str(input.name, 60),
    description: str(input.description || input.name, 500),
    prompt: input.prompt ? str(input.prompt, 2000) : '',
    skills: (input.skills || []).map((x) => str(x, 60)),
    roles: input.roles.map((x) => str(x, 60)),
    priority: bounded(input.priority ?? 70, 0, 100),
    adapter: input.adapter,
    model: input.model || '',
    enabled: input.enabled !== false,
  };
  check(Object.hasOwn(registry, agent.adapter) && agent.roles.length, 'Adapter und Rolle erforderlich');
  check(!agent.model || /^[\w./:-]{1,140}$/.test(agent.model), 'Modell-ID ungültig');
  return agent;
}
export class Agents {
  constructor(store, registry) {
    this.store = store;
    this.registry = registry;
    this.health = {};
    this.active = new Map();
  }
  seed() {
    if (!this.store.get('system', 'profiles'))
      this.store.log('AGENT_REGISTERED', 'Agentenprofile eingerichtet', {}, { initialAgents }, [
        ...initialAgents.map((a) => ['agents', a]),
        ['system', { id: 'profiles' }],
      ]);
  }
  async refresh() {
    if (this.probing) return this.probing;
    this.probing = Promise.all(
      Object.entries(this.registry).map(async ([name, adapter]) => {
        const start = Date.now();
        let h;
        try {
          h = await adapter.detect();
        } catch (e) {
          h = { online: false, reason: e.message };
        }
        this.health[name] = { ...h, latency: Date.now() - start, checked: new Date().toISOString() };
        this.store.log(
          'AGENT_STATUS_CHANGED',
          name + ' · ' + (h.online ? 'verbunden' : h.reason),
          { sender: name },
          this.health[name]
        );
      })
    ).finally(() => {
      this.probing = null;
    });
    return this.probing;
  }
  profiles() {
    return this.store.list('agents').map((a) => {
      const h = this.health[a.adapter];
      const model = h?.models?.find((m) => m.id === a.model);
      const reason = !a.enabled
        ? 'Deaktiviert'
        : !h
          ? 'Ungeprüft'
          : !h.online
            ? h.reason
            : h.models && !model
              ? 'Modell fehlt'
              : model && !model.allowed
                ? 'Modell gesperrt'
                : model && !model.capabilities.includes('completion')
                  ? 'Kein Textmodell'
                  : '';
      return {
        ...a,
        reason,
        active: this.active.get(a.id),
        ready: reason === '',
        version: h?.version,
        path: h?.path,
        auth: h?.auth,
        latency: h?.latency,
        checked: h?.checked,
      };
    });
  }
  select(role, t, project, session, exclude = []) {
    const s = this.store.need('settings', 'global');
    const preferred = role === 'lead' ? session?.lead || project.lead || s.lead : '';
    const override = role === 'worker' ? t.agent : role === 'review' ? t.reviewer : '';
    const manualModel = role === 'worker' ? t.model : '';
    const history = this.store.list('tasks');
    const choices = [];
    for (const a of this.profiles()) {
      if (!a.ready || exclude.includes(a.id) || !a.roles.includes(role) || (override && a.id !== override))
        continue;
      if (manualModel && !this.health[a.adapter]?.models) continue;
      if ((project.localOnly || session?.localOnly) && a.adapter !== 'ollama') continue;
      const model = this.health[a.adapter].models?.find((m) => m.id === (manualModel || a.model)) || {
        id: manualModel || a.model,
        provider: a.adapter,
      };
      if (this.health[a.adapter].models && (!model.allowed || !model.capabilities.includes('completion')))
        continue;
      if (manualModel && !override && a.model !== manualModel) continue;
      if (
        role === 'review' &&
        (a.id === t.worker.id ||
          (a.adapter === t.worker.adapter &&
            (model.id === t.worker.model || (model.digest && model.digest === t.worker.digest))))
      )
        continue;
      const requested = role === 'worker' && t.effort !== 'auto' ? t.effort : session?.effort;
      const effective =
        requested && requested !== 'auto'
          ? requested
          : s.intensity[role === 'review' ? 'review' : role === 'lead' ? 'planning' : t.kind] || 'medium';
      const controllable = model.family === 'gemma4' && model.capabilities?.includes('thinking');
      if (!controllable && requested && requested !== 'auto') continue;
      const past = history.filter(
        (x) => x.worker?.id === a.id && ['completed', 'reviewed', 'failed'].includes(x.status)
      );
      const measured = past.length
        ? Math.round((past.filter((x) => x.status !== 'failed').length * 10) / past.length)
        : 0;
      const factors = {
        priority: a.priority,
        preferred: preferred === a.id ? 200 : 0,
        fallback: role === 'lead' && s.fallback === a.id ? 100 : 0,
        matching: a.skills.includes(t.kind) ? 25 : 0,
        past: measured,
        loaded: model.loaded ? 3 : 0,
      };
      const effort = controllable ? (effective === 'high' ? 'high' : 'low') : 'auto';
      choices.push({
        agent: a,
        model,
        effort,
        desired: effective,
        score: Object.values(factors).reduce((a, b) => a + b, 0),
        factors,
      });
    }
    const selected = choices.sort((a, b) => b.score - a.score).find((c) => !c.agent.active);
    if (!selected && choices.length) return null;
    check(
      selected,
      role === 'review' ? 'Kein unabhängiger Reviewer verfügbar' : 'Kein freigegebenes Profil für ' + role
    );
    const { agent, model, effort, desired } = selected;
    const meta = {
      task: t.id,
      project: t.project,
      session: t.session,
      agent: agent.id,
      model: model.id || null,
    };
    const reason = override
      ? 'Manuelle Zuweisung'
      : preferred === agent.id
        ? 'Vorgegebene Leitung'
        : 'Rolle, Freigabe und höchste verfügbare Bewertung';
    this.store.log('DECISION', agent.name + ' · ' + reason, meta, {
      role,
      reason,
      choices: choices.map((c) => ({
        id: c.agent.id,
        model: c.model.id,
        score: c.score,
        factors: c.factors,
      })),
      assumptions: 'Profilpriorität und Rolleneignung konfiguriert',
      freeRAM: os.freemem(),
    });
    this.store.log('MODEL_SELECTED', model.id || 'CLI-Standard', meta, { model, manual: !!manualModel });
    this.store.log(
      'EFFORT_SELECTED',
      effort === 'auto' ? 'Anbieterstandard' : effort === 'high' ? 'Thinking aktiv' : 'Thinking aus',
      meta,
      { desired, effort }
    );
    return selected;
  }
}
