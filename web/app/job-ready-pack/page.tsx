import type { Metadata } from 'next';
import Link from 'next/link';
import Journey from '@/components/journey/Journey';
import { pack, rupees } from '@/content/pack';
import { contactEmail } from '@/content/roles';

export const metadata: Metadata = { title: 'Job-Ready Pack', description: 'A portfolio website, an ATS-friendly resume and a better LinkedIn profile, made from your real projects. See why you need each one.' };

const mail = `mailto:${contactEmail}?subject=${encodeURIComponent('Job-Ready Pack')}&body=${encodeURIComponent('Name:\nCollege and year:\nThe role I want:\nFull pack, or resume and LinkedIn only:\nLinks to my work, if any:\n')}`;
const stops = [{ id: 'college', name: 'College' }, { id: 'portfolio', name: 'Portfolio' }, { id: 'resume', name: 'Resume' }, { id: 'linkedin', name: 'LinkedIn' }, { id: 'job-ready', name: 'Job-ready' }];

export default function Pack() {
  return (
    <div className="journey-page">
      <section id="college" className="wrap stop first">
        <h1>Want to be job-ready? Get on the train.</h1>
        <div>
          <p className="lead">Every application asks the same three questions about you. At each stop we add one coach that answers one of them. When the train is full, you are ready to apply.</p>
          <p className="actions"><a className="main" href="#portfolio">Start the journey</a><a className="quiet" href="#job-ready">See the full pack</a></p>
        </div>
      </section>

      <section id="portfolio" className="wrap stop">
        <div>
          <h2>Portfolio website</h2>
          <p className="ask">“Can you really build something?”</p>
          <p>Anyone can write “Python” or “React” on a resume. A portfolio lets the reader open your work and see it. This matters most when you have no job experience yet.</p>
        </div>
        <div>
          <h3>What this coach carries</h3>
          <ul><li>One page with your best projects, skills and contact details</li><li>For each project: the problem, what you did and the result</li><li>One link that you can put in every application</li></ul>
          <p className="soft">No project yet? <Link href="/roadmap">Pick one from a roadmap</Link> first.</p>
        </div>
      </section>

      <section id="resume" className="wrap stop">
        <div>
          <h2>ATS-friendly resume</h2>
          <p className="ask">“Do you fit this job?”</p>
          <p>Many companies first collect resumes in software called an ATS. If a fancy design hides your text from it, your skills may be missed. After that, a person often looks at it only for a short time.</p>
        </div>
        <div>
          <h3>What this coach carries</h3>
          <ul><li>A clean one-page resume that software and people can read</li><li>Your projects written with clear results</li><li>The right skill words for the role you choose, only if they are true</li></ul>
          <p className="soft">You can <Link href="/tools/resume-check">check your current resume free</Link> now.</p>
        </div>
      </section>

      <section id="linkedin" className="wrap stop">
        <div>
          <h2>LinkedIn profile</h2>
          <p className="ask">“Who are you, and can we reach you?”</p>
          <p>Recruiters search LinkedIn for people, and many look up your name after reading your resume. An empty profile, or one that does not match, raises doubts.</p>
        </div>
        <div>
          <h3>What this coach carries</h3>
          <ul><li>A headline that says which job you want</li><li>An about section in your own words</li><li>The same projects and dates as your resume, with your portfolio link</li></ul>
        </div>
      </section>

      <section id="job-ready" className="wrap stop last">
        <div>
          <h2>Your train is full.<br />You are ready to apply.</h2>
          <p className="lead">The Job-Ready Pack is all three together, made from your real work and telling the same story.</p>
          <p className="price"><b>{rupees(pack.full)}</b> for the full pack</p>
          {pack.launch.open && <p>The first {pack.launch.students} students pay {rupees(pack.launch.price)}.</p>}
          <p className="actions"><a className="main" href={mail}>Ask about the pack</a></p>
          <p className="soft">This opens your email app. You can also write to {contactEmail}.</p>
        </div>
        <dl>
          <div><dt>Only resume and LinkedIn: {rupees(pack.small)}</dt><dd>Ready in {pack.smallDays} days. You can do the portfolio yourself.</dd></div>
          <div><dt>Full pack ready in {pack.fullDays} days</dt><dd>We count from the day you send all your details. {pack.changes} rounds of changes are included. Each extra round is {rupees(pack.extraChange)}.</dd></div>
          <div><dt>Bring with you</dt><dd>Your current resume if you have one, the role you want, and details of your projects.</dd></div>
          <div><dt>Our promise</dt><dd>We do not invent projects, marks or experience. The pack helps you apply well. It does not guarantee a job. Read the <Link href="/terms">terms and refunds</Link>.</dd></div>
        </dl>
      </section>

      <Journey stops={stops} />
    </div>
  );
}
