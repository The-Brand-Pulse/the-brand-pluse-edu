'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, messageOf, type JobItem, type Page, type Progress, type ResumeItem } from './api';
import { useSession } from './Shell';
import { Empty, Failed, Loading, Pager, personOf, useLoad } from './ui';

type Run = { id: string; reused: boolean; progress: Progress | null; error: string | null };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Screen() {
  const { ai } = useSession(), query = useSearchParams(), [page, setPage] = useState(1), [jobPage, setJobPage] = useState(1);
  const resumes = useLoad<Page<ResumeItem>>(`/resumes?page=${page}`), jobs = useLoad<Page<JobItem>>(`/jobs?page=${jobPage}`), health = useLoad<{ ok: boolean; message: string }>(ai ? '/ai' : null);
  const [picked, setPicked] = useState<string[]>(() => (query.get('resume') ? [query.get('resume')!] : [])), [job, setJob] = useState(query.get('job') ?? ''), [withAi, setWithAi] = useState<boolean | null>(null);
  const [runs, setRuns] = useState<Run[]>([]), [working, setWorking] = useState(false), [error, setError] = useState<string | null>(null), live = useRef(true), top = useRef<HTMLHeadingElement>(null);
  // Leaving the page stops the asking. The work already done is saved, and History can continue it.
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const useAi = ai && !!health.data?.ok && (withAi ?? true);

  const finish = async (id: string) => {
    const set = (change: Partial<Run>) => { if (live.current) setRuns((all) => all.map((r) => (r.id === id ? { ...r, ...change } : r))); };
    set({ error: null });
    for (let tries = 0; live.current;) {
      try {
        const progress = await api<Progress>(`/assessments/${id}/step`, { method: 'POST' });
        set({ progress }); tries = 0;
        if (progress.status !== 'running') return;
        if (progress.busy) await wait(3000);
      } catch (e) { if (++tries >= 3) { set({ error: messageOf(e) }); return; } await wait(1500 * tries); }
    }
  };
  const start = async (again = false) => {
    if (!picked.length || !job) { setError(!picked.length ? 'Choose at least one resume.' : 'Choose a job.'); return; }
    setWorking(true); setError(null);
    try {
      const { items } = await api<{ items: { id: string; reused: boolean }[] }>('/assessments', { method: 'POST', data: { resumeIds: picked, jobId: job, ai: useAi, again } });
      setRuns(items.map((i) => ({ ...i, progress: null, error: null })));
      requestAnimationFrame(() => top.current?.focus());
      for (const i of items) await finish(i.id);
    } catch (e) { setError(messageOf(e)); } finally { if (live.current) setWorking(false); }
  };

  if (resumes.error || jobs.error) return <Failed message={(resumes.error ?? jobs.error)!} retry={() => { resumes.reload(); jobs.reload(); }} />;
  if (!resumes.data || !jobs.data) return <><h1>Compare with a job</h1><Loading rows={5} /></>;
  if (!resumes.data.total || !jobs.data.total) return <><h1>Compare with a job</h1><Empty title={!resumes.data.total ? 'Add a resume first' : 'Add a job first'}><p>You need one of each.</p><p className="actions"><Link className="main" href={!resumes.data.total ? '/resume-intelligence/resumes' : '/resume-intelligence/jobs?new=1'}>{!resumes.data.total ? 'Add a resume' : 'Add a job'}</Link></p></Empty></>;
  return (
    <>
      <h1>Compare with a job</h1>
      <p className="lead">Choose one job and up to ten resumes. The score helps a person to look closer. It must not decide on its own.</p>
      <form className="ri-form" onSubmit={(e) => { e.preventDefault(); void start(); }}>
        <div className="ri-two">
          <fieldset disabled={working}><legend>Job</legend><ul className="ri-pick">{jobs.data.items.map((j) => <li key={j.id}><label><input type="radio" name="job" value={j.id} checked={job === j.id} onChange={() => setJob(j.id)} /><span><b>{j.title}</b><small>{j.required} required, {j.preferred} preferred</small></span></label></li>)}</ul><Pager {...jobs.data} go={setJobPage} /></fieldset>
          <fieldset disabled={working}><legend>Resumes</legend><ul className="ri-pick">{resumes.data.items.map((r) => <li key={r.id}><label><input type="checkbox" checked={picked.includes(r.id)} disabled={!picked.includes(r.id) && picked.length >= 10} onChange={(e) => setPicked(e.target.checked ? [...picked, r.id] : picked.filter((x) => x !== r.id))} /><span><b>{personOf(r)}</b><small>{r.fileName}</small></span></label></li>)}</ul><Pager {...resumes.data} go={setPage} /></fieldset>
        </div>
        {ai && <label className="ri-check"><input type="checkbox" checked={useAi} disabled={working || !health.data?.ok} onChange={(e) => setWithAi(e.target.checked)} /><span>Also read with the AI model on this computer. It takes about one to five minutes for each resume, finds more in the projects and rewrites weak lines. <span className="soft">{health.data?.message ?? health.error ?? 'Looking for the model…'}</span></span></label>}
        <p className="actions"><button className="main" disabled={working}>{working ? 'Working…' : 'Start'}</button></p>
        {error && <p className="problem" role="alert">{error}</p>}
      </form>
      {runs.length > 0 && <section className="ri-block" aria-live="polite">
        <h2 ref={top} tabIndex={-1}>{runs.every((r) => r.progress?.status === 'done') ? 'Ready' : 'Progress'}</h2>
        {working && useAi && <p className="soft">Keep this page open. If you leave, the finished steps are saved and you can continue from Reports.</p>}
        <ul className="ri-list">{runs.map((r) => { const p = r.progress, steps = p?.steps ?? [], now = steps.find((s) => s.state === 'todo'); return (
          <li key={r.id}>
            <div><b>{p ? personOf(p) : 'Waiting'}</b><span className="soft">{r.error ?? (p?.status === 'done' ? (r.reused ? 'Nothing changed since the last time, so this is the same report.' : 'Finished') : p?.status === 'failed' ? 'This one did not work.' : p?.busy ? 'Another tab is working on it.' : now?.label ?? 'Waiting for its turn')}</span></div>
            {p?.status === 'running' ? <progress max={steps.length} value={steps.filter((s) => s.state !== 'todo').length} aria-label="Steps done" /> : <span />}
            <span className="ri-row-actions">{p?.status === 'done' && <Link href={`/resume-intelligence/report?id=${r.id}`}>Open the report</Link>}{r.error && <button type="button" className="ri-link" onClick={() => void finish(r.id)}>Continue</button>}</span>
          </li>); })}</ul>
        {!working && runs.some((r) => r.reused || r.progress?.status === 'failed') && <button type="button" className="quiet" onClick={() => void start(true)}>Run again anyway</button>}
      </section>}
    </>
  );
}
