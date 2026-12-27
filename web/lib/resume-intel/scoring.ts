import type { Dimension, DimensionScore, JobRequirements, Match, Profile, ProjectReview, Scores, SkillEvidence, EducationLevel, EvidenceKind, MatchState } from './types';
import { educationLevels } from './types';
import { getSkill, relatedTo, skillName, toSkillId } from './taxonomy';

/**
 * Starting assumptions, not proven hiring rules. Change a number here and give the version a new name:
 * every saved report keeps the version it was made with.
 */
export const scoringConfig = {
  version: 'score-1.0.0',
  weights: { required: 30, projects: 25, experience: 15, preferred: 10, education: 10, quality: 10 } satisfies Record<Dimension, number>,
  /** How much each kind of evidence counts towards one required or preferred skill. */
  strength: { demonstrated: 1, listed: 0.6, unverified: 0.3, inferred: 0.25, related: 0.15, absent: 0 } satisfies Record<MatchState, number>,
  projects: { relevance: 0.6, quality: 0.4, best: 3 },
  experience: { years: 0.6, use: 0.4 },
  education: { level: 0.7, certifications: 0.3 },
  technical: { required: 0.75, preferred: 0.25 },
};
export type ScoringConfig = typeof scoringConfig;

const states: Record<EvidenceKind, MatchState> = { DEMONSTRATED: 'demonstrated', EXPLICIT: 'listed', UNVERIFIED: 'unverified', INFERRED: 'inferred' };

/** Compares one list of requirements with the skills on the resume. A related skill is named but never counted as the skill itself. */
export function matchSkills(list: JobRequirements['required'], skills: SkillEvidence[], config = scoringConfig): Match[] {
  const byId = new Map(skills.map((s) => [s.id, s]));
  return list.map((requirement) => {
    const options = requirement.skills.flatMap((id) => { const e = byId.get(id); return e ? [e] : []; }).sort((a, b) => config.strength[states[b.kind]] - config.strength[states[a.kind]]);
    const best = options[0] ?? null;
    const related = [...new Set(requirement.skills.flatMap(relatedTo))].filter((id) => !requirement.skills.includes(id) && ['DEMONSTRATED', 'EXPLICIT'].includes(byId.get(id)?.kind ?? '')).map(skillName);
    if (best) {
      const state = states[best.kind];
      return { requirement, state, skill: best.name, evidence: best, related, note: { demonstrated: best.explanation, listed: 'On the resume, but nothing shows it in use.', unverified: best.explanation, inferred: best.explanation, related: '', absent: '' }[state] };
    }
    return related.length ? { requirement, state: 'related' as const, skill: null, evidence: null, related, note: `Not on the resume. ${related.join(', ')} is similar, but it is not the same skill.` } : { requirement, state: 'absent' as const, skill: null, evidence: null, related, note: 'Not on the resume.' };
  });
}

const pct = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100);
const coverage = (list: Match[], c: ScoringConfig) => (list.length ? pct(list.reduce((n, m) => n + c.strength[m.state], 0) / list.length) : null);
const names = (list: Match[], state: MatchState) => list.filter((m) => m.state === state).map((m) => m.requirement.label);
const years = (m: number) => `${(m / 12).toFixed(1).replace(/\.0$/, '')} years`;

export type ScoreInput = { job: JobRequirements; required: Match[]; preferred: Match[]; profile: Profile; projects: ProjectReview[]; skills: SkillEvidence[]; contentScore: number | null; certifications: { name: string; found: boolean }[] };

export function score(input: ScoreInput, config: ScoringConfig = scoringConfig): Scores {
  const { job, required, preferred, profile, projects } = input;
  const parts: Omit<DimensionScore, 'weight' | 'effectiveWeight'>[] = [];
  const skillPart = (key: 'required' | 'preferred', label: string, list: Match[]) => {
    const s = coverage(list, config), used = names(list, 'demonstrated'), listed = names(list, 'listed'), gone = [...names(list, 'absent'), ...names(list, 'related')];
    parts.push({ key, label, score: s, method: `Average over ${list.length} ${key} skills. Shown in use counts ${config.strength.demonstrated}, only listed ${config.strength.listed}, weakly claimed ${config.strength.unverified}, guessed ${config.strength.inferred}, similar skill ${config.strength.related}, missing 0.`,
      explanation: s === null ? `The job has no ${key} skills, so this part is left out.` : `${used.length} of ${list.length} shown in use${listed.length ? `, ${listed.length} only listed` : ''}${gone.length ? `, ${gone.length} missing` : ''}.`,
      evidence: [...(used.length ? [`Shown in use: ${used.join(', ')}`] : []), ...(listed.length ? [`Only listed: ${listed.join(', ')}`] : []), ...(gone.length ? [`Missing: ${gone.join(', ')}`] : [])] });
    return s;
  };
  const requiredScore = skillPart('required', 'Required skills', required);

  const worked = (profile.experienceMonths ?? 0) >= 24;
  const ranked = [...projects].sort((a, b) => (b.relevance ?? 0) * 2 + b.quality - (a.relevance ?? 0) * 2 - a.quality).slice(0, config.projects.best);
  const noSkills = !required.length && !preferred.length;
  let projectScore: number | null = null, why = 'No projects on the resume. This person has two or more years of work, so this part is left out.';
  if (ranked.length) {
    // The best project leads and the others can only confirm it, so a small extra project never lowers the score
    const q = Math.max(...ranked.map((p) => p.quality)), covered = new Set(ranked.flatMap((p) => p.relevantSkills)), weight = [...required.map((m) => ({ m, w: 2 })), ...preferred.map((m) => ({ m, w: 1 }))];
    const share = noSkills ? null : Math.min(1, weight.filter(({ m }) => covered.has(m.requirement.label)).reduce((n, x) => n + x.w, 0) / weight.reduce((n, x) => n + x.w, 0) * 2);
    projectScore = share === null ? q : Math.round(pct(share) * config.projects.relevance + q * config.projects.quality);
    why = `${share === null ? '' : `Projects use ${covered.size} of the ${weight.length} skills in the job. `}The best described project scores ${q} for quality.`;
  } else if (!worked) { projectScore = 0; why = 'No projects found, and little work experience to look at instead.'; }
  parts.push({ key: 'projects', label: 'Projects', score: projectScore, method: `${config.projects.relevance * 100}% how many of the job's skills the best ${config.projects.best} projects use (half of them is a full score, required skills count double) and ${config.projects.quality * 100}% how well the best one is described.`, explanation: why, evidence: ranked.map((p) => `${p.title}: quality ${p.quality}${p.relevantSkills.length ? `, uses ${p.relevantSkills.join(', ')}` : ''}`) });

  const wanted = job.minYears, months = profile.experienceMonths, any = profile.experience.length > 0;
  const atWork = [...required, ...preferred].filter((m) => m.evidence?.usedIn.some((u) => u.type === 'experience')), use = noSkills ? null : Math.min(1, atWork.length / (required.length + preferred.length) * 2);
  let expScore: number | null = null, expWhy = '';
  if (!any) { expScore = wanted ? 0 : null; expWhy = wanted ? `The job asks for ${wanted}+ years. No work experience found.` : 'The job does not ask for years of work and none is listed, so this part is left out.'; }
  else if (wanted) {
    if (months === null) { expScore = use === null ? null : pct(use); expWhy = `The job asks for ${wanted}+ years. We could not read the dates, so only the use of the job's skills at work is counted.`; }
    else { const length = Math.min(1, months / 12 / wanted); expScore = use === null ? pct(length) : pct(length * config.experience.years + use * config.experience.use); expWhy = `${years(months)} found and ${wanted}+ asked for. ${atWork.length} of the job's skills were used at work.`; }
  } else { expScore = use === null ? 100 : pct(0.5 + use / 2); expWhy = `The job does not ask for years of work. ${atWork.length} of its skills were used at work.`; }
  parts.push({ key: 'experience', label: 'Work experience', score: expScore, method: `When the job asks for years: ${config.experience.years * 100}% years and ${config.experience.use * 100}% use of the job's skills at work (half of them is a full score). When it does not: having work counts half and the use of skills the other half.`, explanation: expWhy, evidence: profile.experience.map((e) => `${e.title}${e.months ? ` (${e.months} months)` : ''}`) });

  const preferredScore = skillPart('preferred', 'Preferred skills', preferred);

  const rank = (l: EducationLevel | null) => (l ? educationLevels.indexOf(l) : -1), top = [...profile.education].sort((a, b) => rank(b.level) - rank(a.level))[0];
  const level = job.education ? (!top ? 0 : rank(top.level) >= rank(job.education) ? 1 : 0.5) : null;
  const certs = input.certifications.length ? input.certifications.filter((c) => c.found).length / input.certifications.length : null;
  const eduScore = level === null ? (certs === null ? null : pct(certs)) : certs === null ? pct(level) : pct(level * config.education.level + certs * config.education.certifications);
  parts.push({ key: 'education', label: 'Education and certifications', score: eduScore, method: `${config.education.level * 100}% the level of education and ${config.education.certifications * 100}% the certifications, or only the one the job asks for. A lower level counts half. The field of study is shown but not scored.`,
    explanation: eduScore === null ? 'The job does not ask for education or certifications, so this part is left out.' : [job.education ? `The job asks for ${{ school: 'school', diploma: 'a diploma', bachelor: "a bachelor's degree", master: "a master's degree", doctorate: 'a doctorate' }[job.education]}. ${top ? `Found: ${top.degree}.` : 'No education found.'}` : '', certs === null ? '' : `${input.certifications.filter((c) => c.found).length} of ${input.certifications.length} certifications found.`].filter(Boolean).join(' '), evidence: top ? [top.source.excerpt] : [] });
  parts.push({ key: 'quality', label: 'Resume quality', score: input.contentScore, method: 'The share of writing checks that pass, such as results with numbers, strong verbs and length. File and layout problems are in the separate readability score.', explanation: input.contentScore === null ? 'Not enough text to check.' : `${input.contentScore} of 100 for how the resume is written.`, evidence: [] });

  const known = parts.filter((p) => p.score !== null).reduce((n, p) => n + config.weights[p.key], 0), total = Object.values(config.weights).reduce((a, b) => a + b, 0);
  const dimensions = parts.map((p) => ({ ...p, weight: config.weights[p.key], effectiveWeight: p.score === null || !known ? 0 : Math.round(config.weights[p.key] / known * 1000) / 10 }));
  // Without any skills in the job there is nothing to be suitable for
  const overall = noSkills || !known ? null : Math.round(parts.reduce((n, p) => n + (p.score ?? 0) * config.weights[p.key], 0) / known);
  const technical = requiredScore === null ? preferredScore : preferredScore === null ? requiredScore : Math.round(requiredScore * config.technical.required + preferredScore * config.technical.preferred);
  return { version: config.version, overall, technical, assessedWeight: Math.round(known / total * 100), dimensions };
}

/** Skills that a person typed by hand get the same ids as skills that the rules find. */
export const tidyRequirement = (r: JobRequirements['required'][number]) => ({ ...r, skills: [...new Set(r.skills.map((s) => (getSkill(s) || s.startsWith('custom:') ? s : toSkillId(s))))] });
