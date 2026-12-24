import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import People from '@/components/People';
import { pack, rupees } from '@/content/pack';
import { roles } from '@/content/roles';
import { getSkill, skills } from '@/content/skills';

export const metadata: Metadata = { alternates: { canonical: '/' } };

const around = ['devops', 'mobile', 'cloud', 'data-engineer', 'embedded', 'backend'];
const shown = ['frontend', 'ai-engineer', 'cybersecurity', 'ui-ux', 'ml-engineer', 'game'];

const Rings = () => <svg className="rings" viewBox="0 0 400 400" aria-hidden="true">{[45, 80, 115, 150, 185].map((r) => <circle key={r} cx="200" cy="200" r={r} />)}</svg>;

export default function Home() {
  const python = getSkill('python')!;
  return (
    <>
      <section className="wrap welcome">
        <div>
          <h1>We help students get ready for tech jobs.</h1>
          <p className="lead">BrandPulse Edu shows you what to study and in which order. Then we help you with the portfolio, resume and LinkedIn you need to apply.</p>
          <p className="actions"><Link className="main" href="/roadmap">Open the roadmap</Link><Link className="quiet" href="/contact">Book a free call</Link></p>
        </div>
        <div className="orbit" aria-hidden="true">
          <Rings />
          <svg className="pulse" viewBox="0 0 80 80"><circle cx="40" cy="40" r="40" fill="var(--accent)" /><circle cx="40" cy="40" r="14" fill="var(--surface)" /></svg>
          {around.map((slug, i) => <Image key={slug} src={`/objects/${slug}.webp`} alt="" width={500} height={380} sizes="(width < 860px) 34vw, 220px" loading="eager" fetchPriority={i ? undefined : 'high'} />)}
        </div>
      </section>

      <section className="begin">
        <div className="wrap">
          <h2>New here? Start like this</h2>
          <ol>
            <li><h3>Pick a job</h3><p>Look at {roles.length} tech jobs and the skills each one needs.</p><Link href="/roadmap">See the jobs</Link></li>
            <li><h3>Study in order</h3><p>Open a skill, learn it topic by topic, and build its project.</p><Link href="/learn/python">Start with Python</Link></li>
            <li><h3>Get ready to apply</h3><p>Check your resume and fix what is missing.</p><Link href="/tools/resume-check">Check my resume</Link></li>
          </ol>
        </div>
      </section>

      <section className="wrap features" aria-labelledby="features">
        <h2 id="features">What you can do here</h2>

        <article className="card feature-roadmap">
          <div>
            <h3>Follow a 3D roadmap</h3>
            <p>Each job is an object, and its parts are the skills you learn.</p>
            <p><Link href="/roadmap">See all {roles.length} jobs</Link></p>
          </div>
          <ul>
            {shown.map((slug) => {
              const r = roles.find((x) => x.slug === slug)!;
              return <li key={slug}><Link href={`/roadmap/${slug}`}><Image src={`/objects/${slug}.webp`} alt="" width={300} height={228} sizes="190px" />{r.name}</Link></li>;
            })}
          </ul>
        </article>

        <article className="card">
          <h3>Use the free tools</h3>
          <p>No account needed, and your data stays on your device.</p>
          <ul className="rows">
            <li><Link href="/tools/resume-check"><b>Resume check</b><span>What to fix, and which skill words are missing</span></Link></li>
            <li><Link href="/tools/roadmap-maker"><b>Roadmap maker</b><span>A weekly study plan from the hours you have</span></Link></li>
          </ul>
        </article>

        <article className="card">
          <h3>Look up one skill</h3>
          <p>{skills.length} skills, each with its topics in order. Python begins like this:</p>
          <ol className="rows">{python.topics.slice(1, 4).map((t) => <li key={t.id}><Link href={`/learn/python#${t.id}`}>{t.name}</Link></li>)}</ol>
          <p><Link href="/learn">Search all skills</Link></p>
          <p><Link href="/inside-a-tech-company">See what goes on inside a tech company</Link></p>
        </article>

        <article className="card feature-pack">
          <div>
            <h3>Get the Job-Ready Pack</h3>
            <p>{rupees(pack.full)} for all three, ready in {pack.fullDays} days.{pack.launch.open && ` The first ${pack.launch.students} students pay ${rupees(pack.launch.price)}.`}</p>
            <p><Link href="/job-ready-pack">Get on the train and see why</Link></p>
          </div>
          <ul><li>A portfolio website</li><li>An ATS-friendly resume</li><li>A better LinkedIn profile</li></ul>
        </article>
      </section>

      <section className="wrap who">
        <div>
          <h2>Who you learn with</h2>
          <p>BrandPulse Edu is the student side of <a href="https://thebrandpulse.vercel.app/" target="_blank" rel="noreferrer">BrandPulse</a>, a small technology team in Pune.</p>
          <h3>We also come to colleges</h3>
          <p>Practical sessions where students work on their own laptops.</p>
          <Link className="quiet" href="/colleges">Plan a session</Link>
        </div>
        <People />
      </section>

      <section className="talk">
        <Rings />
        <div className="wrap">
          <h2>Still confused about where to start?</h2>
          <p>Tell us your year, your branch and the job you have in mind. We will suggest a first step.</p>
          <Link className="main" href="/contact">Book a free call</Link>
        </div>
      </section>
    </>
  );
}
