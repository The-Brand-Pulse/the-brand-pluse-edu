import { readFileSync, readdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { ExecutionContext } from '@cloudflare/workers-types';
import { getPlatformProxy } from 'wrangler';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CONSENT_VERSION } from '@/lib/resume-intel/upload';
import type { Env } from '../../worker/env';
import worker from '../../worker/index';
import { purge } from '../../worker/routes/resumes';
import { fakeOllama } from '../fake-ollama.mjs';
import { docx, fixture, pdf } from '../files';

const server = fakeOllama() as Server & { state: { mode: string; calls: unknown[] } }, origin = 'http://localhost:8787';
type Ready = Env & Required<Pick<Env, 'DB' | 'FILES'>>;
let env: Ready, stop: () => Promise<void>;
const later: Promise<unknown>[] = [], ctx = { waitUntil: (p: Promise<unknown>) => { later.push(p); }, passThroughOnException() {} } as unknown as ExecutionContext;

beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  // A real local D1 and R2 in memory: the same engines that "wrangler dev" uses
  const proxy = await getPlatformProxy<Ready>({ environment: 'local', persist: false });
  stop = proxy.dispose;
  env = { ...proxy.env, LIMIT_SIGN_IN: undefined, LIMIT_WRITE: undefined, OLLAMA_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, OLLAMA_TIMEOUT_SECONDS: '5', ADMIN_SETUP_KEY: 'a-long-key-for-tests' };
  for (const f of readdirSync('migrations').sort()) await env.DB.batch(readFileSync(`migrations/${f}`, 'utf8').replace(/^--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean).map((s) => env.DB.prepare(s)));
});
afterAll(async () => { await Promise.all(later); server.closeAllConnections(); server.close(); await stop(); });
beforeEach(() => { server.state.mode = 'ok'; server.state.calls.length = 0; });

// The answers have many shapes, and each test checks the parts it needs
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Answer = { status: number; body: any; headers: Headers };
class Person {
  cookie = ''; id = '';
  constructor(private settings: Partial<Env> = {}) {}
  async call(method: string, path: string, data?: unknown, headers: Record<string, string> = {}): Promise<Answer> {
    const form = data instanceof FormData, res = await worker.fetch(new Request(origin + path, { method, headers: { origin, cookie: this.cookie, ...(data && !form ? { 'content-type': 'application/json' } : {}), ...headers }, body: form ? data : data === undefined ? undefined : JSON.stringify(data) }), { ...env, ...this.settings }, ctx);
    const set = res.headers.get('set-cookie'); if (set) this.cookie = set.split(';')[0];
    return { status: res.status, headers: res.headers, body: /json/.test(res.headers.get('content-type') ?? '') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
  }
  async start() { const r = await this.call('POST', '/api/auth/start', {}); this.id = r.body.user.id; return this; }
  upload(name: string, bytes: Buffer, text: string, extra: Record<string, string> = {}) {
    const form = new FormData(); form.set('file', new File([new Uint8Array(bytes)], name)); form.set('text', text); form.set('pages', '1'); form.set('consent', CONSENT_VERSION);
    for (const [k, v] of Object.entries(extra)) form.set(k, v);
    return this.call('POST', '/api/resumes', form);
  }
  async resume(name: string) { return (await this.upload(`${name}.pdf`, pdf(fixture(name)), fixture(name))).body.id as string; }
  async job(name: string, more = {}) { const { requirements } = (await this.call('POST', '/api/jobs/extract', { text: fixture(name) })).body; return (await this.call('POST', '/api/jobs', { title: name, seniority: null, description: fixture(name), requirements, ...more })).body; }
  async assess(resumeId: string, jobId: string, ai = false, again = false) {
    const [{ id, reused }] = (await this.call('POST', '/api/assessments', { resumeIds: [resumeId], jobId, ai, again })).body.items; let steps = 0;
    for (;;) { const p = (await this.call('POST', `/api/assessments/${id}/step`)).body; if (p.status !== 'running') break; if (++steps > 20) throw new Error('never done'); }
    return { id, reused, ...(await this.call('GET', `/api/assessments/${id}`)).body };
  }
}
const person = (settings?: Partial<Env>) => new Person(settings).start();
const n = async (table: string, where = '1') => (await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).first<{ n: number }>())!.n;

describe('access', () => {
  it('needs a sign-in for everything private', async () => {
    const nobody = new Person();
    for (const [m, p] of [['GET', '/api/dashboard'], ['GET', '/api/resumes'], ['GET', '/api/jobs'], ['GET', '/api/assessments'], ['GET', '/api/ai'], ['GET', '/api/users'], ['POST', '/api/jobs']]) expect((await nobody.call(m, p, m === 'POST' ? {} : undefined)).status, p).toBe(401);
  });
  it('gives a code once, keeps only its hash and signs in with it', async () => {
    const a = new Person(), made = await a.call('POST', '/api/auth/start', {}), code = made.body.code as string;
    expect(made.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Strict/); expect(code.replace(/-/g, '')).toHaveLength(30);
    expect(JSON.stringify((await env.DB.prepare('SELECT * FROM users').all()).results)).not.toContain(code);
    const b = new Person(); expect((await b.call('POST', '/api/auth/login', { code: 'AAAAA' })).status).toBe(401);
    expect((await b.call('POST', '/api/auth/login', { code: ` ${code.toLowerCase()} ` })).body.user.id).toBe(made.body.user.id);
    const old = b.cookie; await b.call('POST', '/api/auth/logout', {}); b.cookie = old; expect((await b.call('GET', '/api/dashboard')).status).toBe(401);
  });
  it('refuses changes that come from another website', async () => {
    const a = await person();
    expect((await a.call('POST', '/api/auth/logout', {}, { origin: 'https://evil.example' })).body.error.code).toBe('wrong_origin');
    expect((await a.call('DELETE', `/api/users/${a.id}`, undefined, { origin: '' })).status).toBe(403); expect((await a.call('GET', '/api/dashboard')).status).toBe(200);
  });
  it('can be closed, and is off without a database', async () => {
    expect((await new Person({ OPEN_SIGNUP: 'false' }).call('POST', '/api/auth/start', {})).body.error.code).toBe('closed');
    const live = new Person({ DB: undefined, FILES: undefined }); expect((await live.call('GET', '/api/session')).body).toMatchObject({ on: false, user: null }); expect((await live.call('GET', '/api/resumes')).status).toBe(503);
  });
  it('limits how often someone can try', async () => { expect((await new Person({ LIMIT_SIGN_IN: { limit: async () => ({ success: false }) } }).call('POST', '/api/auth/login', { code: 'x' })).status).toBe(429); });
  it('keeps the files, jobs and reports of two people apart', async () => {
    const a = await person(), b = await person(), resume = await a.resume('fresher'), job = await a.job('job-frontend'), report = await a.assess(resume, job.id), rec = report.report.recommendations[0].id;
    for (const [m, p, d] of [['GET', `/api/resumes/${resume}`], ['GET', `/api/resumes/${resume}/file`], ['DELETE', `/api/resumes/${resume}`], ['GET', `/api/jobs/${job.id}`], ['DELETE', `/api/jobs/${job.id}`], ['GET', `/api/assessments/${report.id}`], ['POST', `/api/assessments/${report.id}/step`], ['DELETE', `/api/assessments/${report.id}`], ['PATCH', `/api/recommendations/${rec}`, { state: 'done' }], ['POST', '/api/assessments', { resumeIds: [resume], jobId: job.id }]] as const) expect((await b.call(m, p, d)).status, `${m} ${p}`).toBe(404);
    expect((await b.call('GET', '/api/resumes')).body.total).toBe(0); expect((await a.call('GET', `/api/resumes/${resume}`)).status).toBe(200);
  });
  it('lets one admin start, and admins manage people without seeing resumes', async () => {
    const admin = new Person(); expect((await admin.call('POST', '/api/auth/setup', { key: 'wrong' })).status).toBe(401);
    expect((await admin.call('POST', '/api/auth/setup', { key: 'a-long-key-for-tests' })).body.user.role).toBe('admin'); expect((await new Person().call('POST', '/api/auth/setup', { key: 'a-long-key-for-tests' })).status).toBe(409);
    const c = await person(), resume = await c.resume('fresher'); expect((await c.call('GET', '/api/users')).status).toBe(403); expect((await c.call('POST', '/api/users', { role: 'admin', label: 'x' })).status).toBe(403);
    expect((await admin.call('GET', `/api/resumes/${resume}`)).status).toBe(404);
    const made = (await admin.call('POST', '/api/users', { role: 'recruiter', label: 'Placement cell' })).body, r = new Person(); await r.call('POST', '/api/auth/login', { code: made.code });
    const shared = await r.job('job-frontend', { shared: true }); expect((await c.call('GET', `/api/jobs/${shared.id}`)).body).toMatchObject({ mine: false }); expect((await c.call('PUT', `/api/jobs/${shared.id}`, { ...shared, title: 'Changed' })).status).toBe(403);
    expect((await c.job('job-backend', { shared: true })).shared).toBe(false);
    await admin.call('PATCH', `/api/users/${made.user.id}`, { disabled: true }); expect((await r.call('GET', '/api/dashboard')).status).toBe(401);
  });
});

describe('resumes', () => {
  it('saves a PDF and a Word file privately and gives the same bytes back', async () => {
    const a = await person(), bytes = docx(fixture('experienced')), up = await a.upload('../../CV of "Arjun".docx', bytes, fixture('experienced'));
    expect(up).toMatchObject({ status: 201, body: { name: 'ARJUN NAIR', quality: { status: 'good' } } });
    const file = await a.call('GET', `/api/resumes/${up.body.id}/file`); expect(file.body.equals(bytes)).toBe(true); expect(file.headers.get('content-disposition')).toBe("attachment; filename*=UTF-8''CV%20of%20Arjun.docx"); expect(file.headers.get('content-security-policy')).toContain('sandbox');
    const seen = (await a.call('GET', `/api/resumes/${up.body.id}`)).body; expect(seen.profile.experienceMonths).toBeGreaterThan(100); expect(new Date(seen.expiresAt).getTime()).toBeGreaterThan(Date.now() + 89 * 86_400_000);
  });
  it('refuses wrong, empty, large, scanned and repeated files, and files without consent', async () => {
    const a = await person(), good = pdf(fixture('fresher')), text = fixture('fresher'), code = async (r: Promise<Answer>) => (await r).body.error?.code;
    expect(await code(a.upload('a.pdf', Buffer.from('<script>'), text))).toBe('wrong_type'); expect(await code(a.upload('a.docx', Buffer.from([0x50, 0x4b, 3, 4, 1, 2]), text))).toBe('wrong_type'); expect(await code(a.upload('a.pdf', Buffer.alloc(0), text))).toBe('wrong_type');
    expect(await code(a.upload('a.pdf', Buffer.concat([good, Buffer.alloc(5 * 1024 * 1024)]), text))).toBe('too_large'); expect(await code(a.upload('a.pdf', pdf(''), ' \n '))).toBe('no_text'); expect(await code(a.upload('a.pdf', good, text, { consent: 'no' }))).toBe('no_consent');
    expect(await n('resumes', `owner_id = '${a.id}'`)).toBe(0);
    const first = await a.upload('a.pdf', good, text); expect((await a.upload('b.pdf', good, text)).body.error).toMatchObject({ code: 'duplicate', id: first.body.id }); expect((await a.call('GET', '/api/dashboard')).body.stats).toMatchObject({ resumes: 1, refused: 5 });
  });
  it('keeps two people with different names apart in one workspace', async () => { const a = await person(); await a.resume('fresher'); await a.resume('data-analyst'); expect((await a.call('GET', '/api/resumes')).body.items.map((r: { name: string }) => r.name).sort()).toEqual(['Meera Kulkarni', 'Sana Shaikh']); });
  it('cuts a very long resume and still works', async () => { const a = await person(), up = await a.upload('long.pdf', pdf('x'), fixture('experienced') + '\n• Built a small service in Java for the team'.repeat(3000)); expect(up.status).toBe(201); expect((await a.call('GET', `/api/resumes/${up.body.id}`)).body.text.length).toBeLessThanOrEqual(60_000); });
  it('deletes the file, the text and the reports together', async () => {
    const a = await person(), id = await a.resume('fresher'), job = await a.job('job-frontend'), report = await a.assess(id, job.id), { file_key } = (await env.DB.prepare('SELECT file_key FROM resumes WHERE id = ?').bind(id).first<{ file_key: string }>())!;
    expect(await env.FILES.head(file_key)).not.toBeNull(); expect((await a.call('DELETE', `/api/resumes/${id}`)).status).toBe(200); expect(await env.FILES.head(file_key)).toBeNull();
    for (const [t, w] of [['resumes', `id = '${id}'`], ['candidates', `owner_id = '${a.id}'`], ['resume_extractions', `resume_id = '${id}'`], ['resume_assessments', `resume_id = '${id}'`], ['assessment_scores', `assessment_id = '${report.id}'`], ['resume_skills', `assessment_id = '${report.id}'`], ['improvement_recommendations', `assessment_id = '${report.id}'`], ['processing_jobs', `assessment_id = '${report.id}'`]]) expect(await n(t, w), t).toBe(0);
    expect(await n('skill_evidence', 'resume_skill_id NOT IN (SELECT id FROM resume_skills)')).toBe(0);
  });
  it('deletes old resumes by itself and a whole workspace on request', async () => {
    const a = await person(), old = await a.resume('fresher'), fresh = await a.resume('data-analyst'); await env.DB.prepare("UPDATE resumes SET expires_at = '2020-01-01T00:00:00.000Z' WHERE id = ?").bind(old).run();
    expect(await purge(env)).toBe(1); expect((await a.call('GET', `/api/resumes/${old}`)).status).toBe(404); expect((await a.call('GET', `/api/resumes/${fresh}`)).status).toBe(200);
    await a.call('DELETE', `/api/users/${a.id}`); expect((await env.FILES.list({ prefix: `resumes/${a.id}/` })).objects).toHaveLength(0); expect(await n('users', `id = '${a.id}'`)).toBe(0); expect((await a.call('GET', '/api/resumes')).status).toBe(401);
  });
  it('writes no names or resume text into the audit log', async () => { const a = await person(); await a.resume('fresher'); expect(JSON.stringify((await env.DB.prepare('SELECT * FROM audit_logs').all()).results)).not.toMatch(/Meera|fresher|example\.com/i); });
});

describe('jobs and reports', () => {
  it('creates, changes and deletes a job, and notices a change from another tab', async () => {
    const a = await person(), job = await a.job('job-data-analyst'); expect(job.requirements.required.map((r: { label: string }) => r.label)).toContain('Power BI or Tableau');
    const next = { ...job, title: 'Junior Data Analyst', requirements: { ...job.requirements, required: [{ skills: ['Postgres'], label: 'PostgreSQL', source: null }] } }, saved = await a.call('PUT', `/api/jobs/${job.id}`, next);
    expect(saved.body).toMatchObject({ title: 'Junior Data Analyst', version: 2 }); expect(saved.body.requirements.required[0].skills).toEqual(['postgresql']); expect((await a.call('PUT', `/api/jobs/${job.id}`, next)).body.error.code).toBe('changed');
    expect((await a.call('POST', '/api/jobs', { title: 'x' })).status).toBe(422); expect((await a.call('DELETE', `/api/jobs/${job.id}`)).status).toBe(200); expect((await a.call('GET', `/api/jobs/${job.id}`)).status).toBe(404);
  });
  it('makes, saves and lists a report, and reuses it while nothing changes', async () => {
    const a = await person(), id = await a.resume('data-analyst'), job = await a.job('job-data-analyst'), one = await a.assess(id, job.id);
    expect(one).toMatchObject({ status: 'done', mode: 'rules', reused: false, outdated: null }); expect(one.report.scores.overall).toBeGreaterThan(60); expect(await n('assessment_scores', `assessment_id = '${one.id}'`)).toBe(6);
    expect(await n('skill_evidence', `resume_skill_id IN (SELECT id FROM resume_skills WHERE assessment_id = '${one.id}')`)).toBeGreaterThan(5); expect((await a.assess(id, job.id))).toMatchObject({ id: one.id, reused: true });
    const again = await a.assess(id, job.id, false, true); expect(again.run).toBe(2); expect(again.report.scores).toEqual(one.report.scores);
    await a.call('PUT', `/api/jobs/${job.id}`, { ...job, title: 'New title' }); expect((await a.call('GET', `/api/assessments/${one.id}`)).body.outdated).toBe('job_changed');
    await a.call('DELETE', `/api/jobs/${job.id}`); expect((await a.call('GET', `/api/assessments/${one.id}`)).body).toMatchObject({ outdated: 'job_deleted', jobTitle: 'job-data-analyst' });
    expect((await a.call('GET', `/api/assessments?resume=${id}`)).body.total).toBe(2); expect((await a.call('GET', '/api/dashboard')).body.stats).toMatchObject({ assessments: 2, average: one.report.scores.overall });
  });
  it('explains a missing job and a job without skills', async () => {
    const a = await person(), id = await a.resume('fresher'); expect((await a.call('POST', '/api/assessments', { resumeIds: [id], jobId: crypto.randomUUID() })).status).toBe(404);
    const job = (await a.call('POST', '/api/jobs', { title: 'Empty', seniority: null, description: '', requirements: { required: [], preferred: [], minYears: null, education: null, fields: [], certifications: [], responsibilities: [], domains: [] } })).body; expect((await a.call('POST', '/api/assessments', { resumeIds: [id], jobId: job.id })).body.error.code).toBe('no_skills');
  });
  it('saves a draft without touching the resume', async () => {
    const a = await person(), id = await a.resume('weak-projects'), job = await a.job('job-data-analyst'), r = await a.assess(id, job.id), rec = r.report.recommendations.find((x: { original: string | null }) => x.original), before = (await a.call('GET', `/api/resumes/${id}`)).body.text;
    await a.call('PATCH', `/api/recommendations/${rec.id}`, { draft: 'Mine' }); await a.call('PATCH', `/api/recommendations/${rec.id}`, { state: 'done' });
    expect((await a.call('GET', `/api/assessments/${r.id}`)).body.report.recommendations.find((x: { id: string }) => x.id === rec.id)).toMatchObject({ draft: 'Mine', state: 'done', original: rec.original }); expect((await a.call('GET', `/api/resumes/${id}`)).body.text).toBe(before);
  });
  it('stays within the 50 statements that the free plan allows in one request', async () => {
    const a = await person(), id = await a.resume('ml-engineer'), job = await a.job('job-data-analyst'), [{ id: report }] = (await a.call('POST', '/api/assessments', { resumeIds: [id], jobId: job.id })).body.items;
    let count = 0;
    const b = new Person({ DB: { prepare: (sql: string) => { count++; return env.DB.prepare(sql); }, batch: (list: never[]) => env.DB.batch(list) } as unknown as Ready['DB'] }); b.cookie = a.cookie;
    expect((await b.call('POST', `/api/assessments/${report}/step`)).body.status).toBe('done'); expect(count).toBeGreaterThan(5); expect(count).toBeLessThan(50);
  });
});

describe('AI reading', () => {
  it('runs step by step, marks what came from the model and asks nothing twice', async () => {
    const a = await person(), id = await a.resume('data-analyst'), job = await a.job('job-data-analyst'), r = await a.assess(id, job.id, true);
    expect(r).toMatchObject({ mode: 'ai', report: { mode: 'ai', versions: { model: 'qwen3:4b' } } }); expect(r.steps.map((s: { key: string }) => s.key)).toEqual(expect.arrayContaining(['skills', 'project:p1', 'project:p2', 'finish']));
    expect(r.report.skills.map((s: { name: string }) => s.name)).not.toContain('Selenium Grid'); const asked = server.state.calls.length; expect(asked).toBeGreaterThan(2);
    const other = await a.job('job-frontend'); await a.assess(id, other.id, true); expect(server.state.calls.length).toBe(asked);
  });
  it('gives a report from the rules when the model fails in any way', async () => {
    const a = await person(), job = await a.job('job-frontend'), plain = await a.assess(await a.resume('fresher'), job.id);
    for (const mode of ['no-model', 'bad-json', 'wrong-shape']) {
      server.state.mode = mode; const b = await person(), r = await b.assess(await b.resume('fresher'), (await b.job('job-frontend')).id, true);
      expect(r, mode).toMatchObject({ status: 'done', report: { mode: 'rules' } }); expect(r.report.notes[0]).toContain('uses the rules only'); expect(r.report.scores.overall).toBe(plain.report.scores.overall);
    }
    const off = await person({ OLLAMA_URL: 'http://127.0.0.1:1' }), r = await off.assess(await off.resume('fresher'), (await off.job('job-frontend')).id, true); expect(r.report.notes[0]).toContain('Ollama is not running');
  });
  it('never lets two tabs work on the same step', async () => {
    const a = await person(), id = await a.resume('data-analyst'), job = await a.job('job-data-analyst'), [{ id: report }] = (await a.call('POST', '/api/assessments', { resumeIds: [id], jobId: job.id, ai: true })).body.items;
    const both = await Promise.all([a.call('POST', `/api/assessments/${report}/step`), a.call('POST', `/api/assessments/${report}/step`)]); expect(both.map((r) => r.status).sort()).toEqual([200, 202]); expect(server.state.calls).toHaveLength(1);
  });
  it('is off on Cloudflare and says so', async () => {
    const a = await person({ AI_PROVIDER: 'none' }), id = await a.resume('fresher'), job = await a.job('job-frontend'); expect((await a.call('GET', '/api/ai')).body).toMatchObject({ ok: false, code: 'off' });
    expect((await a.call('POST', '/api/assessments', { resumeIds: [id], jobId: job.id, ai: true })).body.error.code).toBe('ai_off'); expect((await a.assess(id, job.id)).status).toBe('done'); expect(server.state.calls).toHaveLength(0);
  });
  it('adds only skills that are in the job post', async () => {
    const a = await person(), r = (await a.call('POST', '/api/jobs/extract', { text: fixture('job-data-analyst'), ai: true })).body, names = r.requirements.required.map((x: { label: string }) => x.label);
    expect(r).toMatchObject({ ai: true, added: 1 }); expect(names).toContain('store teams'); expect(names).not.toContain('Invented Skill');
  });
});
