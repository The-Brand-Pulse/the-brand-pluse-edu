'use client';
import { useEffect, useState } from 'react';
import { doneCount, setTopic, useProgress } from '@/lib/progress';
import type { Skill } from '@/content/skills';

/** The topic list beside a skill page. It follows the reader and shows what is learned. */
export function LearnNav({ skill }: { skill: Skill }) {
  const progress = useProgress();
  const [here, setHere] = useState(skill.topics[0].id);
  const [open, setOpen] = useState(false);
  const count = doneCount(progress, skill);
  useEffect(() => {
    let frame = 0;
    const find = () => {
      frame = 0;
      const line = 130;
      let id = skill.topics[0].id;
      for (const t of skill.topics) if ((document.getElementById(t.id)?.getBoundingClientRect().top ?? Infinity) <= line) id = t.id;
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && location.hash) id = skill.topics.find((t) => `#${t.id}` === location.hash)?.id ?? id;
      setHere(id);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(find); };
    find();
    addEventListener('scroll', onScroll, { passive: true });
    return () => { cancelAnimationFrame(frame); removeEventListener('scroll', onScroll); };
  }, [skill]);
  useEffect(() => { document.querySelector('.side [aria-current]')?.scrollIntoView({ block: 'nearest' }); }, [here]);
  return (
    <nav className="side" aria-label={`${skill.name} topics`} data-open={open || undefined}>
      <div className="meter"><progress max={skill.topics.length} value={count} aria-label="Topics learned" /><span>{count} of {skill.topics.length} learned</span></div>
      <button className="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Hide topics' : 'Show all topics'}</button>
      <ol>
        {skill.topics.map((t) => <li key={t.id}><a href={`#${t.id}`} aria-current={here === t.id ? 'location' : undefined} onClick={() => setOpen(false)}>{t.name}{progress[skill.slug]?.includes(t.id) && <span className="learned"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="m2.5 8.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" strokeWidth="2.2" /></svg><span className="sr-only">learned</span></span>}</a></li>)}
      </ol>
    </nav>
  );
}

export function TopicTick({ skill, topic, name }: { skill: string; topic: string; name: string }) {
  const done = useProgress()[skill]?.includes(topic) ?? false;
  return <label className="tick with-text"><input type="checkbox" checked={done} onChange={(e) => setTopic(skill, topic, e.target.checked)} aria-label={`${name}: learned`} /><span aria-hidden="true">{done ? 'Learned' : 'Mark as learned'}</span></label>;
}
