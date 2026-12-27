import type { Metadata } from 'next';
import Link from 'next/link';
import { resumeIntelligenceOn } from '@/lib/resume-intel/flag';

export const metadata: Metadata = { title: 'Free tools', description: 'Check your resume and make a week-by-week study plan. Free, with no account.' };

export default function Tools() {
  return (
    <div className="wrap page">
      <h1>Free tools</h1>
      <p className="lead">No account and no email needed. {resumeIntelligenceOn ? 'In the resume check and the roadmap maker, what you enter stays on your device.' : 'What you enter stays on your device.'}</p>
      <div className="tool-list">
        <article className="card">
          <h2>Resume check</h2>
          <p>Choose your resume and the job you want. You see what to fix, and which skill words from the job are missing.</p>
          <Link className="main" href="/tools/resume-check">Check my resume</Link>
        </article>
        <article className="card">
          <h2>Roadmap maker</h2>
          <p>Tell us the job, the skills you know and your free hours. You get a plan for each week that you can print.</p>
          <Link className="main" href="/tools/roadmap-maker">Make my plan</Link>
        </article>
        {resumeIntelligenceOn && <article className="card">
          <h2>Resume Intelligence</h2>
          <p>Compare a resume with a job post and see the evidence behind every score. It keeps your resume in a private workspace until you delete it.</p>
          <Link className="main" href="/resume-intelligence">Open Resume Intelligence</Link>
        </article>}
      </div>
    </div>
  );
}
