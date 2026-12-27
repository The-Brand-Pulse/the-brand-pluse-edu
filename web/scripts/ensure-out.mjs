import { mkdirSync } from 'node:fs';
// wrangler stops when the folder with the built pages is missing. "npm run dev:api" only needs the API, so an empty folder is enough.
mkdirSync(new URL('../out', import.meta.url), { recursive: true });
