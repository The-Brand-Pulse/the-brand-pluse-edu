import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LearnNav, TopicTick } from '@/components/LearnNav';
import { getSkill, rolesUsing, skills } from '@/content/skills';

type Props = { params: Promise<{ skill: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => skills.map(({ slug }) => ({ skill: slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const skill = getSkill((await params).skill);
  return skill ? { title: `${skill.name}: what to study, in order`, description: `${skill.why} ${skill.topics.length} topics in study order.` } : {};
}

export default async function SkillPage({ params }: Props) {
  const skill = getSkill((await params).skill);
  if (!skill) notFound();
  const used = rolesUsing(skill.slug);
  const i = skills.indexOf(skill), before = skills[i - 1], after = skills[i + 1];
  const steps = (
    <p className="steps">
      {before ? <Link className="quiet" href={`/learn/${before.slug}`}>Previous: {before.name}</Link> : <span />}
      {after && <Link className="main" href={`/learn/${after.slug}`}>Next: {after.name}</Link>}
    </p>
  );
  return (
    <div className="learn">
      <LearnNav key={skill.slug} skill={skill} />
      <article>
        <h1>{skill.name}</h1>
        <p className="lead">{skill.why}</p>
        {used.length > 0 && <p className="soft">Used by {used.map((r, n) => <span key={r.slug}>{n > 0 && ', '}<Link href={`/roadmap/${r.slug}`}>{r.name}</Link></span>)}</p>}
        {steps}
        {skill.topics.map((t) => (
          <section key={t.id} id={t.id} className="topic">
            <h2>{t.name}</h2>
            <ul>{t.study.map((s) => <li key={s}>{s}</li>)}</ul>
            <TopicTick skill={skill.slug} topic={t.id} name={t.name} />
          </section>
        ))}
        <section className="sheet">
          <h2>Build this to check yourself</h2>
          <p>{skill.project}</p>
          <p>Free place to study: <a href={skill.link.url} target="_blank" rel="noreferrer">{skill.link.label}</a></p>
        </section>
        {steps}
      </article>
    </div>
  );
}
