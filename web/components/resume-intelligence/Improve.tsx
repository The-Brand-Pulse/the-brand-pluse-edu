'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { api, messageOf, type Assessment, type SavedRecommendation } from './api';
import { Empty, Failed, Loading, personOf, useLoad } from './ui';

const areas: [SavedRecommendation['area'], string, string][] = [
  ['bullets', 'Lines to rewrite', 'Replace every [gap] with a fact or delete it. Never add a tool or number that is not true.'], ['projects', 'Project descriptions', 'Details that are missing from the text.'],
  ['skills', 'Skills for this job', 'Add a skill only if you have used it.'], ['content', 'Content', 'How the resume is written.'], ['readability', 'Readability for software', 'Things that can stop software from reading the file.'],
];
export default function Improve() {
  const id = useSearchParams().get('id'), { data, error, reload } = useLoad<Assessment>(id ? `/assessments/${id}` : null), [filter, setFilter] = useState<'open' | 'all'>('open'), [states, setStates] = useState<Record<string, SavedRecommendation['state']>>({});
  if (!id) return <Empty title="No report chosen"><p>Open a report first, then choose “Improve this resume”.</p><p><Link href="/resume-intelligence/history">Your reports</Link></p></Empty>;
  if (error) return <Failed message={error} retry={reload} />;
  if (!data) return <Loading rows={6} />;
  if (!data.report) return <Empty title="This report is not finished"><p><Link href={`/resume-intelligence/report?id=${id}`}>Open it and continue</Link></p></Empty>;
  const all = data.report.recommendations.map((r) => ({ ...r, state: states[r.id] ?? r.state })), done = all.filter((r) => r.state !== 'open').length, shown = all.filter((r) => filter === 'all' || r.state === 'open');
  return (
    <>
      <p><Link href={`/resume-intelligence/report?id=${id}`}>Back to the report</Link></p>
      <h1>Improve this resume</h1>
      <p className="lead">{personOf(data)}, for {data.jobTitle}. Your file never changes here: copy the text you like into your own resume.</p>
      {all.length > 0 && <div className="ri-bar"><div className="meter"><span>{done} of {all.length} handled</span><progress max={all.length} value={done} aria-label="Suggestions handled" /></div><button className="quiet" onClick={() => setFilter(filter === 'open' ? 'all' : 'open')}>{filter === 'open' ? 'Show all' : 'Show open ones'}</button></div>}
      {!shown.length && <Empty title={all.length ? 'You handled everything' : 'No suggestions'}><p>Changed your resume? Add the new file and compare it again.</p><p className="actions"><Link className="main" href="/resume-intelligence/resumes">Add the new file</Link></p></Empty>}
      {areas.map(([area, title, help]) => { const list = shown.filter((r) => r.area === area); return list.length > 0 && <section key={area} className="ri-block"><h2>{title}</h2><p className="soft">{help}</p><ul className="ri-improve">{list.map((r) => <Item key={r.id} r={r} set={(state) => setStates((s) => ({ ...s, [r.id]: state }))} />)}</ul></section>; })}
    </>
  );
}

function Item({ r, set }: { r: SavedRecommendation; set: (state: SavedRecommendation['state']) => void }) {
  const [draft, setDraft] = useState(r.draft ?? r.suggestion ?? ''), [saved, setSaved] = useState(r.draft), [message, setMessage] = useState<string | null>(null), [bad, setBad] = useState(false), gaps = /\[[^\]]+\]/.test(draft);
  const send = async (data: { draft?: string; state?: SavedRecommendation['state'] }, text: string) => { setMessage(null); setBad(false); try { await api(`/recommendations/${r.id}`, { method: 'PATCH', data }); if (data.draft !== undefined) setSaved(data.draft); if (data.state) set(data.state); setMessage(text); } catch (e) { setBad(true); setMessage(messageOf(e)); } };
  return (
    <li data-state={r.state}>
      <h3>{r.title}{r.priority === 'high' && <span className="ri-tag" data-kind="poor">Do first</span>}</h3><p>{r.detail}{r.learn && <> <Link href={`/learn/${r.learn}`}>Study it</Link></>}</p>
      {r.original && <div className="ri-compare">
        <div><b>Now</b><p>{r.original}</p></div>
        <div><b>Suggestion{r.method === 'ai' ? ' from the AI model' : ''}</b><p>{r.suggestion}</p></div>
        <div className="ri-form"><label htmlFor={`d-${r.id}`}>Your version</label><textarea id={`d-${r.id}`} rows={3} maxLength={1000} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <p className="actions"><button className="quiet" disabled={draft === saved} onClick={() => void send({ draft }, 'Saved.')}>Save</button><button className="quiet" onClick={() => void navigator.clipboard.writeText(draft).then(() => { setBad(false); setMessage('Copied.'); }, () => { setBad(true); setMessage('Copying is blocked. Select the text instead.'); })}>Copy</button></p>{gaps && <p className="soft">There is still a [gap] to fill.</p>}</div>
      </div>}
      <p className="ri-row-actions">{r.state === 'open' ? <><button className="ri-link" onClick={() => void send({ state: 'done' }, '')}>Mark as done</button><button className="ri-link" onClick={() => void send({ state: 'dismissed' }, '')}>Not for me</button></> : <><span className="soft">{r.state === 'done' ? 'Done' : 'Not for me'}</span><button className="ri-link" onClick={() => void send({ state: 'open' }, '')}>Open again</button></>}<span role="status" className={bad ? 'problem' : 'soft'}>{message}</span></p>
    </li>
  );
}
