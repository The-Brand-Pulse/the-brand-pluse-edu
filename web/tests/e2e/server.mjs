import { spawn, spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../..', import.meta.url)), store = '.wrangler/e2e', wrangler = 'node_modules/wrangler/bin/wrangler.js';
rmSync(`${web}/${store}`, { recursive: true, force: true });
const ready = spawnSync(process.execPath, [wrangler, 'd1', 'migrations', 'apply', 'DB', '--env', 'local', '--local', '--persist-to', store], { cwd: web, stdio: 'inherit', env: { ...process.env, CI: '1' } });
if (ready.status) process.exit(ready.status);
const server = spawn(process.execPath, [wrangler, 'dev', '--env', 'local', '--port', '8790', '--persist-to', store, '--var', 'OLLAMA_URL:http://127.0.0.1:11999', '--var', 'ADMIN_SETUP_KEY:only-for-the-automated-tests'], { cwd: web, stdio: 'inherit' });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => server.kill());
server.on('exit', (code) => process.exit(code ?? 0));
