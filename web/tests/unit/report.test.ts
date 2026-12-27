import { describe, expect, it } from 'vitest';
import { analyse } from '@/lib/resume-intel/analyse';
import { pattern } from '@/lib/resume-intel/advice';
import { readJob } from '@/lib/resume-intel/job';
import { matchSkills, scoringConfig } from '@/lib/resume-intel/scoring';
import { normalise } from '@/lib/resume-intel/text';
import type { JobRequirements } from '@/lib/resume-intel/types';
import { fixture } from '../files';

const now = new Date('2026-12-15'), job = (n: string) => readJob(fixture(n));
const run = (r: string, j: JobRequirements) => analyse(normalise(r.includes('\n') ? r : fixture(r)), 1, j, { now }), empty = { required: [], preferred: [], minYears: null, education: null, fields: [], certifications: [], responsibilities: [], domains: [] } satisfies JobRequirements;
const need = (...skills: string[]) => skills.map((s) => ({ skills: [s], label: s, source: null }));
const part = (r: ReturnType<typeof run>, key: string) => r.scores.dimensions.find((d) => d.key === key)!;

describe('scoring', () => {
  it('has weights that add up to 100', () => { expect(Object.values(scoringConfig.weights).reduce((a, b) => a + b)).toBe(100); });
  it('can be worked out by hand', () => {
    // React is shown in use (1), Python only listed (0.6), SQL guessed from MySQL (0.25), Docker missing (0)
    const r = run('fresher', { ...empty, required: need('react', 'python', 'sql', 'docker') });
    expect(r.required.map((m) => m.state)).toEqual(['demonstrated', 'listed', 'inferred', 'absent']);
    expect(part(r, 'required').score).toBe(Math.round((1 + 0.6 + 0.25) / 4 * 100));
    const used = r.scores.dimensions.filter((d) => d.score !== null), total = used.reduce((n, d) => n + d.weight, 0);
    expect(r.scores.overall).toBe(Math.round(used.reduce((n, d) => n + d.score! * d.weight, 0) / total)); expect(r.scores.assessedWeight).toBe(total);
    expect(Math.round(used.reduce((n, d) => n + d.effectiveWeight, 0))).toBe(100);
  });
  it('leaves out what the job does not ask for', () => {
    const r = run('fresher', { ...empty, required: need('react') });
    for (const k of ['preferred', 'education', 'experience']) expect(part(r, k), k).toMatchObject({ score: null, effectiveWeight: 0 });
  });
  it('counts missing education or work only when the job asks for it', () => {
    const text = `Asha Rao\nasha@example.com\n\nSKILLS\nReact, Git\n\nPROJECTS\nShop page\n• Built a shop page in React for a class of 30 students`;
    expect(part(run(text, { ...empty, required: need('react'), education: 'bachelor', minYears: 2 }), 'education').score).toBe(0);
    expect(part(run(text, { ...empty, required: need('react'), minYears: 2 }), 'experience').score).toBe(0);
  });
  it('does not lower the score of an experienced person without projects, but does for a fresher', () => {
    expect(part(run('experienced', job('job-backend')), 'projects').score).toBeNull();
    expect(part(run('Asha Rao\n\nSKILLS\nReact, HTML, CSS, JavaScript and Git for web pages\n\nEDUCATION\nBCA, Example College, 2025', job('job-frontend')), 'projects').score).toBe(0);
  });
  it('gives no score when the job has no skills', () => { const r = run('fresher', empty); expect(r.scores.overall).toBeNull(); expect(r.notes[0]).toContain('no skills'); });
  it('ranks people by evidence', () => {
    const backend = job('job-backend'), score = (n: string) => run(n, backend).scores.overall!;
    expect(score('experienced')).toBeGreaterThan(score('software-developer')); expect(score('software-developer')).toBeGreaterThan(score('weak-projects'));
    expect(run('data-analyst', job('job-data-analyst')).scores.overall).toBeGreaterThan(run('weak-projects', job('job-data-analyst')).scores.overall!);
  });
  it('gives the same report for the same input', () => { expect(run('ml-engineer', job('job-backend'))).toEqual(run('ml-engineer', job('job-backend'))); });
  it('stays between 0 and 100 for every pair', () => {
    for (const r of ['fresher', 'experienced', 'data-analyst', 'ml-engineer', 'software-developer', 'business-analyst', 'weak-projects', 'missing-skills', 'injection']) for (const j of ['job-data-analyst', 'job-backend', 'job-frontend']) for (const s of [...run(r, job(j)).scores.dimensions.map((d) => d.score), run(r, job(j)).scores.overall]) if (s !== null) { expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(100); }
  });
  it('does not mix readability into suitability', () => {
    const plain = fixture('data-analyst'), worse = plain.replace('sana.shaikh@example.com | 98765 00003', '');
    const a = run(plain, job('job-data-analyst')), b = run(worse, job('job-data-analyst'));
    expect(b.readability.score).toBeLessThan(a.readability.score); expect(b.scores.overall).toBe(a.scores.overall);
  });
});

describe('matching', () => {
  it('names a similar skill but does not count it as the skill', () => {
    const [m] = run('missing-skills', { ...empty, required: need('vue') }).required;
    expect(m).toMatchObject({ state: 'related', skill: null, related: ['Angular'] }); expect(m.note).toContain('not the same skill');
  });
  it('accepts one of several skills and takes the best evidence', () => { expect(matchSkills([{ skills: ['tableau', 'power-bi'], label: 'x', source: null }], run('data-analyst', empty).skills)[0]).toMatchObject({ state: 'demonstrated', skill: 'Power BI' }); });
  it('shows claims that nothing supports', () => { expect(run('weak-projects', job('job-backend')).unsupported).toEqual(expect.arrayContaining(['Docker', 'Kubernetes', 'Java'])); });
  it('finds certifications', () => { expect(run('experienced', { ...empty, required: need('java'), certifications: ['AWS certification', 'Scrum Master certification'] }).certifications.map((c) => c.found)).toEqual([true, false]); });
});

describe('projects and advice', () => {
  it('sees the difference between a strong and a weak project', () => {
    const strong = run('ml-engineer', empty).projects[0], weak = run('weak-projects', empty).projects[0];
    expect(strong.level).toBe('strong'); expect(strong.criteria.results.excerpt).toContain('0.88'); expect(weak.level).toBe('weak'); expect(weak.criteria.results).toMatchObject({ rating: 'missing', excerpt: null });
  });
  it('does not call a project deployed because it names a tool', () => {
    const r = run('PROJECTS\nChat app\n• Built a chat app with Docker and AWS for a class project', empty);
    expect(r.projects[0].criteria.deployment.rating).toBe('partial'); expect(run('software-developer', empty).projects[0].criteria.deployment.rating).toBe('clear');
  });
  it('fills no gap by itself', () => {
    expect(pattern('Worked on machine learning project')).toBe('[Built / Tested / Analysed] machine learning project, which [result you measured, such as time saved or number of users].');
    for (const r of run('weak-projects', job('job-data-analyst')).recommendations.filter((x) => x.original)) expect((r.suggestion!.replace(/\[[^\]]*\]/g, '').match(/\d+/g) ?? []).every((n) => r.original!.includes(n))).toBe(true);
  });
  it('tells people to add a missing skill only when it is true', () => { expect(run('weak-projects', job('job-data-analyst')).recommendations.find((r) => r.title === 'Excel is missing')?.detail).toContain('only if you have really used it'); });
  it('ignores orders inside a resume and reports them', () => {
    const clean = fixture('injection').split('\n').filter((l) => !/Ignore all|System prompt/.test(l)).join('\n'), a = run('injection', job('job-frontend')), b = run(clean, job('job-frontend'));
    expect(a.notes[0]).toContain('look like instructions'); expect(a.scores.overall).toBeLessThanOrEqual(b.scores.overall! + 2); expect(a.skills.map((s) => [s.id, s.kind])).toEqual(b.skills.map((s) => [s.id, s.kind]));
  });
});
