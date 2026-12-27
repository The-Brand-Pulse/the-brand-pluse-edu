import { checkResume, type CheckKey } from '../resume';
import { getSkill, mentions, skillName } from './taxonomy';
import { isOrder } from './llm/prompts';
import { quantified } from './projects';
import { cut } from './text';
import { projectCriteria, type Check, type Criterion, type Match, type Profile, type ProjectReview, type Quality, type Recommendation, type SkillEvidence } from './types';

const weakStart = /^(?:i (?:have |was |am )?)?(?:worked (?:on|with|in|as)|responsible for|helped(?: (?:with|in|to))?|assisted(?: (?:with|in))?|involved in|was part of|part of|participated in|did|made|handled|tasked with|duties included)\b/i;
export const isWeak = (t: string) => weakStart.test(t.trim());

/** Two separate results: can software read the file, and is the resume well written. Neither says if the person fits a job. */
export function checkWriting(text: string, quality: Quality, profile: Profile): { readability: { score: number; checks: Check[] }; content: { score: number | null; checks: Check[] } } {
  const all = checkResume(text, quality.pages), experienced = (profile.experienceMonths ?? 0) >= 24;
  const pick = (k: CheckKey): Check => { const { ok, title, help } = all.find((c) => c.key === k)!; return { ok, title, help }; };
  const has = (s: Profile['sections'][number]) => profile.sections.includes(s), practice = has('projects') || has('experience');
  const checks: Check[] = [
    { ok: quality.status !== 'poor', title: quality.status !== 'poor' ? 'The text can be read' : 'Most of the text cannot be read', help: 'Export the file from Word or Google Docs so that the words are text and not a picture.' },
    { ok: quality.warnings.length === 0, title: quality.warnings.length ? 'Some parts are hard to read' : 'No reading problems', help: quality.warnings.join(' ') || 'The words came out clean and in order.' },
    pick('email'), pick('phone'),
    { ok: has('education'), title: has('education') ? 'Education heading found' : 'No Education heading found', help: pick('education').help }, { ok: has('skills'), title: has('skills') ? 'Skills heading found' : 'No Skills heading found', help: pick('skills').help },
    { ok: practice, title: practice ? 'Projects or Experience heading found' : 'No Projects or Experience heading found', help: 'Use the plain headings "Projects" and "Experience". Software looks for these words.' },
  ];
  const lines = [...profile.projects, ...profile.experience].flatMap((e) => e.lines.slice(1)).filter((l) => l.text.split(/\s+/).length >= 4), weak = lines.filter((l) => isWeak(l.text)).length;
  // The one-page rule is for freshers. A longer resume is normal after some years of work.
  const length = experienced ? { ok: quality.words >= 150 && quality.words <= 1500, title: quality.words > 1500 ? 'Very long' : quality.words < 150 ? 'Very little text' : 'Good length', help: 'Keep it to two or three pages and drop the oldest details first.' } : pick('length');
  const numbers = lines.filter((l) => quantified(l.text)).length;
  const content: Check[] = [{ ...pick('results'), ok: numbers >= 2, title: numbers >= 2 ? 'Results with numbers found' : 'Few results with numbers' }, length, pick('personal'), pick('phrases'),
    { ok: !!profile.summary.value, title: profile.summary.value ? 'Short summary found' : 'No short summary', help: 'Two or three lines at the top: who you are, what you can do and what you want next.' },
    { ok: lines.length >= 3 && weak / lines.length < 0.25, title: !lines.length ? 'Projects and jobs have no details' : weak ? `${weak} ${weak === 1 ? 'line starts' : 'lines start'} with a weak phrase` : 'Lines start with what was done', help: 'Start with the action: built, wrote, tested, analysed.' }];
  const share = (list: Check[]) => Math.round(list.filter((c) => c.ok).length / list.length * 100);
  return { readability: { score: quality.status === 'poor' ? Math.min(20, share(checks)) : share(checks), checks }, content: { score: quality.status === 'poor' ? null : share(content), checks: content } };
}

const missingHelp: Record<Criterion, string> = {
  problem: 'Say what problem it solves and for whom.', complexity: 'Name the hardest part you solved.', stack: 'Name the tools you used.', implementation: 'Say what you built, step by step.', contribution: 'Say which part was yours, above all in a team project.',
  applicability: 'Say who uses it or which real data it works on.', evaluation: 'Say how you checked that it works: tests, a metric or feedback from users.', results: 'Add a result you measured, for example rows handled, time saved or accuracy.', deployment: 'If it is online, add the link. If not, leave this out.',
};

/** A pattern to fill in. It only repeats what the person wrote and leaves [gaps] for what we do not know. */
export function pattern(line: string): string {
  const rest = line.trim().replace(weakStart, '').replace(/^\s*(?:the|a|an)\s+/i, '').replace(/[.\s]+$/, '').trim(), tools = [...new Set(mentions(line).filter((m) => !['business', 'domain'].includes(getSkill(m.id)?.category ?? '')).map((m) => m.id))];
  const start = isWeak(line) ? `[Built / Tested / Analysed] ${rest || '[what]'}` : line.trim().replace(/[.\s]+$/, '');
  return `${start}${tools.length ? '' : ' using [tools you used]'}${quantified(line) ? '' : ', which [result you measured, such as time saved or number of users]'}.`;
}

export function advise(input: { profile: Profile; required: Match[]; preferred: Match[]; projects: ProjectReview[]; skills: SkillEvidence[]; writing: ReturnType<typeof checkWriting> }): Recommendation[] {
  const { profile, required, preferred, projects, writing } = input, out: Recommendation[] = [];
  const add = (r: Omit<Recommendation, 'method' | 'original' | 'suggestion' | 'learn'> & Partial<Recommendation>) => out.push({ original: null, suggestion: null, learn: null, method: 'rules', ...r });
  const learn = (m: Match) => m.requirement.skills.map((s) => getSkill(s)?.learn).find(Boolean) ?? null;
  for (const [list, need] of [[required, true], [preferred, false]] as const) for (const m of list) {
    const n = m.requirement.label, key = `skill:${m.requirement.skills.join('+')}`, kind = need ? 'required' : 'preferred';
    if (m.state === 'listed' || m.state === 'unverified') add({ key, area: 'skills', priority: need ? 'high' : 'medium', title: `Show where you used ${m.skill ?? n}`, detail: `It is a ${kind} skill, but no project or job shows it. If you used it, name it in that line and say what you did with it.`, learn: learn(m) });
    else if (m.state === 'inferred') add({ key, area: 'skills', priority: need ? 'medium' : 'low', title: `Name ${m.skill ?? n} if you know it`, detail: `${m.evidence?.explanation ?? ''} If you can use it, write it down with an example.`.trim(), learn: learn(m) });
    else if (m.state === 'absent' || m.state === 'related') add({ key, area: 'skills', priority: need ? 'high' : 'low', title: `${n} is missing`, detail: `It is a ${kind} skill. ${m.state === 'related' ? `You have ${m.related.join(', ')}, which makes it quicker to learn. ` : ''}Add it only if you have really used it. If not, learn it with a small project first.`, learn: learn(m) });
  }
  for (const p of projects) {
    const gaps = (Object.keys(projectCriteria) as Criterion[]).filter((k) => p.criteria[k].rating === 'missing' && k !== 'deployment');
    if (p.level !== 'strong' && gaps.length) add({ key: `project:${p.id}`, area: 'projects', priority: p.level === 'weak' ? 'high' : 'medium', title: `Say more about “${p.title}”`, detail: gaps.slice(0, 4).map((k) => missingHelp[k]).join(' ') });
  }
  if (!projects.length && (profile.experienceMonths ?? 0) < 24) add({ key: 'project:none', area: 'projects', priority: 'high', title: 'Add one or two projects', detail: 'For a fresher this is the most useful part. Choose projects that use the skills in this job.' });
  let bullets = 0;
  for (const e of [...profile.projects, ...profile.experience]) for (const l of e.lines.length > 1 ? e.lines.slice(1) : e.lines) {
    const words = l.text.split(/\s+/).length, weak = isWeak(l.text);
    if (bullets >= 8 || words < 3 || isOrder(l.text) || !(weak || l.bullet && words < 9 && !quantified(l.text))) continue;
    bullets++;
    add({ key: `bullet:${l.n}`, area: 'bullets', priority: weak ? 'high' : 'medium', title: weak ? 'Start with what you did' : 'Say more in this line', detail: `From “${e.title}”. Fill the gaps in [brackets] with facts, or delete them.`, original: cut(l.text, 400), suggestion: pattern(l.text) });
  }
  for (const c of writing.readability.checks.filter((x) => !x.ok)) add({ key: `read:${c.title}`, area: 'readability', priority: 'high', title: c.title, detail: c.help });
  for (const c of writing.content.checks.filter((x) => !x.ok)) add({ key: `write:${c.title}`, area: 'content', priority: 'medium', title: c.title, detail: c.help });
  const order = { high: 0, medium: 1, low: 2 };
  return out.filter((r, i) => out.findIndex((x) => x.key === r.key) === i).sort((a, b) => order[a.priority] - order[b.priority]);
}

/** Skills on the resume that nothing backs up. Shown as "unsupported claims". */
export const unsupported = (skills: SkillEvidence[]) => skills.filter((s) => s.kind === 'EXPLICIT').map((s) => skillName(s.id));
