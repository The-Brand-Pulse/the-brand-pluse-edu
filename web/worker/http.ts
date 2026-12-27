import { z } from 'zod';

/** A problem that is safe to show. Any other error becomes a plain "something went wrong". */
export class Problem extends Error { constructor(public status: number, public code: string, message: string, public extra?: Record<string, unknown>) { super(message); } }
export const notFound = (what: string) => new Problem(404, 'not_found', `We could not find this ${what}. It may have been deleted.`);

const headers = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
export const json = (data: unknown, status = 200, extra: Record<string, string> = {}) => new Response(JSON.stringify(data), { status, headers: { ...headers, ...extra } });

/** Reads a small JSON body and checks its shape. */
export async function body<S extends z.ZodType>(request: Request, schema: S, max = 100_000): Promise<z.infer<S>> {
  if (!/^application\/json/i.test(request.headers.get('content-type') ?? '')) throw new Problem(415, 'wrong_type', 'Send JSON.');
  const text = await request.text();
  if (text.length > max) throw new Problem(413, 'too_large', 'This text is too long.');
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw new Problem(400, 'bad_json', 'The request could not be read.'); }
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const first = result.error.issues[0];
  throw new Problem(422, 'invalid', `Check ${first.path.length ? `“${first.path.join('.')}”` : 'the form'}: ${first.message}`);
}

export function page(url: URL, size = 20): { limit: number; offset: number; page: number } {
  const n = Number(url.searchParams.get('page') ?? 1), p = Number.isInteger(n) && n > 0 && n < 10_000 ? n : 1;
  return { limit: size, offset: (p - 1) * size, page: p };
}
