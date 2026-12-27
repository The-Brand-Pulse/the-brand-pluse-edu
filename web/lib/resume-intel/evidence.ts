import { categories, findCustom, getSkill, implies, mentions, skillName, type Mention } from './taxonomy';
import { sourceOf, toSections } from './text';
import type { Entry, EvidenceKind, Line, Profile, SkillEvidence, Source } from './types';

/** "Learning Docker" or "no experience in Java" names a skill without claiming it. */
const hedged = /\b(?:currently learning|(?<!machine |deep |machine-|deep-|reinforcement |transfer |supervised |e-)learning|beginner|basics? of|basic knowledge|familiar(?:ity)? with|exposure to|interested in|interest in|want to learn|keen to|planning to|exploring|coursework|no experience|not used|aspiring)\b/i;
const verbs = /\b(?:built|build|developed|created|designed|implemented|wrote|used|using|with|trained|deployed|automated|analy[sz]ed|optimi[sz]ed|migrated|integrated|maintained|tested|configured|led|cleaned|queried|modell?ed|prepared|conducted|documented|gathered|mapped|worked|managed|reduced|improved|engineered|set up|via|in)\b/i;
export const categoryName = (id: string) => { const s = getSkill(id); return s ? categories[s.category] : 'Not in our skill list'; };

type Found = { id: string; line: Line; usedIn: SkillEvidence['usedIn'][number] | null; hedged: boolean; place: 'practice' | 'list' };

/** `extra` holds skill ids from the job that are not in our skill list. They are searched word for word. */
export function findSkills(text: string, profile: Profile, extra: string[] = []): SkillEvidence[] {
  const look = (t: string): Mention[] => [...mentions(t), ...extra.flatMap((id) => findCustom(t, id))];
  const found: Found[] = [];
  const practice = (list: Entry[], type: 'project' | 'experience') => { for (const e of list) for (const l of e.lines) for (const m of look(l.text)) found.push({ id: m.id, line: l, usedIn: { type, title: e.title }, hedged: hedged.test(l.text), place: 'practice' }); };
  practice(profile.projects, 'project'); practice(profile.experience, 'experience');
  for (const s of toSections(text)) {
    if (s.name === 'projects' || s.name === 'experience') continue;
    const did = s.name === 'achievements' || s.name === 'publications' || s.name === 'activities';
    for (const l of s.lines) for (const m of look(l.text)) {
      // Only the words just around the skill decide if it is hedged: "SQL, familiar with Docker" is a claim about SQL
      const clause = l.text.slice(Math.max(0, l.text.slice(0, m.start).search(/[^,.;(]*$/)), m.end);
      const works = did && verbs.test(l.text);
      found.push({ id: m.id, line: l, usedIn: works ? { type: 'achievement', title: sourceOf(l).excerpt } : null, hedged: hedged.test(clause), place: works ? 'practice' : 'list' });
    }
  }
  const groups = new Map<string, Found[]>();
  for (const f of found) groups.set(f.id, [...(groups.get(f.id) ?? []), f]);

  const out: SkillEvidence[] = [];
  const add = (id: string, kind: EvidenceKind, items: Found[], confidence: SkillEvidence['confidence'], explanation: string) => {
    const seen = new Set<number>(), excerpts: Source[] = [];
    for (const f of items) if (!seen.has(f.line.n) && excerpts.length < 3) { seen.add(f.line.n); excerpts.push(sourceOf(f.line)); }
    const usedIn = items.flatMap((f) => (f.usedIn ? [f.usedIn] : [])).filter((u, i, a) => a.findIndex((x) => x.title === u.title && x.type === u.type) === i);
    out.push({ id, name: skillName(id), category: categoryName(id), kind, confidence, method: 'rules', excerpts, usedIn, explanation });
  };
  for (const [id, items] of groups) {
    const real = items.filter((f) => f.place === 'practice' && !f.hedged), listed = items.filter((f) => f.place === 'list' && !f.hedged);
    if (real.length) {
      // A sentence that says what was done is stronger than a line that only lists the tools
      const active = real.filter((f) => verbs.test(f.line.text) && f.line.text.split(/\s+/).length >= 5), best = [...active, ...real.filter((f) => !active.includes(f))];
      const places = new Set(real.map((f) => f.usedIn!.title)).size;
      add(id, 'DEMONSTRATED', best, active.length ? 'high' : 'medium', `Used in ${places === 1 ? `“${real[0].usedIn!.title}”` : `${places} projects or jobs`}${active.length ? '.' : ', but only named in a list of tools. Say what you did with it.'}`);
    } else if (listed.length) add(id, 'EXPLICIT', listed, 'medium', 'Listed on the resume. No project or job shows it in use.');
    else add(id, 'UNVERIFIED', items, 'low', 'Named, but the wording says it is being learned or is only known a little.');
  }
  // Follow the links more than one step: pandas needs Python, Next.js needs React, and React needs JavaScript
  const known = new Map(out.map((s) => [s.id, s]));
  for (const s of [...out]) {
    if (s.kind === 'UNVERIFIED') continue;
    const queue = implies(s.id).slice();
    while (queue.length) {
      const id = queue.shift()!;
      if (known.has(id)) continue;
      const item: SkillEvidence = { id, name: skillName(id), category: categoryName(id), kind: 'INFERRED', confidence: 'low', method: 'rules', excerpts: s.excerpts.slice(0, 1), usedIn: [], explanation: `Not named on the resume. ${s.name} normally needs it, so it is only a guess.` };
      known.set(id, item); out.push(item); queue.push(...implies(id));
    }
  }
  const order: EvidenceKind[] = ['DEMONSTRATED', 'EXPLICIT', 'UNVERIFIED', 'INFERRED'];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.name.localeCompare(b.name));
}
