import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /** Every page is made in advance, so `npm run build` writes plain files to `out` and no server is needed. */
  output: 'export',
  images: { unoptimized: true },
};

export default nextConfig;
