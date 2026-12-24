import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import RoleStage from '@/components/machine/RoleStage';
import { roles } from '@/content/roles';
import { getSkill, rolesUsing } from '@/content/skills';

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => roles.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const role = roles.find((r) => r.slug === slug);
  return role ? { title: `${role.name} roadmap`, description: `${role.job} Study ${role.skills.map((s) => getSkill(s)!.name).join(', ')} in order.` } : {};
}

export default async function RolePage({ params }: Props) {
  const { slug } = await params;
  const index = roles.findIndex((r) => r.slug === slug);
  if (index < 0) notFound();
  const role = roles[index], after = roles[(index + 1) % roles.length];
  const skills = role.skills.map((s) => getSkill(s)!);
  return (
    <>
      <RoleStage key={slug} role={role} skills={skills} />
      <section className="wrap outline">
        <h2>Everything to study, in order</h2>
        <p className="lead">{skills.length} skills and {skills.reduce((n, s) => n + s.topics.length, 0)} topics for {/^[AEIOU]/.test(role.name) ? 'an' : 'a'} {role.name}.</p>
        <ol>
          {skills.map((s) => {
            const others = rolesUsing(s.slug).length - 1;
            return (
              <li key={s.slug}>
                <div>
                  <h3><Link href={`/learn/${s.slug}`}>{s.name}</Link></h3>
                  <p>{s.why}</p>
                  {others > 0 && <p className="soft">Also used in {others} other {others === 1 ? 'role' : 'roles'}</p>}
                </div>
                <ol>{s.topics.map((t) => <li key={t.id}><Link href={`/learn/${s.slug}#${t.id}`}>{t.name}</Link></li>)}</ol>
              </li>
            );
          })}
        </ol>
        <p className="after"><Link href="/roadmap">All roles</Link><Link href={`/roadmap/${after.slug}`}>Next role: {after.name}</Link></p>
      </section>
    </>
  );
}
