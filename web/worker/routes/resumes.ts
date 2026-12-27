import type { D1Database, R2Bucket } from '@cloudflare/workers-types';
import { extractProfile } from '../../lib/resume-intel/extract';
import { extractionQuality, MAX_TEXT, normalise, unreadable } from '../../lib/resume-intel/text';
import { RULES_VERSION } from '../../lib/resume-intel/types';
import { CONSENT_VERSION, DOCX, MAX_FILE, PDF } from '../../lib/resume-intel/upload';
import { audit, auditRow } from '../audit';
import { hash } from '../auth';
import { inDays, newId, now, retentionDays, type Context, type Env } from '../env';
import { json, notFound, page, Problem } from '../http';

const MAX_RESUMES = 200;

/** Looks at the bytes, because a name or a type can say anything. */
export function fileType(bytes: Uint8Array): typeof PDF | typeof DOCX | null {
  const text = (from: number, to: number) => new TextDecoder('latin1').decode(bytes.subarray(Math.max(0, from), to));
  if (text(0, 1024).includes('%PDF-')) return PDF;
  // A Word file is a zip whose table of contents, at the end, names word/document.xml
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 3 && bytes[3] === 4 && text(bytes.length - 65_536, bytes.length).includes('word/document.xml') ? DOCX : null;
}
const cleanName = (name: string) => name.replace(/^.*[\\/]/, '').replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '').trim().slice(0, 120) || 'resume';

export async function upload({ request, env, db, files, user }: Context): Promise<Response> {
  if (Number(request.headers.get('content-length') ?? 0) > MAX_FILE + 1_000_000) throw new Problem(413, 'too_large', 'This file is larger than 5 MB.');
  let form: FormData;
  try { form = await request.formData(); } catch { throw new Problem(400, 'bad_form', 'The upload could not be read. Try again.'); }
  const file = form.get('file'), said = form.get('text'), pages = Number(form.get('pages') ?? '');
  if (!(file instanceof File) || typeof said !== 'string') throw new Problem(400, 'no_file', 'Choose a resume first.');
  if (form.get('consent') !== CONSENT_VERSION) throw new Problem(422, 'no_consent', 'Agree to the use of this resume first.');
  const refuse = async (status: number, code: string, message: string) => { await audit(db, user.id, 'resume.refused', 'upload', newId()); return new Problem(status, code, message); };
  if (file.size > MAX_FILE) throw await refuse(413, 'too_large', 'This file is larger than 5 MB.');
  const data = await file.arrayBuffer(), mime = fileType(new Uint8Array(data));
  if (!file.size || !mime) throw await refuse(415, 'wrong_type', 'This is not a PDF or a Word (.docx) file.');
  const text = normalise(said.slice(0, MAX_TEXT * 2)).slice(0, MAX_TEXT);
  if (unreadable(text)) throw await refuse(422, 'no_text', 'We found almost no text in this file. It is probably a scan or a picture, and we cannot read pictures yet. Export it again from Word or Google Docs.');

  const sha = await hash(data);
  const same = await db.prepare('SELECT id FROM resumes WHERE owner_id = ? AND sha256 = ?').bind(user.id, sha).first<{ id: string }>();
  if (same) throw new Problem(409, 'duplicate', 'You already added this file.', { id: same.id });
  const { n } = (await db.prepare('SELECT COUNT(*) AS n FROM resumes WHERE owner_id = ?').bind(user.id).first<{ n: number }>())!;
  if (n >= MAX_RESUMES) throw new Problem(409, 'full', `You have ${MAX_RESUMES} resumes. Delete some before you add more.`);

  const pageCount = Number.isInteger(pages) && pages > 0 && pages < 1000 ? pages : null, quality = extractionQuality(text, pageCount), profile = extractProfile(text);
  const id = newId(), t = now(), key = `resumes/${user.id}/${id}`, expires = inDays(retentionDays(env));
  // In a candidate's own workspace, the same name is the same person. A recruiter can have two people with one name, so each file is a new person.
  const known = user.role === 'candidate' && profile.name.value ? await db.prepare('SELECT id FROM candidates WHERE owner_id = ? AND display_name = ? LIMIT 1').bind(user.id, profile.name.value).first<{ id: string }>() : null, person = known?.id ?? newId();
  await files.put(key, data, { httpMetadata: { contentType: mime }, sha256: sha });
  try {
    await db.batch([
      known ? db.prepare('UPDATE candidates SET updated_at = ? WHERE id = ?').bind(t, person) : db.prepare('INSERT INTO candidates (id, owner_id, display_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').bind(person, user.id, profile.name.value, t, t),
      db.prepare('INSERT INTO resumes (id, owner_id, candidate_id, file_name, mime, size, sha256, file_key, pages, body, quality, quality_json, consent_version, consent_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, user.id, person, cleanName(file.name), mime, file.size, sha, key, pageCount, text, quality.status, JSON.stringify(quality), CONSENT_VERSION, t, expires, t, t),
      db.prepare("INSERT INTO resume_extractions (id, resume_id, source, version, data_json, created_at, updated_at) VALUES (?, ?, 'rules', ?, ?, ?, ?)").bind(newId(), id, RULES_VERSION, JSON.stringify(profile), t, t),
      auditRow(db, user.id, 'resume.create', 'resume', id),
    ]);
  } catch (e) {
    await files.delete(key);
    // Two uploads of the same file at the same time: the second one meets the unique rule
    if (e instanceof Error && /UNIQUE/i.test(e.message)) throw new Problem(409, 'duplicate', 'You already added this file.');
    throw e;
  }
  return json({ id, name: profile.name.value, quality }, 201);
}

const columns = 'r.id, r.file_name AS fileName, r.mime, r.size, r.pages, r.quality, r.expires_at AS expiresAt, r.created_at AS createdAt, c.display_name AS name';
export async function list({ url, db, user }: Context): Promise<Response> {
  const p = page(url);
  const [rows, count] = await db.batch<Record<string, unknown>>([
    db.prepare(`SELECT ${columns}, (SELECT COUNT(*) FROM resume_assessments a WHERE a.resume_id = r.id AND a.status = 'done') AS assessments FROM resumes r JOIN candidates c ON c.id = r.candidate_id WHERE r.owner_id = ? ORDER BY r.created_at DESC LIMIT ? OFFSET ?`).bind(user.id, p.limit, p.offset),
    db.prepare('SELECT COUNT(*) AS n FROM resumes WHERE owner_id = ?').bind(user.id),
  ]);
  return json({ items: rows.results, total: count.results[0].n, page: p.page, size: p.limit });
}

export async function read({ db, user, params }: Context): Promise<Response> {
  const row = await db.prepare(`SELECT ${columns}, r.body, r.quality_json AS quality FROM resumes r JOIN candidates c ON c.id = r.candidate_id WHERE r.id = ? AND r.owner_id = ?`).bind(params[0], user.id).first<{ body: string; quality: string }>();
  if (!row) throw notFound('resume');
  const { body, quality, ...rest } = row;
  return json({ ...rest, text: body, quality: JSON.parse(quality), profile: extractProfile(body) });
}

export async function download({ db, files, user, params }: Context): Promise<Response> {
  const row = await db.prepare('SELECT file_key, file_name, mime FROM resumes WHERE id = ? AND owner_id = ?').bind(params[0], user.id).first<{ file_key: string; file_name: string; mime: string }>();
  const file = row && await files.get(row.file_key);
  if (!row || !file) throw notFound('file');
  await audit(db, user.id, 'resume.download', 'resume', params[0]);
  // Always a download and never a page, so a file cannot run anything on our address
  return new Response(await file.arrayBuffer(), { headers: { 'content-type': row.mime, 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(row.file_name)}`, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "sandbox; default-src 'none'" } });
}

/** The file goes first. If that fails, the row stays and the person can try again, so no file is ever left behind unseen. */
async function erase(db: D1Database, files: R2Bucket, rows: { id: string; file_key: string }[]): Promise<void> {
  if (!rows.length) return;
  await files.delete(rows.map((r) => r.file_key));
  await db.batch([
    db.prepare('DELETE FROM resumes WHERE id IN (SELECT value FROM json_each(?))').bind(JSON.stringify(rows.map((r) => r.id))),
    db.prepare('DELETE FROM candidates WHERE NOT EXISTS (SELECT 1 FROM resumes WHERE resumes.candidate_id = candidates.id)'),
  ]);
}
export async function remove({ db, files, user, params }: Context): Promise<Response> {
  const row = await db.prepare('SELECT id, file_key FROM resumes WHERE id = ? AND owner_id = ?').bind(params[0], user.id).first<{ id: string; file_key: string }>();
  if (!row) throw notFound('resume');
  await erase(db, files, [row]);
  await audit(db, user.id, 'resume.delete', 'resume', row.id);
  return json({ ok: true });
}
export async function eraseUser(db: D1Database, files: R2Bucket, id: string): Promise<void> {
  const { results } = await db.prepare('SELECT id, file_key FROM resumes WHERE owner_id = ?').bind(id).all<{ id: string; file_key: string }>();
  await erase(db, files, results);
  await db.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
}
/** Runs every night on Cloudflare, and after each sign-in so that it also happens on your own computer. */
export async function purge(env: Env): Promise<number> {
  if (!env.DB || !env.FILES) return 0;
  const t = now(), { results } = await env.DB.prepare('SELECT id, file_key FROM resumes WHERE expires_at <= ? LIMIT 500').bind(t).all<{ id: string; file_key: string }>();
  await erase(env.DB, env.FILES, results);
  await env.DB.batch([env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(t), env.DB.prepare('DELETE FROM audit_logs WHERE created_at <= ?').bind(inDays(-365)), ...results.map((r) => auditRow(env.DB!, 'system', 'resume.expire', 'resume', r.id)).slice(0, 40)]);
  return results.length;
}
