import { findCustom, getSkill, mentions } from './taxonomy';
import { cut } from './text';
import type { Criterion, JobRequirements, Project, ProjectReview, Rating } from './types';
import { projectCriteria } from './types';

export const metric = /(?:\b\d+(?:[.,]\d+)*\s?(?:(?:[a-z]+ ){0,2}(?:users?|rows?|records?|students?|people|images?|orders?|customers?|transactions?|requests?|tickets?|reviews?|tests?|stores?|agents?|engineers?|farmers?|teams?|departments?)\b|million|billion|%|\+|x\b|k\b|ms\b|percent|hours?|days?|weeks?|users?|rows?|records?|students?|people|seconds?|minutes?|images?|orders?|customers?|transactions?|requests?|reviews?|tickets?|samples?|tests?|pages?|screens?|stores?|products?|lakhs?|crores?)|(?:₹|\$)\s?\d|\b(?:accuracy|f1(?:[- ]score)?|precision|recall|rmse|mae|auc|r2)\b[^.\n]{0,20}\d)/i;
/** A number about what came out of the work. The size of the input, such as "20,000 images", is not a result. */
export const outcome = (t: string) => /\b(?:accuracy|f1(?:[- ]score)?|precision|recall|rmse|mae|auc|r2)\b[^.\n]{0,25}\d|\d\s?%|\b\d+(?:\.\d+)?x\b|\bused by (?:\w+ ){0,2}\d/i.test(t) || metric.test(t) && /\b(?:improved|reduced|increased|saved|cut|grew|raised|found|reached|helped|sold|served|from \d\S*(?: \w+)? to)\b/i.test(t);
/** Any amount that is not a year. Used to see if a line already has a number. */
export const quantified = (t: string) => metric.test(t) || /\b(?!(?:19|20)\d{2}\b)\d+(?:[.,]\d+)*\b/.test(t.replace(/\b(?:[a-z]+\d+\w*|\d+[a-z]{2,}\w*)\b/gi, ''));
/** Each criterion has a clear sign and a weaker one. The first line that shows it becomes the evidence. */
const signs: Record<Exclude<Criterion, 'stack' | 'complexity' | 'results'>, [RegExp, RegExp]> = {
  problem: [/\b(?:to (?:help|reduce|solve|predict|detect|track|identify|automate|classify|forecast|find|let|allow|enable|manage|understand|compare)|so that|problem|because|challenge|in order to|goal was|aim(?:ed)? to|needed)\b/i, /\b(?:for (?:students|customers|users|teams?|a|the|small|local)|app|system|dashboard|platform|website|tool|model|classifier)\b/i],
  implementation: [/\b(?:built|developed|implemented|wrote|designed|engineered|trained|fine-tuned|created|automated|integrated|configured|cleaned|scraped|queried|modell?ed|refactored|added|mapped|analy[sz]ed|prepared|compared)\b.{12,}/i, /\b(?:built|developed|created|made|used|using|worked|implemented|designed)\b/i],
  contribution: [/\b(?:I |my (?:role|part)|led|owned|solely|individually|solo|single-handedly|responsible for the|role:|team of \d+)\b/i, /^(?:built|developed|implemented|wrote|designed|engineered|trained|created|automated|integrated|configured|cleaned|added|analy[sz]ed)\b/im],
  applicability: [/\b(?:used by|adopted|in use|real(?:-| )world|live|production|client|customers?|college|company|business|hospital|shops?|stores?)\b/i, /\b(?:users?|students?|teams?|dataset|sales|orders|api|kaggle)\b/i],
  evaluation: [/\b(?:cross[- ]validation|test set|hold-?out|accuracy|f1|precision|recall|rmse|mae|auc|a\/b test|benchmark(?:ed)?|unit tests?|integration tests?|load test(?:ed|ing)?|test coverage|user testing|validated (?:with|against|by))\b/i, /\b(?:tested|testing|evaluated|compared|validated|measured|reviewed)\b/i],
  // Only words that say it runs somewhere. Naming Docker or AWS alone is a weaker sign.
  deployment: [/\b(?:deployed|hosted|live at|in production|published|released|launched|went live)\b/i, /\b(?:docker|ci\/cd|kubernetes|aws|azure|vercel|netlify|heroku|cloud)\b|https?:\/\/(?!(?:www\.)?github)/i],
};
const advanced = /\b(?:real[- ]time|streaming|distributed|microservices?|pipeline|authentication|caching|concurren\w+|fine-?tun\w+|transformers?|neural|embeddings?|retrieval|recommendation|optimi[sz]\w+|scal(?:able|ed|ing)|queue|websockets?|feature engineering|cross[- ]validation|ci\/cd|role-based|row-level|schema|etl|window functions?|encryption)\b/gi;

const rate = (r: Rating) => (r === 'clear' ? 1 : r === 'partial' ? 0.5 : 0);
export const criterionWeights: Record<Criterion, number> = { problem: 1, complexity: 1, stack: 1, implementation: 2, contribution: 1, applicability: 1, evaluation: 1.5, results: 2, deployment: 0.5 };

export function qualityOf(criteria: ProjectReview['criteria']): Pick<ProjectReview, 'quality' | 'level'> {
  const keys = Object.keys(projectCriteria) as Criterion[], total = keys.reduce((n, k) => n + criterionWeights[k], 0);
  const quality = Math.round(keys.reduce((n, k) => n + rate(criteria[k].rating) * criterionWeights[k], 0) / total * 100);
  return { quality, level: quality >= 65 ? 'strong' : quality >= 40 ? 'developing' : 'weak' };
}

export function reviewProject(p: Project, job: JobRequirements | null): ProjectReview {
  const skills = [...new Set(mentions(p.text).map((m) => m.id))], lines = p.lines.map((l) => l.text);
  // The title is a name, not a description
  const told = lines.length > 1 ? lines.slice(1) : lines, line = (re: RegExp) => { const hit = told.find((l) => re.test(l)); return hit ? cut(hit) : null; };
  const criteria = {} as ProjectReview['criteria'];
  const set = (k: Criterion, r: Rating, excerpt: string | null) => { criteria[k] = { rating: r, excerpt: r === 'missing' ? null : excerpt, method: 'rules' }; };
  for (const [k, [clear, weak]] of Object.entries(signs) as [keyof typeof signs, [RegExp, RegExp]][]) {
    const a = line(clear), b = a ?? line(weak);
    set(k, a ? 'clear' : b ? 'partial' : 'missing', b);
  }
  // Topics such as "deep learning" are not tools
  const tools = skills.filter((s) => !['business', 'domain'].includes(getSkill(s)?.category ?? '')), toolLine = lines.find((l) => mentions(l).length) ?? null;
  set('stack', tools.length >= 2 ? 'clear' : tools.length ? 'partial' : 'missing', toolLine && cut(toolLine));
  const hard = new Set([...p.text.matchAll(advanced)].map((m) => m[0].toLowerCase())).size;
  set('complexity', hard >= 2 || hard >= 1 && tools.length >= 3 ? 'clear' : hard || tools.length >= 3 ? 'partial' : 'missing', line(new RegExp(advanced.source, 'i')) ?? (toolLine && cut(toolLine)));
  const measured = told.find(outcome), hint = line(/\b(?:improved|reduced|increased|saved|faster|cut|grew|helped)\b/i) ?? line(metric);
  set('results', measured ? 'clear' : hint ? 'partial' : 'missing', measured ? cut(measured) : hint);
  return { id: p.id, title: p.title, source: p.source, skills, criteria, ...qualityOf(criteria), ...relevance(p.text, skills, job) };
}

/** The share of the job's skills that this project uses. Required skills count double. */
export function relevance(text: string, skills: string[], job: JobRequirements | null): Pick<ProjectReview, 'relevance' | 'relevantSkills'> {
  const all = job ? [...job.required.map((r) => ({ r, w: 2 })), ...job.preferred.map((r) => ({ r, w: 1 }))] : [];
  if (!all.length) return { relevance: null, relevantSkills: [] };
  const hit = all.filter(({ r }) => r.skills.some((s) => skills.includes(s) || s.startsWith('custom:') && findCustom(text, s).length > 0));
  // One project cannot show everything: using half of the job's skills is already a full match
  const share = hit.reduce((n, h) => n + h.w, 0) / all.reduce((n, h) => n + h.w, 0);
  return { relevance: Math.round(Math.min(1, share * 2) * 100), relevantSkills: hit.map((h) => h.r.label) };
}
