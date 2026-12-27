import type { ExecutionContext } from '@cloudflare/workers-types';
import { health } from './ai';
import { logError } from './audit';
import { authRoute, checkOrigin, currentUser } from './auth';
import { retentionDays, type Context, type Env } from './env';
import { json, Problem } from './http';
import * as admin from './routes/admin';
import * as assessments from './routes/assessments';
import * as jobs from './routes/jobs';
import * as resumes from './routes/resumes';

/** ":id" takes one id. Every handler below needs a signed-in user and only reads rows that belong to them. */
const routes: [string, string, (c: Context) => Promise<Response>][] = [
  ['GET', '/api/dashboard', admin.dashboard],
  ['GET', '/api/resumes', resumes.list], ['POST', '/api/resumes', resumes.upload], ['GET', '/api/resumes/:id', resumes.read], ['GET', '/api/resumes/:id/file', resumes.download], ['DELETE', '/api/resumes/:id', resumes.remove],
  ['GET', '/api/jobs', jobs.list], ['POST', '/api/jobs', jobs.create], ['POST', '/api/jobs/extract', jobs.extract], ['GET', '/api/jobs/:id', jobs.read], ['PUT', '/api/jobs/:id', jobs.update], ['DELETE', '/api/jobs/:id', jobs.remove],
  ['GET', '/api/assessments', assessments.list], ['POST', '/api/assessments', assessments.create], ['GET', '/api/assessments/:id', assessments.read], ['POST', '/api/assessments/:id/step', assessments.step], ['DELETE', '/api/assessments/:id', assessments.remove],
  ['PATCH', '/api/recommendations/:id', assessments.saveDraft],
  ['GET', '/api/ai', async ({ env }) => json(await health(env))],
  ['GET', '/api/users', admin.users], ['POST', '/api/users', admin.addUser], ['PATCH', '/api/users/:id', admin.setUser], ['DELETE', '/api/users/:id', admin.removeUser],
];
const compiled = routes.map(([method, path, run]) => ({ method, run, re: new RegExp(`^${path.replace(':id', '([0-9a-f-]{36})')}$`) }));

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url), { DB: db, FILES: files } = env, on = !!db && !!files, changes = !['GET', 'HEAD'].includes(request.method);
  if (url.pathname === '/api/session' && !changes) {
    const user = on ? await currentUser(request, db) : null;
    return json({ on, signup: on && env.OPEN_SIGNUP === 'true', ai: env.AI_PROVIDER === 'ollama', retentionDays: retentionDays(env), user });
  }
  if (!on) throw new Problem(503, 'off', 'Resume Intelligence is not switched on here.');
  if (changes) checkOrigin(request, url, env);
  const auth = url.pathname.match(/^\/api\/auth\/(\w+)$/);
  if (auth && request.method === 'POST') {
    const done = await authRoute(auth[1], request, url, env, db);
    ctx.waitUntil(resumes.purge(env).catch((e) => logError('purge', e)));
    return done;
  }
  const here = compiled.flatMap((r) => { const m = url.pathname.match(r.re); return m ? [{ ...r, params: m.slice(1) }] : []; }), route = here.find((r) => r.method === request.method);
  if (!here.length) throw new Problem(404, 'not_found', 'There is nothing here.');
  if (!route) throw new Problem(405, 'wrong_method', 'This is not possible here.');
  const user = await currentUser(request, db);
  if (!user) throw new Problem(401, 'signed_out', 'Sign in with your access code first.');
  if (changes && env.LIMIT_WRITE && !(await env.LIMIT_WRITE.limit({ key: user.id })).success) throw new Problem(429, 'slow_down', 'That was a lot at once. Wait a minute and try again.');
  return route.run({ request, url, env, db, files, user, params: route.params });
}

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try { return await handle(request, env, ctx); }
    catch (e) {
      if (e instanceof Problem) return json({ error: { code: e.code, message: e.message, ...e.extra } }, e.status);
      logError(`${request.method} ${new URL(request.url).pathname.replace(/[0-9a-f-]{36}/g, ':id')}`, e);
      return json({ error: { code: 'failed', message: 'Something went wrong on our side. Try again.' } }, 500);
    }
  },
  async scheduled(_event: unknown, env: Env): Promise<void> { await resumes.purge(env); },
};
export default worker;
