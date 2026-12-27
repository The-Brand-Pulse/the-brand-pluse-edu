import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { analyse } from '@/lib/resume-intel/analyse';
import { extractProfile } from '@/lib/resume-intel/extract';
import { readJob } from '@/lib/resume-intel/job';
import { ollama } from '@/lib/resume-intel/llm/ollama';
import type { AiLog } from '@/lib/resume-intel/llm/provider';
import { aiSteps, runStep, type StoredFindings } from '@/lib/resume-intel/llm/run';
import { scoringConfig } from '@/lib/resume-intel/scoring';
import { toSkillId } from '@/lib/resume-intel/taxonomy';
import { contains, normalise } from '@/lib/resume-intel/text';
import { RULES_VERSION, type JobRequirements } from '@/lib/resume-intel/types';

/** Run with "npm run evaluate". Set EVALUATE_AI=off to measure only the rules, which takes a second. */
type Gold = { resumes: { id: string; text: string; skills: Record<string, 'D' | 'E' | 'U'>; projects: number; job: Record<string, string> }[]; posts: { id: string; text: string; required: string[]; preferred: string[] }[] };
const gold = JSON.parse(readFileSync('evaluation/gold.json', 'utf8')) as Gold, now = new Date('2026-12-15'), kinds = { D: 'DEMONSTRATED', E: 'EXPLICIT', U: 'UNVERIFIED' };
const empty: JobRequirements = { required: [], preferred: [], minYears: null, education: null, fields: [], certifications: [], responsibilities: [], domains: [] };
const id = (name: string) => toSkillId(name.replace(/^custom:/, '')), share = (a: number, b: number) => (b ? Math.round(a / b * 1000) / 10 : null);

function tally() {
  const t = { hit: 0, extra: [] as string[], missed: [] as string[], kindRight: 0, matchRight: 0, matchAll: 0, projectsRight: 0 };
  return { t, summary: () => ({ precision: share(t.hit, t.hit + t.extra.length), recall: share(t.hit, t.hit + t.missed.length), evidenceKindRight: share(t.kindRight, t.hit), requirementStateRight: share(t.matchRight, t.matchAll), projectCountRight: `${t.projectsRight} of ${gold.resumes.length}`, extra: t.extra, missed: t.missed }) };
}
function add(t: ReturnType<typeof tally>['t'], g: Gold['resumes'][number], ai: StoredFindings | null) {
  const job = { ...empty, required: Object.keys(g.job).map((s) => ({ skills: [s], label: s, source: null })) }, r = analyse(normalise(g.text), 1, job, { now, ai }), want = new Map(Object.entries(g.skills).map(([k, v]) => [id(k), v]));
  const found = new Map(r.skills.filter((s) => s.kind !== 'INFERRED' && s.category !== 'Domain-specific knowledge').map((s) => [s.id, s.kind]));
  for (const [k, kind] of found) { const w = want.get(k); if (!w) t.extra.push(`${g.id}: ${k}`); else { t.hit++; if (kinds[w] === kind) t.kindRight++; } }
  for (const k of want.keys()) if (!found.has(k)) t.missed.push(`${g.id}: ${k}`);
  for (const m of r.required) { t.matchAll++; if (m.state === g.job[m.requirement.label]) t.matchRight++; }
  if (r.projects.length === g.projects) t.projectsRight++;
  return r;
}

it('measures the rules, and the rules with the model', async () => {
  const rules = tally(); for (const g of gold.resumes) add(rules.t, g, null);
  const posts = (more: (text: string) => Promise<{ required: string[]; preferred: string[] }>) => Promise.all(gold.posts.map(async (p) => { const j = readJob(p.text), said = await more(p.text), got = { required: new Set(j.required.flatMap((r) => r.skills)), preferred: new Set(j.preferred.flatMap((r) => r.skills)) }; for (const k of ['required', 'preferred'] as const) for (const n of said[k]) if (contains(p.text, n) && !got.required.has(id(n)) && !got.preferred.has(id(n))) got[k].add(id(n)); return { id: p.id, right: p.required.filter((x) => got.required.has(id(x))).length + p.preferred.filter((x) => got.preferred.has(id(x))).length, wanted: p.required.length + p.preferred.length, extra: [...got.required, ...got.preferred].filter((x) => ![...p.required, ...p.preferred].map(id).includes(x)) }; }));
  const result: Record<string, unknown> = { date: new Date().toISOString().slice(0, 10), versions: { rules: RULES_VERSION, scoring: scoringConfig.version }, resumes: gold.resumes.length, labelledSkills: gold.resumes.reduce((n, g) => n + Object.keys(g.skills).length, 0), rulesOnly: { ...rules.summary(), jobPosts: await posts(async () => ({ required: [], preferred: [] })) } };

  const logs: AiLog[] = [], ai = ollama({ url: process.env.OLLAMA_URL, model: process.env.OLLAMA_MODEL, timeoutMs: 600_000, log: (l) => { logs.push(l); console.log(`${l.task}: ${l.outcome}, ${(l.ms / 1000).toFixed(1)} s, ${l.attempts} tries`); } });
  const health = process.env.EVALUATE_AI === 'off' ? null : await ai.healthCheck();
  if (!health?.ok) console.log(`The model was not measured: ${health?.message ?? 'switched off'}`);
  else {
    const both = tally(); let offered = 0, kept = 0, same = 0, points = 0;
    for (const g of gold.resumes) {
      const text = normalise(g.text), profile = extractProfile(text, now); let f: StoredFindings = { model: ai.model, prompts: ai.prompts };
      for (const s of aiSteps(profile)) { try { f = await runStep(ai, s, text, profile, f); } catch { /* the log has it */ } }
      const r = add(both.t, g, f); offered += f.bullets?.length ?? 0; kept += r.recommendations.filter((x) => x.method === 'ai').length;
      // Consistency: ask about the first project again and compare the ratings
      const p = profile.projects[0], before = p && f.projects?.[p.id]; if (before) { const again = (await runStep(ai, `project:${p.id}`, text, profile, { model: '', prompts: '' })).projects![p.id]; for (const k of Object.keys(before) as (keyof typeof before)[]) { points++; if (before[k]!.rating === again[k]?.rating) same++; } }
    }
    const jobs: Awaited<ReturnType<typeof posts>> = await posts(async (t) => ai.analyzeJobDescription(t)), ok = logs.filter((l) => l.outcome === 'ok'), ms = (task: string) => { const all = ok.filter((l) => l.task === task).map((l) => l.ms).sort((a, b) => a - b); return all.length ? Math.round(all[Math.floor(all.length / 2)] / 100) / 10 : null; };
    result.versions = { ...(result.versions as object), model: ai.model, prompts: ai.prompts };
    result.rulesAndModel = { ...both.summary(), jobPosts: jobs, validAnswers: share(ok.length, logs.length), answersThatNeededASecondTry: logs.filter((l) => l.attempts > 1).length, calls: logs.length, sameRatingWhenAskedAgain: share(same, points), rewrittenLines: { offered, passedTheFactCheck: kept }, medianSeconds: { skills: ms('skills'), project: ms('project'), bullets: ms('bullets'), job: ms('job') } };
  }
  mkdirSync('evaluation/results', { recursive: true });
  const file = `evaluation/results/${health?.ok ? 'with-model' : 'rules-only'}.json`; writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2)); console.log(`Saved in ${file}`);
  expect(rules.t.hit).toBeGreaterThan(0);
});
