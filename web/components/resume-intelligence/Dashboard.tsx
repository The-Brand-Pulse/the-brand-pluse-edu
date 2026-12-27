'use client';
import Link from 'next/link';
import type { AssessmentItem } from './api';
import { AssessmentTable } from './History';
import { day, Empty, Failed, Loading, useLoad } from './ui';

type Data = { stats: { resumes: number; assessments: number; average: number | null; failed: number; refused: number; jobs: number }; recent: AssessmentItem[]; jobs: { id: string; title: string; updatedAt: string }[] };
export default function Dashboard() {
  const { data, error, reload } = useLoad<Data>('/dashboard');
  if (error) return <Failed message={error} retry={reload} />;
  const s = data?.stats;
  return (
    <>
      <h1>Resume Intelligence</h1>
      <p className="lead">Add a resume, choose a job and see what the resume proves.</p>
      {!data || !s ? <Loading rows={5} /> : <>
        <dl className="ri-stats">
          <div><dt>Resumes read</dt><dd>{s.resumes}</dd></div><div><dt>Reports made</dt><dd>{s.assessments}</dd></div>
          <div><dt>Average suitability</dt><dd>{s.average ?? 'None yet'}</dd></div><div><dt>Problems</dt><dd>{s.failed + s.refused}</dd><dd className="soft">{s.refused} files refused, {s.failed} reports failed</dd></div>
        </dl>
        <p className="actions no-print"><Link className="main" href="/resume-intelligence/resumes">Add a resume</Link><Link className="quiet" href="/resume-intelligence/jobs?new=1">Add a job</Link>{s.resumes > 0 && s.jobs > 0 && <Link className="quiet" href="/resume-intelligence/screen">Compare with a job</Link>}</p>
        <section className="ri-block"><h2>Latest reports</h2>{data.recent.length ? <><AssessmentTable items={data.recent} /><p><Link href="/resume-intelligence/history">All reports</Link></p></> : <Empty title="No reports yet"><p>You need one resume and one job. Then choose “Compare with a job”.</p></Empty>}</section>
        <section className="ri-block"><h2>Jobs</h2>{data.jobs.length ? <ul className="rows">{data.jobs.map((j) => <li key={j.id}><Link href={`/resume-intelligence/jobs?id=${j.id}`}><b>{j.title}</b><span>Changed on {day(j.updatedAt)}</span></Link></li>)}</ul> : <p className="soft">No jobs yet.</p>}</section>
      </>}
    </>
  );
}
