import type { D1Database } from '@cloudflare/workers-types';
import { z } from 'zod';
import { readJob, readSeniority } from '../../lib/resume-intel/job';
import { AiError } from '../../lib/resume-intel/llm/provider';
import { tidyRequirement } from '../../lib/resume-intel/scoring';
import { skillName, toSkillId } from '../../lib/resume-intel/taxonomy';
import { contains, normalise } from '../../lib/resume-intel/text';
import { jobInput, type JobInput, type JobRequirements, type Requirement } from '../../lib/resume-intel/types';
import { provider } from '../ai';
import { auditRow } from '../audit';
import { newId, now, type Context, type User } from '../env';
import { body, json, notFound, page, Problem } from '../http';

type Row = { id: string; owner_id: string; title: string; seniority: JobInput['seniority']; description: string; min_years: number | null; education: JobRequirements['education']; shared: number; version: number; created_at: string; updated_at: string };
type RequirementRow = { kind: string; label: string; skills_json: string | null; source_excerpt: string | null };
export type Job = JobInput & { id: string; version: number; mine: boolean; createdAt: string; updatedAt: string };

/** A person sees their own jobs and the jobs that a recruiter or admin shares with everyone. */
export async function getJob(db: D1Database, id: string, user: User): Promise<Job> {
  const [jobs, parts] = await db.batch<unknown>([
    db.prepare('SELECT * FROM job_descriptions WHERE id = ? AND (owner_id = ? OR shared = 1)').bind(id, user.id),
    db.prepare('SELECT kind, label, skills_json, source_excerpt FROM job_requirements WHERE job_id = ? ORDER BY kind, position').bind(id),
  ]);
  const row = jobs.results[0] as Row | undefined;
  if (!row) throw notFound('job');
  const of = (kind: string) => (parts.results as RequirementRow[]).filter((p) => p.kind === kind), skills = (kind: string): Requirement[] => of(kind).map((p) => ({ skills: JSON.parse(p.skills_json ?? '[]'), label: p.label, source: p.source_excerpt })), labels = (kind: string) => of(kind).map((p) => p.label);
  return {
    id: row.id, title: row.title, seniority: row.seniority, description: row.description, shared: row.shared === 1, version: row.version, mine: row.owner_id === user.id, createdAt: row.created_at, updatedAt: row.updated_at,
    requirements: { required: skills('required'), preferred: skills('preferred'), minYears: row.min_years, education: row.education, fields: labels('field'), certifications: labels('certification'), responsibilities: labels('responsibility'), domains: labels('domain') },
  };
}

const insertParts = (db: D1Database, jobId: string, r: JobRequirements) => {
  const rows = [
    ...(['required', 'preferred'] as const).flatMap((kind) => r[kind].map(tidyRequirement).map((x, position) => ({ id: newId(), kind, position, label: x.label, skills: JSON.stringify(x.skills), source: x.source }))),
    ...([['field', r.fields], ['certification', r.certifications], ['responsibility', r.responsibilities], ['domain', r.domains]] as const).flatMap(([kind, list]) => list.map((label, position) => ({ id: newId(), kind, position, label, skills: null, source: null }))),
  ];
  // One statement for all rows: the free plan allows few statements per request
  return db.prepare("INSERT INTO job_requirements (id, job_id, kind, position, label, skills_json, source_excerpt) SELECT value ->> 'id', ?, value ->> 'kind', value ->> 'position', value ->> 'label', value ->> 'skills', value ->> 'source' FROM json_each(?)").bind(jobId, JSON.stringify(rows));
};
const canShare = (user: User, input: JobInput) => (input.shared && user.role !== 'candidate' ? 1 : 0);

export async function list({ url, db, user }: Context): Promise<Response> {
  const p = page(url);
  const [rows, count] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT j.id, j.title, j.seniority, j.shared, j.version, j.updated_at AS updatedAt, j.owner_id = ?1 AS mine, (SELECT COUNT(*) FROM job_requirements q WHERE q.job_id = j.id AND q.kind = 'required') AS required, (SELECT COUNT(*) FROM job_requirements q WHERE q.job_id = j.id AND q.kind = 'preferred') AS preferred
      FROM job_descriptions j WHERE j.owner_id = ?1 OR j.shared = 1 ORDER BY j.updated_at DESC LIMIT ?2 OFFSET ?3`).bind(user.id, p.limit, p.offset),
    db.prepare('SELECT COUNT(*) AS n FROM job_descriptions WHERE owner_id = ? OR shared = 1').bind(user.id),
  ]);
  return json({ items: rows.results.map((r) => ({ ...r, mine: r.mine === 1, shared: r.shared === 1 })), total: count.results[0].n, page: p.page, size: p.limit });
}
export const read = async ({ db, user, params }: Context) => json(await getJob(db, params[0], user));

export async function create({ request, db, user }: Context): Promise<Response> {
  const input = await body(request, jobInput), id = newId(), t = now(), r = input.requirements;
  await db.batch([
    db.prepare('INSERT INTO job_descriptions (id, owner_id, title, seniority, description, min_years, education, shared, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, user.id, input.title, input.seniority, normalise(input.description), r.minYears, r.education, canShare(user, input), t, t),
    insertParts(db, id, r), auditRow(db, user.id, 'job.create', 'job', id),
  ]);
  return json(await getJob(db, id, user), 201);
}
export async function update({ request, db, user, params }: Context): Promise<Response> {
  const input = await body(request, jobInput.extend({ version: z.number().int() })), r = input.requirements, before = await getJob(db, params[0], user);
  if (!before.mine) throw new Problem(403, 'not_yours', 'Only the person who made this job can change it.');
  if (before.version !== input.version) throw new Problem(409, 'changed', 'This job was changed somewhere else. Open it again to see the latest version.');
  await db.batch([
    db.prepare('UPDATE job_descriptions SET title = ?, seniority = ?, description = ?, min_years = ?, education = ?, shared = ?, version = version + 1, updated_at = ? WHERE id = ? AND owner_id = ?').bind(input.title, input.seniority, normalise(input.description), r.minYears, r.education, canShare(user, input), now(), before.id, user.id),
    db.prepare('DELETE FROM job_requirements WHERE job_id = ?').bind(before.id), insertParts(db, before.id, r), auditRow(db, user.id, 'job.update', 'job', before.id),
  ]);
  return json(await getJob(db, before.id, user));
}
export async function remove({ db, user, params }: Context): Promise<Response> {
  const [gone] = await db.batch([db.prepare('DELETE FROM job_descriptions WHERE id = ? AND owner_id = ?').bind(params[0], user.id)]);
  if (!gone.meta.changes) throw notFound('job');
  await auditRow(db, user.id, 'job.delete', 'job', params[0]).run();
  return json({ ok: true });
}

/** Reads a pasted job post. Nothing is saved: the person checks the result in the form first. */
export async function extract({ request, env }: Context): Promise<Response> {
  const input = await body(request, z.object({ title: z.string().max(120).default(''), text: z.string().min(1).max(20_000), ai: z.boolean().default(false) }));
  const text = normalise(input.text), requirements = readJob(text), ai = input.ai ? provider(env) : null;
  let note: string | null = null, added = 0;
  if (ai) {
    try {
      const said = await ai.analyzeJobDescription(text), have = new Set([...requirements.required, ...requirements.preferred].flatMap((r) => r.skills));
      for (const kind of ['required', 'preferred'] as const) for (const name of said[kind]) {
        const id = toSkillId(name);
        // The rules already read every skill they know. The model may only add names that are really in the post.
        if (have.has(id) || name.trim().length < 2 || name.trim().split(/\s+/).length > 5 || !contains(text, name) || requirements[kind].length >= 40) continue;
        have.add(id); added++;
        requirements[kind].push({ skills: [id], label: skillName(id).slice(0, 80), source: text.split('\n').find((l) => contains(l, name))?.slice(0, 290) ?? null });
      }
    } catch (e) { if (!(e instanceof AiError)) throw e; note = `${e.message} The requirements below come from the rules only.`; }
  }
  return json({ requirements, seniority: readSeniority(input.title, text), ai: !!ai && !note, added, note });
}
