import type { D1Database } from '@cloudflare/workers-types';
import type { AiLog } from '../lib/resume-intel/llm/provider';
import { newId, now } from './env';

/** Ids and actions only. Never pass a name, a file name or resume text. */
export const auditRow = (db: D1Database, actor: string, action: string, type: string, target: string) => db.prepare('INSERT INTO audit_logs (id, actor_id, action, target_type, target_id, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId(), actor, action, type, target, now());
export const audit = async (db: D1Database, ...row: [actor: string, action: string, type: string, target: string]) => { await auditRow(db, ...row).run(); };

export const logAi = (entry: AiLog) => console.log(JSON.stringify({ event: 'ai', ...entry }));
/** The kind of error and where it happened. The message is left out, because a database message can repeat the data. */
export const logError = (where: string, e: unknown) => console.error(JSON.stringify({ event: 'error', where, name: e instanceof Error ? e.name : typeof e, at: e instanceof Error ? e.stack?.split('\n').slice(1, 4).map((l) => l.trim()) : undefined }));
