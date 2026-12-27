import { getSkill, mentions } from './taxonomy';
import { cut, headingOf, sourceOf, toSections } from './text';
import type { Confidence, Education, EducationLevel, Entry, Experience, Field, Line, Profile, Project, SectionName } from './types';

const none = <T,>(): Field<T> => ({ value: null, source: null, confidence: null, method: 'rules', verification: 'not_found' });
const field = <T,>(value: T, line: Line, confidence: Confidence): Field<T> => ({ value, source: sourceOf(line), confidence, method: 'rules', verification: 'stated_in_resume' });

const month = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const point = `(?:${month}\\.?,?\\s*'?\\d{2,4}|\\d{1,2}/\\d{4}|(?:19|20)\\d{2})`;
const range = new RegExp(`(${point})\\s*(?:-|to|until)\\s*(${point}|present|current|now|till date|ongoing)`, 'i');
const single = new RegExp(point, 'i');
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Months since year 0, so that dates can be compared. A year alone counts from January, or to December when it ends a period. */
function toMonth(t: string, now: Date, end: boolean): number | null {
  if (/present|current|now|date|ongoing/i.test(t)) return now.getUTCFullYear() * 12 + now.getUTCMonth();
  const slash = t.match(/^(\d{1,2})\/(\d{4})$/);
  if (slash) return +slash[2] * 12 + Math.min(Math.max(+slash[1], 1), 12) - 1;
  const y = t.match(/\d{4}|\d{2}$/);
  if (!y) return null;
  const year = y[0].length === 2 ? 2000 + +y[0] : +y[0], m = months.indexOf(t.slice(0, 3).toLowerCase());
  return year * 12 + (m >= 0 ? m : end ? 11 : 0);
}
export function period(text: string, now: Date): { from: string; to: string; start: number; end: number; months: number } | null {
  const m = text.match(range);
  if (!m) return null;
  const start = toMonth(m[1], now, false), end = toMonth(m[2], now, true);
  if (start === null || end === null || end < start || end - start > 600) return null;
  return { from: m[1], to: m[2], start, end, months: end - start + 1 };
}

/** Splits a section into jobs or projects. A new one starts at a short line without a bullet that follows a bullet, a blank line or a full paragraph. */
function entries(lines: Line[]): Entry[] {
  const full = lines.filter((l) => l.text), longest = Math.max(0, ...full.map((l) => l.text.length)), bullets = full.some((l) => l.bullet);
  const groups: Line[][] = [];
  let before: Line | null = null, gap = true;
  for (const l of lines) {
    if (!l.text) { gap = true; continue; }
    const group = groups[groups.length - 1];
    const wraps = before && !gap && before.text.length > longest * 0.72 && (/^[a-z(]/.test(l.text) || !/[.!?]$/.test(before.text) && /[,;]$|\b(?:and|or|the|a|an|of|to|in|for|with|using|by|on|from)$/i.test(before.text));
    const titled = !l.bullet && !wraps && l.text.length <= 110 && !/[.!?;]$/.test(l.text) && /^[^a-z]/.test(l.text);
    const detail = /^(?:tech(?:nologies|nology|nical)?(?: stack| used)?|tools?(?: used)?|stack|role|team size|duration|link|github|demo|description|environment)\b\s*[:|-]/i.test(l.text) || range.test(l.text) && l.text.replace(range, '').replace(/[^A-Za-z]/g, '').length < 24 && !!group && !group.some((x) => x.bullet || range.test(x.text));
    const start = !group || titled && !detail && (gap ? group.length > 1 || !bullets : bullets ? before!.bullet || group.some((x) => x.bullet) : group.some((x) => /[.!?]$/.test(x.text)));
    // A resume without titles: every bullet that names itself ("Weather app: ...") is its own entry
    if (start) groups.push([l]);
    else if (wraps && before) { const last = group.pop()!; group.push({ ...last, text: `${last.text} ${l.text}` }); }
    else group.push(l);
    before = l; gap = false;
  }
  const named = groups.length === 1 && groups[0].length > 1 && groups[0].every((l) => l.bullet && /^[^:.]{3,60}(?::| - )\s*\S/.test(l.text)) ? groups[0].map((l) => [l]) : groups;
  return named.map((g) => {
    const [head] = g, inline = head.text.match(/^([^:|]{3,60}?)(?::| - | \| )\s*(\S.*)$/);
    // "Expense app | Next.js, PostgreSQL": the tools are not part of the name
    const parts = head.text.split(/\s*\|\s*/), tools = parts.length > 1 && parts.slice(1).every((p) => mentions(p).some((m) => !['domain', 'business'].includes(getSkill(m.id)!.category)) || range.test(p) || !p);
    const title = cut((tools ? parts[0] : inline && (g.length === 1 || head.text.length > 110) ? inline[1] : head.text).replace(range, '').replace(/[\s|,(-]+$/, ''), 110) || cut(head.text, 110);
    return { title, lines: g, text: g.map((l) => l.text).join('\n'), source: sourceOf(head) };
  });
}

const degrees: [EducationLevel, RegExp][] = [
  ['doctorate', /\bph\.?\s?d\b|\bdoctorate\b|\bdoctor of\b/i],
  ['master', /\bm\.?\s?tech\b|\bm\.?\s?sc\b|\bmba\b|\bmca\b|\bm\.?\s?com\b|\bmaster(?:'?s)?\b|\bpgdm\b|\bpost ?graduat|\bM\.?E\.?(?=[\s,(])|\bM\.?S\.?(?= in\b)/i],
  ['bachelor', /\bb\.?\s?tech\b|\bb\.?\s?sc\b|\bbca\b|\bbba\b|\bb\.?\s?com\b|\bbachelor(?:'?s)?\b|\bundergraduate\b|\bB\.?E\.?(?=[\s,(-])|\bB\.?A\.?(?=[\s,(])|\bB\.?S\.?(?= in\b)/i],
  ['diploma', /\bdiploma\b|\bpolytechnic\b/i],
  ['school', /\bhsc\b|\bssc\b|\bcbse\b|\bicse\b|\b(?:12|10|x|xii)th\b|\bclass (?:x|xii|10|12)\b|\bhigher secondary\b|\bhigh school\b|\bintermediate\b/i],
];
export const degreeLevel = (t: string): EducationLevel | null => degrees.find(([, r]) => r.test(t))?.[0] ?? null;
const school = /\b(?:university|college|institute|school|academy|vidyalaya|vidyapeeth|iit|nit|iiit|bits|polytechnic)\b/i;

function readEducation(lines: Line[]): Education[] {
  const out: Education[] = [], full = lines.filter((l) => l.text);
  full.forEach((l, i) => {
    const level = degreeLevel(l.text);
    if (!level || level === 'school' && !/hsc|ssc|cbse|icse|10|12|x|second|high|inter/i.test(l.text)) return;
    // The college and the year may be on the lines around the degree, but not past the next degree
    const near = [l]; if (full[i + 1] && !degreeLevel(full[i + 1].text)) { near.push(full[i + 1]); if (full[i + 2] && !degreeLevel(full[i + 2].text) && !school.test(full[i + 1].text)) near.push(full[i + 2]); }
    if (!near.some((x) => school.test(x.text)) && i > 0 && !degreeLevel(full[i - 1].text) && !out.some((e) => e.source.line === full[i - 1].n)) near.unshift(full[i - 1]);
    const place = near.find((x) => school.test(x.text))?.text.split(/\s*[|,;•]\s*| - /).find((p) => school.test(p)) ?? null;
    const years = near.flatMap((x) => x.text.match(/\b(?:19|20)\d{2}\b/g) ?? []).map(Number);
    out.push({ degree: cut(l.text.split(/\s*\|\s*/)[0].replace(range, ''), 140), level, institution: place && cut(place, 120), year: years.length ? Math.max(...years) : null, source: sourceOf(l) });
  });
  return out;
}

export function extractProfile(text: string, now = new Date()): Profile {
  const sections = toSections(text), all = text.split('\n').map((t, i) => ({ n: i + 1, text: t, bullet: false }));
  const of = (name: SectionName) => sections.filter((s) => s.name === name).flatMap((s, i) => (i ? [{ n: 0, text: '', bullet: false }, ...s.lines] : s.lines));
  const first = (re: RegExp) => { for (const l of all) { const m = l.text.match(re); if (m) return { m, l }; } return null; };

  const email = first(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/), phone = first(/(?:\+?91[\s-]?|\b0)?\b[6-9]\d{4}[\s-]?\d{5}\b|\+\d[\d\s-]{8,14}\d/);
  const nameLine = sections[0].lines.filter((l) => l.text).slice(0, 5).map((l) => ({ ...l, text: l.text.split(/\s*[|•,]\s*/)[0] }))
    .find((l) => /^(?:[\p{Lu}][\p{L}.']*\s?){2,4}$/u.test(l.text) && l.text.length <= 48 && !headingOf(l.text) && !mentions(l.text).length && !/\b(?:resume|curriculum|developer|engineer|analyst|manager|designer|student|intern|consultant|scientist|street|road|nagar)\b/i.test(l.text));
  const summary = of('summary').filter((l) => l.text);
  const links = [...new Set(text.match(/(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com|github\.com|gitlab\.com|kaggle\.com|behance\.net|leetcode\.com)\/[\w\-./]+/gi) ?? [])], linkLine = links.length ? all.find((l) => l.text.includes(links[0])) : null;

  const experience: Experience[] = entries(of('experience')).map((e) => { const p = period(e.text, now); return { ...e, internship: /\bintern(?:ship)?\b|\btrainee\b/i.test(e.title) || e.lines.slice(0, 3).some((l) => !l.bullet && /\bintern(?:ship)?\b/i.test(l.text)), from: p?.from ?? null, to: p?.to ?? null, months: p?.months ?? null }; });
  // Two jobs at the same time count once
  const spans = experience.map((e) => period(e.text, now)).filter((p) => p !== null).sort((a, b) => a.start - b.start);
  let total = 0, until = -1;
  for (const s of spans) { const from = Math.max(s.start, until + 1); if (s.end >= from) { total += s.end - from + 1; until = s.end; } }

  const projects: Project[] = entries(of('projects')).map((p, i) => ({ ...p, id: `p${i + 1}` }));
  const list = (name: SectionName) => of(name).filter((l) => l.text.length > 3).slice(0, 20).map(sourceOf);
  return {
    name: nameLine ? field(nameLine.text, nameLine, 'medium') : none(), email: email ? field(email.m[0], email.l, 'high') : none(), phone: phone ? field(phone.m[0].trim(), phone.l, 'high') : none(),
    summary: summary.length ? field(cut(summary.map((l) => l.text).join(' '), 600), summary[0], 'high') : none(), links: linkLine ? field(links.slice(0, 6), linkLine, 'high') : none(),
    education: readEducation(of('education')), experience, projects,
    certifications: list('certifications'), achievements: list('achievements'), publications: list('publications'), activities: list('activities'),
    experienceMonths: spans.length ? total : null, sections: [...new Set(sections.filter((s) => s.heading).map((s) => s.name))],
  };
}
/** Only looks for a year without a period, for example a project line "2024". */
export const hasDate = (t: string) => single.test(t);
