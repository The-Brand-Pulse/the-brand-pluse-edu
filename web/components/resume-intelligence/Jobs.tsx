'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { getSkill, skillName, skills as known, toSkillId } from '@/lib/resume-intel/taxonomy';
import { educationLevels, seniorities, type JobInput, type JobRequirements, type Requirement } from '@/lib/resume-intel/types';
import { api, messageOf, type Job, type JobItem, type Page } from './api';
import { useSession } from './Shell';
import { count, day, DeleteButton, Empty, Failed, Loading, Pager, useLoad } from './ui';

const blank: JobInput = { title: '', seniority: null, description: '', shared: false, requirements: { required: [], preferred: [], minYears: null, education: null, fields: [], certifications: [], responsibilities: [], domains: [] } };
const levels = { school: 'School', diploma: 'Diploma', bachelor: "Bachelor's degree", master: "Master's degree", doctorate: 'Doctorate' }, stages = { intern: 'Intern', entry: 'Fresher or junior', mid: 'Mid-level', senior: 'Senior', lead: 'Lead' };

export default function Jobs() {
  const query = useSearchParams(), id = query.get('id'), one = useLoad<Job>(id ? `/jobs/${id}` : null);
  if (query.get('new')) return <Form key="new" start={blank} />;
  if (!id) return <List />;
  if (one.error) return <Failed message={one.error} retry={one.reload} />;
  return one.data ? <Form key={`${id}-${one.data.version}`} start={one.data} saved={one.data} /> : <Loading rows={5} />;
}

function List() {
  const [page, setPage] = useState(1), { data, error, reload } = useLoad<Page<JobItem>>(`/jobs?page=${page}`);
  return (
    <>
      <h1>Jobs</h1>
      <p className="lead">Paste a job post. We find the skills in it, and you check them before any resume is compared.</p>
      <p className="actions"><Link className="main" href="/resume-intelligence/jobs?new=1">Add a job</Link></p>
      <section className="ri-block" aria-label="Saved jobs">{error ? <Failed message={error} retry={reload} /> : !data ? <Loading /> : !data.items.length ? <Empty title="No jobs yet"><p>Copy the text of a job you want from any website and add it here.</p></Empty> : <ul className="ri-list">{data.items.map((j) => (
        <li key={j.id}><div><b><Link href={`/resume-intelligence/jobs?id=${j.id}`}>{j.title}</Link></b><span className="soft">{j.seniority ? `${stages[j.seniority]}, ` : ''}{j.required} required and {j.preferred} preferred skills, changed {day(j.updatedAt)}</span></div>
          {j.shared ? <span className="ri-tag">Shared with everyone</span> : <span />}
          <span className="ri-row-actions"><Link href={`/resume-intelligence/screen?job=${j.id}`}>Compare resumes</Link>{j.mine && <DeleteButton what={j.title} action={() => api(`/jobs/${j.id}`, { method: 'DELETE' })} done={reload} />}</span></li>
      ))}</ul>}{data && <Pager {...data} go={setPage} />}</section>
    </>
  );
}

function Form({ start, saved }: { start: JobInput; saved?: Job }) {
  const { ai, user } = useSession(), router = useRouter(), [job, setJob] = useState<JobInput>(start), [busy, setBusy] = useState<'read' | 'ai' | 'save' | null>(null), [error, setError] = useState<string | null>(null), [note, setNote] = useState<string | null>(null);
  const locked = !!saved && !saved.mine, r = job.requirements, change = (part: Partial<JobInput>) => setJob((j) => ({ ...j, ...part })), need = (part: Partial<JobRequirements>) => setJob((j) => ({ ...j, requirements: { ...j.requirements, ...part } }));
  const read = async (withAi: boolean) => {
    if (job.description.trim().length < 30) { setError('Paste the job post first.'); return; }
    setBusy(withAi ? 'ai' : 'read'); setError(null); setNote(null);
    try {
      const found = await api<{ requirements: JobRequirements; seniority: JobInput['seniority']; note: string | null; added: number; ai: boolean }>('/jobs/extract', { method: 'POST', data: { title: job.title, text: job.description, ai: withAi } });
      change({ requirements: found.requirements, seniority: job.seniority ?? found.seniority, title: job.title || (job.description.trim().split('\n')[0].length < 80 ? job.description.trim().split('\n')[0] : '') });
      const n = found.requirements.required.length + found.requirements.preferred.length;
      setNote(found.note ?? `${n ? `Found ${count(n, 'skill')}` : 'We found no skills that we know'}${found.ai ? `, ${found.added} of them only with AI` : ''}. Check the lists below and correct them.`);
    } catch (e) { setError(messageOf(e)); } finally { setBusy(null); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (job.title.trim().length < 2) { setError('Give the job a title.'); document.getElementById('title')?.focus(); return; }
    if (!r.required.length && !r.preferred.length) { setError('Add at least one skill. Use “Find the skills”, or type them below.'); return; }
    setBusy('save'); setError(null);
    const input: JobInput = { title: job.title, seniority: job.seniority, description: job.description, shared: job.shared, requirements: r };
    try { const done = await api<Job>(saved ? `/jobs/${saved.id}` : '/jobs', { method: saved ? 'PUT' : 'POST', data: saved ? { ...input, version: saved.version } : input }); router.push(`/resume-intelligence/screen?job=${done.id}`); }
    catch (x) { setError(messageOf(x)); setBusy(null); }
  };
  return (
    <>
      <p><Link href="/resume-intelligence/jobs">All jobs</Link></p>
      <h1>{!saved ? 'Add a job' : locked ? saved.title : 'Change the job'}</h1>
      {locked && <p className="lead">Someone else shared this job. You can use it but not change it.</p>}
      <form className="ri-form" onSubmit={(e) => void save(e)} noValidate>
        <fieldset disabled={locked || busy === 'save'}>
          <div className="ri-two">
            <div>
              <label htmlFor="description">Job post</label>
              <textarea id="description" rows={16} maxLength={20_000} value={job.description} placeholder="Paste the full text here" onChange={(e) => change({ description: e.target.value })} />
              {!locked && <p className="actions"><button type="button" className="quiet" disabled={!!busy} onClick={() => void read(false)}>{busy === 'read' ? 'Reading…' : 'Find the skills'}</button>{ai && <button type="button" className="quiet" disabled={!!busy} onClick={() => void read(true)}>{busy === 'ai' ? 'The AI model is reading, this can take a minute…' : 'Find the skills with AI'}</button>}</p>}
              <p role="status">{note}</p>
            </div>
            <div>
              <label htmlFor="title">Job title</label><input id="title" value={job.title} maxLength={120} onChange={(e) => change({ title: e.target.value })} />
              <label htmlFor="seniority">Level</label><select id="seniority" value={job.seniority ?? ''} onChange={(e) => change({ seniority: (e.target.value || null) as JobInput['seniority'] })}><option value="">Not said</option>{seniorities.map((s) => <option key={s} value={s}>{stages[s]}</option>)}</select>
              <label htmlFor="years">Years of experience it asks for</label><input id="years" type="number" min={0} max={40} step={0.5} value={r.minYears ?? ''} onChange={(e) => need({ minYears: e.target.value === '' ? null : Math.min(40, Math.max(0, Number(e.target.value))) })} />
              <label htmlFor="education">Education it asks for</label><select id="education" value={r.education ?? ''} onChange={(e) => need({ education: (e.target.value || null) as JobRequirements['education'] })}><option value="">Not said</option>{educationLevels.map((l) => <option key={l} value={l}>{levels[l]}</option>)}</select>
              {user.role !== 'candidate' && <label className="ri-check"><input type="checkbox" checked={job.shared} onChange={(e) => change({ shared: e.target.checked })} /><span>Share this job with everyone who has a workspace. They see the job and never your resumes.</span></label>}
            </div>
          </div>
          <SkillList title="Required skills" help="The resume must show these. If one of several is enough, write “Power BI or Tableau”." list={r.required} set={(required) => need({ required })} move={(x) => need({ required: r.required.filter((y) => y !== x), preferred: [...r.preferred, x] })} moveLabel="Make preferred" />
          <SkillList title="Preferred skills" help="Nice to have. They count less." list={r.preferred} set={(preferred) => need({ preferred })} move={(x) => need({ preferred: r.preferred.filter((y) => y !== x), required: [...r.required, x] })} moveLabel="Make required" />
          <div className="ri-two">
            <Lines id="duties" label="Responsibilities" value={r.responsibilities} set={(responsibilities) => need({ responsibilities })} max={30} length={400} /><Lines id="certs" label="Certifications" value={r.certifications} set={(certifications) => need({ certifications })} />
            <Lines id="fields" label="Fields of study" value={r.fields} set={(fields) => need({ fields })} /><Lines id="domains" label="Industry or project area" value={r.domains} set={(domains) => need({ domains })} />
          </div>
          {!locked && <p className="actions"><button className="main" disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save and choose resumes'}</button></p>}
        </fieldset>
        {error && <p className="problem" role="alert">{error}</p>}
        {locked && <p className="actions"><Link className="main" href={`/resume-intelligence/screen?job=${saved.id}`}>Compare resumes</Link></p>}
      </form>
    </>
  );
}

/** One item for each line. */
function Lines({ id, label, value, set, max = 10, length = 80 }: { id: string; label: string; value: string[]; set: (v: string[]) => void; max?: number; length?: number }) {
  const [text, setText] = useState(value.join('\n')), [last, setLast] = useState(value);
  // "Find the skills" replaces the list from outside, while typing changes it from here
  if (value !== last) { setLast(value); setText(value.join('\n')); }
  return <div><label htmlFor={id}>{label} <span className="soft">(one on each line)</span></label><textarea id={id} rows={3} value={text} onChange={(e) => { setText(e.target.value); const v = e.target.value.split('\n').map((l) => l.trim().slice(0, length)).filter(Boolean).slice(0, max); setLast(v); set(v); }} /></div>;
}

function SkillList({ title, help, list, set, move, moveLabel }: { title: string; help: string; list: Requirement[]; set: (l: Requirement[]) => void; move: (r: Requirement) => void; moveLabel: string }) {
  const [text, setText] = useState(''), id = title.split(' ')[0].toLowerCase();
  const add = () => {
    const fresh = text.split(/[,\n]/).map((t) => t.trim()).filter(Boolean).map((t) => { const ids = [...new Set(t.split(/\s+or\s+/i).map(toSkillId))].slice(0, 6); return { skills: ids, label: ids.map((s) => (getSkill(s) ? skillName(s) : t.split(/\s+or\s+/i).find((x) => toSkillId(x) === s) ?? skillName(s))).join(' or ').slice(0, 80), source: null }; });
    set([...list, ...fresh.filter((f) => !list.some((l) => l.skills.some((s) => f.skills.includes(s))))].slice(0, 40)); setText('');
  };
  return (
    <section className="ri-block">
      <h2>{title}</h2><p className="soft">{help}</p>
      {list.length > 0 && <ul className="ri-chips">{list.map((x) => <li key={x.skills.join()} title={x.source ? `From the job post: ${x.source}` : undefined}><b>{x.label}</b><button type="button" onClick={() => move(x)}>{moveLabel}<span className="sr-only">: {x.label}</span></button><button type="button" onClick={() => set(list.filter((y) => y !== x))}>Remove<span className="sr-only"> {x.label}</span></button></li>)}</ul>}
      <div className="ri-add"><label className="sr-only" htmlFor={`add-${id}`}>Add to {title.toLowerCase()}</label><input id={`add-${id}`} list="ri-skills" value={text} placeholder="For example SQL, Excel" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><button type="button" className="quiet" disabled={!text.trim()} onClick={add}>Add</button></div>
      <datalist id="ri-skills">{known.map((s) => <option key={s.id} value={s.name} />)}</datalist>
    </section>
  );
}
