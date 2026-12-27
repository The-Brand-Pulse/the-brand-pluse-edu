import { advise, checkWriting, unsupported } from './advice';
import { applyBullets, suspicious, type StoredFindings } from './llm/run';
import { applyProjects, applySkills } from './merge';
import { findSkills } from './evidence';
import { extractProfile } from './extract';
import { reviewProject } from './projects';
import { matchSkills, score, scoringConfig, tidyRequirement } from './scoring';
import { getSkill, mentions } from './taxonomy';
import { contains, extractionQuality } from './text';
import { RULES_VERSION, type JobRequirements, type Report } from './types';

const filler = /^(?:certified?|certifications?|certificates?|or|and|in|of|the|a|an|any|similar|equivalent|preferred|required|with|is|plus)$/i;
/** A certification counts when most of its own words are on one line of the resume. */
function hasCertification(name: string, lines: string[]): boolean {
  const words = name.split(/[^A-Za-z0-9+#]+/).filter((w) => w.length > 1 && !filler.test(w));
  return words.length > 0 && lines.some((l) => words.filter((w) => contains(l, w)).length / words.length >= 0.7);
}

/** The whole assessment. The same resume, job, AI findings and date always give the same report. */
export function analyse(text: string, pages: number | null, rawJob: JobRequirements, options: { now?: Date; ai?: StoredFindings | null } = {}): Report {
  const job = { ...rawJob, required: rawJob.required.map(tidyRequirement), preferred: rawJob.preferred.map(tidyRequirement) }, ai = options.ai ?? null;
  const profile = extractProfile(text, options.now), extraction = extractionQuality(text, pages);
  if (!profile.name.value && ai?.details?.name) {
    const line = text.split('\n').findIndex((l) => contains(l, ai.details!.name!));
    if (line >= 0) profile.name = { value: ai.details.name, source: { line: line + 1, excerpt: text.split('\n')[line].slice(0, 240) }, confidence: 'low', method: 'ai', verification: 'stated_in_resume' };
  }
  const custom = [...new Set([...job.required, ...job.preferred].flatMap((r) => r.skills).filter((s) => !getSkill(s)))];
  const notes: string[] = [];
  const skills = applySkills(text, profile, findSkills(text, profile, custom), ai);
  const projects = applyProjects(profile, profile.projects.map((p) => reviewProject(p, job)), ai);
  const required = matchSkills(job.required, skills), preferred = matchSkills(job.preferred, skills);
  const writing = checkWriting(text, extraction, profile), lines = text.split('\n');
  const certifications = job.certifications.map((name) => ({ name, found: hasCertification(name, lines) }));
  const found = new Set(mentions(text).map((m) => m.id)), domains = job.domains.map((name) => ({ name, found: contains(text, name) || [...found].some((id) => getSkill(id)?.name === name) }));
  if (!job.required.length && !job.preferred.length) notes.push('This job has no skills, so there is no suitability score. Add skills to the job and run it again.');
  const orders = suspicious(text);
  if (orders) notes.push(`${orders} ${orders === 1 ? 'line' : 'lines'} in this resume ${orders === 1 ? 'looks' : 'look'} like instructions for software. They were not sent to the AI model and do not change the score.`);
  if (extraction.status !== 'good') notes.push(...extraction.warnings);
  if (profile.experience.length && profile.experienceMonths === null) notes.push('We could not read the dates of the jobs, so the length of experience is not counted.');
  const scores = score({ job, required, preferred, profile, projects, skills, contentScore: writing.content.score, certifications });
  const recommendations = applyBullets(text, advise({ profile, required, preferred, projects, skills, writing }), ai?.bullets);
  return {
    versions: { rules: RULES_VERSION, scoring: scoringConfig.version, model: ai?.model ?? null, prompts: ai?.prompts ?? null }, mode: ai ? 'ai' : 'rules', notes, profile, extraction, skills, required, preferred, projects, scores,
    readability: writing.readability, recommendations, unsupported: unsupported(skills), domains, certifications,
  };
}
