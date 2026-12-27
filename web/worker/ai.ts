import { ollama } from '../lib/resume-intel/llm/ollama';
import type { Health, LLMProvider } from '../lib/resume-intel/llm/provider';
import { logAi } from './audit';
import type { Env } from './env';

/** The only place that picks a provider. A new one implements LLMProvider and gets a line here. */
export function provider(env: Env): LLMProvider | null {
  if (env.AI_PROVIDER !== 'ollama') return null;
  const seconds = Number(env.OLLAMA_TIMEOUT_SECONDS);
  return ollama({ url: env.OLLAMA_URL, model: env.OLLAMA_MODEL, timeoutMs: (seconds >= 5 && seconds <= 900 ? seconds : 180) * 1000, log: logAi });
}
export const health = async (env: Env): Promise<Health> => (await provider(env)?.healthCheck()) ?? { ok: false, code: 'off', model: null, message: 'AI reading is switched off here. The rules still read the resume and score it.' };
