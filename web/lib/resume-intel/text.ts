import type { Quality, Section, SectionName, Source } from './types';

export const MAX_TEXT = 60_000;

/** Same text, tidy: one kind of quote, dash, bullet and space, and no hidden characters. */
export function normalise(raw: string): string {
  return raw.normalize('NFKC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\ue000-\uf8ff]/g, (c) => (c === '\uf0b7' || c === '\uf0a7' ? '•' : ''))
    .replace(/[\u2018\u2019\u201b]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[●◦▪■▸►‣⁃∙·○➢✓✔❖]/g, '•')
    .replace(/[^\S\n]+/g, ' ').split('\n').map((l) => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const headings: [SectionName, RegExp][] = [
  ['summary', /^(?:professional |career |personal )?(?:summary|profile|objective)$|^about(?: me)?$|^career objective$/],
  ['skills', /^(?:technical |key |core |professional |relevant |it )?skills?(?: (?:set|summary|and tools|& tools|and technologies|& technologies|and interests))?$|^(?:tools|technologies|tech stack|technical proficiency|core competencies|competencies)(?: (?:and|&) \w+)?$/],
  ['experience', /^(?:work |professional |industry |relevant |employment |internship )?(?:experience|history)s?$|^employment$|^(?:work experience|experience) (?:and|&) internships?$|^internships?(?: (?:and|&) training)?$/],
  ['projects', /^(?:academic |personal |key |major |selected |relevant |technical |course )?projects?(?: (?:work|experience|undertaken))?$/],
  ['education', /^education(?:al)?(?: (?:qualifications?|background|details|and training|history))?$|^academics?(?: (?:qualifications?|background|details))?$|^qualifications?$/],
  ['certifications', /^(?:licen[sc]es? (?:and|&) )?(?:certifications?|certificates?|courses|training)(?: (?:and|&) (?:certifications?|certificates?|courses|training|licen[sc]es))?$/],
  ['achievements', /^(?:key )?(?:achievements?|awards?|honou?rs?|accomplishments?)(?: (?:and|&) (?:achievements?|awards?|honou?rs?))?$/],
  ['publications', /^(?:research |papers? (?:and|&) )?publications?$|^research(?: papers?)?$/],
  ['activities', /^(?:extra-?\s?curricular|co-?curricular|leadership|volunteer(?:ing)?|positions? of responsibility)(?: (?:activities|experience|work|and activities|& activities))?$|^activities$/],
  ['other', /^(?:languages(?: known)?|hobbies|interests|hobbies (?:and|&) interests|declaration|references?|personal (?:details|information)|contact(?: (?:details|information))?|links)$/],
];
export function headingOf(line: string): SectionName | null {
  if (line.length > 48) return null;
  const plain = line.toLowerCase().replace(/^[•*#\d.\s-]+|[\s:_-]+$/g, '').replace(/\s+/g, ' ');
  // Some designs put a space between the letters: "P R O J E C T S"
  const tight = /^(?:\w ){3,}\w$/.test(plain) ? plain.replace(/ /g, '') : plain;
  return headings.find(([, r]) => r.test(tight))?.[0] ?? null;
}

const bullet = /^\s*(?:[•*]|-(?=\s)|\d{1,2}[.)](?=\s))\s*/;
export function toSections(text: string): Section[] {
  const out: Section[] = [{ name: 'header', heading: null, lines: [] }];
  text.split('\n').forEach((raw, i) => {
    const name = headingOf(raw);
    if (name) { out.push({ name, heading: raw.trim(), lines: [] }); return; }
    // "Skills: Python, SQL" on one line
    const same = raw.match(/^([A-Za-z &]{4,30}):\s+(\S.*)$/), inline = same && out[out.length - 1].name !== 'skills' ? headingOf(same[1]) : null;
    if (same && inline && ['skills', 'certifications', 'education'].includes(inline)) { out.push({ name: inline, heading: same[1], lines: [{ n: i + 1, text: same[2], bullet: false }] }); return; }
    out[out.length - 1].lines.push({ n: i + 1, text: raw.replace(bullet, ''), bullet: bullet.test(raw) });
  });
  return out;
}

export const cut = (t: string, max = 240) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s; };
export const sourceOf = (l: { n: number; text: string }): Source => ({ line: l.n, excerpt: cut(l.text) });

const squash = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}+#%]+/gu, ' ').trim();
/** True when a quote is really in the text. Spacing, line breaks and punctuation may differ. */
export function contains(text: string, quote: string): boolean {
  const q = squash(quote);
  return q.length > 0 && ` ${squash(text)} `.includes(` ${q} `);
}

export function extractionQuality(text: string, pages: number | null): Quality {
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)), warnings: string[] = [];
  const letters = (text.match(/[\p{L}\p{N}]/gu) ?? []).length, visible = text.replace(/\s/g, '').length || 1;
  const odd = (text.match(/\ufffd/g) ?? []).length / visible, single = words.filter((w) => w.length === 1).length / (words.length || 1);
  if (words.length < 80) warnings.push(`We could read only ${words.length} words, so parts of the resume may be missing.`);
  if (pages && words.length / pages < 60) warnings.push('Some pages have almost no text. They may be pictures or scans, which we cannot read.');
  if (letters / visible < 0.6 || odd > 0.01) warnings.push('Many characters could not be read. Export the file again from Word or Google Docs.');
  if (single > 0.35) warnings.push('Letters are spaced apart in this file, so some words may be broken.');
  const known = toSections(text).filter((s) => s.heading).length;
  if (known < 2) warnings.push('We found few standard headings, so some details may be in the wrong place.');
  return { status: words.length < 40 || letters / visible < 0.4 ? 'poor' : warnings.length ? 'partial' : 'good', words: words.length, pages, warnings };
}
/** Too little text to say anything true about the resume: a scan, a photo or an empty file. */
export const unreadable = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '').length < 80;
