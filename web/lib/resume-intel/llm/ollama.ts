import { z } from 'zod';
import { asks, documentOf, PROMPT_VERSION, safeLines, schemas, system } from './prompts';
import { AiError, type AiLog, type Health, type LLMProvider, type NumberedLine } from './provider';

export type OllamaOptions = { url?: string; model?: string; timeoutMs?: number; context?: number; log?: (entry: AiLog) => void; fetch?: typeof fetch };
const MAX_ANSWER = 64 * 1024;

/** Only this computer. A tunnel or a public address would open the owner's Ollama to the internet, so it is refused. */
export function localUrl(url: string): string {
  const u = new URL(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) || !/^https?:$/.test(u.protocol)) throw new AiError('failed', 'OLLAMA_URL must be an address on this computer, such as http://localhost:11434.');
  return u.origin;
}

async function readLimited(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let out = '', size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decoder.decode();
    size += value.byteLength;
    if (size > MAX_ANSWER) { await reader.cancel(); throw new AiError('bad_output', 'The model answered with too much text.'); }
    out += decoder.decode(value, { stream: true });
  }
}

export function ollama(options: OllamaOptions = {}): LLMProvider {
  const base = localUrl(options.url || 'http://localhost:11434'), model = options.model || 'qwen3:4b', timeout = options.timeoutMs ?? 180_000, call = options.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function once(path: string, init: RequestInit, ms: number): Promise<{ status: number; body: string }> {
    try {
      const res = await call(`${base}${path}`, { ...init, signal: AbortSignal.timeout(ms) });
      return { status: res.status, body: await readLimited(res) };
    } catch (e) {
      if (e instanceof AiError) throw e;
      if ((e as Error)?.name === 'TimeoutError' || (e as Error)?.name === 'AbortError') throw new AiError('timeout', 'The model took too long to answer.');
      throw new AiError('offline', 'Ollama is not running on this computer.');
    }
  }

  async function ask<S extends z.ZodType>(task: string, prompt: string, document: string, schema: S, maxTokens: number): Promise<z.infer<S>> {
    const started = Date.now(), format = z.toJSONSchema(schema);
    let attempts = 0, last: AiError | null = null, tokens: [number | null, number | null] = [null, null];
    const log = (outcome: AiLog['outcome']) => options.log?.({ task, model, prompts: PROMPT_VERSION, ms: Date.now() - started, attempts, inputTokens: tokens[0], outputTokens: tokens[1], outcome });
    while (attempts < 2) {
      attempts++;
      try {
        const { status, body } = await once('/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
          model, stream: false, think: false, format, keep_alive: '10m',
          // The second try uses another seed, because the same one gives the same wrong answer
          options: { temperature: attempts === 1 ? 0 : 0.3, seed: attempts, num_ctx: options.context ?? 4096, num_predict: maxTokens },
          messages: [{ role: 'system', content: system }, { role: 'user', content: `${prompt}\n\n${document}` }],
        }) }, timeout);
        if (status === 404) throw new AiError('model_missing', `The model ${model} is not installed. Run: ollama pull ${model}`);
        if (status !== 200) throw new AiError('failed', `Ollama answered with an error (${status}).`);
        let answer: { message?: { content?: string }; done_reason?: string; prompt_eval_count?: number; eval_count?: number }, data: unknown;
        try { answer = JSON.parse(body); tokens = [answer.prompt_eval_count ?? null, answer.eval_count ?? null]; data = JSON.parse(answer.message?.content ?? ''); }
        catch { throw new AiError('bad_output', 'The model did not answer with valid JSON.'); }
        const checked = schema.safeParse(data);
        if (!checked.success) throw new AiError('bad_output', 'The model\'s answer had the wrong shape.');
        log('ok');
        return checked.data;
      } catch (e) {
        last = e instanceof AiError ? e : new AiError('failed', 'The model could not answer.');
        // Another try does not help when Ollama is off, has no such model, or is too slow
        if (['offline', 'model_missing', 'timeout'].includes(last.code)) break;
      }
    }
    log(last!.code);
    throw last!;
  }

  return {
    model, prompts: PROMPT_VERSION,
    async healthCheck(): Promise<Health> {
      try {
        const { status, body } = await once('/api/tags', {}, 3000);
        if (status !== 200) return { ok: false, code: 'failed', model, message: 'Ollama answered with an error.' };
        const names = ((JSON.parse(body) as { models?: { name: string }[] }).models ?? []).map((m) => m.name);
        return names.includes(model) || names.includes(`${model}:latest`) ? { ok: true, code: 'ready', model, message: `${model} is ready on this computer.` } : { ok: false, code: 'model_missing', model, message: `Ollama is running, but ${model} is not installed. Run: ollama pull ${model}` };
      } catch (e) { return { ok: false, code: e instanceof AiError ? e.code : 'failed', model, message: e instanceof AiError ? e.message : 'Ollama gave an answer we could not read.' }; }
    },
    analyzeResume: (lines) => ask('details', asks.details, documentOf(lines.slice(0, 25)), schemas.details, 300),
    analyzeJobDescription: (text) => ask('job', asks.job, documentOf(text.split('\n').map((t, i) => ({ n: i + 1, text: t }))), schemas.job, 700),
    extractSkills: async (lines) => (await ask('skills', asks.skills, documentOf(lines), schemas.skills, 800)).skills,
    evaluateProjects: async (title, lines) => {
      const said = await ask('project', asks.project(title), documentOf(lines), schemas.project, 450);
      return Object.fromEntries(Object.entries(said).map(([k, v]) => [k, { rating: v.rating, line: v.line ?? 0 }]));
    },
    generateRecommendations: async (lines) => { const safe = safeLines<NumberedLine>(lines).slice(0, 6); return safe.length ? (await ask('bullets', asks.bullets, documentOf(safe), schemas.bullets, 600)).bullets : []; },
  };
}
