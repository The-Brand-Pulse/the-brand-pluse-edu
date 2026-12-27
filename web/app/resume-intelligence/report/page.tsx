import type { Metadata } from 'next';
import { Suspense } from 'react';
import Report from '@/components/resume-intelligence/Report';

export const metadata: Metadata = { title: 'Report' };
export default function Page() { return <Suspense><Report /></Suspense>; }
