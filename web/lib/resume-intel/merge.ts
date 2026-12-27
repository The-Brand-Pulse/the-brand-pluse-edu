import { categoryName } from './evidence';
import { outcome, qualityOf } from './projects';
import { getSkill, skillName, toSkillId } from './taxonomy';
import { contains, cut, toSections } from './text';
import type { Criterion, Profile, ProjectReview, Rating, SkillEvidence } from './types';

export type AiSkill = { name: string; line: number; use: 'used' | 'listed' | 'implied' };
export type AiProject = Partial<Record<Criterion, { rating: Rating; line: number }>>;
export type AiBullet = { line: number; improved: string };
/** What the model said about one resume. It is a list of hints: nothing here is shown or counted before the checks below. */
export type AiFindings = { model: string; prompts: string; skills?: AiSkill[]; projects?: Record<string, AiProject>; bullets?: AiBullet[] };

/** The model may add a skill only with a real line. If the skill's name is not on that line, it stays a guess. */
export function applySkills(text: string, profile: Profile, found: SkillEvidence[], ai: AiFindings | null): SkillEvidence[] {
  if (!ai?.skills?.length) return found;
  const lines = text.split('\n'), have = new Map(found.map((s) => [s.id, s])), out = [...found];
  const lists = new Set(toSections(text).filter((s) => s.name === 'skills' || s.name === 'summary').flatMap((s) => s.lines.map((l) => l.n)));
  for (const s of ai.skills) {
    const raw = lines[s.line - 1]?.trim(), id = toSkillId(s.name), before = have.get(id);
    if (!raw || before || s.name.length > 60 || s.name.split(/\s+/).length > 5) continue;
    const named = contains(raw, s.name), known = !!getSkill(id);
    // A spelling that our list knows would have been found on that line already, so an unknown one must be there word for word
    if (!named && !known) continue;
    const entry = [...profile.projects.map((e) => ({ e, type: 'project' as const })), ...profile.experience.map((e) => ({ e, type: 'experience' as const }))].find(({ e }) => e.lines.some((l) => l.n === s.line));
    if (!entry && !lists.has(s.line)) continue;
    const kind = named ? (entry && s.use === 'used' ? 'DEMONSTRATED' : 'EXPLICIT') : 'INFERRED', name = known ? skillName(id) : s.name.trim();
    const item: SkillEvidence = {
      id, name, category: categoryName(id), kind, confidence: kind === 'INFERRED' ? 'low' : 'medium', method: 'ai', excerpts: [{ line: s.line, excerpt: cut(raw) }],
      usedIn: kind === 'DEMONSTRATED' && entry ? [{ type: entry.type, title: entry.e.title }] : [],
      explanation: kind === 'DEMONSTRATED' ? `The AI model found it in “${entry!.e.title}”.` : kind === 'EXPLICIT' ? 'The AI model found it on the resume. Nothing shows it in use.' : 'Not named on the resume. The AI model thinks this line suggests it, so it is only a guess.',
    };
    have.set(id, item); out.push(item);
  }
  return out;
}

const steps: Rating[] = ['missing', 'partial', 'clear'];
/**
 * The model may move a rating by one step, and only with a sentence from the same project: a title alone proves nothing.
 * A measured result still needs a number, and only the rules can say that something is online.
 */
export function applyProjects(profile: Profile, reviews: ProjectReview[], ai: AiFindings | null): ProjectReview[] {
  if (!ai?.projects) return reviews;
  return reviews.map((r) => {
    const said = ai.projects![r.id], project = profile.projects.find((p) => p.id === r.id);
    if (!said || !project) return r;
    const criteria = { ...r.criteria };
    for (const [k, v] of Object.entries(said) as [Criterion, { rating: Rating; line: number }][]) {
      const now = criteria[k], line = project.lines.find((l, i) => l.n === v.line && l.text.split(/\s+/).length >= 4 && (i > 0 || project.lines.length === 1)), a = steps.indexOf(now.rating), b = steps.indexOf(v.rating);
      if (k === 'stack' || a === b || b > a && (!line || k === 'deployment' || k === 'results' && v.rating === 'clear' && !outcome(line.text))) continue;
      const next = steps[a + Math.sign(b - a)];
      criteria[k] = { rating: next, excerpt: next === 'missing' ? null : b > a ? cut(line!.text) : now.excerpt, method: 'ai' };
    }
    return { ...r, criteria, ...qualityOf(criteria) };
  });
}
