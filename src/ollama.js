import { check, clean } from './security.js';
import { deadline } from './process.js';

// Ein gemeinsamer Slot gilt auch für Anfragen aus verschiedenen Projekten.
export class Ollama {
  constructor(config) {
    this.config = config;
    this.busy = false;
    this.waiters = [];
  }
  async request(route, body, signal) {
    const response = await fetch(this.config.ollama + '/api/' + route, {
      signal,
      redirect: 'error',
      method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error('Ollama ' + response.status + ': ' + (await response.text()));
    return response;
  }
  async detect() {
    const timeout = AbortSignal.timeout(4500);
    const [tags, running, version] = await Promise.all(
      ['tags', 'ps', 'version'].map(async (k) => (await this.request(k, null, timeout)).json())
    );
    const models = tags.models.map((m) => {
      const active = running.models.find((x) => x.name === m.name);
      const allowed =
        this.config.allowedOllama.includes(m.name) &&
        m.size <= this.config.maxLocalModelGB * 1e9 &&
        m.size > 0 &&
        !m.remote_host &&
        !m.remote_model &&
        !/cloud/i.test(m.name);
      return {
        id: m.name,
        provider: 'ollama',
        size: m.size,
        context: m.details?.context_length,
        family: m.details?.family,
        parameters: m.details?.parameter_size,
        quantization: m.details?.quantization_level,
        capabilities: m.capabilities || [],
        digest: m.digest,
        loaded: !!active,
        vram: active?.size_vram,
        allowed,
      };
    });
    for (const m of models.filter((m) => m.allowed && !m.capabilities.length)) {
      const detail = await (await this.request('show', { model: m.id }, timeout)).json();
      m.capabilities = detail.capabilities || [];
      if (detail.remote_model || detail.remote_host) m.allowed = false;
    }
    return { online: true, version: version.version, models };
  }
  async locked(signal, fn) {
    signal.throwIfAborted();
    if (this.busy)
      await new Promise((resolve, reject) => {
        const cancel = () => {
          this.waiters = this.waiters.filter((x) => x !== ready);
          reject(signal.reason);
        };
        const ready = () => {
          signal.removeEventListener('abort', cancel);
          resolve();
        };
        this.waiters.push(ready);
        signal.addEventListener('abort', cancel, { once: true });
      });
    this.busy = true;
    try {
      signal.throwIfAborted();
      return await fn();
    } finally {
      if (this.waiters.length) this.waiters.shift()();
      else this.busy = false;
    }
  }
  async invoke({ model, prompt, settings, signal, log, schema, effort = 'auto', mode = 'chat' }) {
    check(this.config.allowedOllama.includes(model.id) && model.allowed, 'Ollama-Modell nicht freigegeben');
    return this.locked(signal, async () => {
      const life = deadline(signal, settings.timeout * 1000);
      try {
        const current = (await this.detect()).models.find((x) => x.id === model.id);
        check(current?.allowed && current.digest === model.digest, 'Modell fehlt oder wurde ersetzt');
        check(['chat', 'generate', 'unload', 'load', 'embed'].includes(mode));
        const body = { model: model.id, keep_alive: settings.keepAlive };
        let route = mode;
        if (mode === 'embed') {
          check(current.capabilities.includes('embedding'), 'Embedding nicht unterstützt');
          body.input = prompt;
        } else if (['load', 'unload'].includes(mode)) {
          route = 'generate';
          body.stream = false;
          if (mode === 'unload') body.keep_alive = 0;
        } else {
          check(current.capabilities.includes('completion'), 'Kein Textmodell');
          body.stream = true;
          body.options = {
            num_ctx: Math.min(settings.context, current.context || settings.context),
            temperature: settings.temperature,
            num_predict: settings.maxTokens,
          };
          if (mode === 'chat') body.messages = [{ role: 'user', content: prompt }];
          else body.prompt = prompt;
          if (schema) body.format = schema;
          if (current.capabilities.includes('thinking') && current.family === 'gemma4')
            body.think = effort === 'high';
          else check(effort === 'auto', 'Intensität nicht bestätigt');
        }
        if (this.config.ollamaGPU === 0 && mode !== 'unload') body.options = { ...body.options, num_gpu: 0 };
        log('TOOL_CALL', 'Ollama · ' + route, { route, body });
        const r = await this.request(route, body, life.signal);
        if (!body.stream) {
          const data = await r.json();
          log('TOOL_RESULT', 'Ollama · ' + mode, data);
          return data;
        }
        const chunks = [];
        let buffer = '',
          answer = '',
          done = false,
          last = 0;
        try {
          for await (const text of r.body.pipeThrough(new TextDecoderStream())) {
            buffer += text;
            const lines = buffer.split('\n');
            buffer = lines.pop();
            for (const line of lines) if (line) accept(line);
          }
          if (buffer.trim()) accept(buffer);
          check(done, 'Ollama-Stream unvollständig');
          check(answer.trim(), 'Leere Modellantwort');
          return answer;
        } finally {
          // Redigieren über Fragmentgrenzen hinweg. Interne Gedanken werden weder angefordert noch rekonstruiert.
          const sensitive = clean(answer) !== answer;
          log('TOOL_RESULT', 'Ollama · ' + chunks.length + ' Fragmente', {
            done,
            answer,
            chunks: sensitive ? undefined : chunks,
            redactedStream: sensitive,
          });
        }
        function accept(line) {
          const obj = JSON.parse(line);
          if (obj.error) throw new Error(obj.error);
          if (obj.message) delete obj.message.thinking;
          delete obj.thinking;
          answer += obj.message?.content ?? obj.response ?? '';
          check(answer.length < 200000, 'Modellantwort zu groß');
          chunks.push(obj);
          if (obj.done) done = true;
          if (Date.now() - last > 1500) {
            last = Date.now();
            log('TASK_PROGRESS', 'Modell antwortet', { fragments: chunks.length, characters: answer.length });
          }
        }
      } finally {
        life.close();
      }
    });
  }
}
