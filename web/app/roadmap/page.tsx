import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import RoadmapStage from '@/components/machine/RoadmapStage';
import { groups, roles } from '@/content/roles';
import { getSkill, rolesUsing, skills } from '@/content/skills';

export const metadata: Metadata = { title: 'Roadmap', description: `3D study roadmaps for ${roles.length} tech jobs, from frontend and data to cloud, security, design and product.` };

export default function Roadmap() {
  const items = roles.map((r) => ({ slug: r.slug, name: r.name, object: r.object, skills: r.skills.map((s) => getSkill(s)!.name) }));
  const shared = skills.map((s) => ({ ...s, roles: rolesUsing(s.slug) })).filter((s) => s.roles.length >= 4).sort((a, b) => b.roles.length - a.roles.length);
  return (
    <>
      <RoadmapStage roles={items} start="devops" />

      <div className="wrap page">
        <h2>All {roles.length} roles</h2>
        {groups.map((g) => (
          <section key={g} className="role-group">
            <h3>{g}</h3>
            <ul>
              {roles.filter((r) => r.group === g).map((r) => (
                <li key={r.slug}>
                  <Link href={`/roadmap/${r.slug}`}>
                    <Image src={`/objects/${r.slug}.webp`} alt="" width={400} height={304} sizes="(width < 600px) 45vw, 300px" />
                    <b>{r.name}</b>
                  </Link>
                  <p>{r.job}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="band">
        <div className="wrap">
          <h2>Not sure which job? Start with a skill many jobs share.</h2>
          <p className="lead">What you tick in one role counts in every other role that uses it.</p>
          <ul className="shared">
            {shared.map((s) => (
              <li key={s.slug}>
                <Link href={`/learn/${s.slug}`}>{s.name}</Link>
                <p>{s.roles.map((r) => <Link key={r.slug} href={`/roadmap/${r.slug}`}>{r.name}</Link>)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
