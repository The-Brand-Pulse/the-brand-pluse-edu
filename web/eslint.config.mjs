import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  ...next,
  ...typescript,
  // The 3D scenes change Three.js objects on every frame on purpose, which these two React rules forbid.
  { files: ['components/machine/**', 'components/journey/**'], rules: { 'react-hooks/immutability': 'off', 'react-hooks/use-memo': 'off' } },
  { ignores: ['.next/**', 'out/**', '.wrangler/**', 'test-results/**', 'playwright-report/**', 'next-env.d.ts'] },
];
export default config;
