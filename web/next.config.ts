import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function config(phase: string): NextConfig {
  const images = { unoptimized: true };
  // `npm run dev` passes /api to the Worker that `npm run dev:api` runs. The AI model can take minutes, so the wait is long.
  if (phase === PHASE_DEVELOPMENT_SERVER) return { images, experimental: { proxyTimeout: 600_000 }, rewrites: async () => [{ source: '/api/:path*', destination: `${process.env.API_URL ?? 'http://127.0.0.1:8787'}/api/:path*` }] };
  /** Every page is made in advance, so `npm run build` writes plain files to `out`. Only /api needs the Worker in `worker/`. */
  return { output: 'export', images };
}
