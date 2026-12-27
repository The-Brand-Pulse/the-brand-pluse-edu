import type { Metadata } from 'next';
import { Suspense } from 'react';
import Resumes from '@/components/resume-intelligence/Resumes';

export const metadata: Metadata = { title: 'Resumes' };
export default function Page() { return <Suspense><Resumes /></Suspense>; }
