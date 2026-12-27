import { z } from 'zod';
import { audit } from '../audit';
import { createUser } from '../auth';
import { now, type Context } from '../env';
import { body, json, notFound, page, Problem } from '../http';
import { listSql } from './assessments';
import { eraseUser } from './resumes';

export async function dashboard({ db, user }: Context): Promise<Response> {
  const [stats, recent, jobs] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT (SELECT COUNT(*) FROM resumes WHERE owner_id = ?1) AS resumes, (SELECT COUNT(*) FROM resume_assessments WHERE owner_id = ?1 AND status = 'done') AS assessments, (SELECT ROUND(AVG(overall)) FROM resume_assessments WHERE owner_id = ?1 AND status = 'done') AS average,
      (SELECT COUNT(*) FROM resume_assessments WHERE owner_id = ?1 AND status = 'failed') AS failed, (SELECT COUNT(*) FROM audit_logs WHERE actor_id = ?1 AND action = 'resume.refused') AS refused`).bind(user.id),
    db.prepare(`${listSql} ORDER BY a.created_at DESC LIMIT 5`).bind(user.id),
    db.prepare('SELECT id, title, updated_at AS updatedAt, COUNT(*) OVER () AS total FROM job_descriptions WHERE owner_id = ? OR shared = 1 ORDER BY updated_at DESC LIMIT 5').bind(user.id),
  ]);
  return json({ stats: { ...stats.results[0], jobs: jobs.results[0]?.total ?? 0 }, recent: recent.results, jobs: jobs.results });
}

const adminOnly = ({ user }: Context) => { if (user.role !== 'admin') throw new Problem(403, 'admin_only', 'Only an admin can do this.'); };
/** Admins manage accounts. They see how much a person stored, never what is in it. */
export async function users(c: Context): Promise<Response> {
  adminOnly(c);
  const p = page(c.url, 50), { results } = await c.db.prepare('SELECT id, role, label, disabled, created_at AS createdAt, (SELECT COUNT(*) FROM resumes WHERE owner_id = users.id) AS resumes FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?').bind(p.limit, p.offset).all();
  return json({ items: results.map((u) => ({ ...u, disabled: u.disabled === 1 })) });
}
export async function addUser(c: Context): Promise<Response> {
  adminOnly(c);
  const input = await body(c.request, z.object({ role: z.enum(['candidate', 'recruiter', 'admin']), label: z.string().trim().min(1).max(60) }), 1000), made = await createUser(c.db, input.role, input.label);
  await audit(c.db, c.user.id, 'user.create', 'user', made.user.id);
  return json(made, 201);
}
export async function setUser(c: Context): Promise<Response> {
  adminOnly(c);
  const { disabled } = await body(c.request, z.object({ disabled: z.boolean() }), 1000);
  if (c.params[0] === c.user.id) throw new Problem(409, 'yourself', 'You cannot switch off your own access.');
  const [saved] = await c.db.batch([c.db.prepare('UPDATE users SET disabled = ?, updated_at = ? WHERE id = ?').bind(disabled ? 1 : 0, now(), c.params[0]), c.db.prepare('DELETE FROM sessions WHERE user_id = ? AND ? = 1').bind(c.params[0], disabled ? 1 : 0)]);
  if (!saved.meta.changes) throw notFound('person');
  await audit(c.db, c.user.id, disabled ? 'user.disable' : 'user.enable', 'user', c.params[0]);
  return json({ ok: true });
}
export async function removeUser(c: Context): Promise<Response> {
  if (c.params[0] !== c.user.id) adminOnly(c);
  if (!(await c.db.prepare('SELECT 1 FROM users WHERE id = ?').bind(c.params[0]).first())) throw notFound('person');
  if (c.params[0] === c.user.id && c.user.role === 'admin' && !(await c.db.prepare("SELECT 1 FROM users WHERE role = 'admin' AND disabled = 0 AND id <> ? LIMIT 1").bind(c.user.id).first())) throw new Problem(409, 'last_admin', 'You are the only admin. Add another admin before you delete this workspace.');
  await eraseUser(c.db, c.files, c.params[0]);
  await audit(c.db, c.user.id, 'user.delete', 'user', c.params[0]);
  return json({ ok: true });
}
