import type { Metadata } from 'next';
import { Suspense } from 'react';
import Screen from '@/components/resume-intelligence/Screen';

export const metadata: Metadata = { title: 'Compare with a job' };
export default function Page() { return <Suspense><Screen /></Suspense>; }
