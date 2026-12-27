'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext } from 'react';
import type { Session, User } from './api';
import SignIn from './SignIn';
import { Failed, Loading, useLoad } from './ui';

type Value = Session & { user: User; reload: () => void };
const SessionContext = createContext<Value | null>(null);
export const useSession = () => useContext(SessionContext)!;

const links = [['', 'Overview'], ['/resumes', 'Resumes'], ['/jobs', 'Jobs'], ['/screen', 'Compare with a job'], ['/history', 'Reports'], ['/access', 'Your workspace']];
export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname().replace(/\/$/, ''), { data, error, reload } = useLoad<Session>('/session'), root = '/resume-intelligence';
  if (error) return <div className="wrap page"><h1>Resume Intelligence</h1><Failed message={error} retry={reload} /></div>;
  if (!data) return <div className="wrap page"><h1>Resume Intelligence</h1><Loading /></div>;
  if (!data.on) return <div className="wrap page prose"><h1>Resume Intelligence</h1><p className="lead">This part of the website is not open yet.</p><p>Until then, the free resume check reads your resume on your own device.</p><p className="actions"><Link className="main" href="/tools/resume-check">Check my resume</Link></p></div>;
  if (!data.user) return <SignIn session={data} done={reload} />;
  const here = (to: string) => path === `${root}${to}` || to === '/history' && ['/report', '/improve'].some((p) => path === `${root}${p}`);
  return (
    <SessionContext value={{ ...data, user: data.user, reload }}>
      <nav className="ri-nav no-print" aria-label="Resume Intelligence"><div className="wrap">{links.map(([to, label]) => <Link key={to} href={`${root}${to}`} aria-current={here(to) ? 'page' : undefined}>{label}</Link>)}</div></nav>
      <div className="wrap page ri">{children}</div>
    </SessionContext>
  );
}
