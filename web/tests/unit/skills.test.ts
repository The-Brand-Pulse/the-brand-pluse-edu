import { describe, expect, it } from 'vitest';
import { extractProfile } from '@/lib/resume-intel/extract';
import { findSkills } from '@/lib/resume-intel/evidence';
import { getSkill, mentions, relatedTo, skills, toSkillId } from '@/lib/resume-intel/taxonomy';
import { normalise } from '@/lib/resume-intel/text';
import { fixture } from '../files';

const ids = (t: string) => mentions(t).map((m) => m.id);
const find = (t: string, extra: string[] = []) => { const text = normalise(t); return new Map(findSkills(text, extractProfile(text, new Date('2026-12-01')), extra).map((s) => [s.id, s])); };

describe('skill names', () => {
  it('turns other spellings into one skill', () => {
    for (const [a, id] of [['JS', 'javascript'], ['Postgres', 'postgresql'], ['sklearn', 'scikit-learn'], ['k8s', 'kubernetes'], ['ReactJS', 'react'], ['node js', 'nodejs'], ['AWS', 'aws'], ['Machine Learning', 'machine-learning'], ['Android', 'android'], ['iOS', 'ios']]) expect(toSkillId(a), a).toBe(id);
    expect(getSkill('postgresql')?.category).toBe('databases');
    expect(getSkill('tensorflow')?.category).toBe('ai');
  });
  it('keeps skills that look alike apart', () => {
    expect(ids('Java and JavaScript')).toEqual(['java', 'javascript']);
    expect(ids('C, C++, C#')).toEqual(['c', 'cpp', 'csharp']);
    expect(ids('React Native app')).toEqual(['react-native']);
    expect(ids('SQL Server and MySQL')).toEqual(['sql-server', 'mysql']);
  });
  it('does not read ordinary words as skills', () => {
    expect(ids('I excel at teamwork and react quickly. We express ideas. Go to market. R&D team in spring.')).toEqual([]);
  });
  it('has no two skills with the same id or spelling, and every learn page exists', async () => {
    expect(new Set(skills.map((s) => s.id)).size).toBe(skills.length);
    const owner = new Map<string, string>();
    for (const s of skills) for (const x of s.spellings) { const k = x.toLowerCase().replace(/[\s-]+/g, ' '); expect(owner.get(k) ?? s.id, x).toBe(s.id); owner.set(k, s.id); }
    const { readdirSync, readFileSync } = await import('node:fs');
    const pages = new Set(readdirSync('content/skills').flatMap((f) => [...readFileSync(`content/skills/${f}`, 'utf8').matchAll(/^## ([a-z0-9-]+) \|/gm)].map((m) => m[1])));
    expect(skills.filter((s) => s.learn && !pages.has(s.learn)).map((s) => `${s.id}: ${s.learn}`)).toEqual([]);
  });
  it('names similar skills without treating them as the same', () => { expect(relatedTo('react')).toContain('angular'); expect(relatedTo('react')).not.toContain('react'); });
});

describe('evidence', () => {
  it('separates a skill in use from a skill in a list', () => {
    const s = find(fixture('fresher'));
    expect(s.get('react')?.kind).toBe('DEMONSTRATED');
    expect(s.get('react')?.usedIn[0]).toEqual({ type: 'project', title: 'Library Seat Booking' });
    expect(s.get('react')?.excerpts[0].excerpt).toContain('Built a web app with React and Flask');
    expect(s.get('python')?.kind).toBe('EXPLICIT');
  });
  it('marks a guess as a guess and shows what led to it', () => {
    const s = find(fixture('software-developer')).get('javascript');
    expect(s).toMatchObject({ kind: 'INFERRED', confidence: 'low', usedIn: [] });
    expect(s?.explanation).toContain('only a guess');
  });
  it('does not count learning as knowing', () => {
    const s = find(fixture('missing-skills'));
    expect(s.get('react')?.kind).toBe('UNVERIFIED'); expect(s.get('sql')?.kind).toBe('UNVERIFIED');
    expect(find('SKILLS\nMachine Learning, Deep Learning').get('machine-learning')?.kind).toBe('EXPLICIT');
    expect(find('SKILLS\nSQL, currently learning Docker').get('sql')?.kind).toBe('EXPLICIT');
  });
  it('finds a skill that is not in our list word for word', () => {
    expect(find('SKILLS\nSolidWorks, Excel', ['custom:solidworks']).get('custom:solidworks')?.kind).toBe('EXPLICIT');
    expect(find('SKILLS\nExcel', ['custom:solidworks']).has('custom:solidworks')).toBe(false);
  });
  it('copies every excerpt from the resume', () => {
    for (const name of ['fresher', 'experienced', 'ml-engineer', 'business-analyst']) { const text = normalise(fixture(name)), lines = text.split('\n'); for (const s of find(text).values()) for (const e of s.excerpts) expect(lines[e.line - 1], `${name}: ${s.name}`).toContain(e.excerpt.replace(/…$/, '').slice(0, 60)); }
  });
});
