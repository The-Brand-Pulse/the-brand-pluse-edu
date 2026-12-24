'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import TopicList from '@/components/TopicList';
import { doneCount, isDone, setSkill, useProgress } from '@/lib/progress';
import type { Role } from '@/content/roles';
import type { Skill } from '@/content/skills';
import { Scene, SceneGuard, useDevice, useTurn } from './Showroom';

export default function RoleStage({ role, skills }: { role: Role; skills: Skill[] }) {
  const progress = useProgress();
  const { has3D, calm, fail } = useDevice();
  const { turn, handlers, reset } = useTurn();
  const [ready, setReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const done = skills.filter((s) => isDone(progress, s)).map((s) => s.slug);
  const next = skills.find((s) => !done.includes(s.slug));
  const total = skills.reduce((n, s) => n + s.topics.length, 0);
  const ticked = skills.reduce((n, s) => n + doneCount(progress, s), 0);
  const current = skills.find((s) => s.slug === open);
  const complete = !next;
  const apart = !!open || (revealed && (wanted ?? !complete));

  const onReady = useCallback(() => setReady(true), []);
  // First the finished object, then it comes apart and shows what is still to learn.
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setRevealed(true), calm ? 0 : 1300);
    return () => clearTimeout(timer);
  }, [ready, calm]);

  const show = useCallback((slug: string) => {
    if (!open) opener.current = document.activeElement as HTMLElement;
    reset();
    setRevealed(true);
    setOpen(slug);
    if (Math.abs(stage.current?.getBoundingClientRect().top ?? 0) > 90) stage.current?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' });
  }, [open, calm, reset]);
  const close = useCallback(() => {
    setOpen(null);
    reset();
    requestAnimationFrame(() => (opener.current?.isConnected && opener.current !== document.body ? opener.current : start.current)?.focus({ preventScroll: true }));
  }, [reset]);
  useEffect(() => { if (open) title.current?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open, close]);

  const following = current && skills.find((s, i) => i > skills.indexOf(current) && !done.includes(s.slug)) || (current && skills.find((s) => s !== current && !done.includes(s.slug)));
  const currentDone = !!current && done.includes(current.slug);

  return (
    <section ref={stage} className="stage" data-open={open ? '' : undefined} data-flat={has3D === false || undefined}>
      <div className="intro">
        <h1>{role.name}</h1>
        <p>{role.job}</p>
        <button ref={start} className="main" onClick={() => show((next ?? skills[0]).slug)}>
          {complete ? 'Look at it again' : ticked ? `Continue with ${next.name}` : `Start with ${next.name}`}
        </button>
      </div>

      {has3D !== false && (
        <div className="canvas" data-ready={ready || undefined} role="group" tabIndex={0} aria-label={`3D model of ${role.object}. Use the left and right arrow keys to turn it. The skill buttons after it open the topics.`} {...handlers}>
          {has3D && (
            <SceneGuard onFail={fail}>
              <Scene role={role.slug} mode="learn" done={done} next={next?.slug} revealed={revealed} selected={open} apart={apart} running={revealed && complete && !apart && !paused} calm={calm} turn={turn} tags={tags} onSelect={show} onReady={onReady} onLost={fail} />
            </SceneGuard>
          )}
        </div>
      )}
      {!ready && <Image className="poster" src={`/objects/${role.slug}.webp`} alt="" width={1000} height={760} preload />}

      {has3D !== false ? (
        <div className="tags" ref={tags} data-hidden={open || !revealed || !apart ? '' : undefined}>
          {skills.map((s) => {
            const state = done.includes(s.slug) ? 'done' : s === next ? 'next' : 'later';
            return (
              <div key={s.slug} className="tag" data-state={state}>
                <button onClick={() => show(s.slug)}>{s.name}<small>{state === 'done' ? 'Learned' : state === 'next' ? 'Your next skill' : ''}</small></button>
                <i aria-hidden="true" />
              </div>
            );
          })}
        </div>
      ) : (
        <ul className="flat-skills">
          {skills.map((s) => <li key={s.slug}><button className="quiet" onClick={() => show(s.slug)}>{s.name}{done.includes(s.slug) && <span> (learned)</span>}</button></li>)}
        </ul>
      )}

      <div className="controls">
        <div className="meter">
          <progress max={total} value={ticked} aria-label="Topics learned for this role" />
          <span>{complete ? 'All skills learned' : `${ticked} of ${total} topics learned`}</span>
        </div>
        {has3D && (
          <>
            <button className="quiet" onClick={() => setWanted(!apart)}>{apart ? 'Put it together' : 'Take it apart'}</button>
            {complete && !apart && !calm && <button className="quiet" onClick={() => setPaused(!paused)}>{paused ? 'Run it' : 'Pause'}</button>}
          </>
        )}
      </div>
      <p className="sr-only" role="status">{complete ? `You have learned every skill for ${role.name}.` : ''}</p>

      {current && (
        <aside className="panel" aria-labelledby="skill-title">
          <button className="close" onClick={close} aria-label="Close"><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
          <div className="body" key={current.slug}>
            <h2 id="skill-title" ref={title} tabIndex={-1}>{current.name}</h2>
            <p className="why">{current.why}</p>
            <h3>Study these in order <span className="count">{doneCount(progress, current)} of {current.topics.length} learned</span></h3>
            <TopicList skill={current} />
            <h3>Then build this</h3>
            <p>{current.project}</p>
            <p className="more"><a href={current.link.url} target="_blank" rel="noreferrer">Free resource: {current.link.label}</a><Link href={`/learn/${current.slug}`}>Open {current.name} as a full page</Link></p>
          </div>
          <div className="foot">
            <button className={currentDone ? 'quiet' : 'main'} onClick={() => setSkill(current, !currentDone)}>{currentDone ? 'Mark as not done' : 'Mark all as done'}</button>
            {complete ? <button className="main" onClick={() => { setWanted(null); setPaused(false); close(); }}>See it finished</button>
              : following && <button className={currentDone ? 'main' : 'quiet'} onClick={() => show(following.slug)}>Next: {following.name}</button>}
          </div>
        </aside>
      )}
    </section>
  );
}
