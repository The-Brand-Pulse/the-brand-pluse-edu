'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api, type Assessment, type AssessmentItem, type Page } from './api';
import { stateName } from './Report';
import { day, DeleteButton, Empty, Failed, Loading, Pager, personOf, useLoad } from './ui';

export function AssessmentTable({ items, picked, pick, removed }: { items: AssessmentItem[]; picked?: string[]; pick?: (id: string) => void; removed?: () => void }) {
  return (
    <div className="ri-scroll"><table className="ri-table"><thead><tr>{pick && <th scope="col"><span className="sr-only">Choose</span></th>}<th scope="col">Resume</th><th scope="col">Job</th><th scope="col">Suitability</th><th scope="col">Readability</th><th scope="col">Date</th>{removed && <th scope="col"><span className="sr-only">Actions</span></th>}</tr></thead>
      <tbody>{items.map((a) => <tr key={a.id}>
        {pick && <td><input type="checkbox" aria-label={`Choose the report of ${personOf(a)} for ${a.jobTitle}`} checked={picked!.includes(a.id)} disabled={a.status !== 'done' || !picked!.includes(a.id) && picked!.length >= 2} onChange={() => pick(a.id)} /></td>}
        <th scope="row"><Link href={`/resume-intelligence/report?id=${a.id}`}>{personOf(a)}</Link></th><td>{a.jobTitle}{a.run > 1 ? `, report ${a.run}` : ''}</td>
        <td>{a.status === 'done' ? a.overall ?? 'Not scored' : a.status === 'failed' ? 'Did not work' : 'Not finished'}</td><td>{a.readability ?? ''}</td><td>{day(a.createdAt)}{a.mode === 'ai' ? ', with AI' : ''}</td>
        {removed && <td><DeleteButton what={`the report of ${personOf(a)} for ${a.jobTitle}`} action={() => api(`/assessments/${a.id}`, { method: 'DELETE' })} done={removed} /></td>}
      </tr>)}</tbody></table></div>
  );
}

export default function History() {
  const query = useSearchParams(), router = useRouter(), resume = query.get('resume') ?? '', a = query.get('a'), b = query.get('b'), [page, setPage] = useState(1), [picked, setPicked] = useState<string[]>([]);
  const { data, error, reload } = useLoad<Page<AssessmentItem>>(a && b ? null : `/assessments?page=${page}&resume=${resume}`);
  if (a && b) return <Compare a={a} b={b} />;
  return (
    <>
      <h1>Reports</h1>
      <p className="lead">Every report stays as it was made. Choose two to see what changed.</p>
      {resume && <p><Link href="/resume-intelligence/history">Show the reports of all resumes</Link></p>}
      {error ? <Failed message={error} retry={reload} /> : !data ? <Loading rows={6} /> : !data.items.length ? <Empty title="No reports yet"><p className="actions"><Link className="main" href="/resume-intelligence/screen">Compare with a job</Link></p></Empty> : <>
        <AssessmentTable items={data.items} picked={picked} pick={(id) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])} removed={() => { setPicked([]); reload(); }} />
        <p className="actions"><button className="quiet" disabled={picked.length !== 2} onClick={() => router.push(`/resume-intelligence/history?a=${picked[1]}&b=${picked[0]}`)}>{picked.length === 2 ? 'Compare these two' : 'Choose two reports to compare'}</button></p>
        <Pager {...data} go={setPage} />
      </>}
    </>
  );
}

function Compare({ a, b }: { a: string; b: string }) {
  const one = useLoad<Assessment>(`/assessments/${a}`), two = useLoad<Assessment>(`/assessments/${b}`), error = one.error ?? two.error;
  if (error) return <Failed message={error} />;
  if (!one.data || !two.data) return <Loading rows={6} />;
  // The older report is always on the left
  const [x, y] = one.data.createdAt <= two.data.createdAt ? [one.data, two.data] : [two.data, one.data];
  if (!x.report || !y.report) return <Empty title="One of these reports is not finished"><p><Link href="/resume-intelligence/history">Back to all reports</Link></p></Empty>;
  const diff = (m: number | null, n: number | null) => (m === null || n === null || m === n ? '' : ` (${n > m ? '+' : ''}${n - m})`), rows: [string, number | null, number | null][] = [['Suitability', x.report.scores.overall, y.report.scores.overall], ['Readability', x.report.readability.score, y.report.readability.score], ...x.report.scores.dimensions.map((d): [string, number | null, number | null] => [d.label, d.score, y.report!.scores.dimensions.find((e) => e.key === d.key)?.score ?? null])];
  const list = (r: Assessment) => new Map([...r.report!.required, ...r.report!.preferred].map((m) => [m.requirement.label, stateName[m.state]])), p = list(x), q = list(y), changed = [...new Set([...p.keys(), ...q.keys()])].filter((k) => p.get(k) !== q.get(k));
  const reasons = [x.resumeId !== y.resumeId && 'They use different resume files.', (x.jobId !== y.jobId || x.jobVersion !== y.jobVersion) && 'They use different jobs or versions of the job.', x.report.mode !== y.report.mode && 'Only one of them was read with AI.', x.report.versions.scoring !== y.report.versions.scoring && 'They use different scoring versions, so the numbers do not compare exactly.'].filter(Boolean);
  const head = (r: Assessment) => <th scope="col"><Link href={`/resume-intelligence/report?id=${r.id}`}>{personOf(r)}, {day(r.createdAt)}</Link><br /><span className="soft">{r.jobTitle}, report {r.run}</span></th>;
  return (
    <>
      <p><Link href="/resume-intelligence/history">All reports</Link></p><h1>What changed</h1>
      <p className="lead">{reasons.length ? reasons.join(' ') : 'Both use the same resume and the same job.'}</p>
      <div className="ri-scroll"><table className="ri-table"><thead><tr><th scope="col">Score</th>{head(x)}{head(y)}</tr></thead><tbody>{rows.map(([n, m, k]) => <tr key={n}><th scope="row">{n}</th><td>{m ?? 'Left out'}</td><td>{k ?? 'Left out'}{diff(m, k)}</td></tr>)}</tbody></table></div>
      <section className="ri-block"><h2>Skills that changed</h2>{changed.length ? <div className="ri-scroll"><table className="ri-table"><thead><tr><th scope="col">Skill</th><th scope="col">Before</th><th scope="col">After</th></tr></thead><tbody>{changed.map((k) => <tr key={k}><th scope="row">{k}</th><td>{p.get(k) ?? 'Not in the job'}</td><td>{q.get(k) ?? 'Not in the job'}</td></tr>)}</tbody></table></div> : <p>No skill changed.</p>}</section>
      <section className="ri-block ri-two">{[x, y].map((r) => <div key={r.id}><h2>Suggestions on {day(r.createdAt)}</h2><ul className="ri-plain">{r.report!.recommendations.slice(0, 12).map((s) => <li key={s.id}>{s.title}{s.state !== 'open' ? <span className="soft"> ({s.state === 'done' ? 'done' : 'not for me'})</span> : ''}</li>)}</ul></div>)}</section>
    </>
  );
}
