import type { Metadata } from 'next';
import RoadmapMaker from '@/components/tools/RoadmapMaker';
import { roles } from '@/content/roles';
import { getSkill } from '@/content/skills';

export const metadata: Metadata = { title: 'Roadmap maker', description: 'Make a week-by-week study plan for the tech job you want, from the hours you have.' };

export default function Page() {
  const items = roles.map((r) => ({ slug: r.slug, name: r.name, skills: r.skills.map((s) => { const k = getSkill(s)!; return { slug: s, name: k.name, project: k.project, topics: k.topics.map(({ id, name }) => ({ id, name })) }; }) }));
  return (
    <div className="wrap page">
      <h1>Roadmap maker</h1>
      <p className="lead no-print">Turn a roadmap into a plan for each week, using the time you really have.</p>
      <RoadmapMaker roles={items} />
    </div>
  );
}
