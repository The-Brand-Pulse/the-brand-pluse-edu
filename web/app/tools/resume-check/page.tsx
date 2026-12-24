import type { Metadata } from 'next';
import ResumeCheck from '@/components/tools/ResumeCheck';
import { roles } from '@/content/roles';
import { getSkill } from '@/content/skills';

export const metadata: Metadata = { title: 'Resume check', description: 'See what to fix in your resume and which skill words from the job are missing. Your file stays on your device.' };

export default function Page() {
  const items = roles.map((r) => ({ slug: r.slug, name: r.name, skills: r.skills.map((s) => ({ slug: s, name: getSkill(s)!.name })) }));
  return (
    <div className="wrap page">
      <h1>Resume check</h1>
      <p className="lead">See what to fix before you apply. Your resume is read on your device and never sent to us.</p>
      <ResumeCheck roles={items} />
    </div>
  );
}
