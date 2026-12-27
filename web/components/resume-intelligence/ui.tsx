'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, messageOf } from './api';

export const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
export const personOf = (x: { name: string | null; fileName: string }) => x.name ?? x.fileName;
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Loads one address and loads it again when the address changes. */
export function useLoad<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string | null }>({ path: null, data: null, error: null }), [turn, setTurn] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path).then((data) => { if (live) setState({ path, data, error: null }); }, (e) => { if (live) setState({ path, data: null, error: messageOf(e) }); });
    return () => { live = false; };
  }, [path, turn]);
  const same = state.path === path;
  return { data: same ? state.data : null, error: same ? state.error : null, reload: useCallback(() => setTurn((n) => n + 1), []) };
}

export const Loading = ({ rows = 3 }: { rows?: number }) => <div className="ri-loading" role="status"><span className="sr-only">Loading…</span>{Array.from({ length: rows }, (_, i) => <i key={i} />)}</div>;
export const Failed = ({ message, retry }: { message: string; retry?: () => void }) => <div className="ri-note" data-bad role="alert"><p>{message}</p>{retry && <button className="quiet" onClick={retry}>Try again</button>}</div>;
export const Empty = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="ri-empty"><h2>{title}</h2>{children}</div>;

export function Score({ value, label, big }: { value: number | null; label: string; big?: boolean }) {
  return <div className="ri-score" data-big={big || undefined}><span>{label}</span><b>{value ?? 'Not scored'}{value !== null && <small> of 100</small>}</b>{value !== null && <progress max={100} value={value} aria-label={label} />}</div>;
}

/** Asks once more inside the page, so that nothing is deleted by one wrong click. */
export function DeleteButton({ what, label = 'Delete', action, done }: { what: string; label?: string; action: () => Promise<unknown>; done: () => void }) {
  const [stage, setStage] = useState<'idle' | 'ask' | 'busy'>('idle'), [error, setError] = useState<string | null>(null);
  if (stage === 'idle') return <button type="button" className="ri-link" onClick={() => setStage('ask')}>{label}<span className="sr-only"> {what}</span></button>;
  const go = async () => { setStage('busy'); setError(null); try { await action(); setStage('idle'); done(); } catch (e) { setError(messageOf(e)); setStage('ask'); } };
  return <span className="ri-confirm" role="group" aria-label={`Delete ${what}?`}>{error ? <span className="problem" role="alert">{error}</span> : <span>Delete for good?</span>}<button type="button" className="ri-danger" autoFocus disabled={stage === 'busy'} onClick={() => void go()}>{stage === 'busy' ? 'Deleting…' : 'Yes, delete'}</button><button type="button" className="ri-link" disabled={stage === 'busy'} onClick={() => setStage('idle')}>Keep</button></span>;
}

export function Pager({ page, size, total, go }: { page: number; size: number; total: number; go: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(total / size));
  return last < 2 ? null : <nav className="ri-pager" aria-label="Pages"><button className="quiet" disabled={page <= 1} onClick={() => go(page - 1)}>Newer</button><span>Page {page} of {last}</span><button className="quiet" disabled={page >= last} onClick={() => go(page + 1)}>Older</button></nav>;
}
