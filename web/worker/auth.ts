import type { D1Database } from '@cloudflare/workers-types';
import { z } from 'zod';
import { audit } from './audit';
import { inDays, newId, now, type Env, type Role, type User } from './env';
import { body, json, Problem } from './http';

const COOKIE = 'bp_session', SESSION_DAYS = 14;
export const hash = async (data: string | ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data))].map((b) => b.toString(16).padStart(2, '0')).join('');
const random = (bytes: number) => crypto.getRandomValues(new Uint8Array(bytes));

/** 30 letters and digits without look-alikes, about 150 bits. Nobody can guess it, so one fast hash is enough to store it. */
function newCode(): string {
  const letters = 'ABCDEFGHJKMNPQRSTVWXYZ23456789AB'; // 32 long, so every byte maps evenly
  return [...random(30)].map((b) => letters[b % 32]).join('').replace(/(.{5})(?=.)/g, '$1-');
}
const tidy = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function createUser(db: D1Database, role: Role, label: string): Promise<{ user: User; code: string }> {
  const code = newCode(), id = newId(), t = now();
  await db.prepare('INSERT INTO users (id, role, label, code_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').bind(id, role, label, await hash(tidy(code)), t, t).run();
  return { user: { id, role, label }, code };
}

async function openSession(db: D1Database, user: User, secure: boolean): Promise<string> {
  const token = [...random(32)].map((b) => b.toString(16).padStart(2, '0')).join('');
  await db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').bind(await hash(token), user.id, now(), inDays(SESSION_DAYS)).run();
  return `${COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86_400}${secure ? '; Secure' : ''}`;
}
const clear = (secure: boolean) => `${COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
const tokenOf = (request: Request) => request.headers.get('cookie')?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})(?:;|$)`))?.[1] ?? null;

export async function currentUser(request: Request, db: D1Database): Promise<User | null> {
  const token = tokenOf(request);
  if (!token) return null;
  return db.prepare('SELECT u.id, u.role, u.label FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0').bind(await hash(token), now()).first<User>();
}

/** Browsers send Origin with every change. Another website cannot fake it, which stops cross-site requests. */
export function checkOrigin(request: Request, url: URL, env: Env): void {
  const origin = request.headers.get('origin'), allowed = [url.origin, ...(env.ALLOWED_ORIGINS ?? '').split(',').map((o) => o.trim()).filter(Boolean)];
  if (!origin || !allowed.includes(origin)) throw new Problem(403, 'wrong_origin', 'This request did not come from our website.');
}

const label = z.string().trim().min(1).max(60);
export async function authRoute(action: string, request: Request, url: URL, env: Env, db: D1Database): Promise<Response> {
  const secure = url.protocol === 'https:';
  if (action === 'logout') {
    const token = tokenOf(request);
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hash(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': clear(secure) });
  }
  if (env.LIMIT_SIGN_IN && !(await env.LIMIT_SIGN_IN.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success) throw new Problem(429, 'slow_down', 'Too many tries. Wait a minute and try again.');
  if (action === 'login') {
    const { code } = await body(request, z.object({ code: z.string().max(80) }), 1000);
    const user = await db.prepare('SELECT id, role, label FROM users WHERE code_hash = ? AND disabled = 0').bind(await hash(tidy(code))).first<User>();
    if (!user) throw new Problem(401, 'wrong_code', 'This access code does not work. Check it and try again.');
    return json({ user }, 200, { 'set-cookie': await openSession(db, user, secure) });
  }
  if (action === 'start') {
    if (env.OPEN_SIGNUP !== 'true') throw new Problem(403, 'closed', 'New workspaces are not open yet. Ask us for an access code.');
    const made = await createUser(db, 'candidate', (await body(request, z.object({ label: label.default('My workspace') }), 1000)).label);
    await audit(db, made.user.id, 'user.create', 'user', made.user.id);
    return json(made, 201, { 'set-cookie': await openSession(db, made.user, secure) });
  }
  if (action === 'setup') {
    const { key } = await body(request, z.object({ key: z.string().max(200) }), 1000);
    // Comparing hashes takes the same time for every wrong key
    if (!env.ADMIN_SETUP_KEY || env.ADMIN_SETUP_KEY.length < 16 || await hash(key) !== await hash(env.ADMIN_SETUP_KEY)) throw new Problem(401, 'wrong_key', 'This setup key does not work.');
    if (await db.prepare("SELECT 1 FROM users WHERE role = 'admin' LIMIT 1").first()) throw new Problem(409, 'done', 'The first admin already exists. Sign in with the access code.');
    const made = await createUser(db, 'admin', 'Admin');
    await audit(db, made.user.id, 'user.create', 'user', made.user.id);
    return json(made, 201, { 'set-cookie': await openSession(db, made.user, secure) });
  }
  throw new Problem(404, 'not_found', 'There is nothing here.');
}
