import type { JobInput, Profile, Quality, Recommendation, Report } from '@/lib/resume-intel/types';

export type User = { id: string; role: 'candidate' | 'recruiter' | 'admin'; label: string };
export type Session = { on: boolean; signup: boolean; ai: boolean; retentionDays: number; user: User | null };
export type Page<T> = { items: T[]; total: number; page: number; size: number };
export type ResumeItem = { id: string; name: string | null; fileName: string; pages: number | null; size: number; quality: Quality['status']; createdAt: string; expiresAt: string; assessments: number };
export type ResumeDetail = Omit<ResumeItem, 'quality' | 'assessments'> & { quality: Quality; text: string; profile: Profile };
export type JobItem = { id: string; title: string; seniority: JobInput['seniority']; shared: boolean; mine: boolean; version: number; required: number; preferred: number; updatedAt: string };
export type Job = JobInput & { id: string; version: number; mine: boolean };
export type AssessmentItem = { id: string; resumeId: string; jobId: string | null; jobTitle: string; jobVersion: number; run: number; status: 'running' | 'done' | 'failed'; mode: 'rules' | 'ai'; model: string | null; overall: number | null; readability: number | null; scoring: string; createdAt: string; fileName: string; name: string | null };
export type Step = { key: string; label: string; state: 'todo' | 'done' | 'skipped'; note?: string };
export type Progress = { id: string; status: 'running' | 'done' | 'failed'; steps: Step[]; busy: boolean; name: string | null; fileName: string };
export type SavedRecommendation = Omit<Recommendation, 'key'> & { id: string; draft: string | null; state: 'open' | 'done' | 'dismissed' };
export type Assessment = Progress & { resumeId: string; jobId: string | null; jobTitle: string; jobVersion: number; run: number; mode: 'rules' | 'ai'; createdAt: string; job: Job; outdated: 'job_changed' | 'job_deleted' | null; report: (Omit<Report, 'recommendations'> & { recommendations: SavedRecommendation[] }) | null };

export class ApiError extends Error { constructor(message: string, public code: string, public status: number, public id?: string) { super(message); } }

export async function api<T>(path: string, options: { method?: string; data?: unknown; form?: FormData } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method: options.method ?? 'GET', credentials: 'same-origin', ...(options.form ? { body: options.form } : options.data !== undefined ? { body: JSON.stringify(options.data), headers: { 'content-type': 'application/json' } } : {}) });
  } catch { throw new ApiError('We could not reach the server. Check your connection and try again.', 'offline', 0); }
  const body = await res.json().catch(() => null) as { error?: { code: string; message: string; id?: string } } | null;
  if (res.ok && body) return body as T;
  throw new ApiError(body?.error?.message ?? 'The server did not answer. Is it running?', body?.error?.code ?? 'failed', res.status, body?.error?.id);
}
/** Upload with progress, which fetch cannot report. */
export const upload = <T,>(path: string, form: FormData, onProgress: (share: number) => void) => new Promise<T>((resolve, reject) => {
  const x = new XMLHttpRequest();
  x.open('POST', `/api${path}`); x.responseType = 'json';
  x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
  x.onerror = () => reject(new ApiError('The upload was interrupted. Try again.', 'offline', 0));
  x.onload = () => (x.status < 300 && x.response ? resolve(x.response as T) : reject(new ApiError(x.response?.error?.message ?? 'The upload did not work. Try again.', x.response?.error?.code ?? 'failed', x.status, x.response?.error?.id)));
  x.send(form);
});
export const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
