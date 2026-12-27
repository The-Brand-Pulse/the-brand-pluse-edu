import { isWeak } from '../advice';
import { quantified } from '../projects';
import type { AiFindings } from '../merge';
import { mentions } from '../taxonomy';
import { contains } from '../text';
import type { Profile, Recommendation } from '../types';
import { isOrder } from './prompts';
import type { LLMProvider, NumberedLine } from './provider';

export type StoredFindings = AiFindings & { details?: { name: string | null; summary: string | null } };
export const MAX_PROJECTS = 4;

/** Small steps, so that one slow answer never holds up or loses the others. */
export function aiSteps(profile: Profile): string[] {
  return [...(profile.name.value ? [] : ['details']), 'skills', ...profile.projects.slice(0, MAX_PROJECTS).map((p) => `project:${p.id}`), ...(weakLines(profile).length ? ['bullets'] : [])];
}
export const stepDone = (f: StoredFindings, step: string) => (step === 'details' ? f.details !== undefined : step === 'skills' ? f.skills !== undefined : step === 'bullets' ? f.bullets !== undefined : f.projects?.[step.slice(8)] !== undefined);

const weakLines = (profile: Profile) => [...profile.projects, ...profile.experience].flatMap((e) => (e.lines.length > 1 ? e.lines.slice(1) : e.lines).filter((l) => l.text.split(/\s+/).length >= 3 && !isOrder(l.text) && (isWeak(l.text) || l.bullet && l.text.split(/\s+/).length < 9 && !quantified(l.text))).map((l) => ({ n: l.n, text: l.text, from: e.title }))).slice(0, 6);

export async function runStep(ai: LLMProvider, step: string, text: string, profile: Profile, before: StoredFindings): Promise<StoredFindings> {
  const lines: NumberedLine[] = text.split('\n').map((t, i) => ({ n: i + 1, text: t }));
  if (step === 'details') {
    const d = await ai.analyzeResume(lines), real = (v: string | null) => (v && contains(text, v) ? v : null);
    return { ...before, details: { name: real(d.name), summary: real(d.summary) } };
  }
  if (step === 'skills') {
    // Contact details are not needed to find skills, so the model does not get them
    const useful = lines.filter((l) => !/@|\+?\d[\d\s-]{8,}\d|linkedin\.com|github\.com/i.test(l.text) && l.n !== profile.name.source?.line);
    return { ...before, skills: await ai.extractSkills(useful) };
  }
  if (step === 'bullets') return { ...before, bullets: await ai.generateRecommendations(weakLines(profile)) };
  const project = profile.projects.find((p) => `project:${p.id}` === step);
  return project ? { ...before, projects: { ...before.projects, [project.id]: await ai.evaluateProjects(project.title, project.lines.map((l) => ({ n: l.n, text: l.text }))) } } : before;
}

const numbers = (t: string) => t.replace(/\[[^\]]*\]/g, '').match(/\d+(?:[.,]\d+)*/g) ?? [];
/** Words that claim a result or a scale. If the person did not write them, the model made them up. */
const claims = /\b(?:improv\w+|increas\w+|reduc\w+|boost\w*|sav(?:ed|ing)|faster|accura\w+|scal\w+|robust|high-quality|significant\w*|success\w*|efficien\w+|optimi[sz]\w+|enhanc\w+|led|leading|team|award\w*|production|deployed|users|customers|clients)\b/gi;
/** A rewritten line is used only when every tool, number and claim in it is already in the original line. */
export function safeRewrite(original: string, improved: string): boolean {
  const plain = improved.replace(/\[[^\]]*\]/g, ' '), had = new Set(mentions(original).map((m) => m.id)), base = original.toLowerCase();
  return improved.trim().length > 8 && improved.trim().toLowerCase() !== original.trim().toLowerCase() && !isOrder(improved) && !isWeak(improved)
    && mentions(plain).every((m) => had.has(m.id)) && numbers(improved).every((n) => (numbers(original) as string[]).includes(n))
    && [...plain.matchAll(claims)].every((m) => base.includes(m[0].toLowerCase().slice(0, 5)))
    // A new proper name in the middle of a sentence is a product, a company or a place that the person did not write
    && [...plain.matchAll(/(?<=[a-z,] )[A-Z][\w.+#-]+/g)].every((m) => base.includes(m[0].toLowerCase().replace(/[.,]$/, '')));
}
export function applyBullets(text: string, list: Recommendation[], bullets: AiFindings['bullets']): Recommendation[] {
  const lines = text.split('\n');
  return list.map((r) => {
    const n = r.key.startsWith('bullet:') ? +r.key.slice(7) : 0, said = bullets?.find((b) => b.line === n)?.improved.trim(), original = lines[n - 1]?.replace(/^[•*-]\s*/, '');
    return said && r.original && original && safeRewrite(r.original, said) ? { ...r, suggestion: said, method: 'ai' as const } : r;
  });
}
export const suspicious = (text: string) => text.split('\n').filter((l) => isOrder(l)).length;
