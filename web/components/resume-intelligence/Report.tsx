'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { projectCriteria, type Criterion, type EvidenceKind, type Match } from '@/lib/resume-intel/types';
import { api, messageOf, type Assessment, type Progress } from './api';
import { count, day, Empty, Failed, Loading, personOf, Score, useLoad } from './ui';

export const stateName: Record<Match['state'], string> = { demonstrated: 'Shown in use', listed: 'Only listed', unverified: 'Weak claim', inferred: 'Guess', related: 'Similar skill', absent: 'Missing' };
const kinds: [EvidenceKind, string, string][] = [
  ['DEMONSTRATED', 'Shown in use', 'A project, job or achievement names it.'], ['EXPLICIT', 'Only listed', 'It is on the resume, but nothing shows it in use.'],
  ['UNVERIFIED', 'Weak claim', 'The wording says it is being learned or is only a little known.'], ['INFERRED', 'Guess, not confirmed', 'Not on the resume. Another skill suggests it.'],
];
const level = { strong: 'Well described', developing: 'Partly described', weak: 'Weakly described' }, ratings = { clear: 'Clear', partial: 'In part', missing: 'Missing' };

export default function Report() {
  const id = useSearchParams().get('id'), { data: a, error, reload } = useLoad<Assessment>(id ? `/assessments/${id}` : null);
  if (!id) return <Empty title="No report chosen"><p><Link href="/resume-intelligence/history">Choose one from your reports</Link></p></Empty>;
  if (error) return <Failed message={error} retry={reload} />;
  if (!a) return <Loading rows={8} />;
  if (!a.report) return <Unfinished a={a} done={reload} />;
  const r = a.report, p = r.profile, todo = r.recommendations.filter((x) => x.state === 'open');
  return (
    <article className="ri-report">
      <header>
        <p className="no-print"><Link href="/resume-intelligence/history">All reports</Link></p>
        <h1>{personOf(a)}</h1>
        <p className="lead">Compared with <b>{a.jobTitle}</b> on {day(a.createdAt)}. {a.mode === 'ai' && r.mode === 'ai' ? `Read with rules and ${r.versions.model}.` : 'Read with rules, without AI.'}</p>
        {a.outdated && <div className="ri-note no-print"><p>{a.outdated === 'job_deleted' ? 'This job was deleted. The report shows it as it was.' : 'The job changed after this report.'}</p>{a.outdated === 'job_changed' && <Link className="quiet" href={`/resume-intelligence/screen?resume=${a.resumeId}&job=${a.jobId}`}>Compare again</Link>}</div>}
        {r.notes.length > 0 && <div className="ri-note"><ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul></div>}
        <div className="ri-scores"><Score big label="Suitability for this job" value={r.scores.overall} /><Score label="Technical skills" value={r.scores.technical} /><Score label="Readability for software" value={r.readability.score} /></div>
        <p className="soft">Suitability is our own estimate from this resume. It is not a chance of getting the job, and it must not be the only reason to accept or reject a person. Readability is separate and does not change it.</p>
        <p className="actions no-print"><Link className="main" href={`/resume-intelligence/improve?id=${a.id}`}>Improve this resume{todo.length ? ` (${todo.length})` : ''}</Link><button className="quiet" onClick={() => print()}>Print or save as PDF</button></p>
      </header>

      <section className="ri-block"><h2>How the score was made</h2>
        <p className="soft">{r.scores.assessedWeight < 100 ? `We could judge ${r.scores.assessedWeight}% of the full score. Parts without data were left out, and the others count more.` : 'Every part could be judged.'} The weights are starting assumptions, not proven hiring rules.</p>
        <ul className="ri-dimensions">{r.scores.dimensions.map((d) => <li key={d.key}>
          <div><b>{d.label}</b><span>{d.score === null ? 'Left out' : `${d.score} of 100`}</span></div>{d.score !== null && <progress max={100} value={d.score} aria-label={d.label} />}
          <p>{d.explanation}</p>
          <details><summary>Counts for {d.effectiveWeight}% here{d.effectiveWeight !== d.weight ? `, normally ${d.weight}%` : ''}. See how</summary><p>{d.method}</p>{d.evidence.length > 0 && <ul>{d.evidence.map((e) => <li key={e}>{e}</li>)}</ul>}</details>
        </li>)}</ul>
      </section>

      <section className="ri-block"><h2>Skills for this job</h2>
        <Matches title="Required" list={r.required} /><Matches title="Preferred" list={r.preferred} />
        {(r.domains.length > 0 || r.certifications.length > 0) && <ul className="ri-plain">{r.domains.map((d) => <li key={d.name}>Industry: {d.name} {d.found ? 'is on the resume' : 'was not found'}. This is not scored.</li>)}{r.certifications.map((c) => <li key={c.name}>Certification: {c.name} {c.found ? 'found' : 'not found'}.</li>)}</ul>}
      </section>

      <section className="ri-block"><h2>Projects</h2>
        {!r.projects.length ? <p>No projects found on this resume.</p> : <ul className="ri-projects">{r.projects.map((x) => <li key={x.id}>
          <h3>{x.title}</h3><p><span className="ri-tag" data-kind={x.level === 'strong' ? 'good' : x.level === 'weak' ? 'poor' : 'partial'}>{level[x.level]}: {x.quality} of 100</span> {x.relevantSkills.length ? `Uses ${x.relevantSkills.join(', ')} from this job.` : 'Uses none of the skills in this job.'}</p>
          <table><caption className="sr-only">What the text of {x.title} says</caption><tbody>{(Object.keys(projectCriteria) as Criterion[]).map((k) => { const c = x.criteria[k]; return <tr key={k} data-rating={c.rating}><th scope="row">{projectCriteria[k]}</th><td>{ratings[c.rating]}{c.method === 'ai' ? ' (AI)' : ''}</td><td>{c.excerpt ? `“${c.excerpt}”` : k === 'deployment' ? 'The text does not say that it is online.' : ''}</td></tr>; })}</tbody></table>
        </li>)}</ul>}
        <p className="soft">This judges how a project is described. We cannot see the project itself.</p>
      </section>

      <section className="ri-block ri-two"><div><h2>Work</h2>{p.experience.length ? <ul className="ri-plain">{p.experience.map((e) => <li key={e.source.line}><b>{e.title}</b><br />{e.from ? `${e.from} to ${e.to}, ${count(e.months ?? 0, 'month')}` : 'Dates not found'}{e.internship ? ', internship' : ''}</li>)}</ul> : <p>No work experience found.</p>}</div>
        <div><h2>Education</h2>{p.education.length ? <ul className="ri-plain">{p.education.map((e) => <li key={e.source.line}><b>{e.degree}</b>{(e.institution && !e.degree.includes(e.institution) || e.year && !e.degree.includes(String(e.year))) && <><br />{[e.institution, e.year].filter(Boolean).join(', ')}</>}</li>)}</ul> : <p>No education found.</p>}{p.certifications.length > 0 && <><h3>Certifications</h3><ul className="ri-plain">{p.certifications.map((c) => <li key={c.line}>{c.excerpt}</li>)}</ul></>}</div></section>

      <section className="ri-block"><h2>All skills on this resume</h2>{kinds.map(([kind, title, help]) => { const list = r.skills.filter((s) => s.kind === kind); return list.length > 0 && <div key={kind} className="ri-kind"><h3>{title} <span className="soft">({list.length})</span></h3><p className="soft">{help}</p><ul>{list.map((s) => <li key={s.id}><details><summary>{s.name}{s.method === 'ai' ? ' (AI)' : ''}</summary><p>{s.explanation}</p>{s.excerpts.map((e) => <blockquote key={e.line}>{e.excerpt} <cite>line {e.line}</cite></blockquote>)}<p className="soft">{s.category}, {s.confidence} confidence</p></details></li>)}</ul></div>; })}</section>

      <section className="ri-block"><h2>Readability for software</h2><ul className="ri-checks">{r.readability.checks.map((c) => <li key={c.title} data-ok={c.ok || undefined}><b>{c.title}</b>{!c.ok && <p>{c.help}</p>}</li>)}</ul></section>

      <section className="ri-block"><h2>What to do next</h2>{todo.length ? <><ol className="ri-next">{todo.slice(0, 6).map((x) => <li key={x.id}><b>{x.title}</b><p>{x.detail}</p></li>)}</ol><p className="no-print"><Link href={`/resume-intelligence/improve?id=${a.id}`}>{todo.length > 6 ? `See all ${todo.length} suggestions` : 'Open the suggestions'}</Link></p></> : <p>No open suggestions.</p>}</section>
      <footer className="soft">Report {a.run} for this resume and job. Rules {r.versions.rules}, scoring {r.versions.scoring}{r.versions.prompts ? `, model ${r.versions.model}, ${r.versions.prompts}` : ''}.</footer>
    </article>
  );
}

function Matches({ title, list }: { title: string; list: Match[] }) {
  if (!list.length) return null;
  const order: Match['state'][] = ['absent', 'related', 'inferred', 'unverified', 'listed', 'demonstrated'], sorted = [...list].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
  return <><h3>{title}: {list.filter((m) => m.state === 'demonstrated').length} of {list.length} shown in use</h3><table className="ri-matches"><thead><tr><th scope="col">Skill</th><th scope="col">On the resume</th><th scope="col">Why</th></tr></thead><tbody>{sorted.map((m) => <tr key={m.requirement.label}><th scope="row">{m.requirement.label}</th><td><span className="ri-tag" data-kind={m.state}>{stateName[m.state]}</span></td><td>{m.note}{m.evidence?.excerpts[0] && <blockquote>{m.evidence.excerpts[0].excerpt} <cite>line {m.evidence.excerpts[0].line}</cite></blockquote>}</td></tr>)}</tbody></table></>;
}

function Unfinished({ a, done }: { a: Assessment; done: () => void }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [now, setNow] = useState<Progress>(a), left = now.steps.find((s) => s.state === 'todo');
  const go = async () => {
    setBusy(true); setError(null);
    try { for (;;) { const p = await api<Progress>(`/assessments/${a.id}/step`, { method: 'POST' }); setNow(p); if (p.status !== 'running') break; if (p.busy) await new Promise((r) => setTimeout(r, 3000)); } done(); }
    catch (e) { setError(messageOf(e)); } finally { setBusy(false); }
  };
  return <><h1>{personOf(a)}</h1>{now.status === 'failed' ? <Failed message="This report could not be made. Your resume and job are safe." /> : <p className="lead">This report is not finished. {left ? `Next: ${left.label}.` : ''}</p>}<p className="actions">{now.status === 'running' && <button className="main" disabled={busy} onClick={() => void go()}>{busy ? 'Working…' : 'Continue'}</button>}{a.jobId && <Link className="quiet" href={`/resume-intelligence/screen?resume=${a.resumeId}&job=${a.jobId}`}>Start again</Link>}</p>{error && <p className="problem" role="alert">{error}</p>}</>;
}
