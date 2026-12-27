'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { find, keywords } from '@/content/keywords';
import { readPdf } from '@/lib/read-file';
import { checkResume, type Check } from '@/lib/resume';

type RoleItem = { slug: string; name: string; skills: { slug: string; name: string }[] };
type Word = { name: string; skill: string };
type Result = { checks: Check[]; have: Word[]; missing: Word[]; from: string; none: boolean };

const MAX = 8 * 1024 * 1024;

export default function ResumeCheck({ roles }: { roles: RoleItem[] }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ name: string; pages: number } | null>(null);
  const [role, setRole] = useState('');
  const [job, setJob] = useState('');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<{ field: 'resume' | 'role'; message: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const open = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null); setResult(null);
    const fail = (message: string) => { setProblem({ field: 'resume', message }); if (picker.current) picker.current.value = ''; };
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return fail('Please choose a PDF. For a Word file, copy its text and paste it below.');
    if (f.size > MAX) return fail('This file is larger than 8 MB. Export a smaller PDF, or paste the text below.');
    setReading(true);
    try {
      const pdf = await readPdf(f);
      if (pdf.text.replace(/\s/g, '').length < 80) return fail('We found almost no text in this PDF, so it is probably a picture. Company software may not read it either. Export it again from Word, Google Docs or your resume tool.');
      setText(pdf.text.trim()); setFile({ name: f.name, pages: pdf.pages });
    } catch (e) {
      fail((e as Error)?.name === 'PasswordException' ? 'This PDF has a password. Save a copy without one and try again.' : 'We could not open this PDF. Paste the text below instead.');
    } finally { setReading(false); }
  };

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 80) { setProblem({ field: 'resume', message: 'Choose your resume PDF or paste its text first.' }); document.getElementById('resume-text')?.focus(); return; }
    if (!role && !job.trim()) { setProblem({ field: 'role', message: 'Choose a role, or paste a job description.' }); document.getElementById('role')?.focus(); return; }
    setProblem(null);
    const chosen = roles.find((r) => r.slug === role);
    const useJob = job.trim().length > 0;
    const source = useJob ? Object.keys(keywords) : chosen!.skills.map((s) => s.slug);
    const seen = new Set<string>(), have: Word[] = [], missing: Word[] = [];
    for (const skill of source) for (const entry of keywords[skill] ?? []) {
      const inResume = find(text, entry);
      if (seen.has(inResume.name) || (useJob && !find(job, entry).found)) continue;
      seen.add(inResume.name);
      (inResume.found ? have : missing).push({ name: inResume.name, skill });
    }
    setResult({ checks: checkResume(text, file?.pages ?? null), have, missing, from: useJob ? 'this job description' : chosen!.name, none: seen.size === 0 });
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }); });
  };

  const fix = result?.checks.filter((c) => !c.ok) ?? [], good = result?.checks.filter((c) => c.ok) ?? [];
  return (
    <>
      <form className="tool" onSubmit={check} noValidate>
        <fieldset>
          <legend>Your resume</legend>
          <div className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void open(e.dataTransfer.files[0]); }}>
            <label className="quiet">{file ? 'Choose another PDF' : 'Choose a PDF'}<input ref={picker} className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(e) => void open(e.target.files?.[0])} /></label>
            <span role="status">{reading ? 'Reading your resume…' : file ? `${file.name}, ${file.pages} ${file.pages === 1 ? 'page' : 'pages'}` : 'Your file stays on this device.'}</span>
          </div>
          <label htmlFor="resume-text">{file ? 'This is the text we could read' : 'Or paste the text'}</label>
          <textarea id="resume-text" rows={8} value={text} aria-invalid={problem?.field === 'resume' || undefined} aria-describedby={problem?.field === 'resume' ? 'problem' : undefined} onChange={(e) => { setText(e.target.value); setResult(null); }} />
          {problem?.field === 'resume' && <p className="problem" id="problem" role="alert">{problem.message}</p>}
        </fieldset>
        <fieldset>
          <legend>The job you want</legend>
          <label htmlFor="role">Role</label>
          <select id="role" value={role} aria-invalid={problem?.field === 'role' || undefined} aria-describedby={problem?.field === 'role' ? 'problem' : undefined} onChange={(e) => { setRole(e.target.value); setResult(null); }}>
            <option value="">Choose a role</option>
            {roles.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
          </select>
          <label htmlFor="job">Job description, if you have one</label>
          <textarea id="job" rows={5} value={job} placeholder="Paste it from the job post for a closer check" onChange={(e) => { setJob(e.target.value); setResult(null); }} />
          {problem?.field === 'role' && <p className="problem" id="problem" role="alert">{problem.message}</p>}
        </fieldset>
        <button className="main" disabled={reading}>Check my resume</button>
      </form>

      {result && (
        <section className="result" aria-labelledby="result-title">
          <h2 id="result-title" ref={heading} tabIndex={-1}>{fix.length ? `${fix.length} ${fix.length === 1 ? 'thing' : 'things'} to fix` : 'The basics are in place'}</h2>
          <ul className="fixes">{fix.map((c) => <li key={c.title}><b>{c.title}</b><p>{c.help}</p></li>)}</ul>
          {good.length > 0 && <><h3>Already good</h3><ul className="goods">{good.map((c) => <li key={c.title}>{c.title}</li>)}</ul></>}

          <h2>Words for {result.from}</h2>
          {result.none ? <p>We did not find any skill words that we know in this text. Choose a role instead.</p> : (
            <>
              <h3>Not in your resume</h3>
              {result.missing.length ? <><p>Add a word only if you have really used it. If not, open it and study it.</p><ul className="words">{result.missing.map((w) => <li key={w.name}><Link href={`/learn/${w.skill}`}>{w.name}</Link></li>)}</ul></> : <p>Every word we looked for is there.</p>}
              <h3>In your resume</h3>
              {result.have.length ? <ul className="words" data-have>{result.have.map((w) => <li key={w.name}>{w.name}</li>)}</ul> : <p>None of the words we looked for.</p>}
            </>
          )}
          <p className="soft">This is a simple check of words and layout. It is not a score, because every company uses different software. You do not need every word on the list.</p>
          <p className="actions"><Link className="main" href="/job-ready-pack">Get help with your resume</Link>{role && <Link className="quiet" href={`/roadmap/${role}`}>Open the roadmap</Link>}</p>
        </section>
      )}
    </>
  );
}
