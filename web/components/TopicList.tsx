'use client';
import { setTopic, useProgress } from '@/lib/progress';
import type { Skill } from '@/content/skills';

/** Topics in study order. Tick one when it is learned, open one to see what to study. */
export default function TopicList({ skill }: { skill: Skill }) {
  const progress = useProgress();
  const done = progress[skill.slug] ?? [];
  return (
    <ol className="topics">
      {skill.topics.map((t) => (
        <li key={t.id} data-done={done.includes(t.id) || undefined}>
          <label className="tick"><input type="checkbox" checked={done.includes(t.id)} onChange={(e) => setTopic(skill.slug, t.id, e.target.checked)} aria-label={`${t.name}: learned`} /></label>
          <details>
            <summary>{t.name}</summary>
            <ul>{t.study.map((s) => <li key={s}>{s}</li>)}</ul>
          </details>
        </li>
      ))}
    </ol>
  );
}
