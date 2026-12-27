import type { Metadata } from 'next';
import ClearProgress from '@/components/ClearProgress';
import { contactEmail } from '@/content/roles';
import { resumeIntelligenceOn } from '@/lib/resume-intel/flag';

export const metadata: Metadata = { title: 'Privacy', description: 'What BrandPulse Edu stores and what it does not.' };

export default function Privacy() {
  return (
    <div className="wrap page prose">
      <h1>Privacy</h1>
      <h2>Your progress</h2>
      <p>The topics you tick are saved only in this browser. They are not sent to us, so they do not appear on your other devices. Clearing your browser data removes them.</p>
      <ClearProgress />
      <h2>Free tools</h2>
      <p>The resume check reads your resume inside your browser. Your resume, the job description and your study plan are not sent to us and are not saved. They are gone when you close the page.</p>
      {resumeIntelligenceOn && <>
        <h2>Resume Intelligence</h2>
        <p>This tool is different: it keeps the resume you add, its text, your job posts and your reports, so that you can open them again. They are private to your workspace, and other people, including our admins, cannot open them in the tool.</p>
        <ul>
          <li>You choose each file and agree before it is saved.</li>
          <li>You can delete one resume or your whole workspace at any time. Its file, text and reports are removed at once.</li>
          <li>What you leave is deleted by itself after the time shown on the start page.</li>
          <li>We do not send resumes to an outside AI service. When AI reading is on, the model runs on the same computer as the tool.</li>
          <li>We note actions such as “resume deleted” with a random number and without names or resume text.</li>
          <li>One cookie keeps you signed in for 14 days. It is not used for tracking.</li>
        </ul>
      </>}
      <h2>Accounts and tracking</h2>
      <p>{resumeIntelligenceOn ? 'Only Resume Intelligence has workspaces and a cookie. There are no ads or analytics on this site.' : 'There are no accounts, ads or analytics on this site, and we do not set cookies.'}</p>
      <h2>If you email us</h2>
      <p>We use your email address and what you send only to answer you and do the work you ask for. To have it deleted, write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
      <h2>Links to other sites</h2>
      <p>Study links open sites that we do not run. Their own privacy rules apply there.</p>
    </div>
  );
}
