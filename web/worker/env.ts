import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

export type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };
/** Everything is optional, because the live website runs the same Worker without a database. */
export type Env = {
  DB?: D1Database; FILES?: R2Bucket; LIMIT_SIGN_IN?: Limiter; LIMIT_WRITE?: Limiter;
  OPEN_SIGNUP?: string; RETENTION_DAYS?: string; ALLOWED_ORIGINS?: string; ADMIN_SETUP_KEY?: string;
  AI_PROVIDER?: string; OLLAMA_URL?: string; OLLAMA_MODEL?: string; OLLAMA_TIMEOUT_SECONDS?: string;
};
export type Role = 'candidate' | 'recruiter' | 'admin';
export type User = { id: string; role: Role; label: string };
export type Context = { request: Request; url: URL; env: Env; db: D1Database; files: R2Bucket; user: User; params: string[] };

export const now = () => new Date().toISOString();
export const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
export const newId = () => crypto.randomUUID();
export const retentionDays = (env: Env) => { const n = Number(env.RETENTION_DAYS); return Number.isInteger(n) && n >= 1 && n <= 3650 ? n : 90; };
