'use client';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { useProgress } from '@/lib/progress';

type SkillItem = { slug: string; name: string; project: string; topics: { id: string; name: string }[] };
type RoleItem = { slug: string; name: string; skills: SkillItem[] };
type Week = { from: Date; to: Date; parts: { skill: SkillItem; topics: { id: string; name: string }[]; project: boolean }[] };

const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const full = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function RoadmapMaker({ roles }: { roles: RoleItem[] }) {
  const progress = useProgress();
  const [slug, setSlug] = useState('');
  const [known, setKnown] = useState<string[]>([]);
  const [hours, setHours] = useState(8);
  const [pace, setPace] = useState(2);
  const [start, setStart] = useState('');
  const [problem, setProblem] = useState('');
  const [plan, setPlan] = useState<{ role: RoleItem; weeks: Week[]; total: number } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const role = roles.find((r) => r.slug === slug);

  const make = (e: React.FormEvent) => {
    e.preventDefault();
    if (!role) { setProblem('Choose the job you want.'); document.getElementById('maker-role')?.focus(); return; }
    const first = start ? new Date(`${start}T00:00`) : new Date();
    first.setHours(0, 0, 0, 0);
    const weeks: Week[] = [];
    let used = 0;
    const upTo = (count: number) => {
      while (weeks.length < count) {
        const from = new Date(first); from.setDate(first.getDate() + weeks.length * 7);
        const to = new Date(from); to.setDate(from.getDate() + 6);
        weeks.push({ from, to, parts: [] });
      }
    };
    const place = (skill: SkillItem, cost: number, topic: { id: string; name: string } | null) => {
      const n = Math.floor(used / hours);
      upTo(n + 1);
      const week = weeks[n];
      let part = week.parts.find((p) => p.skill === skill);
      if (!part) week.parts.push(part = { skill, topics: [], project: false });
      if (topic) part.topics.push(topic); else part.project = true;
      used += cost;
    };
    for (const skill of role.skills) {
      if (known.includes(skill.slug)) continue;
      const left = skill.topics.filter((t) => !progress[skill.slug]?.includes(t.id));
      if (!left.length) continue;
      for (const t of left) place(skill, pace, t);
      place(skill, pace * 2, null);
    }
    // A topic or project can run into the next week.
    upTo(Math.ceil(used / hours));
    setProblem('');
    setPlan({ role, weeks, total: used });
    requestAnimationFrame(() => { heading.current?.focus({ preventScroll: true }); heading.current?.scrollIntoView({ block: 'start' }); });
  };
  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPlan(null); };
  const count = plan?.weeks.length ?? 0, last = plan?.weeks.at(-1)?.to;

  return (
    <>
      <form className="tool" onSubmit={make} noValidate>
        <fieldset>
          <legend>Your goal</legend>
          <label htmlFor="maker-role">The job you want</label>
          <select id="maker-role" value={slug} aria-invalid={!!problem || undefined} aria-describedby={problem ? 'maker-problem' : undefined} onChange={(e) => { change(setSlug)(e.target.value); setKnown([]); setProblem(''); }}>
            <option value="">Choose a role</option>
            {roles.map((r) => <option key={r.slug} value={r.slug}>{r.name}</option>)}
          </select>
          {problem && <p className="problem" id="maker-problem" role="alert">{problem}</p>}
          {role && (
            <div role="group" aria-labelledby="known">
              <p id="known" className="label">Skills you already know well</p>
              <div className="picks">{role.skills.map((s) => (
                <label key={s.slug}><input type="checkbox" checked={known.includes(s.slug)} onChange={(e) => change(setKnown)(e.target.checked ? [...known, s.slug] : known.filter((k) => k !== s.slug))} />{s.name}</label>
              ))}</div>
              <p className="soft">Topics you ticked on this site are left out too.</p>
            </div>
          )}
        </fieldset>
        <fieldset>
          <legend>Your time</legend>
          <label htmlFor="hours">Hours you can study each week: <b>{hours}</b></label>
          <input id="hours" type="range" min={3} max={40} value={hours} onChange={(e) => change(setHours)(Number(e.target.value))} />
          <label htmlFor="pace">Time for one topic</label>
          <select id="pace" value={pace} onChange={(e) => change(setPace)(Number(e.target.value))}>
            <option value={1}>About 1 hour, I know some of this</option>
            <option value={2}>About 2 hours, I am new to this</option>
            <option value={3}>About 3 hours, I like to practise more</option>
          </select>
          <label htmlFor="start">Start date</label>
          <input id="start" type="date" value={start} onChange={(e) => change(setStart)(e.target.value)} />
          <p className="soft">Leave it empty to start today.</p>
        </fieldset>
        <button className="main">Make my plan</button>
      </form>

      {plan && (
        <section className="result plan" aria-labelledby="plan-title">
          <h2 id="plan-title" ref={heading} tabIndex={-1}>{plan.weeks.length ? `${plan.role.name}: ${count} ${count === 1 ? 'week' : 'weeks'}` : 'Nothing left to study'}</h2>
          {plan.weeks.length ? (
            <>
              <p className="lead">About {plan.total} hours at {hours} hours a week, ending around {full.format(last!)}. This is an estimate, so change your hours if a week feels too full.</p>
              <p className="actions no-print"><button className="main" onClick={() => print()}>Print or save as PDF</button><Link className="quiet" href={`/roadmap/${plan.role.slug}`}>Open the 3D roadmap</Link></p>
              <ol className="weeks">
                {plan.weeks.map((w, i) => (
                  <li key={i}>
                    <h3>Week {i + 1}<span><time dateTime={iso(w.from)}>{day.format(w.from)}</time> to <time dateTime={iso(w.to)}>{day.format(w.to)}</time></span></h3>
                    <div>
                      {w.parts.length === 0 && <p>Finish the topic or project from last week.</p>}
                      {w.parts.map((p) => (
                        <div key={p.skill.slug}>
                          <p><b>{p.skill.name}</b></p>
                          {p.topics.length > 0 && <ul>{p.topics.map((t) => <li key={t.id}><Link href={`/learn/${p.skill.slug}#${t.id}`}>{t.name}</Link></li>)}</ul>}
                          {p.project && <p className="build">Build: {p.skill.project}</p>}
                        </div>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            </>
          ) : <p>You marked every skill for this role as known. Choose another role, or untick a skill you want to repeat.</p>}
        </section>
      )}
    </>
  );
}
