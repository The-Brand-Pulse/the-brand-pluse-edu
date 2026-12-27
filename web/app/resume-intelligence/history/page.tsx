import type { Metadata } from 'next';
import { Suspense } from 'react';
import History from '@/components/resume-intelligence/History';

export const metadata: Metadata = { title: 'Reports' };
export default function Page() { return <Suspense><History /></Suspense>; }
