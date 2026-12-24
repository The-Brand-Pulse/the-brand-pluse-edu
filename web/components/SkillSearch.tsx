'use client';
import Link from 'next/link';
import { useDeferredValue, useState } from 'react';
import { doneCount, useProgress } from '@/lib/progress';

type Item = { slug: string; name: string; roles: string[]; topics: { id: string; name: string }[] };

export default function SkillSearch({ skills }: { skills: Item[] }) {
  const [text, setText] = useState('');
  const query = useDeferredValue(text).trim().toLowerCase();
  const progress = useProgress();
  const found = skills.flatMap((s) => {
    const inName = s.name.toLowerCase().includes(query) || s.roles.some((r) => r.toLowerCase().includes(query));
    const topics = query ? s.topics.filter((t) => t.name.toLowerCase().includes(query)) : [];
    return !query || inName || topics.length ? [{ ...s, hits: topics.slice(0, 4) }] : [];
  });
  return (
    <>
      <div className="search">
        <label htmlFor="find">Find a skill, topic or role</label>
        <input id="find" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Try joins, Docker or data analyst" autoComplete="off" />
        <p role="status">{query ? `${found.length} ${found.length === 1 ? 'skill' : 'skills'} found` : `${skills.length} skills`}</p>
      </div>
      {found.length === 0 && <p className="empty">Nothing matches “{text.trim()}”. Try a shorter word.</p>}
      <ul className="index">
        {found.map((s) => {
          const n = doneCount(progress, s);
          return (
            <li key={s.slug}>
              <Link href={`/learn/${s.slug}`}><b>{s.name}</b><span>{n ? `${n} of ${s.topics.length} topics learned` : `${s.topics.length} topics`}</span></Link>
              {s.hits.length > 0 && <p>{s.hits.map((t) => <Link key={t.id} href={`/learn/${s.slug}#${t.id}`}>{t.name}</Link>)}</p>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
