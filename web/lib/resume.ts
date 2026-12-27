export type CheckKey = 'email' | 'phone' | 'linkedin' | 'work-link' | 'education' | 'skills' | 'projects' | 'results' | 'length' | 'personal' | 'phrases';
export type Check = { key: CheckKey; ok: boolean; title: string; help: string };

const heading = (text: string, words: string) => new RegExp(`^[\\s•*#-]*(?:${words})\\b.{0,30}$`, 'im').test(text);

/** Plain checks a student can act on. There is no score: every company uses a different system. */
export function checkResume(text: string, pages: number | null): Check[] {
  const words = text.split(/\s+/).filter((w) => /[a-z0-9]/i.test(w)).length;
  const list: Check[] = [];
  const add = (key: CheckKey, ok: boolean, title: string, help: string) => list.push({ key, ok, title, help });
  const email = /[\w.+-]+@[\w-]+\.[\w.]+/.test(text);
  const phone = /(?:\+?91[\s-]?|\b0)?\b[6-9]\d{4}[\s-]?\d{5}\b|\+\d[\d\s-]{8,14}\d/.test(text);
  add('email', email, email ? 'Email address found' : 'No email address found', 'Write your email as normal text near your name, not as an icon or picture.');
  add('phone', phone, phone ? 'Phone number found' : 'No phone number found', 'Add a mobile number that you answer.');
  const profile = /linkedin\.com\/|\blinkedin\b/i.test(text);
  add('linkedin', profile, profile ? 'LinkedIn found' : 'No LinkedIn link found', 'Add your LinkedIn address, for example linkedin.com/in/yourname.');
  const work = /github\.com|gitlab\.com|behance\.net|kaggle\.com|dribbble\.com|\.vercel\.app|netlify\.app|github\.io|\bportfolio\b/i.test(text);
  add('work-link', work, work ? 'Link to your work found' : 'No link to your work found', 'Add GitHub, a portfolio or another place where a recruiter can see what you made.');
  for (const [name, words2, help] of [
    ['Education', 'education|academics?|academic (?:details|background|qualifications?)|qualifications?', 'Add a heading "Education" with your course, college, year and marks.'],
    ['Skills', '(?:technical |key |core )?skills?|technologies|tech stack|tools', 'Add a heading "Skills" and list the tools you can really use.'],
    ['Projects', '(?:academic |personal |key |major )?projects?', 'Add a heading "Projects". For a fresher this is the most useful part.'],
  ]) { const ok = heading(text, words2); add(name.toLowerCase() as CheckKey, ok, ok ? `${name} heading found` : `No ${name} heading found`, help); }
  const lines = text.split('\n').map((l) => l.trim());
  const results = lines.filter((l) => l.split(/\s+/).length > 5 && !/@|linkedin|github\.com/i.test(l) && /\b\d+(?:[.,]\d+)?\s?(?:%|\+|x\b|k\b|hours?|days?|users?|rows?|records?|students?|people|seconds?|minutes?|members?|pages?|images?|orders?|customers?|screens?|tests?|lakhs?)/i.test(l)).length;
  add('results', results >= 2, results >= 2 ? 'Results with numbers found' : 'Few results with numbers', 'Say how much or how many, if it is true: "cleaned 12,000 rows of sales data" says more than "worked on data".');
  const long = pages !== null ? pages > 2 || words > 900 : words > 900;
  const short = words < 150;
  add('length', !long && !short, long ? 'Too long for a fresher' : short ? 'Very little text' : 'Good length', long ? 'Aim for one page. Keep the projects that match the job.' : `We could read only ${words} words. Describe each project in two or three lines.`);
  const personal = [['date of birth', /date of birth|\bD\.?O\.?B\b/i], ['father’s or mother’s name', /(?:father|mother)['’]?s?\s+name/i], ['marital status', /marital status/i], ['religion or caste', /\b(?:religion|caste)\b/i], ['passport or Aadhaar number', /\baadhaa?r\b|passport (?:no|number)/i]].filter(([, r]) => (r as RegExp).test(text)).map(([n]) => n);
  add('personal', !personal.length, personal.length ? `Remove: ${personal.join(', ')}` : 'No unneeded personal details', 'Employers do not need this to shortlist you, and it is private.');
  const empty = ['hardworking', 'hard working', 'team player', 'quick learner', 'fast learner', 'responsible for', 'go-getter', 'self-motivated', 'worked on'].filter((p) => text.toLowerCase().includes(p));
  add('phrases', !empty.length, empty.length ? `Weak phrases: ${empty.join(', ')}` : 'No weak phrases found', 'Replace each one with what you did: "Built a login page used by 40 students".');
  return list;
}
