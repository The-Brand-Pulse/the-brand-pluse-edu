import type { Metadata } from 'next';
import Link from 'next/link';
import SkillSearch from '@/components/SkillSearch';
import { rolesUsing, skills } from '@/content/skills';

export const metadata: Metadata = { title: 'All skills', description: 'Every skill with its topics in study order, from HTML and Python to Docker, Power BI and AI agents.' };

export default function Learn() {
  const items = skills.map((s) => ({ slug: s.slug, name: s.name, roles: rolesUsing(s.slug).map((r) => r.name), topics: s.topics.map(({ id, name }) => ({ id, name })) }));
  return (
    <div className="wrap page">
      <h1>All skills</h1>
      <p className="lead">New to the industry? Read <Link href="/inside-a-tech-company">what goes on inside a tech company</Link> first.</p>
      <SkillSearch skills={items} />
    </div>
  );
}
