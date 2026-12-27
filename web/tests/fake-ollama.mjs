// A pretend Ollama for automated tests. It answers by the shape that is asked for, so no model is needed.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

/** `mode` can be changed by a test: ok, bad-json, wrong-shape, no-model, slow, bad-once. */
export function fakeOllama(state = { mode: 'ok', calls: [] }) {
  return Object.assign(createServer((req, res) => {
    const send = (status, data) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(typeof data === 'string' ? data : JSON.stringify(data)); };
    if (req.url === '/api/tags') return send(200, { models: state.mode === 'no-model' ? [] : [{ name: 'qwen3:4b' }] });
    let raw = '';
    req.on('data', (d) => { raw += d; });
    req.on('end', () => {
      const ask = JSON.parse(raw || '{}'), text = ask.messages?.[1]?.content ?? '';
      state.calls.push(ask);
      if (state.mode === 'no-model') return send(404, { error: 'model not found' });
      if (state.mode === 'slow') return;
      const reply = (content) => send(200, { message: { role: 'assistant', content }, done: true, done_reason: 'stop', prompt_eval_count: 10, eval_count: 5 });
      if (state.mode === 'bad-json') return reply('{"skills": [');
      if (state.mode === 'bad-once') { state.mode = 'ok'; return reply('not json'); }
      if (state.mode === 'wrong-shape') return reply('{"skills": "many"}');
      const keys = Object.keys(ask.format?.properties ?? {}), line = (part) => Number(text.split('\n').find((l) => /^\d+\|/.test(l) && l.includes(part))?.split('|')[0] ?? 1), first = Number(text.match(/^(\d+)\|/m)?.[1] ?? 1);
      if (keys.includes('skills')) return reply(JSON.stringify({ skills: [{ name: 'Selenium Grid', line: 1, use: 'used' }, { name: 'churn', line: line('customers leave'), use: 'implied' }, { name: 'Python', line: first, use: 'used' }] }));
      if (keys.includes('problem')) return reply(JSON.stringify(Object.fromEntries(keys.map((k) => [k, { rating: 'clear', line: first }]))));
      if (keys.includes('bullets')) return reply(JSON.stringify({ bullets: [...text.matchAll(/^(\d+)\| (.*)$/gm)].map(([, n, t]) => ({ line: Number(n), improved: `Completed ${t.replace(/^\S+ \S+ /, '')} for [who it was for]` })) }));
      if (keys.includes('required')) return reply(JSON.stringify({ required: ['store teams', 'Invented Skill'], preferred: [] }));
      return reply(JSON.stringify({ name: null, summary: null }));
    });
  }), { state });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) fakeOllama().listen(Number(process.argv[2] ?? 11999), '127.0.0.1');
