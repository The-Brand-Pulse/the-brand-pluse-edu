import type { D1Database } from '@cloudflare/workers-types';
import { z } from 'zod';
import { analyse } from '../../lib/resume-intel/analyse';
import { extractProfile } from '../../lib/resume-intel/extract';
import { PROMPT_VERSION } from '../../lib/resume-intel/llm/prompts';
import { AiError } from '../../lib/resume-intel/llm/provider';
import { aiSteps, runStep, stepDone, type StoredFindings } from '../../lib/resume-intel/llm/run';
import { scoringConfig } from '../../lib/resume-intel/scoring';
import { RULES_VERSION, type Report } from '../../lib/resume-intel/types';
import { provider } from '../ai';
import { audit, auditRow, logError } from '../audit';
import { hash } from '../auth';
import { newId, now, type Context } from '../env';
import { body, json, notFound, page, Problem } from '../http';
import { getJob, type Job } from './jobs';

export type Step = { key: string; label: string; state: 'todo' | 'done' | 'skipped'; note?: string };
type Row = { id: string; resume_id: string; job_id: string | null; job_title: string; job_json: string; job_version: number; status: 'running' | 'done' | 'failed'; mode: 'rules' | 'ai'; model: string | null; run: number; report_json: string | null; created_at: string; updated_at: string; file_name: string; name: string | null; text: string; pages: number | null; steps_json: string; attempts: number; error_code: string | null };

const labels: Record<string, string> = { details: 'Read the name and summary', skills: 'Read the skills', bullets: 'Rewrite weak lines', finish: 'Compare with the job and score' };
const getRow = async (db: D1Database, id: string, owner: string): Promise<Row> => {
  const row = await db.prepare('SELECT a.*, r.file_name, r.body AS text, r.pages, c.display_name AS name, p.steps_json, p.attempts, p.error_code FROM resume_assessments a JOIN resumes r ON r.id = a.resume_id JOIN candidates c ON c.id = r.candidate_id JOIN processing_jobs p ON p.assessment_id = a.id WHERE a.id = ? AND a.owner_id = ?').bind(id, owner).first<Row>();
  if (!row) throw notFound('assessment');
  return row;
};
const progress = (row: Row, busy = false) => ({ id: row.id, status: row.status, steps: JSON.parse(row.steps_json) as Step[], error: row.error_code, busy, name: row.name, fileName: row.file_name });

export async function create({ request, env, db, user }: Context): Promise<Response> {
  const input = await body(request, z.object({ resumeIds: z.array(z.uuid()).min(1).max(10), jobId: z.uuid(), ai: z.boolean().default(false), again: z.boolean().default(false) }));
  const job = await getJob(db, input.jobId, user), ai = input.ai ? provider(env) : null;
  if (input.ai && !ai) throw new Problem(409, 'ai_off', 'AI reading is switched off here. Run it without AI.');
  if (!job.requirements.required.length && !job.requirements.preferred.length) throw new Problem(422, 'no_skills', 'This job has no skills yet. Add at least one before you start.');
  const { results } = await db.prepare('SELECT id, sha256, body FROM resumes WHERE owner_id = ? AND id IN (SELECT value FROM json_each(?))').bind(user.id, JSON.stringify(input.resumeIds)).all<{ id: string; sha256: string; body: string }>();
  if (results.length !== new Set(input.resumeIds).size) throw notFound('resume');
  const items: { id: string; reused: boolean }[] = [], t = now(), statements = [];
  for (const r of results) {
    // The month is part of the input, because "Present" makes work experience longer over time
    const input_hash = await hash(JSON.stringify([r.sha256, job.requirements, RULES_VERSION, scoringConfig.version, ai?.model ?? null, ai ? PROMPT_VERSION : null, t.slice(0, 7)]));
    const same = input.again ? null : await db.prepare("SELECT id FROM resume_assessments WHERE owner_id = ? AND input_hash = ? AND status IN ('done', 'running') ORDER BY created_at DESC LIMIT 1").bind(user.id, input_hash).first<{ id: string }>();
    if (same) { items.push({ id: same.id, reused: true }); continue; }
    const id = newId(), profile = extractProfile(r.body);
    const steps: Step[] = [...(ai ? aiSteps(profile) : []), 'finish'].map((key) => ({ key, state: 'todo', label: labels[key] ?? `Review the project “${profile.projects.find((p) => `project:${p.id}` === key)?.title ?? ''}”` }));
    statements.push(
      db.prepare("INSERT INTO resume_assessments (id, owner_id, resume_id, job_id, job_title, job_version, job_json, input_hash, run, status, mode, rules_version, scoring_version, model, prompt_version, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, (SELECT COUNT(*) + 1 FROM resume_assessments WHERE resume_id = ?3 AND job_id = ?4), 'running', ?9, ?10, ?11, ?12, ?13, ?14, ?14)")
        .bind(id, user.id, r.id, job.id, job.title, job.version, JSON.stringify(job), input_hash, ai ? 'ai' : 'rules', RULES_VERSION, scoringConfig.version, ai?.model ?? null, ai ? PROMPT_VERSION : null, t),
      db.prepare("INSERT INTO processing_jobs (id, assessment_id, status, steps_json, created_at, updated_at) VALUES (?, ?, 'queued', ?, ?, ?)").bind(newId(), id, JSON.stringify(steps), t, t),
      auditRow(db, user.id, 'assessment.create', 'assessment', id),
    );
    items.push({ id, reused: false });
  }
  if (statements.length) await db.batch(statements);
  return json({ items }, 201);
}

const LEASE_EXTRA = 60_000;
/** Does one step and answers with the progress. The page calls it again until the status is "done". */
export async function step({ env, db, user, params }: Context): Promise<Response> {
  let row = await getRow(db, params[0], user.id);
  if (row.status !== 'running') return json(progress(row));
  const seconds = Number(env.OLLAMA_TIMEOUT_SECONDS) || 180, lease = new Date(Date.now() + seconds * 2000 + LEASE_EXTRA).toISOString();
  // Only one request can hold the lease, so two open tabs never ask the model the same thing twice
  const got = await db.prepare("UPDATE processing_jobs SET status = 'running', lease_until = ?1, attempts = attempts + 1, updated_at = ?2 WHERE assessment_id = ?3 AND status IN ('queued', 'running') AND (lease_until IS NULL OR lease_until < ?2)").bind(lease, now(), row.id).run();
  if (!got.meta.changes) return json(progress(await getRow(db, row.id, user.id), true), 202);
  try {
    // Read again: another request may have finished a step just before we got the lease
    row = await getRow(db, row.id, user.id);
    const steps = JSON.parse(row.steps_json) as Step[], next = steps.find((s) => s.state === 'todo');
    if (row.attempts > steps.length + 10) throw new Error('Too many attempts');
    const profile = extractProfile(row.text), findings = await loadFindings(db, row);
    if (next && next.key !== 'finish') {
      const ai = provider(env);
      if (!ai) Object.assign(next, { state: 'skipped', note: 'AI reading is switched off.' });
      else if (stepDone(findings, next.key)) Object.assign(next, { state: 'done', note: 'Already read before.' });
      else {
        try { await saveFindings(db, row, await runStep(ai, next.key, row.text, profile, findings)); next.state = 'done'; }
        catch (e) {
          if (!(e instanceof AiError)) throw e;
          Object.assign(next, { state: 'skipped', note: e.message });
          // Without Ollama or the model, every other AI step would fail in the same way
          if (e.code === 'offline' || e.code === 'model_missing') for (const s of steps) if (s.state === 'todo' && s.key !== 'finish') Object.assign(s, { state: 'skipped', note: e.message });
        }
      }
      await db.prepare('UPDATE processing_jobs SET steps_json = ?, lease_until = NULL, updated_at = ? WHERE assessment_id = ?').bind(JSON.stringify(steps), now(), row.id).run();
      return json(progress({ ...row, steps_json: JSON.stringify(steps) }));
    }
    const job = JSON.parse(row.job_json) as Job, used = Object.keys(findings).some((k) => ['details', 'skills', 'projects', 'bullets'].includes(k));
    const report = analyse(row.text, row.pages, job.requirements, { ai: row.mode === 'ai' && used ? findings : null }), skipped = steps.filter((s) => s.state === 'skipped');
    if (skipped.length) report.notes.unshift(`${report.mode === 'rules' ? 'The AI model did not read this resume, so this report uses the rules only.' : `The AI model skipped ${skipped.length} ${skipped.length === 1 ? 'step' : 'steps'}, and the rules filled in.`} Reason: ${skipped[0].note ?? 'unknown.'}`);
    for (const s of steps) if (s.key === 'finish') s.state = 'done';
    await save(db, row, report, steps);
    await audit(db, user.id, 'assessment.finish', 'assessment', row.id);
    return json(progress({ ...row, status: 'done', steps_json: JSON.stringify(steps) }));
  } catch (e) {
    logError('assessment.step', e);
    await db.batch([
      db.prepare("UPDATE processing_jobs SET status = 'failed', error_code = 'failed', lease_until = NULL, updated_at = ? WHERE assessment_id = ?").bind(now(), row.id),
      db.prepare("UPDATE resume_assessments SET status = 'failed', updated_at = ? WHERE id = ?").bind(now(), row.id),
    ]);
    return json(progress({ ...row, status: 'failed', error_code: 'failed' }));
  }
}

async function loadFindings(db: D1Database, row: Row): Promise<StoredFindings> {
  const empty = { model: row.model ?? '', prompts: PROMPT_VERSION };
  if (row.mode !== 'ai') return empty;
  const saved = await db.prepare("SELECT data_json FROM resume_extractions WHERE resume_id = ? AND source = 'ai' AND version = ? AND model = ?").bind(row.resume_id, `${RULES_VERSION}+${PROMPT_VERSION}`, empty.model).first<{ data_json: string }>();
  return saved ? JSON.parse(saved.data_json) : empty;
}
/** Saved per resume and not per job, so the next job for the same resume needs no model at all. */
const saveFindings = async (db: D1Database, row: Row, f: StoredFindings) => { await db.prepare("INSERT INTO resume_extractions (id, resume_id, source, version, model, data_json, created_at, updated_at) VALUES (?1, ?2, 'ai', ?3, ?4, ?5, ?6, ?6) ON CONFLICT (resume_id, source, version, model) DO UPDATE SET data_json = ?5, updated_at = ?6").bind(newId(), row.resume_id, `${RULES_VERSION}+${PROMPT_VERSION}`, row.model ?? '', JSON.stringify(f), now()).run(); };

async function save(db: D1Database, row: Row, report: Report, steps: Step[]): Promise<void> {
  const t = now(), id = row.id, skills = report.skills.map((s) => ({ ...s, row: newId() }));
  const many = (sql: string, rows: unknown[]) => db.prepare(sql).bind(id, JSON.stringify(rows), ...(sql.includes('?3') ? [t] : []));
  await db.batch([
    many("INSERT INTO assessment_scores (assessment_id, dimension, score, weight, effective_weight, explanation) SELECT ?1, value ->> 'key', value ->> 'score', value ->> 'weight', value ->> 'effectiveWeight', value ->> 'explanation' FROM json_each(?2)", report.scores.dimensions),
    many("INSERT INTO resume_skills (id, assessment_id, skill_id, name, category, evidence, confidence, method) SELECT value ->> 'row', ?1, value ->> 'id', value ->> 'name', value ->> 'category', value ->> 'kind', value ->> 'confidence', value ->> 'method' FROM json_each(?2)", skills),
    db.prepare("INSERT INTO skill_evidence (id, resume_skill_id, line, excerpt) SELECT value ->> 'id', value ->> 'skill', value ->> 'line', value ->> 'excerpt' FROM json_each(?)").bind(JSON.stringify(skills.flatMap((s) => s.excerpts.map((e) => ({ id: newId(), skill: s.row, ...e }))))),
    many("INSERT INTO resume_projects (id, assessment_id, title, quality, relevance, criteria_json) SELECT value ->> 'row', ?1, value ->> 'title', value ->> 'quality', value ->> 'relevance', value -> 'criteria' FROM json_each(?2)", report.projects.map((p) => ({ ...p, row: newId() }))),
    many("INSERT INTO improvement_recommendations (id, assessment_id, position, area, priority, title, detail, original, suggestion, learn, method, updated_at) SELECT value ->> 'row', ?1, key, value ->> 'area', value ->> 'priority', value ->> 'title', value ->> 'detail', value ->> 'original', value ->> 'suggestion', value ->> 'learn', value ->> 'method', ?3 FROM json_each(?2)", report.recommendations.map((r) => ({ ...r, row: newId() }))),
    db.prepare("UPDATE resume_assessments SET status = 'done', overall = ?, readability = ?, report_json = ?, updated_at = ? WHERE id = ?").bind(report.scores.overall, report.readability.score, JSON.stringify({ ...report, recommendations: [] }), t, id),
    db.prepare("UPDATE processing_jobs SET status = 'done', steps_json = ?, lease_until = NULL, updated_at = ? WHERE assessment_id = ?").bind(JSON.stringify(steps), t, id),
  ]);
}

export const listSql = 'SELECT a.id, a.resume_id AS resumeId, a.job_id AS jobId, a.job_title AS jobTitle, a.job_version AS jobVersion, a.run, a.status, a.mode, a.model, a.overall, a.readability, a.scoring_version AS scoring, a.created_at AS createdAt, r.file_name AS fileName, c.display_name AS name FROM resume_assessments a JOIN resumes r ON r.id = a.resume_id JOIN candidates c ON c.id = r.candidate_id WHERE a.owner_id = ?1';
export async function list({ url, db, user }: Context): Promise<Response> {
  const p = page(url), resume = url.searchParams.get('resume') ?? '', job = url.searchParams.get('job') ?? '', filter = " AND (?2 = '' OR a.resume_id = ?2) AND (?3 = '' OR a.job_id = ?3)";
  const [rows, count] = await db.batch<Record<string, unknown>>([
    db.prepare(`${listSql}${filter} ORDER BY a.created_at DESC LIMIT ?4 OFFSET ?5`).bind(user.id, resume, job, p.limit, p.offset),
    db.prepare(`SELECT COUNT(*) AS n FROM resume_assessments a WHERE a.owner_id = ?1${filter}`).bind(user.id, resume, job),
  ]);
  return json({ items: rows.results, total: count.results[0].n, page: p.page, size: p.limit });
}

export async function read({ db, user, params }: Context): Promise<Response> {
  const row = await getRow(db, params[0], user.id);
  const [recs, latest] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT id, area, priority, title, detail, original, suggestion, learn, method, draft, state FROM improvement_recommendations WHERE assessment_id = ? ORDER BY position').bind(row.id),
    db.prepare('SELECT version FROM job_descriptions WHERE id = ?').bind(row.job_id ?? ''),
  ]);
  const now = latest.results[0]?.version as number | undefined, job = JSON.parse(row.job_json) as Job;
  return json({
    ...progress(row), resumeId: row.resume_id, jobId: row.job_id, jobTitle: row.job_title, jobVersion: row.job_version, run: row.run, mode: row.mode, createdAt: row.created_at, job,
    // The job may have changed since. The report stays as it was, and the page offers a new run.
    outdated: now === undefined ? 'job_deleted' : now !== row.job_version ? 'job_changed' : null,
    report: row.report_json ? { ...JSON.parse(row.report_json), recommendations: recs.results } : null,
  });
}
export async function remove({ db, user, params }: Context): Promise<Response> {
  const gone = await db.prepare('DELETE FROM resume_assessments WHERE id = ? AND owner_id = ?').bind(params[0], user.id).run();
  if (!gone.meta.changes) throw notFound('assessment');
  await audit(db, user.id, 'assessment.delete', 'assessment', params[0]);
  return json({ ok: true });
}
/** Saves the person's own wording next to the suggestion. The resume itself never changes. */
export async function saveDraft({ request, db, user, params }: Context): Promise<Response> {
  const input = await body(request, z.object({ draft: z.string().max(1000).nullable().optional(), state: z.enum(['open', 'done', 'dismissed']).optional() }), 5000);
  const saved = await db.prepare('UPDATE improvement_recommendations SET draft = CASE WHEN ?1 THEN ?2 ELSE draft END, state = COALESCE(?3, state), updated_at = ?4 WHERE id = ?5 AND assessment_id IN (SELECT id FROM resume_assessments WHERE owner_id = ?6)').bind(input.draft === undefined ? 0 : 1, input.draft ?? null, input.state ?? null, now(), params[0], user.id).run();
  if (!saved.meta.changes) throw notFound('suggestion');
  return json({ ok: true });
}
