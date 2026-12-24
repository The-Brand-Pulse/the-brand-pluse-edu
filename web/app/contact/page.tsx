import type { Metadata } from 'next';
import Link from 'next/link';
import { contactEmail } from '@/content/roles';

export const metadata: Metadata = { title: 'Book a free call', description: 'Book a free call with BrandPulse Edu or write to us.' };

const mail = `mailto:${contactEmail}?subject=${encodeURIComponent('Free call')}&body=${encodeURIComponent('Name:\nCollege, branch and year:\nThe job I have in mind:\nMy question:\nDays and times that suit me:\n')}`;

export default function Contact() {
  return (
    <div className="wrap page prose">
      <h1>Book a free call</h1>
      <p className="lead">Send us an email with your question and the times that suit you. We will reply to fix a time.</p>
      <p className="actions"><a className="main" href={mail}>Write the email</a></p>
      <p className="soft">This opens your email app with the questions filled in. You can also write to <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</p>
      <h2>Other reasons to write</h2>
      <p>Use the same address for the <Link href="/job-ready-pack">Job-Ready Pack</Link>, a <Link href="/colleges">session at your college</Link>, or a mistake you found in a roadmap. For a mistake, please include the skill and the topic.</p>
    </div>
  );
}
