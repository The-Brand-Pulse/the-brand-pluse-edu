import { describe, expect, it } from 'vitest';
import { extractProfile, period } from '@/lib/resume-intel/extract';
import { readJob } from '@/lib/resume-intel/job';
import { extractionQuality, headingOf, normalise, unreadable } from '@/lib/resume-intel/text';
import { jobInput, jobRequirements } from '@/lib/resume-intel/types';
import { fixture } from '../files';

const now = new Date('2026-12-15'), read = (name: string) => extractProfile(normalise(fixture(name)), now);

describe('text', () => {
  it('cleans quotes, bullets, dashes and hidden characters', () => { expect(normalise('●  Built\u200b “it”\r\n\r\n\r\n\r\n2021–2022')).toBe('• Built "it"\n\n2021-2022'); });
  it('knows headings and does not take sentences for headings', () => {
    for (const [t, s] of [['WORK EXPERIENCE', 'experience'], ['Academic Projects:', 'projects'], ['P R O J E C T S', 'projects'], ['Technical Skills', 'skills'], ['Awards and Achievements', 'achievements']]) expect(headingOf(t), t).toBe(s);
    expect(headingOf('I have experience in projects')).toBeNull();
  });
  it('sees when a file has no usable text', () => {
    expect(unreadable('')).toBe(true); expect(unreadable('Page 1\nPage 2')).toBe(true); expect(unreadable(fixture('fresher'))).toBe(false);
    expect(extractionQuality('one two three', 3).status).toBe('poor'); expect(extractionQuality(normalise(fixture('fresher')), 1).status).toBe('good');
  });
});

describe('profile', () => {
  it('reads the main facts of a fresher', () => {
    const p = read('fresher');
    expect(p.name).toMatchObject({ value: 'Meera Kulkarni', confidence: 'medium', method: 'rules', verification: 'stated_in_resume', source: { line: 1 } });
    expect(p.email.value).toBe('meera.kulkarni@example.com'); expect(p.phone.value).toBe('+91 98765 00001');
    expect(p.education.map((e) => [e.level, e.institution, e.year])).toEqual([['bachelor', 'Example College of Engineering', 2026], ['school', 'Example Junior College', 2022]]);
    expect(p.projects.map((x) => x.title)).toEqual(['Library Seat Booking', 'Weather Dashboard']);
    expect(p.projects[0].lines).toHaveLength(4); expect(p.experienceMonths).toBeNull();
    expect(p.certifications[0].excerpt).toContain('Coursera'); expect(p.activities).toHaveLength(1);
  });
  it('adds up work without counting overlap twice', () => {
    const p = read('experienced');
    expect(p.experience.map((e) => [e.title, e.months])).toEqual([['Senior Software Engineer | Example Payments Pvt Ltd', 70], ['Software Engineer | Sample Tech Solutions', 44]]);
    expect(p.experienceMonths).toBe(114);
    expect(extractProfile('EXPERIENCE\nJob A | Jan 2020 - Dec 2020\n• did things here\nJob B | Jul 2020 - Jun 2021\n• did things there', now).experienceMonths).toBe(18);
  });
  it('knows an internship', () => { expect(read('data-analyst').experience[0]).toMatchObject({ internship: true, months: 6 }); });
  it('splits projects without blank lines between them', () => { expect(read('software-developer').projects.map((p) => p.title)).toEqual(['Hostel Expense Splitter', 'Code Snippet Manager']); });
  it('says nothing instead of guessing', () => {
    const p = extractProfile(normalise('some text without any structure that goes on for a while\nand another line'), now);
    for (const f of [p.name, p.email, p.phone, p.summary]) expect(f).toEqual({ value: null, source: null, confidence: null, method: 'rules', verification: 'not_found' });
    expect([p.education, p.experience, p.projects]).toEqual([[], [], []]);
    expect(extractProfile('', now).experienceMonths).toBeNull();
  });
  it('reads dates in several forms', () => {
    expect(period('06/2022 - 08/2022', now)?.months).toBe(3); expect(period("Jan '24 to Mar '24", now)?.months).toBe(3); expect(period('2019-2021', now)?.months).toBe(36);
    expect(period('Nov 2026 - Present', now)?.months).toBe(2); expect(period('Mar 2024 - Jan 2024', now)).toBeNull();
  });
  it('stays fast with a very long resume', () => {
    const long = normalise(`${fixture('experienced')}\n${'• Built a service in Java with Spring Boot and tested it with JUnit for the team\n'.repeat(700)}`), t = performance.now();
    extractProfile(long, now); expect(performance.now() - t).toBeLessThan(1500);
  });
});

describe('job posts', () => {
  it('separates required, preferred and either-or skills', () => {
    const j = readJob(fixture('job-data-analyst'));
    expect(j.required.map((r) => r.label)).toEqual(['SQL', 'Excel', 'Power BI or Tableau', 'Statistics']);
    expect(j.required[2].skills).toEqual(['power-bi', 'tableau']); expect(j.preferred.map((r) => r.label)).toEqual(['Python', 'Pandas', 'Apache Airflow']);
    expect(j).toMatchObject({ minYears: 0, education: 'bachelor' }); expect(j.responsibilities).toHaveLength(2);
    expect(JSON.stringify(j)).not.toContain('Snowflake');
  });
  it('reads years, certifications and the lower of two degrees', () => {
    expect(readJob(fixture('job-backend'))).toMatchObject({ minYears: 5, certifications: ['AWS certification'], domains: ['Fintech'] });
    expect(readJob(fixture('job-frontend')).education).toBe('diploma');
  });
  it('gives an empty list for an empty post and always fits the schema', () => {
    expect(readJob('').required).toEqual([]);
    for (const n of ['job-data-analyst', 'job-backend', 'job-frontend']) expect(jobRequirements.safeParse(readJob(fixture(n))).success).toBe(true);
    expect(jobInput.safeParse({ title: '', requirements: {} }).success).toBe(false);
  });
});
