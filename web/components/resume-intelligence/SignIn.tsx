'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, messageOf, type Session, type User } from './api';

export function NewCode({ code, children }: { code: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return <div className="ri-code"><code>{code}</code><button type="button" className="quiet" onClick={() => void navigator.clipboard.writeText(code).then(() => setCopied(true), () => setCopied(false))}>{copied ? 'Copied' : 'Copy'}</button>{children}</div>;
}

export default function SignIn({ session, done }: { session: Session; done: () => void }) {
  const [code, setCode] = useState(''), [fresh, setFresh] = useState<string | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null), [setup, setSetup] = useState(false);
  const run = async (work: () => Promise<void>) => { setBusy(true); setError(null); try { await work(); } catch (e) { setError(messageOf(e)); } finally { setBusy(false); } };
  const make = (path: string, data: unknown) => run(async () => { setFresh((await api<{ user: User; code: string }>(path, { method: 'POST', data })).code); });
  if (fresh) return (
    <div className="wrap page prose">
      <h1>Save your access code</h1>
      <p className="lead">This code is the only way back into your workspace on another day or device. We show it once and cannot send it again.</p>
      <NewCode code={fresh} />
      <p className="actions"><button className="main" onClick={done}>I saved it, continue</button></p>
    </div>
  );
  return (
    <div className="wrap page">
      <h1>Resume Intelligence</h1>
      <p className="lead">See how a resume fits a job, which skills it proves, which ones are missing and what to improve. Every score shows how it was made.</p>
      <div className="ri-two">
        {session.signup && <section className="card"><h2>Start a private workspace</h2><p className="soft">No name, email or password. You get an access code, and only that code opens your resumes and reports.</p><button className="main" disabled={busy} onClick={() => void make('/auth/start', {})}>Start</button></section>}
        <section className="card">
          <h2>Open your workspace</h2>
          <form className="ri-form" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(setup ? '/auth/setup' : '/auth/login', { method: 'POST', data: setup ? { key: code } : { code } }).then((r) => { const made = (r as { code?: string }).code; if (made) setFresh(made); else done(); }); }); }}>
            <label htmlFor="code">{setup ? 'Setup key of this website' : 'Access code'}</label>
            <input id="code" type={setup ? 'password' : 'text'} autoComplete="off" autoCapitalize="characters" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} required aria-describedby={error ? 'sign-in-problem' : undefined} />
            <button className="main" disabled={busy || !code.trim()}>{setup ? 'Make the first admin' : 'Open'}</button>
          </form>
          <button type="button" className="ri-link" onClick={() => { setSetup(!setup); setCode(''); setError(null); }}>{setup ? 'Back to access code' : 'Set up the first admin'}</button>
        </section>
      </div>
      {error && <p className="problem" id="sign-in-problem" role="alert">{error}</p>}
      <p className="soft">Resumes are kept for {session.retentionDays} days, and you can delete them at any time. Read more on the <Link href="/privacy">privacy page</Link>.</p>
    </div>
  );
}
