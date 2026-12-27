'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { readDocx, readPdf } from '@/lib/read-file';
import { CONSENT_VERSION, DOCX, MAX_FILE } from '@/lib/resume-intel/upload';
import { api, messageOf, upload, type Page, type ResumeDetail, type ResumeItem } from './api';
import { useSession } from './Shell';
import { count, day, DeleteButton, Empty, Failed, Loading, Pager, personOf, useLoad } from './ui';

type Item = { key: number; name: string; state: 'reading' | 'sending' | 'done' | 'failed'; share: number; message: string };
const quality = { good: 'Read well', partial: 'Read in part', poor: 'Hard to read' };

export default function Resumes() {
  const { ai, retentionDays, user } = useSession(), [page, setPage] = useState(1), [open, setOpen] = useState<string | null>(null);
  const { data, error, reload } = useLoad<Page<ResumeItem>>(`/resumes?page=${page}`);
  const [agreed, setAgreed] = useState(false), [items, setItems] = useState<Item[]>([]), [ask, setAsk] = useState(false), [over, setOver] = useState(false), next = useRef(0), picker = useRef<HTMLInputElement>(null);
  const busy = items.some((i) => i.state === 'reading' || i.state === 'sending');

  const one = async (file: File) => {
    const key = next.current++, set = (change: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i)));
    setItems((all) => [{ key, name: file.name, state: 'reading', share: 0, message: 'Reading the text' }, ...all]);
    const word = /\.docx$/i.test(file.name) || file.type === DOCX, fail = (message: string) => set({ state: 'failed', message });
    if (!word && !/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return fail(/\.doc$/i.test(file.name) ? 'This is an old Word file. Save it as .docx or PDF.' : 'Choose a PDF or a Word (.docx) file.');
    if (file.size > MAX_FILE) return fail('This file is larger than 5 MB. Export a smaller one.');
    if (!file.size) return fail('This file is empty.');
    let read: { text: string; pages: number | null };
    try { read = await (word ? readDocx(file) : readPdf(file)); }
    catch (e) { return fail((e as Error)?.name === 'PasswordException' ? 'This PDF has a password. Save a copy without one.' : 'We could not open this file. It may be damaged. Export it again.'); }
    const form = new FormData();
    form.set('file', file); form.set('text', read.text); form.set('pages', String(read.pages ?? '')); form.set('consent', CONSENT_VERSION);
    set({ state: 'sending', message: 'Saving' });
    try {
      const saved = await upload<{ name: string | null; quality: ResumeDetail['quality'] }>('/resumes', form, (share) => set({ share }));
      set({ state: 'done', share: 1, message: [saved.name ? `Added for ${saved.name}.` : 'Added. We could not find a name.', ...saved.quality.warnings].join(' ') });
    } catch (e) { fail(messageOf(e)); }
  };
  const add = async (files: FileList | null) => {
    const list = [...(files ?? [])].slice(0, user.role === 'candidate' ? 3 : 20);
    if (!list.length) return;
    if (!agreed) { setAsk(true); document.getElementById('agree')?.focus(); return; }
    // One after the other, so a slow phone does not have to read many files at once
    for (const f of list) await one(f);
    if (picker.current) picker.current.value = '';
    setPage(1); reload();
  };

  return (
    <>
      <h1>Resumes</h1>
      <p className="lead">Add a PDF or a Word file. We read the text first, so you can see what company software sees.</p>
      <section className="ri-upload" aria-label="Add a resume">
        <label className="ri-check"><input id="agree" type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); setAsk(false); }} aria-describedby={ask ? 'agree-problem' : undefined} /><span>I may use {user.role === 'candidate' ? 'this resume' : 'these resumes, and the people in them know about it'}. The file and its text are kept privately for {retentionDays} days or until I delete them. {ai ? 'If I choose AI reading, the model runs on the computer that runs this website and nothing is sent to an outside AI service.' : 'No AI service reads it.'}</span></label>
        {ask && <p className="problem" id="agree-problem" role="alert">Tick this box first, then choose the file again.</p>}
        <div className="drop" data-over={over || undefined} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void add(e.dataTransfer.files); }}>
          <label className="quiet">Choose files<input ref={picker} className="sr-only" type="file" multiple accept=".pdf,.docx,application/pdf" disabled={busy} onChange={(e) => void add(e.target.files)} /></label>
          <span>or drop them here. PDF or DOCX, up to 5 MB each. Scans and photos cannot be read.</span>
        </div>
        {items.length > 0 && <ul className="ri-files" aria-live="polite">{items.map((i) => <li key={i.key} data-state={i.state}><b>{i.name}</b><span>{i.message}{i.state === 'reading' || i.state === 'sending' ? '…' : ''}</span>{i.state === 'sending' && <progress max={1} value={i.share} aria-label={`Upload of ${i.name}`} />}</li>)}</ul>}
      </section>
      <section className="ri-block">
        <h2>Your resumes</h2>
        {error ? <Failed message={error} retry={reload} /> : !data ? <Loading /> : !data.items.length ? <Empty title="No resumes yet"><p>Add your first one above.</p></Empty> : <ul className="ri-list">{data.items.map((r) => (
          <li key={r.id}>
            <div><b>{personOf(r)}</b><span className="soft">{r.name ? `${r.fileName}, ` : ''}added {day(r.createdAt)}, kept until {day(r.expiresAt)}</span></div>
            <span className="ri-tag" data-kind={r.quality}>{quality[r.quality]}</span>
            <span className="ri-row-actions"><button type="button" className="ri-link" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Hide' : 'What we read'}</button><Link href={`/resume-intelligence/screen?resume=${r.id}`}>Compare with a job</Link>{r.assessments > 0 && <Link href={`/resume-intelligence/history?resume=${r.id}`}>{count(r.assessments, 'report')}</Link>}<a href={`/api/resumes/${r.id}/file`} download>Download</a><DeleteButton what={`${personOf(r)} and its reports`} action={() => api(`/resumes/${r.id}`, { method: 'DELETE' })} done={reload} /></span>
            {open === r.id && <Details id={r.id} />}
          </li>
        ))}</ul>}
        {data && <Pager {...data} go={setPage} />}
      </section>
    </>
  );
}

function Details({ id }: { id: string }) {
  const { data, error, reload } = useLoad<ResumeDetail>(`/resumes/${id}`);
  if (error) return <Failed message={error} retry={reload} />;
  if (!data) return <Loading />;
  const p = data.profile, none = <span className="soft">Not found</span>;
  return (
    <div className="ri-details">
      {data.quality.warnings.length > 0 && <div className="ri-note"><ul>{data.quality.warnings.map((w) => <li key={w}>{w}</li>)}</ul></div>}
      <dl className="ri-facts">
        <div><dt>Name</dt><dd>{p.name.value ?? none}{p.name.confidence && <small> {p.name.confidence} confidence</small>}</dd></div>
        <div><dt>Email</dt><dd>{p.email.value ?? none}</dd></div><div><dt>Phone</dt><dd>{p.phone.value ?? none}</dd></div>
        <div><dt>Summary</dt><dd>{p.summary.value ?? none}</dd></div>
        <div><dt>Education</dt><dd>{p.education.length ? p.education.map((e) => <p key={e.source.line}>{e.degree}{e.institution && !e.degree.includes(e.institution) ? `, ${e.institution}` : ''}{e.year && !e.degree.includes(String(e.year)) ? `, ${e.year}` : ''}</p>) : none}</dd></div>
        <div><dt>Work</dt><dd>{p.experience.length ? p.experience.map((e) => <p key={e.source.line}>{e.title}{e.internship && !/intern/i.test(e.title) ? ' (internship)' : ''}{e.months ? `, ${count(e.months, 'month')}` : ', dates not found'}</p>) : none}</dd></div>
        <div><dt>Projects</dt><dd>{p.projects.length ? p.projects.map((e) => <p key={e.id}>{e.title}</p>) : none}</dd></div>
        <div><dt>Certifications</dt><dd>{p.certifications.length ? p.certifications.map((c) => <p key={c.line}>{c.excerpt}</p>) : none}</dd></div>
        {([['Achievements', p.achievements], ['Publications', p.publications], ['Activities', p.activities]] as const).map(([name, list]) => list.length > 0 && <div key={name}><dt>{name}</dt><dd>{list.map((c) => <p key={c.line}>{c.excerpt}</p>)}</dd></div>)}
      </dl>
      <p className="soft">We copy only what the resume says and check none of it with a college or company.</p>
      <details><summary>All the text we read</summary><pre>{data.text}</pre></details>
    </div>
  );
}
