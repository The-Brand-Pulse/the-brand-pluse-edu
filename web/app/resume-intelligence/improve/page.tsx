import type { Metadata } from 'next';
import { Suspense } from 'react';
import Improve from '@/components/resume-intelligence/Improve';

export const metadata: Metadata = { title: 'Improve a resume' };
export default function Page() { return <Suspense><Improve /></Suspense>; }
