import type { Metadata } from 'next';
import { Suspense } from 'react';
import Access from '@/components/resume-intelligence/Access';

export const metadata: Metadata = { title: 'Your workspace' };
export default function Page() { return <Suspense><Access /></Suspense>; }
