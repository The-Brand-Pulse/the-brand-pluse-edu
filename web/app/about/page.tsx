import type { Metadata } from 'next';
import Link from 'next/link';
import People from '@/components/People';

export const metadata: Metadata = { title: 'About', description: 'Who makes BrandPulse Edu and why.' };

export default function About() {
  return (
    <div className="wrap page prose">
      <h1>Three people, one clear study plan</h1>
      <p className="lead">BrandPulse Edu is made by Varad, Abhijeet and Atharva for students at small colleges in India.</p>
      <p>Free lessons are easy to find. Knowing what to study, and in which order, is harder. This site answers that for each tech job: the skills, the topics inside each skill, and one thing to build at the end.</p>
      <People />
      <h2>How we keep it honest</h2>
      <p>We do not promise jobs or show made-up reviews. Finishing a roadmap means you have studied its topics. It is not a certificate.</p>
      <p>If a topic is missing or in the wrong place, <Link href="/contact">tell us</Link>.</p>
    </div>
  );
}
