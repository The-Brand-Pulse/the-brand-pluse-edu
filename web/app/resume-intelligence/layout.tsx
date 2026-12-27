import type { Metadata } from 'next';
import Shell from '@/components/resume-intelligence/Shell';

/** Private pages: search engines have nothing to list here. */
export const metadata: Metadata = { title: { default: 'Resume Intelligence', template: '%s | Resume Intelligence' }, description: 'Compare a resume with a job and see the evidence behind every score.', robots: { index: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <Shell>{children}</Shell>; }
