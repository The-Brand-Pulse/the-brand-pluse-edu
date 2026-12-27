'use client';
import { useState } from 'react';
import { api, messageOf, type User } from './api';
import { useSession } from './Shell';
import { NewCode } from './SignIn';
import { count, day, DeleteButton, Failed, Loading, useLoad } from './ui';

type Person = User & { disabled: boolean; createdAt: string; resumes: number };
const roles = { candidate: 'Candidate', recruiter: 'Recruiter', admin: 'Admin' };
export default function Access() {
  const { user, retentionDays, reload } = useSession(), [error, setError] = useState<string | null>(null);
  return (
    <>
      <h1>Your workspace</h1>
      <p className="lead">You are signed in as {user.label} ({roles[user.role].toLowerCase()}).</p>
      <p>Only your access code opens these resumes, jobs and reports. Files and reports are deleted after {retentionDays} days.</p>
      <p className="actions"><button className="quiet" onClick={() => void api('/auth/logout', { method: 'POST', data: {} }).then(reload, (e) => setError(messageOf(e)))}>Sign out</button></p>
      {error && <p className="problem" role="alert">{error}</p>}
      {user.role === 'admin' && <People />}
      <section className="ri-block"><h2>Delete everything</h2><p>This removes your resumes, jobs, reports and access code at once. Nobody can bring them back.</p><DeleteButton what="this workspace" label="Delete this workspace" action={() => api(`/users/${user.id}`, { method: 'DELETE' })} done={reload} /></section>
    </>
  );
}

function People() {
  const { user } = useSession(), { data, error, reload } = useLoad<{ items: Person[] }>('/users'), [role, setRole] = useState<User['role']>('recruiter'), [label, setLabel] = useState(''), [made, setMade] = useState<{ code: string; label: string } | null>(null), [problem, setProblem] = useState<string | null>(null);
  const add = async (e: React.FormEvent) => { e.preventDefault(); setProblem(null); try { const r = await api<{ code: string; user: User }>('/users', { method: 'POST', data: { role, label } }); setMade({ code: r.code, label: r.user.label }); setLabel(''); reload(); } catch (x) { setProblem(messageOf(x)); } };
  return (
    <section className="ri-block"><h2>People</h2><p className="soft">You can give and stop access. You cannot open other people&apos;s resumes or reports.</p>
      <form className="ri-form ri-add" onSubmit={(e) => void add(e)}><label className="sr-only" htmlFor="label">Name for this access</label><input id="label" required maxLength={60} placeholder="Name, for example Placement cell" value={label} onChange={(e) => setLabel(e.target.value)} /><label className="sr-only" htmlFor="role">Role</label><select id="role" value={role} onChange={(e) => setRole(e.target.value as User['role'])}>{(Object.keys(roles) as User['role'][]).map((r) => <option key={r} value={r}>{roles[r]}</option>)}</select><button className="quiet">Give access</button></form>
      {problem && <p className="problem" role="alert">{problem}</p>}
      {made && <div className="ri-note"><p>Access code for {made.label}. It is shown once, so send it to them now.</p><NewCode code={made.code} /></div>}
      {error ? <Failed message={error} retry={reload} /> : !data ? <Loading /> : <ul className="ri-list">{data.items.map((p) => <li key={p.id}><div><b>{p.label}</b><span className="soft">{roles[p.role]}, since {day(p.createdAt)}, {count(p.resumes, 'resume')}</span></div>{p.disabled ? <span className="ri-tag">Access stopped</span> : <span />}<span className="ri-row-actions">{p.id !== user.id && <><button className="ri-link" onClick={() => void api(`/users/${p.id}`, { method: 'PATCH', data: { disabled: !p.disabled } }).then(reload, (x) => setProblem(messageOf(x)))}>{p.disabled ? 'Allow again' : 'Stop access'}</button><DeleteButton what={`${p.label} and all their files`} action={() => api(`/users/${p.id}`, { method: 'DELETE' })} done={reload} /></>}</span></li>)}</ul>}
    </section>
  );
}
