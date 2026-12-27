import { getSkill, mentions, skillName } from './taxonomy';
import { degreeLevel } from './extract';
import { cut, normalise } from './text';
import { educationLevels, seniorities, type JobRequirements, type Requirement } from './types';

const preferredWords = /\b(?:preferred|nice to have|good to have|bonus|desirable|desired|a plus|is a plus|plus point|added advantage|advantage|optional|ideally)\b/i;
const requiredWords = /\b(?:required|requirements?|must[- ]haves?|must|mandatory|essential|qualifications?|what you(?:'ll)? need|what we(?:'re| are) looking for|skills|you have|who you are)\b/i;
const dutyWords = /\b(?:responsibilit\w+|what you(?:'ll| will) do|role|duties|day[- ]to[- ]day|key tasks|job description)\b/i;
const otherWords = /\b(?:about (?:us|the company)|benefits|perks|what we offer|how to apply|salary|location|company)\b/i;
type Part = 'required' | 'preferred' | 'duties' | 'other' | 'none';

const partOf = (line: string): Part | null => {
  if (line.length > 60 || /[.;]$/.test(line) || !/:$/.test(line) && line.split(' ').length > 6) return null;
  return preferredWords.test(line) ? 'preferred' : otherWords.test(line) ? 'other' : dutyWords.test(line) && !/skills|qualif|require/i.test(line) ? 'duties' : requiredWords.test(line) ? 'required' : null;
};

/** Reads requirements from a job post with plain rules. The result is a draft that a person checks before it is used. */
export function readJob(raw: string): JobRequirements {
  const lines = normalise(raw).split('\n').map((l) => l.replace(/^(?:•|-|\*|\d{1,2}[.)])\s*/, '').trim()).filter(Boolean);
  const required: Requirement[] = [], preferred: Requirement[] = [], responsibilities: string[] = [], certifications: string[] = [], domains = new Set<string>();
  let part: Part = 'none', minYears: number | null = null, education: JobRequirements['education'] = null;
  const fields = new Set<string>();
  for (const line of lines) {
    const next = partOf(line);
    // A heading that carries its own content, "Preferred: Docker, AWS", is read below as well
    if (next) { part = next; if (!mentions(line).length) continue; }
    if (/^(?:education|qualifications?)\b/i.test(line)) part = 'required';
    if (part === 'other') continue;
    const years = line.match(/(\d{1,2})(?:\s*(?:-|to)\s*\d{1,2})?\s*\+?\s*(?:years?|yrs?)/i);
    if (years && !next && !preferredWords.test(line)) minYears = Math.max(minYears ?? 0, +years[1]);
    if (/\bfreshers?\b/i.test(line) && minYears === null) minYears = 0;
    const level = degreeLevel(line);
    if (level && !preferredWords.test(line) && part !== 'preferred') {
      // "Bachelor's or Master's" asks for the lower one
      const all = line.split(/\bor\b|\/|,/i).map(degreeLevel).filter((x) => x !== null), low = all.length ? educationLevels[Math.min(...all.map((x) => educationLevels.indexOf(x)))] : level;
      education ??= low;
      for (const f of line.match(/\b(?:computer science|information technology|engineering|statistics|mathematics|data science|commerce|business administration|economics|electronics|design)\b/gi) ?? []) fields.add(f[0].toUpperCase() + f.slice(1).toLowerCase());
    }
    if (/\bcertifi(?:ed|cations?|cates?)\b/i.test(line) && line.length < 160) certifications.push(cut(line, 80));
    const duty = part === 'duties' || part === 'none' && line.length > 40 && /^(?:build|design|develop|write|create|work|analy[sz]e|maintain|manage|lead|own|collaborate|support|prepare|conduct|test|deploy|clean|gather)\b/i.test(line);
    if (duty && line.length > 15) responsibilities.push(cut(line, 390));
    const wish = part === 'preferred' || preferredWords.test(line), found = mentions(line);
    for (let i = 0; i < found.length; i++) {
      const skill = getSkill(found[i].id)!;
      if (skill.category === 'domain') { domains.add(skill.name); continue; }
      const group = [found[i].id];
      // "Power BI or Tableau" and "AWS / Azure": one of them is enough
      while (found[i + 1] && /^(?:\s*,)?\s*(?:or|\/)\s*(?:an? )?$/i.test(line.slice(found[i].end, found[i + 1].start)) && group.length < 6) { i++; if (!group.includes(found[i].id)) group.push(found[i].id); }
      (wish ? preferred : required).push({ skills: group, label: cut(group.map(skillName).join(' or '), 80), source: cut(line, 290) });
    }
  }
  const same = (a: Requirement, b: Requirement) => a.skills.some((s) => b.skills.includes(s)), unique = (list: Requirement[]) => list.filter((r, i) => !list.slice(0, i).some((x) => same(x, r)));
  const must = unique(required).slice(0, 40);
  return { required: must, preferred: unique(preferred).filter((p) => !must.some((r) => same(r, p))).slice(0, 40), minYears, education, fields: [...fields].slice(0, 10), certifications: [...new Set(certifications)].slice(0, 10), responsibilities: [...new Set(responsibilities)].slice(0, 30), domains: [...domains].slice(0, 10) };
}

export function readSeniority(title: string, text: string): (typeof seniorities)[number] | null {
  const t = `${title}\n${text.slice(0, 400)}`;
  if (/\bintern(?:ship)?\b/i.test(t)) return 'intern';
  if (/\b(?:lead|principal|head of|staff)\b/i.test(title)) return 'lead';
  if (/\b(?:senior|sr\.?)\b/i.test(title)) return 'senior';
  return /\b(?:junior|jr\.?|fresher|entry[- ]level|trainee|graduate|associate)\b/i.test(t) ? 'entry' : null;
}
