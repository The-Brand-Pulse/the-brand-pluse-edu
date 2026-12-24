import type { Metadata } from 'next';
import ClearProgress from '@/components/ClearProgress';
import { contactEmail } from '@/content/roles';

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
      <h2>Accounts and tracking</h2>
      <p>There are no accounts, ads or analytics on this site, and we do not set cookies.</p>
      <h2>If you email us</h2>
      <p>We use your email address and what you send only to answer you and do the work you ask for. To have it deleted, write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
      <h2>Links to other sites</h2>
      <p>Study links open sites that we do not run. Their own privacy rules apply there.</p>
    </div>
  );
}
